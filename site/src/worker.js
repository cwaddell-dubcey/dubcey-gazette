// dubcey.party — Cloudflare Worker: MFL data proxy, owner sign-in, and MFL write actions.
// Static pages in /public are served by the assets binding; this script only handles /api, /auth and /act.
const L = '18919', Y = '2026', HOST = 'https://www45.myfantasyleague.com', API = 'https://api.myfantasyleague.com';

// public league data: cached at the edge for N seconds
const PUB = { salaries:300, liveScoring:12, leagueStandings:300, schedule:900, league:3600, rosters:30, players:86400, playerScores:60, injuries:900, transactions:60, weeklyResults:600, nflByeWeeks:86400, nflSchedule:20, projectedScores:900, topAdds:900, topDrops:900, topStarters:900, topOwns:900, futureDraftPicks:3600, draftResults:3600, auctionResults:3600, freeAgents:300, salaryAdjustments:900, rules:86400, allRules:86400, calendar:3600, pointsAllowed:3600, playerRanks:3600, playerProfile:3600, appearance:86400, accounting:900, pool:900, playoffBrackets:600, playoffBracket:600, polls:120, siteNews:3600, survivorPool:900 };
// owner-specific data: needs sign-in, never cached
const PRIV = { myleagues:1, pendingWaivers:1, pendingTrades:1, myWatchList:1, tradeBait:1, assets:1, myDraftList:1, lineup:1 };
// write actions passed through to MFL with the owner's own login
const ROSTERISH = { rosters:1, freeAgents:1, transactions:1 };
const ACT = { lineup:1, fcfsWaiver:1, blindBidWaiverRequest:1, waiverRequest:1, tradeProposal:1, tradeResponse:1, tradeBait:1, myWatchList:1, myDraftList:1, draftResults:1, auctionResults:1, pollVote:1, keepers:1 };

const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
const UA = { 'User-Agent': 'dubcey.party' };

// session cookie = base64(JSON) + "." + HMAC signature; the key is generated once and kept in KV
let HK = null;
async function hkey(env) {
  if (HK) return HK;
  let k = env.SESSION_SECRET || (env.DC && await env.DC.get('sk'));
  if (!k) { k = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); if (env.DC) await env.DC.put('sk', k); }
  HK = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return HK;
}
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function signV(env, v) { return v + '.' + b64u(await crypto.subtle.sign('HMAC', await hkey(env), new TextEncoder().encode(v))); }
async function session(req, env) {
  const m = /(?:^|;\s*)dc_s=([^;]+)/.exec(req.headers.get('Cookie') || '');
  if (!m) return null;
  const raw = decodeURIComponent(m[1]), i = raw.lastIndexOf('.');
  if (i < 1) return null;
  const v = raw.slice(0, i);
  if ((await signV(env, v)) !== raw) return null;
  try { return JSON.parse(atob(v)); } catch (e) { return null; }
}
const cookie = (v, age) => `dc_s=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const sameOrigin = (req, u) => { const o = req.headers.get('Origin'); return !o || o === u.origin; };
const isCommish = (s, env) => !!(s && s.f && String(env.COMMISH || '').split(',').includes(s.f));
const isClerk = (s, env) => !!(s && s.f && (String(env.CLERK || '').split(',').includes(s.f) || isCommish(s, env)));
// one line per page for link previews
const OG = { index: 'Scores, standings, the Dispatch and 26 years of Dubcey Fantasy Football history.', scores: 'Live scores and matchups for every Dubcey game this week.', standings: 'Dubcey standings, power rankings and playoff odds.', schedule: 'The Dubcey schedule, playoff picture and league calendar.', teams: 'Every Dubcey roster, salaries and keeper planning.', players: 'Free agents, top scorers, news and injuries.', wire: 'Every Dubcey add, drop, waiver bid and trade.', dispatch: 'The Dispatch: this week\u2019s Dubcey column.', history: 'Champions, head-to-head records, every roster since 2003 and the Dubcey record book.', rules: 'The official Dubcey bylaws and scoring.', finances: 'Dubcey dues, payouts and the penalty pool.', myteam: 'Set your Dubcey lineup, trades and waiver bids.', nfl: 'NFL scores and box scores, with Dubcey owners tagged.', ideas: 'The Dubcey Suggestion Box: bugs, fixes and the wish list.', clerk: 'The Dubcey Clerk\u2019s Office.', commish: 'The Dubcey Commish desk.', 'rfa-history': 'Every Dubcey restricted free agency since 2018: bids, shots, matches and flip-cup finishes.', bowl: 'The Dubcey Bowl: the matchup, the tale of the tape, everyone\u2019s picks and every champion since 2001.', bracket: 'The Dubcey playoff bracket: division champions, seeds and the road to the Week 17 championship.', vault: 'From the Vault: the original dubcey.com Flash intro.', rfa: 'Dubcey Restricted Free Agency: one player a day, blind bids, match or let him go.', clubhouse: 'The Dubcey Clubhouse: finances, bylaws, the lottery, the Pro Bowl and more.', probowl: 'The Dubcey Pro Bowl: three divisions, one Week 18 showdown.', helmets: 'The Dubcey Helmet Lab: design a helmet and add it to your team.', lottery: 'The Dubcey rookie lottery: the balls, the odds and the draw for the rookie draft order.' };
const CONTENT = { clerk:1, column:1, teams:1, calendar:1, bylaws:1, popups:1, finance:1, stories:1, hits:1, pgfx:1, lottery:1, bracket:1 };
// what a media ("press pass") member may write; everything else stays commissioner-only
const MEDIA_OK = { column:1, stories:1, hits:1, pgfx:1 };

// ---- press passes: media members who post but control no team ----
const mediaList = async env => { try { return JSON.parse((env.DC && await env.DC.get('media:accts')) || '[]'); } catch (e) { return []; } };
const mediaSave = (env, L) => env.DC.put('media:accts', JSON.stringify(L));
const isMedia = (s) => !!(s && s.m);
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
async function pwHash(pw, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return b64u(bits);
}
const sha = async t => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const txt = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

// MFL's per-player weekly box ("detailed") page → short stat line, e.g. "245 PASS YDS · 2 PASS TD"
const SXA = [[/passing yards|pass(ing)? yds|^py$/i,'PASS YDS'],[/passing (td|touchdown)|pass td|^pt$/i,'PASS TD'],[/intercept(ion)?s? thrown|^in$|^int$/i,'INT'],
  [/rushing yards|rush(ing)? yds|^ry$/i,'RUSH YDS'],[/rushing (td|touchdown)|rush td|^rt$/i,'RUSH TD'],[/receptions?|^cc$|^rec$/i,'REC'],
  [/receiving yards|rec(eiving)? yds|^cy$/i,'REC YDS'],[/receiving (td|touchdown)|rec td|^ct$/i,'REC TD'],[/fumbles? lost|^fl$/i,'FUM'],
  [/field goals? made|^fg$/i,'FG'],[/extra points? made|^ep$/i,'XP'],[/sacks?|^sk$/i,'SACK'],[/defensive int|^if$/i,'INT'],[/two point|2pt|^p2|^r2|^c2/i,'2PT']];
function statLine(h) {
  const out = [], seen = {};
  for (const tr of h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const c = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x => txt(x[1])); if (c.length < 2) continue;
    const lab = c.filter(x => /[a-z]/i.test(x) && x.length < 40)[0]; if (!lab) continue;
    const nums = c.filter(x => /^-?\d+(\.\d+)?$/.test(x)), m = /\((-?\d+(?:\.\d+)?)\)/.exec(lab) || /^(-?\d+)\s/.exec(lab);
    const v = m ? m[1] : (nums.length > 1 ? nums[0] : (nums.length === 1 && !/\./.test(nums[0]) ? nums[0] : ''));
    if (!v || !parseFloat(v)) continue;
    const base = lab.replace(/\(.*?\)/g, '').replace(/^-?\d+\s/, '').trim();
    for (const [re, k] of SXA) if (re.test(base)) { if (!seen[k]) { seen[k] = 1; out.push(v + ' ' + k); } break; }
  }
  return out.slice(0, 4).join(' · ');
}
async function stats(env, ctx, w, ids, live, s) {
  const tok = (env.DC && await env.DC.get('svc')) || (s && s.t), out = {}, todo = ids.slice(0, 60);
  async function one(id) {
    const key = new Request(`https://stats.dubcey/${Y}/${w}/${id}`);
    const hit = await caches.default.match(key); if (hit) { out[id] = await hit.text(); return; }
    try {
      const r = await fetch(`${HOST}/${Y}/detailed?L=${L}&W=${w}&P=${id}&YEAR=${Y}`, { headers: tok ? { ...UA, Cookie: 'MFL_USER_ID=' + tok } : UA });
      if (!r.ok) return;
      const st = statLine(await r.text()); out[id] = st;
      if (st || !live) ctx.waitUntil(caches.default.put(key, new Response(st, { headers: { 'Cache-Control': 'public, max-age=' + (live ? 60 : 86400) } })));
    } catch (e) {}
  }
  for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(one));
  return out;
}

// Box-score stat lines from ESPN's public NFL feed, one call per week → { "lamar jackson|BAL": "274 PASS YDS · 3 PASS TD" }
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
// ---- this season's lineups for History (Head-to-Head scorecards, Rosters, Bench Blunders, player cards) ----
// Same shape as public/data/cards/<year>.json. Rebuilt by the cron in wrangler.jsonc (Tue + Thu mornings) and kept in KV.
async function buildSeasonCards(env) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const mfl = async (type, extra = '') => { await wait(250); const r = await fetch(`${HOST}/${Y}/export?TYPE=${type}&L=${L}&JSON=1${extra}`, { headers: UA }); if (!r.ok) throw new Error(`MFL ${type} HTTP ${r.status}`); return r.json(); };
  const lg = (await mfl('league')).league || {}, reg = +lg.lastRegularSeasonWeek || 14, end = +lg.endWeek || 17;
  const P = {}; arr(((await mfl('players')).players || {}).player).forEach(p => { P[p.id] = [p.name, p.position, p.team]; });
  const out = { y: +Y, src: 'mfl', reg, p: [], t: {}, weeks: 0, upd: new Date().toISOString() }, ix = {};
  for (let w = 1; w <= end; w++) {
    const j = await mfl('weeklyResults', '&W=' + w);
    let any = 0;
    arr(j.weeklyResults && j.weeklyResults.matchup).forEach(m => arr(m.franchise).forEach(f => {
      if (f.score == null || !f.player || !/^\d{4}$/.test(f.id)) return; // no score yet = week not finished
      any = 1;
      const rows = arr(f.player).map(x => {
        if (ix[x.id] == null) { const i = P[x.id] || ['Player ' + x.id, '', '']; ix[x.id] = out.p.length; out.p.push([i[0], i[1], i[2], x.id]); }
        return [ix[x.id], Math.round((parseFloat(x.score) || 0) * 100) / 100, x.status === 'starter' ? 1 : 0];
      });
      (out.t[f.id] = out.t[f.id] || {})[w] = [parseFloat(f.score) || 0, rows];
    }));
    if (any) out.weeks = w; else if (w > out.weeks + 1) break;
  }
  if (env.DC && out.weeks) await env.DC.put('cards:' + Y, JSON.stringify(out));
  return out;
}

// MFL reads: give up after a few seconds instead of hanging, and try once more if MFL refuses or errors
async function mflGet(url, headers, ms = 6000) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
      if (i === 0 && (r.status === 429 || r.status >= 500)) { await new Promise(x => setTimeout(x, 700)); continue; }
      return r;
    } catch (e) { if (i) throw e; await new Promise(x => setTimeout(x, 400)); }
  }
}

async function cachedJSON(ctx, url, ttl) {
  const key = new Request(url), hit = await caches.default.match(key);
  if (hit) return hit.json();
  const r = await mflGet(url, UA); if (!r.ok) throw new Error('HTTP ' + r.status);
  const t = await r.text();
  ctx.waitUntil(caches.default.put(key, new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + ttl } })));
  return JSON.parse(t);
}
// ---- playoff picks: the division champs pick their Round 1 opponents on a 4-hour clock that starts Tuesday 9 a.m. ET
// of Week 15; a pick starts the next seed's clock. Miss your clock and you drop behind the next seed; miss it twice and
// you get the highest seed left. The semifinal pick (Week 16) runs the same way. The server keeps the clock. ----
const PK = { w1: '2026-09-08', r1: 15, sf: 16, clock: 4 * 3600e3, ffa: 14, regEnd: 13, hs: [100, 50, 0, 0],
  divs: [['0009', '0012', '0011', '0010'], ['0002', '0004', '0003', '0001'], ['0005', '0008', '0006', '0007']],
  ids: ['0001', '0002', '0003', '0004', '0005', '0006', '0007', '0008', '0009', '0010', '0011', '0012'] };
function etAt(day, h) { // 'YYYY-MM-DD' at h:00 Eastern, as ms
  const [y, m, d] = day.split('-').map(Number), f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' });
  for (const off of [5, 4]) { const t = Date.UTC(y, m - 1, d, h + off); if (+f.format(new Date(t)) === h) return t; }
  return Date.UTC(y, m - 1, d, h + 5);
}
const pkOpen = w => etAt(new Date(Date.parse(PK.w1 + 'T12:00:00Z') + (w - 1) * 6048e5).toISOString().slice(0, 10), 9);
async function pkWeek(env, ctx, w) { // one finished week: {id: {s, bench, res}}
  const url = `${HOST}/${Y}/export?TYPE=weeklyResults&L=${L}&W=${w}&JSON=1`, key = new Request(url + '&_pk=1'), hit = await caches.default.match(key);
  let j = hit ? await hit.json() : null;
  if (!j) {
    let r = await mflGet(url, UA), t = await r.text();
    if (!r.ok || /^\s*\{[^{]*"error"/.test(t)) { const svc = env.DC && await env.DC.get('svc'); if (svc) { r = await mflGet(url, { ...UA, Cookie: 'MFL_USER_ID=' + svc }); t = await r.text(); } }
    j = JSON.parse(t); ctx.waitUntil(caches.default.put(key, new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900' } })));
  }
  const o = {};
  const wr = j && j.weeklyResults, M = arr(wr && wr.matchup).length ? arr(wr.matchup) : arr(wr && wr.franchise).map(f => ({ franchise: [f] }));
  M.forEach(m => arr(m.franchise).forEach(f => {
    const pl = arr((f.players && f.players.player) || f.player), bench = pl.reduce((a, p) => p.status === 'starter' ? a : a + (+p.score || 0), 0);
    o[f.id] = { s: +f.score || 0, bench, res: f.result || '' };
  }));
  return o;
}
// the eight: division champs 1–3, best other records 4–6 (ties: points), then the top two Free-For-All totals
async function pkField(env, ctx) {
  const R = {}; PK.ids.forEach(id => { R[id] = { w: 0, l: 0, t: 0, pf: 0 }; });
  for (let w = 1; w <= PK.regEnd; w++) { const W = await pkWeek(env, ctx, w); Object.keys(W).forEach(id => { const r = R[id]; if (!r) return; r.pf += W[id].s; if (W[id].res === 'W') r.w++; else if (W[id].res === 'L') r.l++; else if (W[id].res === 'T') r.t++; }); }
  if (PK.ids.some(id => R[id].w + R[id].l + R[id].t < PK.regEnd)) return null;
  const pct = id => (R[id].w + R[id].t / 2) / PK.regEnd, cmp = (a, b) => pct(b) - pct(a) || R[b].pf - R[a].pf;
  const dw = PK.divs.map(d => d.slice().sort(cmp)[0]).sort(cmp), O = dw.concat(PK.ids.filter(id => !dw.includes(id)).sort(cmp));
  const F = await pkWeek(env, ctx, PK.ffa), ff = O.slice(6, 10).map((id, i) => ({ id, i, tot: (F[id] ? F[id].s : 0) + PK.hs[i], bench: F[id] ? F[id].bench : 0 }));
  if (!ff.some(x => x.tot > PK.hs[x.i])) return null;
  return O.slice(0, 6).concat(ff.sort((a, b) => b.tot - a.tot || b.bench - a.bench).slice(0, 2).sort((a, b) => a.i - b.i).map(x => x.id));
}
// replay the clock: who picked whom, who missed, who's on the clock now
function pkRun(line, pool, log, start, now, auto, one) {
  const q = line.slice(), picks = {}, missed = {}, when = {}, ev = [], left = () => pool.filter(x => !Object.values(picks).includes(x));
  let t = start, on = '', dl = 0, used = new Set();
  while (now >= start && q.length && left().filter(x => x !== q[0]).length) {
    const cur = q[0], end = t + PK.clock, e = log.find((x, i) => !used.has(i) && x.by === cur && x.pick !== cur && x.at >= t - 1 && x.at <= end && left().includes(x.pick) && (used.add(i) || true));
    if (e) { picks[cur] = e.pick; when[cur] = e.at; ev.push({ k: 'pick', by: cur, pick: e.pick, at: e.at, took: e.at - t }); t = e.at; q.shift(); if (one) { q.length = 0; break; } continue; }
    if (now < end) { on = cur; dl = end; break; }
    q.shift(); t = end;
    if (one) { missed[cur] = 1; ev.push({ k: 'miss', by: cur, at: end }); continue; }
    if (!missed[cur] && q.length) { missed[cur] = 1; q.splice(1, 0, cur); ev.push({ k: 'miss', by: cur, at: end }); }
    else { missed[cur] = 1; const p = auto(left()); picks[cur] = p; when[cur] = end; ev.push({ k: 'auto', by: cur, pick: p, at: end }); }
  }
  return { picks, when, missed: Object.keys(missed), on, deadline: dl, since: on ? t : 0, avail: left(), ev, done: !on && !q.length, queue: q };
}
// a finished playoff week. MFL's weeklyResults has no scores in Weeks 15-17 (no matchups), so read live scoring, and only
// trust it once every starter on the teams that matter is done. Returns null until then.
async function pkPlayoffWeek(ctx, w, need) {
  const j = await cachedJSON(ctx, `${HOST}/${Y}/export?TYPE=liveScoring&L=${L}&W=${w}&DETAILS=1&JSON=1`, 60), ls = j && j.liveScoring, o = {};
  if (!ls || (ls.week && +ls.week !== w)) return null;
  arr(ls.franchise).concat(...arr(ls.matchup).map(m => arr(m.franchise))).forEach(f => {
    const pl = arr((f.players && f.players.player) || f.player);
    o[f.id] = { s: +f.score || 0, sec: +f.gameSecondsRemaining || 0, bench: pl.reduce((a, p) => p.status === 'starter' ? a : a + (+p.score || 0), 0) };
  });
  return need.every(id => o[id] && o[id].s > 0 && o[id].sec === 0) ? o : null;
}
async function pickState(env, ctx, now) {
  const getJ = async (k, d) => { try { return JSON.parse((env.DC && await env.DC.get(k)) || 'null') || d; } catch (e) { return d; } };
  const K = 'pk:' + Y, st = await getJ(K, { log: [], start: {} });
  st.log = st.log || []; st.start = st.start || {};
  const o1 = st.start.r1 || pkOpen(PK.r1), o2 = st.start.sf || pkOpen(PK.sf), pub = { open: { r1: o1, sf: o2 }, field: st.field || null, clockH: PK.clock / 3600e3 };
  if (!st.field && now >= o1 - 3600e3) { try { const f = await pkField(env, ctx); if (f && env.DC) { st.field = f; pub.field = f; await env.DC.put(K, JSON.stringify(st)); } } catch (e) {} }
  const F = pub.field; if (!F) return { st, pub, K };
  const seedOf = id => F.indexOf(id);
  const r1 = pkRun(F.slice(0, 3), F.slice(3), st.log.filter(x => x.rd === 'r1'), o1, now, L => L.slice().sort((a, b) => seedOf(a) - seedOf(b))[0]);
  pub.r1 = { ...r1, line: F.slice(0, 3), pool: F.slice(3), started: now >= o1 };
  if (r1.done && now >= o2 - 3600e3) {
    const un = r1.avail.slice().sort((a, b) => seedOf(a) - seedOf(b)), G = F.slice(0, 3).map(c => [c, r1.picks[c]]).concat([un]);
    const rank = id => id === un[0] ? 3 : id === un[1] ? 4 : seedOf(id) < 3 ? seedOf(id) : 10 + seedOf(id);
    try {
      let win = st.r1win || null;
      if (!win) {
        const W = await pkPlayoffWeek(ctx, PK.r1, F);
        win = G.map(([a, b]) => { if (!W) return ''; const x = W[a], y = W[b]; return x.s > y.s || (x.s === y.s && x.bench >= y.bench) ? a : b; });
        // locked when the semifinal clock opens, so a late stat correction can't change the field mid-pick
        if (W && now >= o2 && env.DC) { st.r1win = win.slice(); await env.DC.put(K, JSON.stringify(st)); }
      }
      if (win.every(Boolean)) {
        const ord = win.slice().sort((a, b) => rank(a) - rank(b)), log = st.log.filter(x => x.rd === 'sf');
        // the top seed left picks from the other three; if it misses, the next seed picks; if both miss, highest plays lowest
        const sf = pkRun(ord.slice(0, 2), ord, log, o2, now, null, true);
        const a = Object.keys(sf.picks).find(k => sf.picks[k]), games = a ? [[a, sf.picks[a]]] : sf.done ? [[ord[0], ord[3]]] : [];
        if (games.length) games.push(ord.filter(x => !games[0].includes(x)));
        if (sf.done && !a) sf.ev.push({ k: 'auto', by: ord[0], pick: ord[3], at: o2 + 2 * PK.clock });
        // the picker can't pick itself, and once picked the other two are set
        sf.avail = sf.on ? ord.filter(x => x !== sf.on) : [];
        pub.sf = { ...sf, line: ord.slice(0, 2), pool: ord, games, started: now >= o2, r1win: win };
      }
    } catch (e) {}
  }
  return { st, pub, K };
}
function nkey(n) { return String(n || '').toLowerCase().replace(/[.'’]/g, '').replace(/\s+(jr|sr|ii|iii|iv|v)$/, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(); }
async function espnWeek(ctx, w, raw) {
  const sb = await cachedJSON(ctx, `${ESPN}/scoreboard?dates=${Y}&seasontype=2&week=${w}`, 20);
  const out = {};
  await Promise.all((sb.events || []).map(async ev => {
    const st = ev.competitions && ev.competitions[0] && ev.competitions[0].status && ev.competitions[0].status.type || {};
    if (st.state === 'pre') return;
    let s; try { s = await cachedJSON(ctx, `${ESPN}/summary?event=${ev.id}`, st.completed ? 86400 : 20); } catch (e) { return; }
    const P = {};
    ((s.boxscore && s.boxscore.players) || []).forEach(tm => {
      const ab = tm.team && tm.team.abbreviation;
      (tm.statistics || []).forEach(cat => {
        const L = (cat.labels || []).map(x => String(x).toUpperCase());
        (cat.athletes || []).forEach(a => {
          const nm = a.athlete && a.athlete.displayName; if (!nm) return;
          const k = nkey(nm) + '|' + ab, o = P[k] = P[k] || {}, v = lab => { const i = L.indexOf(lab); return i > -1 ? a.stats[i] : ''; };
          if (cat.name === 'passing') { o.py = v('YDS'); o.pt = v('TD'); o.int = v('INT'); o.ca = v('C/ATT'); }
          if (cat.name === 'rushing') { o.ry = v('YDS'); o.rt = v('TD'); o.car = v('CAR'); }
          if (cat.name === 'receiving') { o.rec = v('REC'); o.cy = v('YDS'); o.ct = v('TD'); o.tgt = v('TGTS'); }
          if (cat.name === 'fumbles') { o.fl = v('LOST'); }
          if (cat.name === 'kicking') { o.fg = v('FG'); o.xp = v('XP'); }
        });
      });
    });
    if (raw) { Object.keys(P).forEach(k => { const o = P[k], n = x => +String(x || '0').split('/')[0] || 0, ca = String(o.ca || '').split('/'); out[k] = { cmp: +ca[0] || 0, att: +ca[1] || 0, py: n(o.py), pt: n(o.pt), int: n(o.int), car: n(o.car), ry: n(o.ry), rt: n(o.rt), tgt: n(o.tgt), rec: n(o.rec), cy: n(o.cy), ct: n(o.ct) }; }); return; }
    Object.keys(P).forEach(k => {
      const o = P[k], n = x => +String(x || '0').split('/')[0] || 0, s2 = [];
      if (n(o.py)) s2.push(o.py + ' PASS YDS'); if (n(o.pt)) s2.push(o.pt + ' PASS TD'); if (n(o.int)) s2.push(o.int + ' INT');
      if (n(o.ry)) s2.push(o.ry + ' RUSH YDS'); if (n(o.rt)) s2.push(o.rt + ' RUSH TD');
      if (n(o.rec)) s2.push(o.rec + ' REC'); if (n(o.cy)) s2.push(o.cy + ' REC YDS'); if (n(o.ct)) s2.push(o.ct + ' REC TD');
      if (o.fg) s2.push('FG ' + o.fg); if (o.xp && !o.fg) s2.push('XP ' + o.xp); if (n(o.fl)) s2.push(o.fl + ' FUM');
      out[k] = s2.slice(0, 4).join(' · ') || 'NO STATS';
    });
  }));
  return out;
}

// player id inside a news row: MFL has used several link formats over the years
const NEWSPID = [/[?&;]P=(\d{3,})/, /PLAYERS?=(\d{3,})/i, /data-player(?:-id)?="(\d{3,})"/i, /player_id=(\d{3,})/i, /\/player\/(\d{3,})/i];
const newsPid = s => { for (const re of NEWSPID) { const m = re.exec(s); if (m) return m[1]; } return ''; };
// rows of a news page: table rows first, then div/li blocks if MFL dropped the table
const newsRows = h => { const tr = (h.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []).filter(newsPid); if (tr.length) return tr; return (h.match(/<(?:li|article|div)[^>]*class="[^"]*(?:news|article|headline)[^"]*"[^>]*>[\s\S]*?<\/(?:li|article|div)>/gi) || []).filter(newsPid); };
// why a news page came back empty, in plain words
const newsWhy = (h, status) => { const t = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h) || [])[1] || ''; if (/name="(?:USERNAME|PASSWORD)"|login_form|Please log ?in/i.test(h)) return 'MFL sent its login page, so the saved login is not accepted here.'; if (/no (?:news|articles)/i.test(h)) return 'MFL says there are no news articles right now.'; return 'No stories found (HTTP ' + status + ', ' + h.length + ' chars, title "' + t.trim().slice(0, 60) + '"). MFL probably changed the page. Open /data/news?raw=1 and send it over.'; };
// Player card: MFL's own player page, news and projections, fetched server-side with a member login (MFL blocks browsers from other sites)
const MFLP = { page: id => `player?L=${L}&P=${id}`, news: id => `news_articles?L=${L}&PLAYERS=${id}&DAYS=30`, proj: id => `player?L=${L}&P=${id}&YEAR=${Y}&DISPLAY_TYPE=projections&PROJSRC=mfl` };
async function mflPage(env, ctx, s, kind, id) {
  const key = new Request(`https://mflp.dubcey/${kind}/${id}`);
  const hit = await caches.default.match(key); if (hit) return hit.text();
  const tok = (s && s.t) || (env.DC && await env.DC.get('svc'));
  const r = await mflGet(`${HOST}/${Y}/${MFLP[kind](id)}`, tok ? { ...UA, Cookie: 'MFL_USER_ID=' + tok } : UA);
  let h = await r.text();
  h = h.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  if (r.ok) ctx.waitUntil(caches.default.put(key, new Response(h, { headers: { 'Cache-Control': 'public, max-age=' + (kind === 'news' ? 600 : 1800) } })));
  return h;
}

// MFL's processed-waivers page (league members only) → plain rows, using the commissioner's saved login
async function waivers(env, s, run, fk) {
  const tok = (env.DC && await env.DC.get('svc')) || (s && s.t);
  if (!tok) return { error: 'sign in' };
  // the run picker is a form on MFL's page: replay it with the chosen run (fk = "action|selectName|hidden=..&..")
  let url = `${HOST}/${Y}/processed_waivers?L=${L}`;
  if (run && fk) { const [act, nm, hid] = fk.split('|'); const q = new URLSearchParams(hid || ''); q.set('L', L); q.set(nm, run); url = new URL(act || 'processed_waivers', `${HOST}/${Y}/`).href.split('?')[0] + '?' + q.toString(); }
  const r = await mflGet(url, { ...UA, Cookie: 'MFL_USER_ID=' + tok });
  const h = await r.text();
  const fm = /<form([^>]*)>([\s\S]*?)<\/form>/gi; let form = '';
  for (const m of h.matchAll(fm)) { if (!/<select/i.test(m[2])) continue; const act = (/action="([^"]*)"/i.exec(m[1]) || [])[1] || ''; const nm = (/<select[^>]*name="([^"]+)"/i.exec(m[2]) || [])[1] || '';
    const hid = [...m[2].matchAll(/<input[^>]*type="hidden"[^>]*>/gi)].map(x => { const n = (/name="([^"]+)"/i.exec(x[0]) || [])[1], v = (/value="([^"]*)"/i.exec(x[0]) || [])[1] || ''; return n ? encodeURIComponent(n) + '=' + encodeURIComponent(v) : ''; }).filter(Boolean).join('&');
    if (nm) { form = act.replace(/&amp;/g, '&') + '|' + nm + '|' + hid; break; } }
  const runs = [], sel = /<select[^>]*>([\s\S]*?)<\/select>/i.exec(h);
  if (sel) for (const m of sel[1].matchAll(/<option[^>]*value="([^"]*)"([^>]*)>([\s\S]*?)<\/option>/gi)) runs.push({ v: m[1], t: txt(m[3]), on: /selected/i.test(m[2]) });
  const tables = [...h.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)].map(m => m[1]).filter(t => /original\s+waiver\s+request/i.test(t) && !/<table/i.test(t));
  const rows = [];
  if (tables[0]) {
    const trs = [...tables[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => c[1]));
    const hi = trs.findIndex(c => /original\s+waiver\s+request/i.test(c.map(txt).join(' ')));
    const heads = (trs[hi] || []).map(c => txt(c).toLowerCase());
    trs.slice(hi + 1).filter(c => c.length >= 4).forEach(c => {
      const fid = (/(?:FRANCHISE_ID|FRANCHISE|F)=(\d{4})/.exec(c[0]) || [])[1] || '';
      rows.push({ f: fid, fn: txt(c[0]), cells: c.map(txt) });
    });
    return { heads, rows, runs, form };
  }
  return { heads: [], rows: [], runs, form };
}

export default {
  // cron (wrangler.jsonc): refresh this season's lineups after Monday night and after stat corrections
  async scheduled(event, env, ctx) { ctx.waitUntil(buildSeasonCards(env).catch(() => {})); },
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname, VER = String((env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id) || '').slice(0, 8);

    // ---- sign in with MFL credentials (password is sent to MFL once and never stored) ----
    if (p === '/auth/login' && req.method === 'POST') {
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      const b = await req.json().catch(() => ({}));
      if (!b.username || !b.password) return json({ ok: false, error: 'Enter your MFL username and password.' }, 400);
      const qs = `USERNAME=${encodeURIComponent(b.username.trim())}&PASSWORD=${encodeURIComponent(b.password)}&XML=1`;
      let tok = '', why = '';
      for (const base of [API, HOST]) {
        for (const method of ['POST', 'GET']) {
          try {
            const r = await fetch(method === 'GET' ? `${base}/${Y}/login?${qs}` : `${base}/${Y}/login`, method === 'GET' ? { headers: UA, redirect: 'manual' } : { method, headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: qs, redirect: 'manual' });
            const t = await r.text();
            const sc = r.headers.get('Set-Cookie') || '';
            const m = /cookie_value="([^"]+)"/i.exec(t) || /MFL_USER_ID="([^"]+)"/i.exec(t) || /MFL_USER_ID=([^;,\s]+)/.exec(sc);
            if (m) { tok = m[1]; break; }
            why = (/<error[^>]*>([\s\S]*?)<\/error>/i.exec(t) || [])[1] || t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) || ('HTTP ' + r.status);
          } catch (e) { why = String(e && e.message || e); }
        }
        if (tok) break;
      }
      if (!tok) return json({ ok: false, error: 'MFL said: ' + (why || 'no response') }, 401);
      let fid = '';
      try {
        const ml = await fetch(`${API}/${Y}/export?TYPE=myleagues&YEAR=${Y}&JSON=1`, { headers: { ...UA, Cookie: 'MFL_USER_ID=' + tok } }).then(x => x.json());
        const lg = arr(ml.leagues && ml.leagues.league).find(x => String(x.league_id) === L);
        fid = (lg && lg.franchise_id) || '';
      } catch (e) {}
      if (env.DC && String(env.COMMISH || '').split(',').includes(fid)) ctx.waitUntil(Promise.all([env.DC.put('svc', tok), env.DC.put('svcAt', String(Date.now()))]));
      const v = encodeURIComponent(await signV(env, btoa(JSON.stringify({ t: tok, f: fid, u: String(b.username).slice(0, 60) }))));
      return json({ ok: true, franchise: fid }, 200, { 'Set-Cookie': cookie(v, 60 * 60 * 24 * 90) });
    }
    if (p === '/auth/me') {
      const s = (await session(req, env));
      if (isMedia(s)) { const a = (await mediaList(env)).find(x => x.id === s.m && x.on !== false); return json(a ? { user: a.name, franchise: '', media: true, title: a.title || 'Dubcey Media', mid: a.id } : {}, 200, a ? {} : { 'Set-Cookie': cookie('', 0) }); }
      return json(s ? { user: s.u, franchise: s.f, commish: isCommish(s, env), clerk: isClerk(s, env) } : {});
    }
    // ---- press passes ----
    if (p === '/press/admin') {
      const s = (await session(req, env)); if (!isCommish(s, env)) return json({ ok: false, error: 'Commissioner only.' }, 403);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      let L = await mediaList(env);
      const pub = a => ({ id: a.id, name: a.name, title: a.title || '', on: a.on !== false, set: !!a.hash, invited: !!a.inv, at: a.at, last: a.last || 0 });
      if (req.method === 'GET') return json({ ok: true, items: L.map(pub) });
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      const b = await req.json().catch(() => ({})), a = L.find(x => x.id === b.id);
      if (b.action === 'create') {
        const name = String(b.name || '').trim().slice(0, 40); if (!name) return json({ ok: false, error: 'Give him a name.' }, 400);
        if (L.some(x => x.name.toLowerCase() === name.toLowerCase())) return json({ ok: false, error: 'That name is taken.' }, 400);
        const tok = rnd(18), n = { id: 'm' + rnd(5), name, title: String(b.title || '').trim().slice(0, 40), inv: await sha(tok), invExp: Date.now() + 14 * 864e5, at: Date.now() };
        L.push(n); await mediaSave(env, L); return json({ ok: true, item: pub(n), invite: `${u.origin}/press?invite=${tok}` });
      }
      if (!a) return json({ ok: false, error: 'Not found.' }, 404);
      if (b.action === 'invite') { const tok = rnd(18); a.inv = await sha(tok); a.invExp = Date.now() + 14 * 864e5; await mediaSave(env, L); return json({ ok: true, item: pub(a), invite: `${u.origin}/press?invite=${tok}` }); }
      if (b.action === 'toggle') { a.on = a.on === false; await mediaSave(env, L); return json({ ok: true, item: pub(a) }); }
      if (b.action === 'title') { a.title = String(b.title || '').trim().slice(0, 40); await mediaSave(env, L); return json({ ok: true, item: pub(a) }); }
      if (b.action === 'remove') { L = L.filter(x => x.id !== a.id); await mediaSave(env, L); return json({ ok: true }); }
      return json({ ok: false, error: 'Unknown action.' }, 400);
    }
    if (p === '/press/claim' && req.method === 'POST') {
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      const b = await req.json().catch(() => ({})), pw = String(b.password || '');
      if (pw.length < 8) return json({ ok: false, error: 'Use at least 8 characters.' }, 400);
      const L = await mediaList(env), h = await sha(String(b.invite || '')), a = L.find(x => x.inv && x.inv === h);
      if (!a || (a.invExp && a.invExp < Date.now())) return json({ ok: false, error: 'That invite link is used up or expired. Ask the commissioner for a new one.' }, 400);
      a.salt = rnd(12); a.hash = await pwHash(pw, a.salt); delete a.inv; delete a.invExp; a.last = Date.now(); await mediaSave(env, L);
      const v = encodeURIComponent(await signV(env, btoa(JSON.stringify({ m: a.id, u: a.name }))));
      return json({ ok: true, name: a.name }, 200, { 'Set-Cookie': cookie(v, 60 * 60 * 24 * 90) });
    }
    if (p === '/press/login' && req.method === 'POST') {
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      const b = await req.json().catch(() => ({})), name = String(b.name || '').trim().toLowerCase();
      const L = await mediaList(env), a = L.find(x => x.name.toLowerCase() === name);
      // slow down guessing: 8 tries per name per 15 minutes
      const tk = 'media:try:' + name, tries = +((env.DC && await env.DC.get(tk)) || 0);
      if (tries >= 8) return json({ ok: false, error: 'Too many tries. Wait 15 minutes.' }, 429);
      const ok = a && a.on !== false && a.hash && (await pwHash(String(b.password || ''), a.salt)) === a.hash;
      if (!ok) { if (env.DC) ctx.waitUntil(env.DC.put(tk, String(tries + 1), { expirationTtl: 900 })); return json({ ok: false, error: a && a.on === false ? 'This press pass is turned off.' : 'Wrong name or password.' }, 401); }
      a.last = Date.now(); ctx.waitUntil(mediaSave(env, L));
      const v = encodeURIComponent(await signV(env, btoa(JSON.stringify({ m: a.id, u: a.name }))));
      return json({ ok: true, name: a.name }, 200, { 'Set-Cookie': cookie(v, 60 * 60 * 24 * 90) });
    }
    if (p === '/auth/logout') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });

    // ---- Restricted Free Agency (offseason, run by RDPC). Each team puts one player in the pool; RDPC draws one a day at random;
    //      the other 11 teams blind-bid (whole $ + penalty shots as the tiebreaker, or pass); the original team can match the top bid
    //      (taking its $ and shots) or let him go. Only the RFA account (env.RFA, a press pass) sees bids before results post —
    //      the Commish sees what everyone sees. ----
    if (p === '/data/rfa') {
      const YR = String(+Y + 1), key = 'rfa:' + YR, s = (await session(req, env));
      const getJ = async (k, d) => { try { return JSON.parse((env.DC && await env.DC.get(k)) || 'null') || d; } catch (e) { return d; } };
      const R = await getJ(key, { phase: 'off', pool: {}, results: [], cur: null });
      const adminName = String(env.RFA || 'RDPC').toLowerCase();
      const admin = !!(s && s.m && (await mediaList(env)).some(x => x.id === s.m && x.on !== false && x.name.toLowerCase() === adminName));
      const me = s && s.f ? s.f : '', FIDS = ['0001', '0002', '0003', '0004', '0005', '0006', '0007', '0008', '0009', '0010', '0011', '0012'];
      const won = fid => (R.results || []).filter(x => x.winner === fid && x.salary).reduce((a, x) => a + x.salary, 0);
      // back-to-back rule (since 2022): last year's RFAs can't be put in the pool. Last year comes from the portal if it ran there, else the history file.
      let blocked = [];
      const prev = await getJ('rfa:' + (+YR - 1), null);
      if (prev && prev.pool && Object.keys(prev.pool).length) blocked = Object.values(prev.pool).map(x => String(x.pid));
      else { try { const hr = await env.ASSETS.fetch(new Request(u.origin + '/data/rfa-history.json')); const hj = hr.ok ? await hr.json() : null; const py = hj && (hj.years || []).find(x => +x.y === +YR - 1); if (py) blocked = py.items.map(i => String(i.id || '')).filter(Boolean); } catch (e) {} }
      const view = () => {
        const v = { ok: true, year: YR, blocked, phase: R.phase, deadline: R.deadline || 0, results: R.results || [], me, admin, nPool: Object.keys(R.pool || {}).length, done: (R.results || []).map(x => x.pid) };
        // the pool goes public once RDPC starts the draws; before that an owner sees only their own player
        v.pool = admin || R.phase === 'running' || R.phase === 'done' ? R.pool : (me && R.pool[me] ? { [me]: R.pool[me] } : {});
        if (R.cur) {
          const c = R.cur, pub = { pid: c.pid, fid: c.fid, day: c.day, stage: c.stage, opened: c.opened, closed: c.closed || 0, nBids: Object.keys(c.bids || {}).length };
          if (me && c.bids && c.bids[me]) pub.mine = c.bids[me];
          if (c.stage === 'match' && me === c.fid && c.top) pub.top = { amt: c.top.amt, shots: c.top.shots };   // the original team sees what it has to match, not who bid it
          if (admin) { pub.bids = c.bids || {}; pub.top = c.top || null; pub.decision = c.decision || ''; }
          v.cur = pub;
        }
        if (me) v.wonSalary = won(me);
        return v;
      };
      if (req.method === 'GET') return json(view());
      if (req.method !== 'POST' || !sameOrigin(req, u)) return json({ ok: false }, 405);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      const b = await req.json().catch(() => ({})), save = async () => { await env.DC.put(key, JSON.stringify(R)); return json(view()); };
      const roster = async () => { const ro = await cachedJSON(ctx, `${HOST}/${Y}/export?TYPE=rosters&L=${L}&JSON=1`, 30); const o = {}; arr(ro && ro.rosters && ro.rosters.franchise).forEach(f => arr(f.player).forEach(x => { o[x.id] = f.id; })); return o; };
      if (admin) {
        if (b.action === 'open') { R.phase = 'pool'; R.deadline = +b.deadline || 0; return save(); }
        if (b.action === 'deadline') { R.deadline = +b.deadline || 0; return save(); }
        if (b.action === 'assign') { if (!FIDS.includes(b.fid)) return json({ ok: false, error: 'Unknown team.' }, 400); if (blocked.includes(String(b.pid))) return json({ ok: false, error: 'He was an RFA last year. Back-to-back RFAs are not allowed.' }, 400); const own = await roster(); if (own[b.pid] !== b.fid) return json({ ok: false, error: 'He isn’t on that roster.' }, 400); R.pool[b.fid] = { pid: String(b.pid), ts: Date.now(), by: 'rdpc' }; return save(); }
        if (b.action === 'start') { if (R.phase !== 'pool') return json({ ok: false, error: 'Open the pool first.' }, 400); R.phase = 'running'; return save(); }
        if (b.action === 'draw') {
          if (R.phase !== 'running') return json({ ok: false, error: 'Start the draws first.' }, 400);
          if (R.cur && R.cur.stage !== 'done') return json({ ok: false, error: 'Finish today’s player first.' }, 400);
          const done = (R.results || []).map(x => x.fid), left = Object.keys(R.pool).filter(f => !done.includes(f));
          if (!left.length) { R.phase = 'done'; R.cur = null; return save(); }
          const f = left[crypto.getRandomValues(new Uint32Array(1))[0] % left.length];
          R.cur = { pid: R.pool[f].pid, fid: f, day: (R.results || []).length + 1, stage: 'bidding', opened: Date.now(), bids: {} };
          return save();
        }
        if (b.action === 'close') {
          const c = R.cur; if (!c || c.stage !== 'bidding') return json({ ok: false, error: 'No bidding is open.' }, 400);
          const bids = Object.keys(c.bids).map(f => Object.assign({ fid: f }, c.bids[f])).filter(x => !x.pass && x.amt > 0);
          bids.sort((a, b2) => b2.amt - a.amt || b2.shots - a.shots || a.ts - b2.ts);
          c.top = bids[0] ? { fid: bids[0].fid, amt: bids[0].amt, shots: bids[0].shots } : null;
          // exact tie on dollars AND shots: settled by a three-cup flip-cup relay at the draft (only matters if the original team lets him go)
          c.tied = bids.filter(x => bids[0] && x.amt === bids[0].amt && x.shots === bids[0].shots).map(x => x.fid); if (c.tied.length < 2) delete c.tied;
          c.stage = c.top ? 'match' : 'decided'; if (!c.top) c.decision = 'nobids'; c.closed = Date.now();
          return save();
        }
        if (b.action === 'decide') { const c = R.cur; if (!c || c.stage !== 'match') return json({ ok: false, error: 'Nothing to decide.' }, 400); if (!/^(match|decline)$/.test(b.decision)) return json({ ok: false }, 400); c.decision = b.decision; c.stage = 'decided'; c.decidedBy = 'rdpc'; return save(); }
        if (b.action === 'flip') { const x = (R.results || []).find(r => r.day === +b.day); if (!x || !x.flip || !x.flip.includes(b.fid)) return json({ ok: false, error: 'Pick one of the tied teams.' }, 400); x.winner = b.fid; x.flipWon = Date.now(); return save(); }
        if (b.action === 'reopen') { const c = R.cur; if (!c || c.stage === 'done') return json({ ok: false, error: 'Nothing to reopen.' }, 400); c.stage = 'bidding'; delete c.top; delete c.decision; c.closed = 0; return save(); }
        if (b.action === 'publish') {
          const c = R.cur; if (!c || c.stage !== 'decided') return json({ ok: false, error: 'Close bidding and get a match decision first.' }, 400);
          const keep = c.decision === 'match' || c.decision === 'nobids';
          const flip = !keep && c.tied && c.tied.length > 1 ? c.tied : null;
          (R.results = R.results || []).push({ day: c.day, pid: c.pid, fid: c.fid, bids: c.bids, top: c.top || null, decision: c.decision, winner: keep ? c.fid : flip ? '' : c.top.fid, flip: flip || undefined,
            salary: c.top ? c.top.amt : 0, shots: c.top ? c.top.shots : 0, ts: Date.now(), note: String(b.note || '').slice(0, 400) });
          c.stage = 'done';
          if ((R.results || []).length >= Object.keys(R.pool).length) R.phase = 'done';
          return save();
        }
        if (b.action === 'reset') { if (b.confirm !== 'RESET') return json({ ok: false, error: 'Type RESET to confirm.' }, 400); await env.DC.put(key, JSON.stringify({ phase: 'off', pool: {}, results: [], cur: null })); return json({ ok: true }); }
      }
      if (!me) return json({ ok: false, error: 'Sign in with your team account.' }, 401);
      if (b.action === 'submit') {
        if (R.phase !== 'pool') return json({ ok: false, error: 'The RFA pool isn’t open.' }, 400);
        if (R.deadline && Date.now() > R.deadline) return json({ ok: false, error: 'The deadline has passed. Talk to RDPC.' }, 400);
        if (blocked.includes(String(b.pid))) return json({ ok: false, error: 'He was an RFA last year. Pick someone else.' }, 400);
        const own = await roster(); if (own[b.pid] !== me) return json({ ok: false, error: 'He isn’t on your roster.' }, 400);
        R.pool[me] = { pid: String(b.pid), ts: Date.now(), by: 'owner' }; return save();
      }
      if (b.action === 'bid') {
        const c = R.cur; if (!c || c.stage !== 'bidding') return json({ ok: false, error: 'Bidding is closed.' }, 400);
        if (c.fid === me) return json({ ok: false, error: 'He’s your player. Sit tight.' }, 400);
        if (b.pass) { c.bids[me] = { pass: true, ts: Date.now() }; return save(); }
        const amt = Math.floor(+b.amt), shots = Math.max(0, Math.min(99, Math.floor(+b.shots || 0)));
        if (!(amt >= 1)) return json({ ok: false, error: 'Bids start at $1.' }, 400);
        const cap = 230 - won(me); if (amt > cap) return json({ ok: false, error: 'That’s more than your auction budget allows ($' + cap + ' max).' }, 400);
        c.bids[me] = { amt, shots, ts: Date.now() }; return save();
      }
      if (b.action === 'match') {
        const c = R.cur; if (!c || c.stage !== 'match' || c.fid !== me) return json({ ok: false, error: 'Nothing to decide.' }, 400);
        if (!/^(match|decline)$/.test(b.decision)) return json({ ok: false }, 400);
        c.decision = b.decision; c.stage = 'decided'; c.decidedBy = me; return save();
      }
      return json({ ok: false, error: admin ? 'Unknown action.' : 'Not allowed.' }, admin ? 400 : 403);
    }
    // ---- Pro Bowl (NFL Week 18): each division fields one 10-man lineup from its four teams' rosters.
    //      Shared board: owners fill open slots with their own players; every team must end up with at least one player in.
    //      Players lock at their own Week 18 kickoff. Commish can open the board early and change any slot. ----
    if (p === '/data/picks') {
      const s = await session(req, env), boss = isCommish(s, env), now = Date.now();
      const S = await pickState(env, ctx, now);
      if (req.method === 'GET') return json({ ...S.pub, me: s ? s.f || '' : '', commish: boss, now });
      if (req.method !== 'POST' || !sameOrigin(req, u)) return json({ ok: false, error: 'Not allowed.' }, 403);
      if (!s || !s.f) return json({ ok: false, error: 'Sign in to make your pick.' }, 403);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      const b = await req.json().catch(() => ({})), rd = b.round === 'sf' ? 'sf' : 'r1', st = S.st;
      const done = async () => { await env.DC.put(S.K, JSON.stringify(st)); return json({ ok: true, ...(await pickState(env, ctx, Date.now())).pub, me: s.f, commish: boss, now: Date.now() }); };
      if (b.undo || b.start != null || b.relock) {
        if (!boss) return json({ ok: false, error: 'Commissioner only.' }, 403);
        if (b.undo) { const i = st.log.map(x => x.rd).lastIndexOf(rd); if (i > -1) st.log.splice(i, 1); }
        if (b.start && rd === 'sf' && !st.r1win && !(st.field && await pkPlayoffWeek(ctx, PK.r1, st.field).catch(() => null))) return json({ ok: false, error: 'Round 1 isn\u2019t final yet.' }, 400);
        if (b.start != null) { if (b.start) st.start[rd] = now; else delete st.start[rd]; }
        if (b.relock) { if (rd === 'sf') delete st.r1win; else delete st.field; }
        return done();
      }
      const R = S.pub[rd];
      if (!R || !R.on) return json({ ok: false, error: 'Nobody is on the clock right now.' }, 400);
      if (R.on !== s.f && !boss) return json({ ok: false, error: 'It isn’t your pick.' }, 403);
      if (!R.avail.includes(b.pick)) return json({ ok: false, error: 'That team isn’t available.' }, 400);
      st.log.push({ rd, by: R.on, pick: String(b.pick), at: now, who: s.f });
      return done();
    }
    // ---- Dubcey Bowl picks: every owner (and press pass) calls the title game, with an optional line of trash talk.
    //      Closes at Week 17's first kickoff (Thursday 8:15 p.m. ET). KV bowl:<year> = { votes: { id: { pick, say, at, n } } } ----
    if (p === '/data/bowl') {
      const s = await session(req, env), kb = 'bowl:' + Y, closes = pkOpen(17) + (2 * 24 + 11.25) * 3600e3;
      const press = isMedia(s) ? (await mediaList(env)).find(x => x.id === s.m && x.on !== false) : null, me = press ? 'm:' + press.id : s && s.f ? s.f : '';
      let R = { votes: {} }; try { R = JSON.parse((env.DC && await env.DC.get(kb)) || 'null') || R; } catch (e) {}
      const view = () => ({ ok: true, closes, me: press ? 'media' : me, votes: Object.keys(R.votes).map(k => ({ f: k.startsWith('m:') ? 'media' : k, n: R.votes[k].n || '', pick: R.votes[k].pick, say: R.votes[k].say || '', at: R.votes[k].at, mine: k === me })).sort((a, b) => a.at - b.at) });
      if (req.method === 'GET') return json(view());
      if (req.method !== 'POST' || !sameOrigin(req, u)) return json({ ok: false, error: 'Not allowed.' }, 403);
      if (!me) return json({ ok: false, error: 'Sign in to make your pick.' }, 401);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      if (Date.now() >= closes) return json({ ok: false, error: 'Picks closed at kickoff.' }, 400);
      const b = await req.json().catch(() => ({})), S = await pickState(env, ctx, Date.now()), G = (S.pub.sf && S.pub.sf.games) || [];
      const W = G.length === 2 ? await pkPlayoffWeek(ctx, PK.sf, [].concat(...G)).catch(() => null) : null;
      if (!W) return json({ ok: false, error: 'The matchup isn\u2019t set yet.' }, 400);
      const fin = G.map(([a, c]) => W[a].s > W[c].s || (W[a].s === W[c].s && W[a].bench >= W[c].bench) ? a : c);
      if (!fin.includes(b.pick)) return json({ ok: false, error: 'Pick one of the two teams in the game.' }, 400);
      R.votes[me] = { pick: b.pick, say: String(b.say || '').replace(/\s+/g, ' ').trim().slice(0, 120), at: Date.now(), ...(press ? { n: press.name } : {}) };
      await env.DC.put(kb, JSON.stringify(R)); return json(view());
    }
    if (p === '/data/probowl') {
      const PB = { slots: ['QB1', 'QB2', 'RB1', 'RB2', 'WR1', 'WR2', 'WR3', 'TE1', 'FX1', 'FX2'], wk: 18,
        divs: { malort: ['0009', '0012', '0011', '0010'], rumple: ['0002', '0004', '0003', '0001'], soup: ['0005', '0008', '0006', '0007'] },
        // board opens the Tuesday after the Week 17 championship (Week 1 opened Tue Sep 8, 9 a.m. ET)
        opens: Date.parse('2026-09-08T09:00:00-04:00') + 17 * 7 * 864e5 };
      const key = 'pb:' + Y, getJ = async (k, d) => { try { return JSON.parse((env.DC && await env.DC.get(k)) || 'null') || d; } catch (e) { return d; } };
      const B = await getJ(key, { open: false, div: {} });
      Object.keys(PB.divs).forEach(d => { B.div[d] = B.div[d] || {}; });
      const s = (await session(req, env)), boss = isCommish(s, env), isOpen = () => B.open || Date.now() >= PB.opens;
      if (req.method === 'GET') return json({ ok: true, open: isOpen(), opens: PB.opens, forced: !!B.open, div: B.div, me: s && s.f ? s.f : '', commish: boss, slots: PB.slots, divs: PB.divs, wk: PB.wk });
      if (req.method !== 'POST' || !sameOrigin(req, u)) return json({ ok: false }, 405);
      if (!s || !s.f) return json({ ok: false, error: 'Sign in with an owner account first.' }, 401);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      const b = await req.json().catch(() => ({}));
      if (b.action === 'open') { if (!boss) return json({ ok: false, error: 'Commissioner only.' }, 403); B.open = !!b.open; await env.DC.put(key, JSON.stringify(B)); return json({ ok: true, open: isOpen(), forced: !!B.open }); }
      if (!isOpen() && !boss) return json({ ok: false, error: 'The Pro Bowl board opens after the Week 17 championship.' }, 400);
      const slot = String(b.slot || ''), pid = String(b.pid || '').replace(/\D/g, '');
      if (!PB.slots.includes(slot)) return json({ ok: false, error: 'Unknown slot.' }, 400);
      // who owns what, what position everyone plays, and when each NFL team kicks off in Week 18
      const [ro, sch] = await Promise.all([
        cachedJSON(ctx, `${HOST}/${Y}/export?TYPE=rosters&L=${L}&JSON=1`, 30),
        cachedJSON(ctx, `${API}/${Y}/export?TYPE=nflSchedule&W=${PB.wk}&JSON=1`, 300).catch(() => null)
      ]);
      const owner = {}; arr(ro && ro.rosters && ro.rosters.franchise).forEach(f => arr(f.player).forEach(x => { owner[x.id] = f.id; }));
      const kick = {}; arr(sch && sch.nflSchedule && sch.nflSchedule.matchup).forEach(m => arr(m.team).forEach(t => { kick[t.id] = +m.kickoff * 1000; }));
      const pinfo = async id => { const j = await cachedJSON(ctx, `${HOST}/${Y}/export?TYPE=players&L=${L}&PLAYERS=${id}&JSON=1`, 86400).catch(() => null); const x = arr(j && j.players && j.players.player)[0]; return x ? { pos: x.position, team: x.team } : null; };
      const locked = async id => { if (!id) return false; const i = await pinfo(id); const k = i && kick[i.team]; return !!(k && Date.now() >= k); };
      let dk = String(b.div || ''); if (!boss) dk = Object.keys(PB.divs).find(d => PB.divs[d].includes(s.f)) || '';
      if (!PB.divs[dk]) return json({ ok: false, error: 'Unknown division.' }, 400);
      const board = B.div[dk], cur = board[slot];
      if (cur && cur.pid) {
        if (!boss && cur.fid !== s.f) return json({ ok: false, error: 'That spot belongs to another team’s player.' }, 403);
        if (!boss && await locked(cur.pid)) return json({ ok: false, error: 'That player’s game has started. He’s locked in.' }, 400);
      }
      if (b.action === 'clear') { delete board[slot]; await env.DC.put(key, JSON.stringify(B)); return json({ ok: true, div: B.div }); }
      if (b.action !== 'set' || !pid) return json({ ok: false, error: 'Unknown action.' }, 400);
      const fid = owner[pid];
      if (!fid || !PB.divs[dk].includes(fid)) return json({ ok: false, error: 'That player isn’t on a roster in this division.' }, 400);
      if (!boss && fid !== s.f) return json({ ok: false, error: 'You can only add players from your own roster.' }, 403);
      const info = await pinfo(pid), pos = info && info.pos, need = slot.slice(0, 2);
      const fits = need === 'FX' ? /^(RB|WR|TE)$/.test(pos) : pos === need;
      if (!fits) return json({ ok: false, error: 'He doesn’t fit that spot (' + (pos || '?') + ').' }, 400);
      if (Object.keys(PB.divs).some(d => Object.keys(B.div[d]).some(k => B.div[d][k] && B.div[d][k].pid === pid && !(d === dk && k === slot)))) return json({ ok: false, error: 'He’s already on the roster.' }, 400);
      if (!boss && await locked(pid)) return json({ ok: false, error: 'His game has started. Too late to add him.' }, 400);
      // every team gets at least one player: never let the last open spots go to a team that's already in
      const next = Object.assign({}, board, { [slot]: { pid, fid } }), filled = PB.slots.filter(k => next[k] && next[k].pid);
      const inTeams = new Set(filled.map(k => next[k].fid)), missing = PB.divs[dk].filter(f => !inTeams.has(f)).length, openN = PB.slots.length - filled.length;
      if (!boss && openN < missing) return json({ ok: false, error: 'The last open spot' + (missing > 1 ? 's are' : ' is') + ' saved for ' + (missing > 1 ? 'teams' : 'a team') + ' with no one on the roster yet.' }, 400);
      board[slot] = { pid, fid, ts: Date.now() };
      await env.DC.put(key, JSON.stringify(B));
      return json({ ok: true, div: B.div });
    }
    // ---- Helmet Lab: owners design helmets, add them as ALTERNATES (never replace or delete the main one),
    //      pick which helmet the site shows, and keep saved designs in a locker. Commish can act for any team. ----
    if (p === '/data/helmet-lab') {
      const s = (await session(req, env)), fid = String(u.searchParams.get('f') || '').replace(/\D/g, '').slice(0, 4);
      if (!s || !s.f) return json({ ok: false, error: 'Sign in with an owner account first.' }, 401);
      if (!fid || (fid !== s.f && !isCommish(s, env))) return json({ ok: false, error: 'You can only change your own team.' }, 403);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      const getJ = async (k, d) => { try { return JSON.parse((await env.DC.get(k)) || 'null') || d; } catch (e) { return d; } };
      const teams = await getJ('c:teams', {}), t = teams[fid] = teams[fid] || {}, lk = 'hl:' + fid;
      if (req.method === 'GET') return json({ ok: true, alts: t.alts || [], use: t.use || '', designs: await getJ(lk, []) });
      if (req.method !== 'POST' || !sameOrigin(req, u)) return json({ ok: false }, 405);
      const b = await req.json().catch(() => ({}));
      if (b.action === 'alt') {
        const m = /^data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.img || ''));
        if (!m) return json({ ok: false, error: 'Bad image.' }, 400);
        const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
        if (bin.byteLength > 1.5e6) return json({ ok: false, error: 'Image too big.' }, 400);
        t.alts = t.alts || [];
        if (t.alts.length >= 12) return json({ ok: false, error: 'That team already has 12 alternates. Ask the Commish to clear some out.' }, 400);
        const used = t.alts.map(a => a.k); let n = 1; while (used.includes(fid + '_' + n)) n++;
        const k = fid + '_' + n, v = Date.now();
        await env.DC.put('img:' + k, bin, { metadata: { type: 'image/' + m[1] } });
        t.alts.push({ k, url: '/content/img/' + k + '?v=' + v, by: s.f, lab: 1, name: String(b.name || '').slice(0, 40) });
        if (b.use) t.use = k;
        await env.DC.put('c:teams', JSON.stringify(teams));
        return json({ ok: true, k, url: '/content/img/' + k + '?v=' + v, alts: t.alts, use: t.use || '' });
      }
      if (b.action === 'use') {
        const want = String(b.use || '');
        if (want && want !== 'main' && !(t.alts || []).some(a => a.k === want)) return json({ ok: false, error: 'Unknown helmet.' }, 400);
        if (want) t.use = want; else delete t.use;
        await env.DC.put('c:teams', JSON.stringify(teams));
        return json({ ok: true, use: t.use || '' });
      }
      if (b.action === 'save' || b.action === 'del') {
        let L = await getJ(lk, []);
        if (b.action === 'del') L = L.filter(x => x.id !== b.id);
        else {
          const snap = b.snap && typeof b.snap === 'object' ? b.snap : null; if (!snap) return json({ ok: false, error: 'Nothing to save.' }, 400);
          const it = { id: String(b.id || Date.now()), name: String(b.name || 'Untitled').slice(0, 40), ts: Date.now(), snap };
          L = [it].concat(L.filter(x => x.id !== it.id)).slice(0, 12);
        }
        const out = JSON.stringify(L); if (out.length > 8e6) return json({ ok: false, error: 'Locker is full. Delete a design or use a smaller logo.' }, 400);
        await env.DC.put(lk, out);
        return json({ ok: true, designs: L });
      }
      return json({ ok: false, error: 'Unknown action.' }, 400);
    }
    // ---- suggestion box: any signed-in owner files bugs/ideas; commish sets status ----
    if (p === '/data/feedback') {
      const s = (await session(req, env)), clip = (x, n) => String(x == null ? '' : x).replace(/\s+$/,'').slice(0, n);
      const list = async () => { try { return JSON.parse((env.DC && await env.DC.get('fb')) || '[]'); } catch (e) { return []; } };
      if (req.method === 'GET') return json({ items: await list(), me: s ? s.f : '', commish: isCommish(s, env) });
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      if (!s) return json({ ok: false, error: 'Sign in first.' }, 401);
      if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
      const b = await req.json().catch(() => ({})), items = await list();
      if (req.method === 'POST') {
        const title = clip(b.title, 120).trim(); if (!title) return json({ ok: false, error: 'Add a short title.' }, 400);
        const recent = items.filter(x => x.f === s.f && Date.now() - x.at < 60000).length; if (recent >= 3) return json({ ok: false, error: 'Slow down a little.' }, 429);
        items.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: b.type === 'bug' ? 'bug' : 'idea', title, body: clip(b.body, 2000), page: clip(b.page, 40), ua: clip(req.headers.get('User-Agent'), 160), f: s.f, at: Date.now(), status: 'new', note: '', votes: [s.f] });
        await env.DC.put('fb', JSON.stringify(items.slice(0, 400)));
        return json({ ok: true });
      }
      if (req.method === 'PATCH') {
        const it = items.find(x => x.id === b.id); if (!it) return json({ ok: false, error: 'Not found.' }, 404);
        if (b.vote) { it.votes = it.votes || []; const i = it.votes.indexOf(s.f); if (i > -1) it.votes.splice(i, 1); else it.votes.push(s.f); }
        else if (isCommish(s, env)) { if (b.status && /^(new|planned|doing|done|wont)$/.test(b.status)) it.status = b.status; if (b.note != null) it.note = clip(b.note, 500); if (b.remove) items.splice(items.indexOf(it), 1); }
        else return json({ ok: false, error: 'Commissioner only.' }, 403);
        await env.DC.put('fb', JSON.stringify(items));
        return json({ ok: true });
      }
    }
    // ---- site content edited by the commissioner (Dispatch, team names, calendar, by-laws, helmets) ----
    if (p.startsWith('/content/')) {
      const key = p.slice(9);
      if (key.startsWith('img/')) {
        const id = key.slice(4).replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
        if (!id) return json({ error: 'bad id' }, 400);
        if (req.method === 'PUT') {
          const s = (await session(req, env));
          // team helmets (numeric ids) stay commissioner-only; press photos and player graphics (s…/p…) also allow media
          const mayImg = isCommish(s, env) || (isMedia(s) && /^[sp]/i.test(id) && (await mediaList(env)).some(x => x.id === s.m && x.on !== false));
          if (!mayImg || !sameOrigin(req, u)) return json({ ok: false, error: 'Not allowed.' }, 403);
          if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
          const buf = await req.arrayBuffer(); if (buf.byteLength > 2e6) return json({ ok: false, error: 'Image too big.' }, 400);
          await env.DC.put('img:' + id, buf, { metadata: { type: req.headers.get('Content-Type') || 'image/webp' } });
          return json({ ok: true, v: Date.now() });
        }
        const o = env.DC && await env.DC.getWithMetadata('img:' + id, 'arrayBuffer');
        if (!o || !o.value) return new Response('', { status: 404 });
        return new Response(o.value, { headers: { 'Content-Type': (o.metadata && o.metadata.type) || 'image/webp', 'Cache-Control': 'public, max-age=300' } });
      }
      if (!CONTENT[key]) return json({ error: 'unknown' }, 404);
      if (req.method === 'PUT') {
        const s = (await session(req, env));
        let may = key === 'clerk' ? isClerk(s, env) : isCommish(s, env);
        if (!may && MEDIA_OK[key] && isMedia(s)) may = (await mediaList(env)).some(x => x.id === s.m && x.on !== false);
        if (!may || !sameOrigin(req, u)) return json({ ok: false, error: key === 'clerk' ? 'Clerk only.' : 'Not allowed.' }, 403);
        if (!env.DC) return json({ ok: false, error: 'Storage not set up yet.' }, 500);
        const t = await req.text(); try { JSON.parse(t); } catch (e) { return json({ ok: false, error: 'Bad data.' }, 400); }
        await env.DC.put('c:' + key, t);
        return json({ ok: true });
      }
      let v = env.DC && await env.DC.get('c:' + key);
      // the books are for signed-in members; everyone else only gets next year's traded auction dollars and who took each low score
      if (key === 'finance' && v) { const s = await session(req, env); if (!(s && (s.f || isMedia(s)))) { try { const f = JSON.parse(v); v = JSON.stringify({ future: f.future || [], penalties: (f.penalties || []).map(p => ({ week: p.week, name: p.name || '', fid: p.fid || '' })) }); } catch (e) { v = 'null'; } } }
      return new Response(v || 'null', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    // ---- Commish health check: is every feed answering, and is the saved MFL login still good? ----
    if (p === '/data/health') {
      const s = await session(req, env); if (!isCommish(s, env)) return json({ error: 'Commissioner only.' }, 403);
      const svc = env.DC && await env.DC.get('svc'), svcAt = env.DC && await env.DC.get('svcAt'), H = svc ? { ...UA, Cookie: 'MFL_USER_ID=' + svc } : UA;
      const get = async (url, h = UA) => { const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); };
      const ex = async (type, extra = '', host = HOST, lg = true, h = UA) => { const t = await get(`${host}/${Y}/export?TYPE=${type}${lg ? '&L=' + L : ''}&JSON=1${extra}`, h); if (/^\s*\{[^{]*"error"/.test(t)) throw new Error((/"\$t"\s*:\s*"([^"]+)"/.exec(t) || [])[1] || 'MFL returned an error'); return JSON.parse(t); };
      const chk = async (name, fn) => { const a = Date.now(); try { return { name, ok: true, ms: Date.now() - a, note: String(await fn() || '') }; } catch (e) { return { name, ok: false, ms: Date.now() - a, note: String(e && e.message || e).slice(0, 180) }; } };
      const items = await Promise.all([
        chk('Saved MFL login', async () => { if (!svc) throw new Error('None saved. Sign in on the site as commissioner.'); const j = await ex('myleagues', '&YEAR=' + Y, API, false, H); const lg = arr(j.leagues && j.leagues.league).find(x => String(x.league_id) === L); if (!lg) throw new Error('Expired. Sign out and back in on the site.'); return 'Good. Franchise ' + lg.franchise_id; }),
        chk('League settings', async () => { const lg = (await ex('league')).league || {}; return arr(lg.franchises && lg.franchises.franchise).length + ' teams'; }),
        chk('Live scoring', async () => 'Week ' + (((await ex('liveScoring')).liveScoring || {}).week || '?')),
        chk('Standings', async () => arr(((await ex('leagueStandings')).leagueStandings || {}).franchise).length + ' teams'),
        chk('Transactions', async () => arr(((await ex('transactions')).transactions || {}).transaction).length + ' moves'),
        chk('Injuries', async () => arr(((await ex('injuries', '', API, false)).injuries || {}).injury).length + ' players listed'),
        chk('NFL schedule', async () => arr(((await ex('nflSchedule', '', API, false)).nflSchedule || {}).matchup).length + ' games this week'),
        chk('ESPN box scores', async () => { const j = JSON.parse(await get(`${ESPN}/scoreboard?dates=${Y}&seasontype=2`)); return (j.events || []).length + ' games, week ' + ((j.week || {}).number || '?'); }),
        chk('Player news (uses saved login)', async () => { const r = await fetch(`${HOST}/${Y}/news_articles?L=${L}&DAYS=3`, { headers: H, signal: AbortSignal.timeout(8000) }); const h = await r.text(); const n = newsRows(h).length; if (!n) throw new Error(newsWhy(h, r.status)); return n + ' stories'; }),
        chk('Processed waivers (uses saved login)', async () => { const d = await waivers(env, null, '', ''); if (d.error) throw new Error(d.error); if (!d.runs.length && !d.rows.length) throw new Error('No waiver runs on the page. The login may have expired.'); return d.rows.length + ' claims, ' + d.runs.length + ' runs'; }),
        chk('Site storage', async () => { if (!env.DC) throw new Error('Storage not connected.'); return (await env.DC.list({ limit: 200 })).keys.length + ' saved items'; })
      ]);
      return json({ at: Date.now(), svcAt: svcAt ? +svcAt : 0, ver: VER, items });
    }
    if (p === '/data/mfl') {
      const kind = u.searchParams.get('k'), id = (u.searchParams.get('P') || '').replace(/\D/g, '');
      if (!MFLP[kind] || !id) return new Response('', { status: 400 });
      try { return new Response(await mflPage(env, ctx, (await session(req, env)), kind, id), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
      catch (e) { return new Response('', { status: 502 }); }
    }
    if (p === '/data/espn') {
      const wk = (u.searchParams.get('W') || '').replace(/\D/g, '');
      if (!wk) return json({});
      try { return json(await espnWeek(ctx, wk, u.searchParams.get('raw') === '1')); } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    // MFL "Complete Free Agent Listing": % added / % owned / projection for every free agent (MFL's export API only lists the top-owned)
    if (p === '/data/fa') {
      const key = new Request('https://fa.dubcey/' + Y), hit = await caches.default.match(key);
      if (hit) return new Response(hit.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
      try {
        const tok = env.DC && await env.DC.get('svc'), H = tok ? { ...UA, Cookie: 'MFL_USER_ID=' + tok } : UA;
        const get = async path => { const r = await fetch(`${HOST}/${Y}/${path}`, { headers: H }); return r.ok ? r.text() : ''; };
        // find the report link by its menu label, so a changed option code doesn't break it
        const home = await get(`home/${L}`), norm = h => h.replace(/&amp;/g, '&').replace(/^https?:\/\/[^/]+\/\d{4}\//, '').replace(/^\/\d{4}\//, '');
        // every menu link that mentions free agents, best match first, then MFL's usual report codes as a fallback
        const links = [...home.matchAll(/href="([^"]+)"[^>]*>([^<]*free\s*agent[^<]*)</gi)].sort((x, y) => (/complete/i.test(y[2]) ? 1 : 0) - (/complete/i.test(x[2]) ? 1 : 0)).map(x => norm(x[1]));
        links.unshift('reports?L=' + L + '&R=FULLFA&PROJSRC=mfl&SORT=own&PAGE=ALL');
        let t = '';
        for (const path of links.slice(0, 8)) {
          const html = await get(path);
          t = (html.match(/<table[\s\S]*?<\/table>/gi) || []).find(x => /OWN\s*(PCT|%)|%\s*OWN/i.test(x)) || '';
          if (t) break;
        }
        if (!t) throw new Error('report not found; tried ' + links.slice(0, 8).join(' , '));
        const clean = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        const hrow = (t.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []).find(x => /OWN/i.test(x)) || '';
        const head = (hrow.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) || []).map(x => clean(x).toUpperCase());
        const ix = re => head.findIndex(h => re.test(h));
        const cA = ix(/ADD/), cO = ix(/OWN/), cP = ix(/PROJ/), cS = ix(/SALARY/), out = {};
        (t.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []).slice(1).forEach(row => {
          const id = (/[?&;]P=(\d+)/.exec(row) || [])[1]; if (!id) return;
          const td = (row.match(/<td[\s\S]*?<\/td>/gi) || []).map(clean), n = i => i > -1 && td[i] != null && td[i] !== '' ? +String(td[i]).replace(/[^0-9.\-]/g, '') : null;
          out[id] = [n(cO), n(cA), n(cP), n(cS)];
        });
        if (!Object.keys(out).length) throw new Error('no rows parsed');
        const body = JSON.stringify(out);
        ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=1800' } })));
        return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
      } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    // league-wide MFL player news (last 3 days): [{id, head, body, src, ago}]
    if (p === '/data/news') {
      const key = new Request('https://news.dubcey/' + Y), hit = u.searchParams.get('raw') ? null : await caches.default.match(key);
      if (hit) return new Response(hit.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
      try {
        const tok = env.DC && await env.DC.get('svc');
        const r = await mflGet(`${HOST}/${Y}/news_articles?L=${L}&DAYS=3`, tok ? { ...UA, Cookie: 'MFL_USER_ID=' + tok } : UA);
        const html = r.ok ? await r.text() : '';
        // commissioner-only: show what MFL actually sent (scripts/styles stripped) so a changed page can be diagnosed
        if (u.searchParams.get('raw')) { const s = await session(req, env); if (!isCommish(s, env)) return json({ error: 'Commissioner only.' }, 403); return new Response('HTTP ' + r.status + ' · ' + html.length + ' chars · ' + newsRows(html).length + ' rows parsed\n\n' + html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/\n\s*\n+/g, '\n').slice(0, 12000), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }); }
        const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
        const out = [];
        newsRows(html).forEach(row => {
          const id = newsPid(row); if (!id) return;
          const td = (row.match(/<td[\s\S]*?<\/td>/gi) || []).length ? row.match(/<td[\s\S]*?<\/td>/gi) : (row.match(/<(?:h\d|p|span|div|a)[^>]*>[\s\S]*?<\/(?:h\d|p|span|div|a)>/gi) || [row]);
          const hd = td.find(x => /class="headline"/i.test(x)) || td[0] || '', ts = td.find(x => /class="timestamp"/i.test(x)) || td[td.length - 1] || '';
          const body = td.filter(x => x !== hd && x !== ts).map(clean).join(' ');
          const src = (/^\(([^)]+)\)/.exec(body) || [])[1] || '';
          out.push({ id, head: clean(hd), body: body.replace(/^\([^)]+\)\s*/, '').replace(new RegExp('\\s*' + src + '\\s*$'), ''), src, ago: clean(ts) });
        });
        const bodyJ = JSON.stringify(out.slice(0, 400));
        if (out.length) ctx.waitUntil(caches.default.put(key, new Response(bodyJ, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900' } })));
        return new Response(bodyJ, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
      } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    if (p === '/data/nflgames') {
      const wk = (u.searchParams.get('W') || '').replace(/\D/g, '');
      try {
        const sb = await cachedJSON(ctx, `${ESPN}/scoreboard?dates=${Y}&seasontype=2${wk ? '&week=' + wk : ''}`, 20);
        const OFF = { passing: 1, rushing: 1, receiving: 1 };
        const games = await Promise.all((sb.events || []).map(async ev => {
          const c = (ev.competitions || [])[0] || {}, st = (c.status && c.status.type) || {};
          const side = x => x ? { ab: x.team && x.team.abbreviation, name: x.team && x.team.shortDisplayName, logo: x.team && x.team.logo, score: x.score, rec: ((x.records || [])[0] || {}).summary || '' } : {};
          const T = c.competitors || [], g = { id: ev.id, kick: Date.parse(ev.date) || 0, state: st.state, detail: st.shortDetail || st.detail || '', away: side(T.find(x => x.homeAway === 'away')), home: side(T.find(x => x.homeAway === 'home')), box: {} };
          const od = (c.odds || [])[0];
          if (od) { // ESPN moved moneylines from awayTeamOdds/homeTeamOdds into od.moneyline.{away,home}.{close,open}.odds — read both shapes
            const pick = (...v) => { for (const x of v) if (x != null && x !== '' && x !== 'OFF') return x; return null; };
            const mlv = (t, side) => { const m = od.moneyline && od.moneyline[side]; return pick(t && t.moneyLine, t && t.moneyline && t.moneyline.close && t.moneyline.close.odds, m && m.close && m.close.odds, m && m.open && m.open.odds, m && m.current && m.current.odds); };
            g.odds = { line: od.details || '', ou: od.overUnder != null ? od.overUnder : '', mlA: mlv(od.awayTeamOdds, 'away'), mlH: mlv(od.homeTeamOdds, 'home'), by: (od.provider && od.provider.name) || '' }; }
          const tv = []; (c.broadcasts || []).forEach(b => (b.names || []).forEach(n => tv.indexOf(n) < 0 && tv.push(n))); (c.geoBroadcasts || []).forEach(b => { const n = b.media && b.media.shortName; if (n && tv.indexOf(n) < 0) tv.push(n); });
          g.tv = tv.slice(0, 3).join(' / ');
          // scoreboard often ships spread/total without moneylines — fill them from the game summary's pickcenter
          const noML = g.odds && g.odds.mlA == null && g.odds.mlH == null;
          if (st.state === 'pre') {
            if (noML) { try { const s0 = await cachedJSON(ctx, `${ESPN}/summary?event=${ev.id}`, 900); const pc = ((s0.pickcenter || [])[0]) || ((s0.odds || [])[0]); if (pc) { const m = pc.moneyline || {}; const pk = (...v) => { for (const x of v) if (x != null && x !== '' && x !== 'OFF') return x; return null; };
              g.odds.mlA = pk(pc.awayTeamOdds && pc.awayTeamOdds.moneyLine, m.away && m.away.close && m.away.close.odds, m.away && m.away.open && m.away.open.odds);
              g.odds.mlH = pk(pc.homeTeamOdds && pc.homeTeamOdds.moneyLine, m.home && m.home.close && m.home.close.odds, m.home && m.home.open && m.home.open.odds); } } catch (e) {} }
            return g;
          }
          let s; try { s = await cachedJSON(ctx, `${ESPN}/summary?event=${ev.id}`, st.completed ? 86400 : 20); } catch (e) { return g; }
          ((s.boxscore && s.boxscore.players) || []).forEach(tm => {
            const ab = tm.team && tm.team.abbreviation, o = g.box[ab] = {};
            (tm.statistics || []).forEach(cat => { if (!OFF[cat.name]) return; o[cat.name] = { labels: cat.labels || [], rows: (cat.athletes || []).map(a => [a.athlete && a.athlete.displayName, a.athlete && a.athlete.id].concat(a.stats || [])) }; });
          });
          return g;
        }));
        return json({ week: (sb.week && sb.week.number) || +wk || 0, games: games.sort((a, b) => a.kick - b.kick) });
      } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    if (p === '/data/season-cards') {
      // ?refresh=1 rebuilds now (commissioner only); otherwise serve the copy the cron last saved
      let t = env.DC && await env.DC.get('cards:' + Y);
      const force = u.searchParams.get('refresh') === '1' && isCommish(await session(req, env), env);
      if (!t || force) { try { t = JSON.stringify(await buildSeasonCards(env)); } catch (e) { if (!t) return json({ error: String(e.message || e) }, 502); } }
      return new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': force ? 'no-store' : 'public, max-age=300' } });
    }
    if (p === '/data/stats') {
      const wk = (u.searchParams.get('W') || '').replace(/\D/g, ''), ids = (u.searchParams.get('P') || '').split(',').filter(x => /^\d+$/.test(x));
      if (!wk || !ids.length) return json({});
      return json(await stats(env, ctx, wk, ids, u.searchParams.get('live') === '1', (await session(req, env))));
    }
    if (p === '/data/waivers') {
      const key = new Request(u.origin + '/data/waivers-v2?run=' + (u.searchParams.get('run') || ''));
      let res = await caches.default.match(key);
      if (!res) { const d = await waivers(env, (await session(req, env)), u.searchParams.get('run') || '', u.searchParams.get('fk') || ''); res = json(d, d.error ? 401 : 200, d.error ? {} : { 'Cache-Control': 'public, max-age=600' }); if (!d.error) ctx.waitUntil(caches.default.put(key, res.clone())); }
      return res;
    }

    // ---- read league data ----
    if (p.startsWith('/api/')) {
      const type = p.slice(5), s = (await session(req, env));
      if (!PUB[type] && !PRIV[type]) return json({ error: 'unknown' }, 404);
      if (PRIV[type] && (!s || !s.t)) return json({ error: 'sign in' }, 401);
      const q = new URLSearchParams(u.search);
      // ME=1 on transactions: fetch with the owner's login so their own pending blind-bid requests are included
      const asMe = type === 'transactions' && q.get('ME') === '1' && !!s;
      // fresh=1 (signed-in owners, roster-type data only): skip the cache, e.g. right after an add/drop
      const fresh = q.get('fresh') === '1' && !!(s && s.t) && !!ROSTERISH[type];
      ['TYPE', 'L', 'JSON', 'APIKEY', 'ME', 'fresh'].forEach(k => q.delete(k));
      const extra = q.toString();
      // NFL-wide data lives on MFL's API host and must not carry the league id
      const NFLWIDE = { injuries:1, nflSchedule:1, nflByeWeeks:1, playerProfile:1, allRules:1, topAdds:1, topDrops:1, topStarters:1, topOwns:1 };
      const scoped = q.get('LG') === '1' && /^top(Owns|Adds|Drops)$/.test(type); q.delete('LG'); const extra2 = q.toString();
      const target = scoped ? `${HOST}/${Y}/export?TYPE=${type}&L=${L}&JSON=1${extra2 ? '&' + extra2 : ''}` : NFLWIDE[type] ? `${API}/${Y}/export?TYPE=${type}&JSON=1${extra ? '&' + extra : ''}` : `${HOST}/${Y}/export?TYPE=${type}&L=${L}&JSON=1${extra ? '&' + extra : ''}`;
      if (PRIV[type] || asMe) {
        const r = await mflGet(target, { ...UA, Cookie: 'MFL_USER_ID=' + s.t }).catch(() => null);
        if (!r) return json({ error: 'MFL did not answer' }, 504);
        return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
      }
      // a fresh copy for PUB[type] seconds, plus a "last good" copy kept for a week to fall back on when MFL is slow or down
      // finished weeks never change: keep their scores and results for a day instead of a minute
      let ttl = PUB[type];
      if (type === 'playerScores' || type === 'weeklyResults') { const wq = +q.get('W'), cur = Math.floor((Date.now() - Date.UTC(+Y, 8, 8, 12)) / 6048e5) + 1; if (wq && wq < cur - 1) ttl = 86400; }
      const cache = caches.default, key = new Request(target), lastKey = new Request(target + '&_lastgood=1');
      let res = fresh ? null : await cache.match(key);
      if (!res) {
        let txt = '', st = 504, bad = true;
        const isBad = (m, t) => !m.ok || /^\s*\{[^{]*"error"/.test(t);
        try {
          let m = await mflGet(target, UA); txt = await m.text(); st = m.status; bad = isBad(m, txt);
          // private-league exports (e.g. calendar) need a member login: retry with the commissioner's saved one
          if (bad && !NFLWIDE[type]) { const svc = env.DC && await env.DC.get('svc'); if (svc) { m = await mflGet(target, { ...UA, Cookie: 'MFL_USER_ID=' + svc }); txt = await m.text(); st = m.status; bad = isBad(m, txt); } }
        } catch (e) { bad = true; }
        if (!bad) {
          res = new Response(txt, { status: st, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + ttl } });
          ctx.waitUntil(cache.put(key, res.clone()));
          ctx.waitUntil(cache.put(lastKey, new Response(txt, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=604800' } })));
        } else {
          const old = await cache.match(lastKey);
          if (old) { res = new Response(old.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Date': old.headers.get('Date') || '', 'X-Stale': '1' } }); }
          else res = new Response(txt || JSON.stringify({ error: 'MFL did not answer' }), { status: st >= 400 ? st : 504, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
        }
      }
      const out = new Response(res.body, res); out.headers.set('Cache-Control', 'no-cache'); out.headers.set('X-Fetched', res.headers.get('Date') || new Date().toUTCString());
      return out;
    }

    // ---- write actions: lineups, waivers, trades, etc. ----
    if (p.startsWith('/act/') && req.method === 'POST') {
      const type = p.slice(5), s = (await session(req, env));
      if (!ACT[type]) return json({ ok: false, error: 'unknown action' }, 404);
      if (!s || !s.t) return json({ ok: false, error: 'Sign in with an owner account first.' }, 401);
      if (!sameOrigin(req, u)) return json({ ok: false }, 403);
      const b = await req.json().catch(() => ({}));
      if (b.FRANCHISE_ID && b.FRANCHISE_ID !== s.f && !isCommish(s, env)) return json({ ok: false, error: 'Commissioner only.' }, 403);
      const q = new URLSearchParams();
      Object.keys(b).forEach(k => { if (!/^(TYPE|L|JSON|APIKEY)$/i.test(k)) q.set(k, String(b[k])); });
      const r = await fetch(`${HOST}/${Y}/import?TYPE=${type}&L=${L}`, { method: 'POST', headers: { ...UA, Cookie: 'MFL_USER_ID=' + s.t, 'Content-Type': 'application/x-www-form-urlencoded' }, body: q.toString() });
      const t = await r.text();
      const ok = /<status>\s*OK\s*<\/status>/i.test(t) || /"status"\s*:\s*"OK"/i.test(t);
      const err = (/<error[^>]*>([\s\S]*?)<\/error>/i.exec(t) || [])[1];
      // a successful add/drop/trade changes rosters: drop the cached copies so the next page load is current
      if (ok) ctx.waitUntil(Promise.all(Object.keys(ROSTERISH).map(k => caches.default.delete(new Request(`${HOST}/${Y}/export?TYPE=${k}&L=${L}&JSON=1`)))));
      return json({ ok, error: ok ? '' : (err || t.replace(/<[^>]+>/g, ' ').trim().slice(0, 200) || 'MFL rejected the request.') }, ok ? 200 : 400);
    }

    // ---- static pages: stamp the deploy version on scripts and styles so browsers pick up every change ----
    const res = await env.ASSETS.fetch(req);
    if ((res.headers.get('Content-Type') || '').includes('text/html')) {
      const ver = { element(e) { const a = e.tagName === 'link' ? 'href' : 'src', v = e.getAttribute(a) || ''; if (VER && /^\/?(js|css)\/[^?]+\.(js|css)(\?|$)/.test(v)) e.setAttribute(a, v.split('?')[0] + '?v=' + VER); } };
      // link previews (GroupMe, iMessage, etc.): title from the page, a line about the page, and the league card image
      let title = 'The Dubcey Chronicle';
      const pg = (p.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '') || 'index'), desc = OG[pg] || OG.index, esc = x => String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return new HTMLRewriter().on('script[src]', ver).on('link[rel="stylesheet"]', ver)
        .on('title', { text(t) { if (t.text.trim()) title = t.text.trim(); } })
        .on('head', { element(e) { e.onEndTag(end => { end.before((VER ? '<meta name="dc-v" content="' + VER + '">' : '') +
          '<meta property="og:site_name" content="The Dubcey Chronicle"><meta property="og:type" content="website">' +
          '<meta property="og:title" content="' + esc(title.replace(/ · Dubcey Chronicle$/, '')) + '"><meta property="og:description" content="' + esc(desc) + '">' +
          '<meta property="og:url" content="' + esc(u.origin + u.pathname) + '"><meta property="og:image" content="' + u.origin + '/h/og-card.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
          '<meta name="twitter:card" content="summary_large_image"><meta name="description" content="' + esc(desc) + '">', { html: true }); }); } }).transform(res);
    }
    if (!VER) return res;
    if (/\.(js|css)$/.test(p) && u.searchParams.get('v') === VER && res.ok) { const r2 = new Response(res.body, res); r2.headers.set('Cache-Control', 'public, max-age=31536000, immutable'); return r2; }
    return res;
  }
};
