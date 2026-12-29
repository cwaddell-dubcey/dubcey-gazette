/* dubcey.party shared core: team data, MFL data access, sign-in, header */
(function(){
  var D = window.DC = {};
  /* ---------- the season, in one place: change these each year (the worker has its own year in src/worker.js) ---------- */
  D.SEASON = {
    year:2026,
    week1:'2026-09-08',                         // Tuesday NFL Week 1 opens; weeks flip every Tuesday
    regEnd:13, ffaWeek:14, rivalryWeek:13,      // Week 13 is Rivalry Week: every winner earns 1% of the payout pool                      // regular season ends after Week 13; Week 14 is the Free-For-All
    playoffs:{ 15:'PLAYOFFS \u00b7 ROUND 1', 16:'SEMIFINALS', 17:'CHAMPIONSHIP' },
    tradeDeadline:'2026-10-29T20:15:00-04:00',  // Thu Oct 29, 8:15 p.m. ET
    waiverRun:['Wed', '20:00'], faOpen:['Thu', '9:00'],
    lowFine:50,
    events:[]                                   // one-off dates for the calendar: { date:'2027-08-21', time:'19:00', title:'2027 Auction' }
  };
  D.L = '18919'; D.Y = String(D.SEASON.year);
  var W1 = D.SEASON.week1.split('-').map(Number);
  // deploy version, stamped into every page by the worker (used for scripts loaded later)
  D.V = ((document.querySelector('meta[name="dc-v"]') || {}).content) || '20261112a';
  D.RAW = 'https://raw.githubusercontent.com/cwaddell-dubcey/dubcey-gazette/main/assets/';
  D.LOCAL = !/dubcey\.party$|workers\.dev$/.test(location.hostname);
  D.IDS = ['0001','0002','0003','0004','0005','0006','0007','0008','0009','0010','0011','0012'];
  D.NAME = {"0001":"Bloodfeast Islandmen","0002":"Entertainment 720","0003":"The Ligers","0004":"Windy City Wet Bandits","0005":"Full Blown Trash","0006":"Nuts on Your Drumset","0007":"The Scallywags","0008":"Wad of Hell","0009":"Viva La Resistance","0010":"Prestige Worldwide","0011":"Breaking My Back","0012":"The Diamond Dogs"};
  D.SHORT = {"0001":"Bloodfeast","0002":"E720","0003":"Ligers","0004":"Wet Bandits","0005":"Full Blown","0006":"Nuts","0007":"Scallywags","0008":"Wad of Hell","0009":"Viva","0010":"Prestige","0011":"BMB","0012":"Diamond Dogs"};
  D.HELM = {"0001":"bloodfeast2026","0002":"helmet-e720","0003":"helmet-ligers","0004":"windy2026","0005":"helmet-full","0006":"helmet-nuts","0007":"scally2026","0008":"helmet-devil","0009":"helmet-resistance","0010":"helmet-prestige","0011":"helmet-bmb","0012":"diamonddogs2026v2"};
  D.CUSTOM = {};
  // real names before any alter ego (Commish → Teams edits these, not the alter ego)
  D.NAME0 = JSON.parse(JSON.stringify(D.NAME)); D.SHORT0 = JSON.parse(JSON.stringify(D.SHORT));
  // alter egos: the commish can flip a team into its alter ego (name + helmet) from Commish → Teams
  D.EGO = { '0012':{ name:'Bad Newz Karens', short:'Karens', helm:'h/helmet-karens.webp' } };
  D.EGO_ON = {};
  D.egoOf = function(id, o){ var d = D.EGO[id] || {}, e = (o && o.ego) || {}; return { name:e.name || d.name || '', short:e.short || d.short || '', helm:e.helm || d.helm || '', on:!!e.on }; };
  D.REAL = JSON.parse(JSON.stringify(D.NAME));
  D.applyTeam = function(id, o){
    o = o || {}; D.NAME[id] = o.name || D.NAME0[id]; D.SHORT[id] = o.short || D.SHORT0[id]; D.REAL[id] = D.NAME[id];
    var e = D.egoOf(id, o); delete D.EGO_ON[id];
    if(e.on && e.name){ D.EGO_ON[id] = e; D.NAME[id] = e.name; D.SHORT[id] = e.short || e.name; }
  };
  // helmets: a team with alternates rotates them, one per week (changes Tuesday), same pick for everyone
  D.ALT = {};
  D.helmWeek = Math.floor((Date.now() - Date.UTC(2026, 0, 6, 9)) / 6048e5);
  D.helmPool = function(id, real){ if(!real && D.EGO_ON[id] && D.EGO_ON[id].helm) return [D.EGO_ON[id].helm]; return [D.CUSTOM[id] || ('h/' + (D.HELM[id] || 'logo') + '.webp')].concat(D.ALT[id] || []); };
  // NFL week (flips Tuesday morning, same as the rotation) and commish-picked weeks per helmet: D.PIN[id][week] = index in the pool
  D.nflWeek = Math.max(1, Math.floor((Date.now() - Date.UTC(W1[0], W1[1] - 1, W1[2], 9)) / 6048e5) + 1);
  D.PIN = {};
  D.weeksOf = function(s){ var o = []; String(s || '').split(/[\s,]+/).forEach(function(p){ var m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(p); if(!m) return; var a = +m[1], b = +(m[2] || m[1]); for(var w = Math.min(a, b); w <= Math.max(a, b) && w <= 22; w++) if(w > 0 && o.indexOf(w) < 0) o.push(w); }); return o.sort(function(a, b){ return a - b; }); };
  // the Commish's week pins win; otherwise the helmet the owner chose in the Helmet Lab (D.USE); otherwise it rotates weekly
  D.USE = {};
  D.helmPick = function(id){ var p = D.PIN[id], n = D.helmPool(id).length; if(p && p[D.nflWeek] != null && p[D.nflWeek] < n) return p[D.nflWeek]; return D.USE[id] != null && D.USE[id] < n ? D.USE[id] : null; };
  D.helm = function(id){
    var P = D.helmPool(id), pk = D.helmPick(id); if(pk != null) return P[pk]; if(P.length < 2) return P[0];
    var s = String(id) + ':' + D.helmWeek, h = 2166136261; for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return P[(h >>> 0) % P.length];
  };
  D.COMMISH = ['0001'];
  D.CLERK = ['0005'];
  // divisions: full banner for section headers, badge crop for inline tags
  D.DIVS = [
    { k:'malort', name:'Mal\u00f6rt', crest:'img/div-malort-crest.webp', ids:['0009','0012','0011','0010'] },
    { k:'rumple', name:'RumpleMinze', crest:'img/div-rumple-crest.webp', ids:['0002','0004','0003','0001'] },
    { k:'soup', name:'Soup City', crest:'img/div-soup-crest.svg', ids:['0005','0008','0006','0007'] }
  ];
  // home-page popups on a weekly clock (Eastern). kind 'waivers' = the Waiver Report; 'note' = commish-written message
  D.DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  D.POPUPS = [{ id:'waivers', kind:'waivers', title:'The Waiver Report', on:true, sd:'Wed', st:'20:05', ed:'Thu', et:'11:00' }];
  D.popups = function(){ return D.content('popups').then(function(p){ return p && p.length ? p : D.POPUPS; }); };
  D.etNow = function(){
    var p = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', weekday:'short', hour:'numeric', minute:'numeric', hour12:false }).formatToParts(new Date());
    function g(t){ return (p.filter(function(x){ return x.type === t; })[0] || {}).value; }
    return D.DAYS.indexOf(g('weekday')) * 1440 + (+g('hour') % 24) * 60 + (+g('minute'));
  };
  D.weekMin = function(d, t){ var hm = String(t || '0:0').split(':'); return D.DAYS.indexOf(d) * 1440 + (+hm[0]) * 60 + (+hm[1] || 0); };
  D.inWindow = function(p, now){ var a = D.weekMin(p.sd, p.st), b = D.weekMin(p.ed, p.et); now = now == null ? D.etNow() : now; return a <= b ? now >= a && now < b : now >= a || now < b; };
  // Dubcey add rules: free agency opens Thu 9 a.m. ET; a player locks at his game's kickoff and stays on blind-bid waivers until the Wed 8 p.m. run
  D.FA_OPEN = D.SEASON.faOpen; D.WAIVER_RUN = D.SEASON.waiverRun;
  var NFLW = null;
  D.addWindow = function(team){
    NFLW = NFLW || D.api('nflSchedule').catch(function(){ return null; });
    return NFLW.then(function(j){
      var now = Date.now(), m = D.etNow(), open = D.weekMin(D.FA_OPEN[0], D.FA_OPEN[1]), run = D.weekMin(D.WAIVER_RUN[0], D.WAIVER_RUN[1]);
      var since = ((m - open) % 10080 + 10080) % 10080, lastOpen = now - since * 60000, cycle = (run - open + 10080) % 10080;
      var kick = 0, last = 0;
      D.arr(j && j.nflSchedule && j.nflSchedule.matchup).forEach(function(g){ var k = D.num(g.kickoff) * 1000; if(k > last) last = k; D.arr(g.team).forEach(function(t){ if(t.id === team) kick = k; }); });
      var lock = kick || last;
      var fa = since < cycle && lock > now && lock - lastOpen < cycle * 60000;
      return { mode:fa ? 'fa' : 'bid', lock:fa ? lock : 0, bye:!kick };
    });
  };
  D.addWhy = function(w){
    if(w.mode === 'fa') return 'FREE AGENCY IS OPEN. HE\u2019S ADDED RIGHT AWAY. HE LOCKS AT KICKOFF ' + new Date(w.lock).toLocaleString('en-US', { timeZone:'America/New_York', weekday:'short', hour:'numeric', minute:'2-digit' }).toUpperCase() + ' ET.';
    return 'HE\u2019S LOCKED UNTIL WAIVERS RUN WEDNESDAY AT 8 P.M. ET. PUT IN A BLIND BID; HIGHEST BID WINS. FREE AGENCY REOPENS THURSDAY AT 9 A.M.';
  };
  D.div = function(id){ for(var i = 0; i < D.DIVS.length; i++) if(D.DIVS[i].ids.indexOf(id) > -1) return D.DIVS[i]; return null; };
  // division header: crest + name (divisions with a crest), otherwise the old banner image
  // the two division-banner typefaces load only on pages that draw a banner
  var DVF = 0;
  function divFonts(){ if(DVF++) return; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=UnifrakturCook:wght@700&family=Bungee+Inline&display=swap'; document.head.appendChild(l); }
  D.divBanner = function(d, extra){
    if(d.crest) divFonts();
    if(!d.crest) return '<div class="divhd ' + d.k + '"><img src="img/div-' + d.k + '.webp" alt="' + D.esc(d.name) + ' Division"></div>';
    return '<div class="dvb ' + d.k + '"><img class="dvc" src="' + d.crest + '" alt=""><div class="dvt"><span class="dvn">' + D.esc(d.name) + '</span></div>' + (extra ? '<div class="dvx">' + extra + '</div>' : '') + '</div>';
  };
  D.divTag = function(id, txt){ var d = D.div(id); return d ? '<span class="dtag ' + d.k + '"><img src="' + (d.crest || 'img/div-' + d.k + '-badge.webp') + '" alt="">' + D.esc(txt || d.name) + '</span>' : ''; };
  D.divChip = function(id, txt){ var d = D.div(id); return d ? '<span class="dchip ' + d.k + '" title="' + D.esc(d.name) + ' divisional game"><img src="' + d.crest + '" alt=""><i class="mono">' + D.esc(txt || 'DIV GAME') + '</i></span>' : ''; };
  D.esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); };
  D.arr = function(x){ return x == null ? [] : (Array.isArray(x) ? x : [x]); };
  D.num = function(v){ var n = parseFloat(v); return isNaN(n) ? 0 : n; };
  D.ptsC = function(n){ return D.num(n).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 }); };
  D.pts = function(n){ n = D.num(n); return n % 1 ? n.toFixed(2) : String(n); };
  D.$ = function(id){ return document.getElementById(id); };
  D.href = function(p, q){ return (D.LOCAL ? (p || 'index') + '.html' : '/' + (p || '')) + (q ? '?' + q : ''); };

  // commissioner-edited content (Dispatch, team names, calendar, by-laws). Preview keeps edits in this browser.
  D.content = function(key){
    if(D.LOCAL){ var v = null; try{ v = JSON.parse(localStorage.getItem('dcC:' + key) || 'null'); }catch(e){} return Promise.resolve(v); }
    return fetch('/content/' + key, { credentials:'same-origin' }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  };
  // next trade deadline: MFL's "No Trades" lock, or a Commish calendar entry titled Trade Deadline
  D.TRADE_DEADLINE = Date.parse(D.SEASON.tradeDeadline);
  D.tradeDeadline = function(){
    return Promise.all([D.api('calendar').catch(function(){ return null; }), D.content('calendar')]).then(function(r){
      var ts = [D.TRADE_DEADLINE], now = Date.now();
      D.arr(r[0] && r[0].calendar && r[0].calendar.event).forEach(function(e){ if(/NO_TRADES/i.test(e.type) || /no trade|trade deadline/i.test(e.title)) ts.push(D.num(e.start_time) * 1000); });
      D.arr(r[1]).forEach(function(e){ if(e && e.date && /no trade|trade deadline/i.test(e.title)) ts.push(Date.parse(e.date + 'T' + (e.time || '12:00') + ':00')); });
      ts = ts.filter(function(t){ return t > now; }).sort(function(a, b){ return a - b; });
      return ts.length ? { t:ts[0] } : null;
    });
  };
  D.save = function(key, obj){
    if(D.LOCAL){ try{ localStorage.setItem('dcC:' + key, JSON.stringify(obj)); }catch(e){ return Promise.resolve({ ok:false, error:'Too big for the preview.' }); } return Promise.resolve({ ok:true, demo:true }); }
    return fetch('/content/' + key, { method:'PUT', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(obj) }).then(function(r){ return r.json(); }).catch(function(){ return { ok:false, error:'Couldn\u2019t reach the site.' }; });
  };
  D.saveImg = function(id, blob){
    if(D.LOCAL) return new Promise(function(res){ var fr = new FileReader(); fr.onload = function(){ try{ localStorage.setItem('dcImg:' + id, fr.result); res({ ok:true, demo:true, url:fr.result }); }catch(e){ res({ ok:false, error:'Too big for the preview.' }); } }; fr.readAsDataURL(blob); });
    return fetch('/content/img/' + id, { method:'PUT', credentials:'same-origin', headers:{ 'Content-Type':blob.type || 'image/webp' }, body:blob }).then(function(r){ return r.json(); }).then(function(j){ if(j.ok) j.url = '/content/img/' + id + '?v=' + j.v; return j; });
  };
  // team-name / helmet overrides, applied before any page draws
  D.teamsReady = D.content('teams').then(function(t){
    Object.keys(t || {}).forEach(function(id){ var o = t[id] || {}; if(!D.NAME[id]) return; D.applyTeam(id, o); if(o.ego && o.ego.helm && D.LOCAL && D.EGO_ON[id]) D.EGO_ON[id].helm = localStorage.getItem('dcImg:' + id + '_ego') || D.EGO_ON[id].helm; if(o.helm) D.CUSTOM[id] = D.LOCAL ? (localStorage.getItem('dcImg:' + id) || '') || undefined : o.helm; var pin = {}; D.weeksOf(o.mainWk).forEach(function(w){ pin[w] = 0; });
      if(Array.isArray(o.alts) && o.alts.length){ var L = []; o.alts.forEach(function(a){ var u = D.LOCAL ? localStorage.getItem('dcImg:' + a.k) || '' : a.url; if(!u) return; L.push(u); if(o.use === a.k) D.USE[id] = L.length; D.weeksOf(a.wk).forEach(function(w){ pin[w] = L.length; }); }); if(L.length) D.ALT[id] = L; }
      if(o.use === 'main') D.USE[id] = 0;
      if(Object.keys(pin).length) D.PIN[id] = pin; });
    return t || {};
  }).catch(function(){ return {}; });

  // this season's lineups (the server refreshes them every Tuesday and Thursday); local preview reads the saved file
  var SC = null;
  D.seasonCards = function(){
    if(!SC) SC = (D.LOCAL ? Promise.reject() : fetch('/data/season-cards').then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(function(j){ if(!j || !j.t) throw 0; return j; }))
      .catch(function(){ return fetch('data/cards/' + D.Y + '.json').then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); });
    return SC;
  };
  // swap this season's rows in data/rosters.json for the live lineups, so Rosters and player cards stay current
  D.mergeSeason = function(R, C){
    if(!R || !C || !C.t) return R; var y = +C.y, reg = +C.reg || 14, byId = {}, agg = {};
    R.s = R.s.filter(function(x){ return x[1] !== y; });
    R.p.forEach(function(p, i){ if(p[3]) byId[p[3]] = i; });
    function tix(n){ var i = R.t.indexOf(n); if(i < 0){ R.t.push(n); i = R.t.length - 1; } return i; }
    Object.keys(C.t).forEach(function(fid){ var tn = tix(D.REAL[fid] || D.NAME0[fid] || fid);
      Object.keys(C.t[fid]).forEach(function(w){ (C.t[fid][w][1] || []).forEach(function(r){
        var pp = C.p[r[0]]; if(!pp) return; var i = byId[pp[3]]; if(i == null){ R.p.push([pp[0], pp[1], pp[2], pp[3]]); i = byId[pp[3]] = R.p.length - 1; }
        var a = agg[i + '|' + fid] || (agg[i + '|' + fid] = [i, y, tn, fid, 0, 0, 0, 0, 0]);
        a[4]++; if(r[2]){ a[5]++; a[6] = Math.round((a[6] + r[1]) * 100) / 100; if(r[1] > a[7]) a[7] = r[1]; } if(+w > reg) a[8]++;
      }); });
    });
    R.s = R.s.concat(Object.keys(agg).map(function(k){ return agg[k]; }));
    if(R.yrs && R.yrs.indexOf(y) < 0) R.yrs.push(y);
    return R;
  };

  // league data via the site's own connection (local preview reads sample files)
  // injury designations (Q / D / OUT / IR / SUS…), loaded once and shown next to every player name via D.ij(id)
  // request limiter state; set up before the first call below (the injury list) runs
  var INF = 0, QUE = [];
  D.INJ = {};
  // player news headlines from MFL's public player profiles (works without a login): [{ id, head, src, when, mins }]
  D.profNews = function(ids){
    ids = (ids || []).filter(Boolean); var ch = []; for(var i = 0; i < ids.length; i += 60) ch.push(ids.slice(i, i + 60));
    function mins(s){ var m = /(\d+)\s*(min|hour|day|week|month|year)/i.exec(String(s || '')); if(!m) return /just|now/i.test(String(s)) ? 0 : 1e9; return +m[1] * { min:1, hour:60, day:1440, week:10080, month:43200, year:525600 }[m[2].toLowerCase()]; }
    function src(id){ id = String(id || ''); return /^rotowire/i.test(id) ? 'RotoWire' : /dynastyleaguefootball/i.test(id) ? 'Dynasty League Football' : /rotoballer/i.test(id) ? 'RotoBaller' : /fantasypros/i.test(id) ? 'FantasyPros' : /cbs/i.test(id) ? 'CBS' : /espn/i.test(id) ? 'ESPN' : ''; }
    return Promise.all(ch.map(function(c){ return D.api('playerProfile', 'P=' + c.join(',')).catch(function(){ return null; }); })).then(function(R){
      var out = [];
      R.forEach(function(j){ D.arr(j && j.playerProfiles && j.playerProfiles.playerProfile).forEach(function(p){ var pid = p.id || (p.player && p.player.id);
        D.arr(p.news && p.news.article).forEach(function(a){ var h = String(a.headline || '').replace(/^Dynasty\s*\|\s*/i, '').replace(/^(QB|RB|WR|TE|PK|K|DEF|DST)\s+[^:]{2,40}:\s*/, ''); if(!h) return;
          out.push({ id:pid, head:h, src:src(a.id), when:String(a.published || ''), mins:mins(a.published) }); }); }); });
      // the same story often arrives twice (RotoWire and a dynasty site): keep one
      out = out.filter(function(n){ return n.src !== 'Dynasty League Football' || !out.some(function(m){ return m !== n && m.id === n.id && m.mins === n.mins && m.src !== n.src; }); });
      return out.sort(function(a, b){ return a.mins - b.mins; });
    });
  };
  D.injCode = function(s){ s = String(s || '').toLowerCase().trim(); if(!s) return ''; if(/^q/.test(s)) return 'Q'; if(/^doubt/.test(s)) return 'D'; if(/^out/.test(s)) return 'OUT'; if(/^(ir|injured)/.test(s)) return 'IR'; if(/^susp/.test(s)) return 'SUS'; if(/^pup/.test(s)) return 'PUP'; if(/^hold/.test(s)) return 'HO'; if(/^retir/.test(s)) return ''; if(/^prob/.test(s)) return 'P'; if(/^(nfi|non)/.test(s)) return 'NFI'; return s.toUpperCase().slice(0, 4); };
  D.injReady = api('injuries', 'r=2').then(function(j){ D.arr(j && j.injuries && j.injuries.injury).forEach(function(i){ var k = D.injCode(i.status); if(k) D.INJ[i.id] = { k:k, full:i.status || '', det:[i.details, i.exp_return ? 'est. return ' + i.exp_return : ''].filter(Boolean).join(', ') }; }); }).catch(function(){});
  D.ij = function(id){ var x = D.INJ[id]; return x ? '<span class="ij mono" title="' + D.esc(x.full + (x.det ? ' \u2014 ' + x.det : '')) + '">' + x.k + '</span>' : ''; };
  // data calls wait for team names, but only up to 0.6 s for the injury list (badges fill in when it lands)
  var INJW = Promise.race([D.injReady, new Promise(function(r){ setTimeout(r, 600); })]);
  D.api = function(t, q){ return Promise.all([D.teamsReady, INJW]).then(function(){ return api(t, q); }); };
  // no more than 4 MFL calls at a time from one page, so a busy page can't trip MFL's too-many-requests limit
  function slot(){ return new Promise(function(r){ if(INF < 4){ INF++; r(); } else QUE.push(r); }); }
  function done(){ var n = QUE.shift(); if(n) n(); else INF--; }
  function api(t, q){ if(D.LOCAL) return api0(t, q); return slot().then(function(){ return api0(t, q).then(function(v){ done(); return v; }, function(e){ done(); throw e; }); }); }
  function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function api0(t, q){
    if(D.LOCAL) return fetch('demo/' + t + '.json').then(function(r){ if(!r.ok) throw 0; return r.json(); });
    // right after a move (or on My Team), roster data skips the server's short cache so the change shows at once
    var fr = /^(rosters|freeAgents|transactions)$/.test(t) && (/myteam/.test(location.pathname) || Date.now() - (+lsGet('dcFresh') || 0) < 3e5);
    var url = '/api/' + t + (q ? '?' + q : '') + (fr ? (q ? '&' : '?') + 'fresh=1' : '');
    // give up on a slow answer after 15 seconds, and quietly try once more before the page shows an error
    function once(){
      var c = window.AbortController ? new AbortController() : null, tm = c ? setTimeout(function(){ c.abort(); }, 15000) : 0;
      return fetch(url, { credentials:'same-origin', cache:'no-cache', signal:c ? c.signal : undefined }).then(function(r){ clearTimeout(tm); if(!r.ok) throw r.status; var f = Date.parse(r.headers.get('X-Fetched') || '') || Date.now(); if(f > D.fetchedAt) D.fetchedAt = f; return r.json(); }, function(e){ clearTimeout(tm); throw e; });
    }
    return once().catch(function(e){ if(e === 401 || e === 403 || e === 404) throw e; return new Promise(function(r){ setTimeout(r, 900); }).then(once); });
  }
  // when the league data on the page was last pulled from MFL, e.g. "UPDATED 2:14 PM" (adds the date if it isn't today)
  D.fetchedAt = 0;
  D.updated = function(){ var d = new Date(D.fetchedAt || Date.now()), t = d.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }).toUpperCase();
    return 'UPDATED ' + (d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString('en-US', { month:'short', day:'numeric' }).toUpperCase() + ' ' + t); };
  // "TRY AGAIN" on any load error reloads the page
  document.addEventListener('click', function(e){ if(e.target.closest && e.target.closest('[data-reload]')) location.reload(); });
  // write actions (lineups, waivers, trades…) — owner must be signed in
  D.act = function(t, body){
    if(D.LOCAL) return Promise.resolve({ ok:true, demo:true });
    return fetch('/act/' + t, { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body || {}) }).then(function(r){ return r.json(); }).then(function(j){ if(j && j.ok && t !== 'lineup'){ try{ localStorage.setItem('dcFresh', String(Date.now())); }catch(e){} } return j; });
  };
  D.columnFile = function(){ return fetch(D.LOCAL ? 'demo/column.json' : '/data/column.json?t=' + Math.floor(Date.now() / 300000)).then(function(r){ return r.json(); }); };
  // weeks published from Commish win; any week only in the file (e.g. a Dispatch Claude wrote) still shows, no Publish needed
  D.column = function(){ return Promise.all([D.content('column'), D.columnFile().catch(function(){ return null; })]).then(function(r){
    var k = r[0] && r[0].weeks ? r[0] : null, f = r[1] && r[1].weeks ? r[1] : null; if(!k || !f) return k || f;
    var o = { weeks:{}, previews:{} }, top = function(x){ return Math.max.apply(null, Object.keys(x.weeks).map(Number).concat(0)); };
    Object.keys(f.weeks).forEach(function(w){ o.weeks[w] = f.weeks[w]; }); Object.keys(k.weeks).forEach(function(w){ o.weeks[w] = k.weeks[w]; });
    [f.previews || {}, k.previews || {}].forEach(function(p){ Object.keys(p).forEach(function(w){ o.previews[w] = p[w]; }); });
    var n = top(f) > top(k) ? f : k; o.threads = n.threads || k.threads || f.threads;
    Object.keys(k).forEach(function(x){ if(!(x in o)) o[x] = k[x]; }); return o; }); };
  D.award = function(v){ return typeof v === 'string' ? { text:v, id:'' } : (v || { text:'', id:'' }); };
  // $50 weekly low scorer: commish's pick in Finances wins; otherwise the lowest MFL score that week
  D.LOW_FINE = D.SEASON.lowFine;
  // next year's auction: $200 each, trades move dollars (budget must land $170–$230) and rookie picks
  D.NEXT = { year:2027, base:200, min:170, max:230 };
  D.FUTURE_SEED = [
    { date:'2026-09-08', from:'0006', to:'0004', amt:4, pick:'', note:'Waddle / Etienne trade' },
    { date:'2026-09-09', from:'0005', to:'0001', amt:4, pick:'', note:'Kittle / Engram trade' },
    { date:'2026-10-12', from:'0005', to:'0001', amt:10, pick:'0005', note:'McConkey / Mitchell trade' }
  ];
  D.futureCalc = function(moves){
    var T = {}; D.IDS.forEach(function(id){ T[id] = { id:id, budget:D.NEXT.base, picks:[id], moves:[] }; });
    D.arr(moves).slice().sort(function(a, b){ return String(a.date).localeCompare(String(b.date)); }).forEach(function(m){
      if(!T[m.from] || !T[m.to]) return;
      var a = D.num(m.amt); T[m.from].budget -= a; T[m.to].budget += a;
      T[m.from].moves.push({ m:m, d:-a, other:m.to, pick:m.pick ? 'out' : '' }); T[m.to].moves.push({ m:m, d:a, other:m.from, pick:m.pick ? 'in' : '' });
      if(m.pick){ var i = T[m.from].picks.indexOf(m.pick); if(i > -1){ T[m.from].picks.splice(i, 1); T[m.to].picks.push(m.pick); } }
    });
    return T;
  };
  // trades proposed on the site carry next-year money/picks in a tag inside the MFL comment: [dc27:0001>0005:10:p,0005>0001:4]
  D.futTag = function(parts){ var p = parts.filter(function(x){ return x.amt > 0 || x.pick; }); return p.length ? '[dc' + String(D.NEXT.year).slice(2) + ':' + p.map(function(x){ return x.from + '>' + x.to + ':' + (x.amt || 0) + (x.pick ? ':' + x.pick : ''); }).join(',') + ']' : ''; };
  D.futParse = function(s){ var m = new RegExp('\\[dc' + String(D.NEXT.year).slice(2) + ':([^\\]]+)\\]').exec(String(s || '')); if(!m) return []; return m[1].split(',').map(function(x){ var q = x.split(/[>:]/); return { from:q[0], to:q[1], amt:D.num(q[2]), pick:q[3] && q[3] !== 'p' ? q[3] : (q[3] === 'p' ? q[0] : '') }; }).filter(function(x){ return D.NAME[x.from] && D.NAME[x.to]; }); };
  D.futText = function(s){ return String(s || '').replace(/\s*\[dc\d\d:[^\]]+\]/, '').trim(); };
  var TXF = null;
  D.futureFromTrades = function(){
    TXF = TXF || D.api('transactions', 'TRANS_TYPE=TRADE&COUNT=200').then(function(j){
      var out = [];
      D.arr(j && j.transactions && j.transactions.transaction).forEach(function(t){
        if(!/TRADE/i.test(t.type)) return;
        D.futParse(t.comments).forEach(function(x, i){ out.push({ date:new Date(D.num(t.timestamp) * 1000).toISOString().slice(0, 10), from:x.from, to:x.to, amt:x.amt, pick:x.pick, note:D.futText(t.comments) || 'Trade', tx:t.timestamp + ':' + i, auto:1 }); });
      });
      return out;
    }).catch(function(){ return []; });
    return TXF;
  };
  D.future = function(){
    return Promise.all([D.content('finance').catch(function(){ return null; }), D.futureFromTrades()]).then(function(r){
      var base = r[0] && Array.isArray(r[0].future) ? r[0].future : D.FUTURE_SEED, have = {};
      base.forEach(function(m){ if(m.tx) have[m.tx] = 1; });
      return base.concat(r[1].filter(function(m){ return !have[m.tx]; }));
    });
  };
  // penalty pool is held in bitcoin: value it at today's price (falls back to dollars paid in if BTC holdings aren't entered)
  D.btcPrice = function(){
    var j = function(u){ return fetch(u).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); };
    return j('https://api.coinbase.com/v2/prices/BTC-USD/spot').then(function(r){ var v = r && r.data && parseFloat(r.data.amount); return v > 0 ? v : j('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd').then(function(g){ return (g && g.bitcoin && g.bitcoin.usd) || 0; }); });
  };
  D.penPool = function(fallbackCost){
    return Promise.all([D.content('finance').catch(function(){ return null; }), D.btcPrice().catch(function(){ return 0; })]).then(function(r){
      var P = D.arr(r[0] && r[0].penalties), n = P.filter(function(p){ return p.fid || String(p.name || '').trim(); }).length;
      var btc = P.reduce(function(a, p){ return a + D.num(p.btc); }, 0), cost = n ? n * D.LOW_FINE : (fallbackCost || 0), px = r[1];
      return { cost:cost, btc:btc, px:px, now:px > 0 && btc > 0 ? btc * px : cost, live:px > 0 && btc > 0 };
    });
  };

  /* ---------- the playoffs (Dubcey format) ----------
     seeds 1–3 = division champs, 4–6 = best other records (ties: total points), 7–10 play the Week 14 Free-For-All
     (+100 / +50 / 0 / 0 head starts; top two totals get in, higher-ranked listed first). Division champs pick their
     Week 15 opponents in seed order; the two unpicked teams play and become seeds 4–5. In the semis the highest seed
     left picks again. Picks are entered by the Commish (content key 'bracket'). */
  var SEEDP = null;
  D.seeds = function(){
    SEEDP = SEEDP || D.weeks(D.SEASON.regEnd).then(function(W){
      var R = {}; D.IDS.forEach(function(id){ R[id] = { w:0, l:0, t:0, pf:0, g:0 }; });
      W.forEach(function(L){ (L || []).forEach(function(x){ var r = R[x.id]; if(!r) return; r.pf += x.s; if(x.res === 'W') r.w++; else if(x.res === 'L') r.l++; else if(x.res === 'T') r.t++; r.g = r.w + r.l + r.t; }); });
      var pct = function(id){ var r = R[id]; return r.g ? (r.w + r.t / 2) / r.g : 0; }, cmp = function(a, b){ return pct(b) - pct(a) || R[b].pf - R[a].pf; };
      var dw = D.DIVS.map(function(d){ return d.ids.filter(function(id){ return D.NAME[id]; }).sort(cmp)[0]; }).filter(Boolean).sort(cmp);
      var o = dw.concat(D.IDS.filter(function(id){ return dw.indexOf(id) < 0; }).sort(cmp));
      var pf = D.IDS.slice().sort(function(a, b){ return R[b].pf - R[a].pf; })[0];
      return { order:o, rec:R, pf:pf, done:D.IDS.every(function(id){ return R[id].g >= D.SEASON.regEnd; }) };
    }).catch(function(){ SEEDP = null; return null; });
    return SEEDP;
  };
  // the title game: Dubcey Bowl XXVI in 2026 (the league's first season was 2001)
  D.bowl = function(y){ var n = (+(y || D.Y)) - 2000, R = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']], s = ''; R.forEach(function(x){ while(n >= x[0]){ s += x[1]; n -= x[0]; } }); return 'Dubcey Bowl ' + s; };
  // the name a week goes by, if any: Rivalry Week, the Free-For-All, the playoff rounds
  D.weekName = function(w){ w = +w; var S = D.SEASON; return w === S.rivalryWeek ? 'Rivalry Week' : w === S.ffaWeek ? 'Free-For-All' : (S.playoffs && S.playoffs[w]) ? (w === 17 ? D.bowl() : String(S.playoffs[w]).replace(/^PLAYOFFS \u00b7 /, '').replace(/^./, function(c){ return c; })) : ''; };
  D.recStr = function(r){ return r ? r.w + '-' + r.l + (r.t ? '-' + r.t : '') : ''; };
  // the pick clock (server-kept): who's on the clock, the deadline, picks made and turns lost. Preview: localStorage dcPicks
  D.picks = function(){
    if(D.LOCAL){ var v = null; try{ v = JSON.parse(localStorage.getItem('dcPicks') || 'null'); }catch(e){} if(v) v.now = Date.now() + (v.skew || 0); return Promise.resolve(v); }
    return fetch('/data/picks', { credentials:'same-origin', cache:'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  };
  D.pickNow = function(body){
    if(D.LOCAL) return Promise.resolve({ ok:false, error:'Picks only work on the live site.' });
    return fetch('/data/picks', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(function(r){ return r.json(); }).catch(function(){ return { ok:false, error:'Couldn\u2019t reach the site.' }; });
  };
  D.bracket = function(PK){
    var FW = D.SEASON.ffaWeek, PW = Object.keys(D.SEASON.playoffs || {}).map(Number).sort();
    return Promise.all([D.seeds(), D.content('bracket').catch(function(){ return null; }), D.doneWeek().catch(function(){ return { w:0 }; }), PK !== undefined ? PK : D.picks()].concat([FW].concat(PW).map(function(w){ return D.week(w); }))).then(function(X){
      var Z = X[0]; if(!Z) return null;
      var P = X[1] || {}, done = X[2].w || 0, res = {}, O = Z.order, K = X[3] || null;
      X.splice(3, 1);
      [FW].concat(PW).forEach(function(w, i){ var by = {}; (X[3 + i] || []).forEach(function(r){ by[r.id] = r; }); res[w] = by; });
      // Free-For-All: the two best totals with head starts (ties: more bench points), listed by Week 13 rank
      var ffa = O.slice(6, 10).map(function(id, i){ var r = res[FW][id] || { s:0, bench:0 }; return { id:id, rk:i + 7, hs:[100, 50, 0, 0][i], s:r.s, bench:r.bench, tot:r.s + [100, 50, 0, 0][i] }; });
      var ffDone = done >= FW, ffIn = ffDone ? ffa.slice().sort(function(a, b){ return b.tot - a.tot || b.bench - a.bench; }).slice(0, 2).sort(function(a, b){ return a.rk - b.rk; }).map(function(x){ return x.id; }) : (P.ffa || []);
      var seeds = K && K.field && K.field.length === 8 ? K.field.slice() : O.slice(0, 6).concat(ffIn.length === 2 ? ffIn : []);
      if(K && K.field && K.field.length === 8){ ffIn = K.field.slice(6); ffDone = true; }
      var seedOf = function(id){ return seeds.indexOf(id) + 1; };
      function game(a, b, w){ var g = { a:a, b:b, w:w, win:'' }, x = a && res[w][a], y = b && res[w][b]; if(!x || !y || !(x.s || y.s)) return g;
        g.sa = x.s; g.sb = y.s; g.ya = x.ytp || 0; g.yb = y.ytp || 0; g.ca = x.cur || 0; g.cb = y.cur || 0;
        // a game is final once every starter on both sides is done, or the NFL week is over
        if(done >= w || (x.sec === 0 && y.sec === 0 && x.s && y.s)) g.win = x.s > y.s || (x.s === y.s && x.bench >= y.bench) ? a : b; else g.live = true;
        return g; }
      // round 1: seeds 1–3 pick in order from the other five; the two left over play each other (seeds 4–5)
      var r1p = K && K.r1 ? seeds.slice(0, 3).map(function(c){ return K.r1.picks[c] || ''; }) : (P.r1 || []).slice(0, 3), pool = seeds.length === 8 ? seeds.slice(3) : [], left = pool.filter(function(id){ return r1p.indexOf(id) < 0; });
      if(K && K.r1) left = K.r1.avail.slice();
      var R1 = [0, 1, 2].map(function(i){ return game(seeds[i], r1p[i] || '', PW[0]); });
      var un = r1p.filter(Boolean).length === 3 ? left.slice().sort(function(a, b){ return seedOf(a) - seedOf(b); }) : [];
      R1.push(game(un[0] || '', un[1] || '', PW[0])); R1[3].unpicked = true;
      if(K && K.sf && K.sf.r1win) R1.forEach(function(g, i){ var v = K.sf.r1win[i]; if(v && (v === g.a || v === g.b)){ g.win = v; g.live = false; } });
      // semis: highest seed left picks; ranking 1,2,3, then the unpicked pair (4,5), then the rest by original seed
      var rankOf = function(id){ var i = seeds.indexOf(id); if(i < 3) return i; if(un.indexOf(id) > -1) return 3 + un.indexOf(id); return 10 + i; };
      var w1 = R1.map(function(g){ return g.win; }), SF = [game('', '', PW[1]), game('', '', PW[1])], top = '';
      if(w1.every(Boolean)){ var rem = w1.slice().sort(function(a, b){ return rankOf(a) - rankOf(b); }); top = rem[0];
        if(K && K.sf && K.sf.games && K.sf.games.length === 2) SF = [game(K.sf.games[0][0], K.sf.games[0][1], PW[1]), game(K.sf.games[1][0], K.sf.games[1][1], PW[1])];
        else if(P.sf && rem.indexOf(P.sf) > 0){ var oth = rem.filter(function(x){ return x !== top && x !== P.sf; }); SF = [game(top, P.sf, PW[1]), game(oth[0], oth[1], PW[1])]; } else SF[0].a = top; }
      var FN = game(SF[0].win || '', SF[1].win || '', PW[2]), lose = function(g){ return g.win ? (g.win === g.a ? g.b : g.a) : ''; }, TP = game(lose(SF[0]), lose(SF[1]), PW[2]);
      return { seeds:seeds, order:O, rec:Z.rec, pf:Z.pf, regDone:Z.done, ffa:ffa, ffDone:ffDone, ffIn:ffIn, picks:r1p, pool:pool, left:left, unpicked:un, R1:R1, SF:SF, FN:FN, TP:TP, third:TP.win, sfTop:top, sfRem:w1.every(Boolean) ? w1 : [], champ:FN.win, done:done, weeks:PW, raw:P, clock:K };
    });
  };
  D.usd = function(v){ return '$' + Math.round(D.num(v)).toLocaleString('en-US'); };
  // one week of results: score, bench points (non-starters), opponent
  var WKR = {};
  D.week = function(w){
    if(D.SEASON.playoffs && D.SEASON.playoffs[w]) return poWeek(+w);
    return week0(w);
  };
  // playoff weeks: MFL's weeklyResults carries lineups but no scores (there are no matchups), so scores come from live scoring.
  // Never remembered for more than 20 seconds, so the bracket moves while games are on. sec = game seconds left for the starters.
  var POW = {};
  function poWeek(w){
    if(w > D.nflWeek) return Promise.resolve([]);
    var c = POW[w]; if(c && Date.now() - c.t < 20000) return c.p;
    var p = D.api('liveScoring', 'DETAILS=1&W=' + w).then(function(j){
      var L = j && j.liveScoring; if(!L || (L.week && +L.week !== w)) return [];
      var F = D.arr(L.franchise); D.arr(L.matchup).forEach(function(m){ F = F.concat(D.arr(m.franchise)); });
      return F.filter(function(f){ return D.NAME[f.id]; }).map(function(f){
        var pl = D.arr((f.players && f.players.player) || f.player), bench = pl.reduce(function(a, p){ return p.status === 'starter' ? a : a + D.num(p.score); }, 0);
        return { id:f.id, s:D.num(f.score), bench:bench, opp:'', res:'', sec:D.num(f.gameSecondsRemaining), ytp:D.num(f.playersYetToPlay), cur:D.num(f.playersCurrentlyPlaying) };
      });
    }).catch(function(){ delete POW[w]; return c ? c.p : []; });
    POW[w] = { t:Date.now(), p:p }; return p;
  }
  function week0(w){
    WKR[w] = WKR[w] || D.api('weeklyResults', 'W=' + w).then(function(j){
      var out = [];
      var wr = j && j.weeklyResults, M = D.arr(wr && wr.matchup);
      // playoff weeks: MFL has no matchups, just a list of franchises
      if(!M.length && wr && wr.franchise) M = D.arr(wr.franchise).map(function(f){ return { franchise:[f] }; });
      M.forEach(function(m){
        var F = D.arr(m.franchise);
        F.forEach(function(f, i){
          var pl = D.arr((f.players && f.players.player) || f.player), bench = pl.reduce(function(a, p){ return p.status === 'starter' ? a : a + D.num(p.score); }, 0);
          if(D.NAME[f.id]) out.push({ id:f.id, s:D.num(f.score), bench:bench, opp:F[1 - i] ? F[1 - i].id : '', res:f.result || '' });
        });
      });
      return out;
    }).catch(function(){ delete WKR[w]; return []; });  // don't remember a failed lookup; the next call tries again
    return WKR[w];
  }
  // the week fans should see by default: last week until Tuesday 8 p.m. ET, then the coming week
  D.ffWeek = function(){
    var et = new Date(new Date().toLocaleString('en-US', { timeZone:'America/New_York' })), start = new Date(W1[0], W1[1] - 1, W1[2], 20, 0);
    return Math.max(1, Math.min(18, Math.floor((et - start) / 604800000) + 1));
  };
  // latest finished week: the live week once its last game is over (kickoff + 4h), otherwise the week before
  var DONE = null;
  D.doneWeek = function(){
    DONE = DONE || D.api('liveScoring').then(function(j){
      var lw = D.num(j && j.liveScoring && j.liveScoring.week); if(!lw) return { w:0, end:0 };
      return D.api('nflSchedule', 'W=' + lw).then(function(s){ var k = 0; D.arr(s && s.nflSchedule && s.nflSchedule.matchup).forEach(function(g){ k = Math.max(k, D.num(g.kickoff) * 1000); }); var end = k ? k + 4 * 3600000 : 0; return end && end <= Date.now() ? { w:lw, end:end } : { w:lw - 1, end:0 }; }).catch(function(){ return { w:lw - 1, end:0 }; });
    }).catch(function(){ return { w:0, end:0 }; });
    return DONE;
  };
  D.weeks = function(upTo){ var a = []; for(var w = 1; w <= upTo; w++) a.push(w); return Promise.all(a.map(D.week)); };
  // $50 low scorer: commish pick wins; otherwise lowest score, tie broken by fewer bench points
  D.lowScores = function(upTo){
    var ws = []; for(var i = 1; i <= upTo; i++) ws.push(i);
    return Promise.all([D.content('finance').catch(function(){ return null; }), D.weeks(upTo)]).then(function(r){
      var pen = {}; D.arr(r[0] && r[0].penalties).forEach(function(p, i){ if(p.fid) pen[p.week || i + 1] = p.fid; });
      return ws.map(function(w, k){
        var all = (r[1][k] || []).slice().sort(function(a, b){ return a.s - b.s || a.bench - b.bench; });
        if(!all.length || !all.some(function(x){ return x.s > 0; })) return pen[w] ? { w:w, id:pen[w], s:null } : null;
        var id = pen[w] || all[0].id, me = all.filter(function(x){ return x.id === id; })[0], hi = all.slice().sort(function(a, b){ return b.s - a.s || b.bench - a.bench; })[0];
        var tie = all[1] && all[1].s === all[0].s && !pen[w];
        return { w:w, id:id, s:me ? me.s : null, gap:all[1] && id === all[0].id ? all[1].s - all[0].s : null, tie:tie ? { other:all[1].id, bench:all[0].bench, obench:all[1].bench } : null, top:{ id:hi.id, s:hi.s } };
      }).filter(Boolean);
    });
  };
  // power rankings: 40% season points, 40% all-play win %, 20% last-3-weeks scoring
  D.power = function(upTo){
    return D.weeks(upTo).then(function(W){
      W = W.filter(function(x){ return x.length && x.some(function(y){ return y.s > 0; }); });
      if(!W.length) return { week:0, list:[] };
      function rank(L){
        var T = {}; D.IDS.forEach(function(id){ T[id] = { id:id, pf:0, apw:0, apl:0, last:[], w:0, l:0 }; });
        L.forEach(function(wk){ wk.forEach(function(x){ var t = T[x.id]; if(!t) return; t.pf += x.s; t.last.push(x.s); if(x.res === 'W') t.w++; else if(x.res === 'L') t.l++;
          wk.forEach(function(y){ if(y.id === x.id) return; if(x.s > y.s) t.apw++; else if(x.s < y.s) t.apl++; }); }); });
        var A = D.IDS.map(function(id){ var t = T[id], r3 = t.last.slice(-3); t.r3 = r3.length ? r3.reduce(function(a, b){ return a + b; }, 0) / r3.length : 0; t.ap = t.apw + t.apl ? t.apw / (t.apw + t.apl) : 0; return t; });
        var nm = function(k){ var v = A.map(function(t){ return t[k]; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); A.forEach(function(t){ t[k + 'n'] = hi > lo ? (t[k] - lo) / (hi - lo) : .5; }); };
        nm('pf'); nm('r3');
        A.forEach(function(t){ t.score = Math.round((.4 * t.pfn + .4 * t.ap + .2 * t.r3n) * 1000) / 10; });
        A.sort(function(a, b){ return b.score - a.score; }); A.forEach(function(t, i){ t.rk = i + 1; });
        return A;
      }
      var now = rank(W), prev = W.length > 1 ? rank(W.slice(0, -1)) : null, P = {};
      if(prev) prev.forEach(function(t){ P[t.id] = t.rk; });
      now.forEach(function(t){ t.prev = P[t.id] || t.rk; t.mv = t.prev - t.rk; });
      return { week:W.length, list:now };
    });
  };

  // matchup previews for week w: best projected lineup per team (league starter rules), records, key players
  D.previews = function(w){
    var no = function(){ return null; };
    return Promise.all([D.api('schedule', 'W=' + w).catch(no), D.api('rosters').catch(no), D.api('projectedScores', 'W=' + w).catch(no), D.api('league').catch(no), D.records(), D.power(Math.max(1, w - 1)).catch(no), D.api('nflSchedule', 'W=' + w).catch(no), D.injReady.catch(no)]).then(function(r){
      var wk = D.arr(r[0] && r[0].schedule && r[0].schedule.weeklySchedule).filter(function(x){ return +x.week === +w; })[0] || D.arr(r[0] && r[0].schedule && r[0].schedule.weeklySchedule)[0];
      var M0 = D.arr(wk && wk.matchup);
      // playoff weeks have no MFL schedule: the matchups come from the bracket (higher seed listed first)
      if(!M0.length && D.SEASON.playoffs && D.SEASON.playoffs[w]) return D.playoffGames(w).then(function(P){ return P.length ? cont(P.map(function(p){ return { franchise:[{ id:p[0] }, { id:p[1], isHome:'1' }] }; })) : []; });
      if(!M0.length) return [];
      return cont(M0);
      function cont(M){
      var PJ = {}; D.arr(r[2] && r[2].projectedScores && r[2].projectedScores.playerScore).forEach(function(x){ if(x.score !== '') PJ[x.id] = D.num(x.score); });
      var RO = {}, ids = []; D.arr(r[1] && r[1].rosters && r[1].rosters.franchise).forEach(function(f){ RO[f.id] = D.arr(f.player).map(function(p){ ids.push(p.id); return p.id; }); });
      var st = (r[3] && r[3].league && r[3].league.starters) || {}, slots = D.arr(st.position).filter(function(p){ return D.OURPOS[p.name]; }).map(function(p){ var a = String(p.limit || '1').split('-'); return { pos:p.name, min:+a[0] || 0, max:+(a[1] || a[0]) || 0 }; }), tot = D.num(st.count) || 9;
      var PW = {}; if(r[5] && r[5].week) r[5].list.forEach(function(t){ PW[t.id] = t.rk; });
      // NFL teams playing this week: anyone else is on bye and can't be a key player or count toward the projection
      var PLAY = {}, nPlay = 0; D.arr(r[6] && r[6].nflSchedule && r[6].nflSchedule.matchup).forEach(function(g){ D.arr(g.team).forEach(function(t){ if(t.id && !PLAY[t.id]){ PLAY[t.id] = 1; nPlay++; } }); });
      function plays(tm){ return !nPlay || !tm || !!PLAY[tm]; }
      function hurt(id){ var x = D.INJ && D.INJ[id]; return !!(x && /^(OUT|IR|SUS|PUP)$/.test(x.k)); }
      var PO = { QB:0, RB:1, WR:2, TE:3, PK:4, K:4, Def:5, DEF:5 };
      return D.players(ids).then(function(){
        function best(fid){
          var pool = (RO[fid] || []).map(function(id){ var i = D.pinfo(id); return { id:id, pos:i[1], tm:i[2], p:PJ[id] || 0 }; }).filter(function(x){ return D.OURPOS[x.pos] && plays(x.tm) && !hurt(x.id); }).sort(function(a, b){ return b.p - a.p; });
          var pick = [], used = {}, cnt = {};
          slots.forEach(function(s){ pool.filter(function(x){ return x.pos === s.pos; }).slice(0, s.min).forEach(function(x){ pick.push(x); used[x.id] = 1; cnt[s.pos] = (cnt[s.pos] || 0) + 1; }); });
          pool.forEach(function(x){ if(pick.length >= tot || used[x.id]) return; var s = slots.filter(function(y){ return y.pos === x.pos; })[0]; if(s && (cnt[x.pos] || 0) >= s.max) return; pick.push(x); used[x.id] = 1; cnt[x.pos] = (cnt[x.pos] || 0) + 1; });
          return { proj:pick.reduce(function(a, x){ return a + x.p; }, 0), key:pick[0] || null, keys:pick.filter(function(x){ return x.p > 0; }).slice(0, 3) };
        }
        function byes(fid){ return nPlay ? (RO[fid] || []).map(function(id){ var i = D.pinfo(id); return { id:id, pos:i[1], tm:i[2] }; }).filter(function(x){ return D.OURPOS[x.pos] && x.tm && !PLAY[x.tm]; }).sort(function(a, b){ return (PO[a.pos] == null ? 9 : PO[a.pos]) - (PO[b.pos] == null ? 9 : PO[b.pos]); }) : []; }
        return M.map(function(m){
          var F = D.arr(m.franchise); if(F.length !== 2) return null;
          var a = F.filter(function(x){ return x.isHome !== '1'; })[0] || F[0], h = F.filter(function(x){ return x !== a; })[0];
          var A = best(a.id), H = best(h.id), da = D.div(a.id), dh = D.div(h.id);
          return { a:a.id, h:h.id, pa:A.proj, ph:H.proj, ka:A.key, kh:H.key, ksa:A.keys, ksh:H.keys, ba:byes(a.id), bh:byes(h.id), ra:r[4].rec[a.id] || '', rh:r[4].rec[h.id] || '', pwa:PW[a.id], pwh:PW[h.id], div:!!(da && dh && da.k === dh.k), gap:Math.abs(A.proj - H.proj) };
        }).filter(Boolean).sort(function(x, y){ return (x.gap - y.gap); });
      });
      }
    });
  };
  // the games in a playoff week, from the bracket: [[a, b], …] with the higher seed first
  D.playoffGames = function(w){
    var PW = Object.keys(D.SEASON.playoffs || {}).map(Number).sort(); if(PW.indexOf(+w) < 0) return Promise.resolve([]);
    return D.bracket().then(function(B){ if(!B) return []; var G = +w === PW[0] ? B.R1 : +w === PW[1] ? B.SF : [B.FN, B.TP]; return G.filter(function(g){ return g && g.a && g.b; }).map(function(g){ return [g.a, g.b]; }); }).catch(function(){ return []; });
  };

  /* ---------- playoff odds (Standings page + trade check): Monte Carlo of Weeks (done+1)..13 under Dubcey rules ----------
     seeds 1-3 = division winners (record, then total points); 4-6 = next three best records; ranks 7-10 play the
     Week 14 Free-For-All with +100 / +50 / 0 / 0 head starts, top two scores get in. */
  var REG_END = D.SEASON.regEnd, FFA_BONUS = [100, 50, 0, 0];
  function rng(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var ODL = null;
  D.oddsLoad = function(){
    return ODL = ODL || Promise.all([D.api('leagueStandings'), D.api('schedule')]).then(function(r){
      var F = D.arr(r[0] && r[0].leagueStandings && r[0].leagueStandings.franchise).filter(function(f){ return D.NAME[f.id]; });
      var played = Math.max.apply(null, F.map(function(f){ return D.num(f.h2hw) + D.num(f.h2hl) + D.num(f.h2ht); }).concat(0));
      var W = D.arr(r[1] && r[1].schedule && r[1].schedule.weeklySchedule);
      return Promise.all([D.weeks(played), played < REG_END ? D.previews(played + 1).catch(function(){ return []; }) : []]).then(function(x){ return { F:F, played:played, W:W, hist:x[0], pv:x[1] }; });
    });
  };
  D.oddsRun = function(d, delta, sims, seed){
    var SIMS = sims || 10000, rnd = seed ? rng(seed) : Math.random, gauss = function(){ var u = 0, v = 0; while(!u) u = rnd(); while(!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    var T = {}, ids = d.F.map(function(f){ return f.id; });
    d.F.forEach(function(f){ T[f.id] = { id:f.id, w:D.num(f.h2hw) + D.num(f.h2ht) / 2, l:D.num(f.h2hl), pf:D.num(f.pf), sc:[] }; });
    d.hist.forEach(function(wk){ wk.forEach(function(x){ if(T[x.id] && x.s > 0) T[x.id].sc.push(x.s); }); });
    var PJ = {}; D.arr(d.pv).forEach(function(p){ if(p.pa > 0) PJ[p.a] = p.pa; if(p.ph > 0) PJ[p.h] = p.ph; });
    var all = [], lgAvg; ids.forEach(function(id){ all = all.concat(T[id].sc); }); lgAvg = all.length ? all.reduce(function(a, b){ return a + b; }, 0) / all.length : 600;
    // strength = half season average (regressed a little toward the league), half this week's best projected lineup
    ids.forEach(function(id){
      var t = T[id], n = t.sc.length, avg = n ? t.sc.reduce(function(a, b){ return a + b; }, 0) / n : lgAvg;
      var reg = (avg * n + lgAvg * 2) / (n + 2), sd = n > 1 ? Math.sqrt(t.sc.reduce(function(a, b){ return a + (b - avg) * (b - avg); }, 0) / (n - 1)) : 90;
      t.avg = avg; t.mu = (PJ[id] ? .5 * reg + .5 * PJ[id] : reg) + ((delta && delta[id]) || 0); t.sd = Math.max(70, Math.min(140, sd)); t.proj = PJ[id] || 0;
    });
    var G = []; d.W.forEach(function(wk){ var n = D.num(wk.week); if(n <= d.played || n > REG_END) return; D.arr(wk.matchup).forEach(function(m){ var f = D.arr(m.franchise); if(f.length === 2 && T[f[0].id] && T[f[1].id]) G.push([f[0].id, f[1].id]); }); });
    var C = {}; ids.forEach(function(id){ C[id] = { po:0, div:0, top:0, ffa:0, ffaIn:0, bye:0, seed:[0,0,0,0,0,0,0,0,0,0,0,0] }; });
    var better = function(S){ return function(a, b){ return S[b].w - S[a].w || S[b].pf - S[a].pf; }; };
    for(var k = 0; k < SIMS; k++){
      var S = {}, form = {};
      ids.forEach(function(id){ var t = T[id]; S[id] = { w:t.w, pf:t.pf }; form[id] = t.mu + gauss() * 30; }); // season-long form: some teams are just better or worse than they've looked
      for(var g = 0; g < G.length; g++){
        var a = G[g][0], b = G[g][1], sa = form[a] + gauss() * T[a].sd, sb = form[b] + gauss() * T[b].sd;
        S[a].pf += sa; S[b].pf += sb; if(sa >= sb) S[a].w++; else S[b].w++;
      }
      var cmp = better(S), dw = D.DIVS.map(function(dv){ return dv.ids.filter(function(id){ return S[id]; }).sort(cmp)[0]; }).filter(Boolean).sort(cmp);
      var rest = ids.filter(function(id){ return dw.indexOf(id) < 0; }).sort(cmp), order = dw.concat(rest);
      order.forEach(function(id, i){ C[id].seed[i]++; if(i < 6) C[id].po++; });
      dw.forEach(function(id){ C[id].div++; C[id].top++; });
      var ffa = order.slice(6, 10).map(function(id, i){ C[id].ffa++; return { id:id, s:form[id] + gauss() * T[id].sd + FFA_BONUS[i], i:i }; }).sort(function(x, y){ return y.s - x.s || x.i - y.i; });
      ffa.slice(0, 2).forEach(function(x){ C[x.id].po++; C[x.id].ffaIn++; });
    }
    var L = ids.map(function(id){ var c = C[id], t = T[id]; return { id:id, w:t.w, l:t.l, pf:t.pf, mu:t.mu, proj:t.proj, avg:t.avg, po:c.po / SIMS, div:c.div / SIMS, top:c.top / SIMS, ffa:c.ffa / SIMS, ffaIn:c.ffa ? c.ffaIn / c.ffa : 0, seed:c.seed.map(function(n){ return n / SIMS; }) }; });
    L.sort(function(a, b){ return b.po - a.po || b.top - a.top || b.w - a.w || b.pf - a.pf; });
    return { played:d.played, left:REG_END - d.played, list:L, games:G.length };
  };

  /* ---------- By the Numbers + Records Watch: auto-written from finished weeks, standings and the record book ----------
     fills any element with id="nums" (home and Dispatch rails) */
  D.numbers = function(){
    return Promise.all([D.doneWeek(), fetch('data/history.json').then(function(r){ return r.json(); }).catch(function(){ return null; }), D.api('leagueStandings').catch(function(){ return null; })]).then(function(r){
      var w = Math.min(r[0].w, D.SEASON.regEnd), H = r[1], ST = D.arr(r[2] && r[2].leagueStandings && r[2].leagueStandings.franchise).filter(function(f){ return D.NAME[f.id]; });
      if(!w) return null;
      return D.weeks(w).then(function(W){
        var wk = W[w - 1] || [], N = [], RW = [], nf = function(v){ return D.pts(Math.round(v * 100) / 100); }, sn = function(id){ return D.SHORT[id] || id; };
        var byId = {}; wk.forEach(function(x){ byId[x.id] = x; });
        if(wk.length){
          var hi = wk.slice().sort(function(a, b){ return b.s - a.s; })[0], lo = wk.slice().sort(function(a, b){ return a.s - b.s; })[0], bn = wk.slice().sort(function(a, b){ return b.bench - a.bench; })[0];
          var games = wk.filter(function(x){ return x.opp && x.id < x.opp && byId[x.opp]; }).map(function(x){ var o = byId[x.opp]; return { a:x, b:o, m:Math.abs(x.s - o.s), win:x.s >= o.s ? x : o, lose:x.s >= o.s ? o : x }; });
          var cl = games.slice().sort(function(a, b){ return a.m - b.m; })[0], bl = games.slice().sort(function(a, b){ return b.m - a.m; })[0];
          N.push({ id:hi.id, k:'HIGH SCORE', t:sn(hi.id) + ' put up ' + nf(hi.s) + '.' });
          N.push({ id:lo.id, k:'LOW SCORE', t:sn(lo.id) + ' scored ' + nf(lo.s) + ', the low score of the week.' });
          if(bn.bench > 0) N.push({ id:bn.id, k:'POINTS ON THE BENCH', t:sn(bn.id) + ' left ' + nf(bn.bench) + ' sitting.' });
          if(cl) N.push({ id:cl.win.id, k:'CLOSEST GAME', t:sn(cl.win.id) + ' over ' + sn(cl.lose.id) + ' by ' + nf(cl.m) + '.' });
          if(bl && bl !== cl) N.push({ id:bl.win.id, k:'BIGGEST BLOWOUT', t:sn(bl.win.id) + ' beat ' + sn(bl.lose.id) + ' by ' + nf(bl.m) + '.' });
          var sb = {}; W.forEach(function(L){ L.forEach(function(x){ sb[x.id] = (sb[x.id] || 0) + x.bench; }); });
          var sbt = Object.keys(sb).sort(function(a, b){ return sb[b] - sb[a]; })[0]; if(sbt) N.push({ id:sbt, k:'SEASON BENCH LEADER', t:sn(sbt) + ' has benched ' + Math.round(sb[sbt]).toLocaleString('en-US') + ' points this year.' });
        }
        if(H && H.records){
          var tbl = function(cat, title){ return (H.records[cat] || []).filter(function(t){ return t.t === title; })[0]; }, val = function(row, i){ return parseFloat(String(row[i]).replace(/,/g, '')) || 0; };
          var ord = function(n){ var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
          var cnt = function(n){ return n === 1 ? 'one' : n === 2 ? 'two' : n === 3 ? 'three' : String(n); };
          // single-game top 10
          var tg = tbl('game', 'Most Points Scored \u2014 Single Game'), best = null;
          W.forEach(function(L, i){ L.forEach(function(x){ if(!best || x.s > best.s) best = { id:x.id, s:x.s, w:i + 1 }; }); });
          if(tg && best){ var rk = tg.r.filter(function(r){ return val(r, 1) > best.s; }).length + 1; if(rk <= tg.r.length) RW.push({ id:best.id, k:'SINGLE GAME', t:sn(best.id) + '\u2019s ' + nf(best.s) + ' in Week ' + best.w + ' ranks ' + ord(rk) + ' all-time. The record is ' + tg.r[0][1] + ' (' + tg.r[0][2] + ', ' + tg.r[0][3] + ').' }); }
          ST.forEach(function(f){
            var g = D.num(f.h2hw) + D.num(f.h2hl) + D.num(f.h2ht), m = /^([WL])(\d+)/.exec(f.strk || ''), n = m ? +m[2] : 0, RE = D.SEASON.regEnd;
            if(m && m[1] === 'L' && D.num(f.h2hw) === 0 && n >= 5){ var ls = tbl('season', 'Loss Streak to Start Season'); if(ls){ var rec = val(ls.r[0], 1), gap = rec - n; RW.push({ id:f.id, k:'WORST START EVER', t:sn(f.id) + ' is 0-' + n + '. ' + (gap > 0 ? cnt(gap).replace(/^./, function(c){ return c.toUpperCase(); }) + ' more loss' + (gap > 1 ? 'es' : '') + ' ties the worst start in league history (0-' + rec + ', ' + ls.r[0][2] + ' ' + ls.r[0][3] + ').' : gap === 0 ? 'That ties the worst start in league history.' : 'That\u2019s the worst start in league history.') }); } }
            else if(m && m[1] === 'W' && n >= 5){ var ws = tbl('season', 'Regular Season Win Streak (One Season)'); if(ws){ var r2 = ws.r.filter(function(r){ return val(r, 1) > n; }).length + 1; RW.push({ id:f.id, k:'WIN STREAK', t:sn(f.id) + ' has won ' + n + ' straight' + (r2 <= ws.r.length ? ', tied for ' + ord(r2) + ' on the single-season list' : '') + '. The record is ' + ws.r[0][1] + ' (' + ws.r[0][2] + ', ' + ws.r[0][3] + ').' }); } }
            else if(m && m[1] === 'L' && n >= 6){ var lx = tbl('season', 'Regular Season Loss Streak (One Season)'); if(lx){ var g2 = val(lx.r[0], 1) - n; RW.push({ id:f.id, k:'LOSING STREAK', t:sn(f.id) + ' has lost ' + n + ' straight. ' + (g2 > 0 ? g2 + ' more and it ties the record (' + lx.r[0][1] + ', ' + lx.r[0][2] + ' ' + lx.r[0][3] + ').' : 'That\u2019s the record.') }); } }
            if(g >= 4){ var pace = D.num(f.pf) / g * RE, mp = tbl('season', 'Most Points \u2014 Single Season'), fp = tbl('season', 'Fewest Points \u2014 Single (Complete) Season');
              if(mp){ var r3 = mp.r.filter(function(r){ return val(r, 1) > pace; }).length + 1; if(r3 <= Math.min(5, mp.r.length)) RW.push({ id:f.id, k:'POINTS PACE', t:sn(f.id) + ' is on pace for ' + Math.round(pace).toLocaleString('en-US') + ' points, which would rank ' + ord(r3) + ' all-time.' }); }
              if(fp){ var r4 = fp.r.filter(function(r){ return val(r, 1) < pace; }).length + 1; if(r4 <= Math.min(5, fp.r.length)) RW.push({ id:f.id, k:'FEWEST POINTS PACE', t:sn(f.id) + ' is on pace for ' + Math.round(pace).toLocaleString('en-US') + ' points, ' + ord(r4) + '-fewest ever.' }); } }
          });
        }
        return { w:w, nums:N, watch:RW };
      });
    });
  };
  D.numbersBox = function(el){
    D.numbers().then(function(o){
      if(!o || (!o.nums.length && !o.watch.length)) return;
      var row = function(x){ return '<div class="nb"><img src="' + D.helm(x.id) + '" alt=""><div><b class="mono">' + D.esc(x.k) + '</b><span>' + D.esc(x.t) + '</span></div></div>'; };
      el.innerHTML = (o.nums.length ? '<div class="bar mono"><span>BY THE NUMBERS</span><span>WEEK ' + o.w + '</span></div>' + o.nums.map(row).join('') : '') +
        (o.watch.length ? '<div class="bar mono"><span>RECORDS WATCH</span><span>VS THE RECORD BOOK</span></div>' + o.watch.map(row).join('') : '');
      el.hidden = false;
    }).catch(function(){});
  };
  setTimeout(function(){ var el = D.$('nums'); if(el) D.numbersBox(el); }, 0);

  // auto-written Dispatch pieces: preview cards and the power rankings story
  D.previewCard = function(p){
    var side = function(id, pj, k, rec, pw){ var i = k ? D.pinfo(k.id) : null; return '<div class="pvt"><img src="' + D.helm(id) + '" alt=""><b>' + D.esc(D.SHORT[id]) + '</b><span class="mono">' + D.esc(rec) + (pw ? ' \u00b7 PWR ' + pw : '') + '</span><em>' + (pj ? D.pts(Math.round(pj * 100) / 100) : '\u2013') + '</em>' + (i ? '<i class="mono">KEY: ' + D.esc(i[0]) + ' (' + D.esc(i[1]) + ') ' + (k.p ? D.pts(k.p) : '') + '</i>' : '') + '</div>'; };
    var fav = p.pa === p.ph ? '' : (p.pa > p.ph ? p.a : p.h);
    return '<div class="pv' + (p.div ? ' dv' : '') + '"><div class="pvk mono">' + (p.div ? 'DIVISION GAME' : 'MATCHUP') + (fav ? ' \u00b7 ' + D.esc(D.SHORT[fav]).toUpperCase() + ' BY ' + D.pts(Math.round(p.gap * 100) / 100) : '') + '</div><div class="pvg">' + side(p.a, p.pa, p.ka, p.ra, p.pwa) + '<span class="pvat mono">@</span>' + side(p.h, p.ph, p.kh, p.rh, p.pwh) + '</div>' + (p.txt ? '<div class="pvw"><h4>' + D.esc(p.txt.head) + '</h4><p>' + D.esc(p.txt.text) + '</p></div>' : '') + '</div>';
  };
  D.powerStory = function(PR){
    var L = PR.list, t = L[0], up = L.slice().sort(function(a, b){ return b.mv - a.mv; })[0], dn = L.slice().sort(function(a, b){ return a.mv - b.mv; })[0], last = L[L.length - 1];
    var txt = D.esc(D.NAME[t.id]) + ' sits at No. 1 after Week ' + PR.week + ', going ' + t.apw + '-' + t.apl + ' against the whole league.';
    if(up && up.mv > 0) txt += ' ' + D.esc(D.SHORT[up.id]) + ' climbed ' + up.mv + ' spot' + (up.mv > 1 ? 's' : '') + ' to No. ' + up.rk + '.';
    if(dn && dn.mv < 0) txt += ' ' + D.esc(D.SHORT[dn.id]) + ' fell ' + (-dn.mv) + ' to No. ' + dn.rk + '.';
    txt += ' ' + D.esc(D.SHORT[last.id]) + ' brings up the rear.';
    return { id:t.id, kick:'POWER RANKINGS \u00b7 WEEK ' + PR.week, head:D.esc(D.SHORT[t.id]) + ' on top', body:txt, top5:L.slice(0, 5) };
  };

  // player names, cached in the browser for a day
  var PK = 'dcPlayers', PI = null;
  D.players = function(ids){
    if(!PI){ try{ var c = JSON.parse(localStorage.getItem(PK) || '{}'); PI = (c.at && Date.now() - c.at < 864e5) ? c.p : {}; }catch(e){ PI = {}; } }
    var need = ids.filter(function(id){ return id && !PI[id]; }), jobs = [];
    for(var i = 0; i < need.length; i += 150) jobs.push(D.api('players', 'PLAYERS=' + need.slice(i, i + 150).join(',')));
    return Promise.all(jobs).then(function(rs){
      rs.forEach(function(j){ D.arr(j && j.players && j.players.player).forEach(function(p){ var n = String(p.name).split(', '); PI[p.id] = [n[1] ? n[1] + ' ' + n[0] : p.name, p.position || '', p.team || '']; }); });
      if(need.length){ try{ localStorage.setItem(PK, JSON.stringify({ at:Date.now(), p:PI })); }catch(e){} }
      return PI;
    }).catch(function(){ return PI; });
  };
  // NFL team logos + player headshots
  var NFLX = { GBP:'gb', KCC:'kc', NEP:'ne', NOS:'no', SFO:'sf', TBB:'tb', LVR:'lv', JAC:'jax', WAS:'wsh', LAR:'lar', LAC:'lac', OAK:'lv', SDC:'lac', STL:'lar' };
  D.nflLogo = function(t){ t = String(t || '').toUpperCase(); if(!t || t === 'FA') return 'h/logo.webp'; return 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/' + (NFLX[t] || t.toLowerCase()) + '.png&w=100&h=100'; }; // ESPN's resizer: 100px instead of the 500px original
  D.photo = function(id, team, pos){ return /^(Def|DEF|TMDEF|ST)$/.test(pos || '') ? D.nflLogo(team) : 'https://www.mflscripts.com/playerImages_80x107/mfl_' + id + '.png'; };
  D.face = function(id, pos, team, big){ var lg = D.nflLogo(team); return '<span class="face' + (big ? ' big' : '') + '"' + (big ? '' : ' data-card="' + D.esc(id) + '"') + '><img src="' + D.photo(id, team, pos) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' + lg + '\';this.className=\'lg\'"></span>'; };
  D.tlogo = function(team){ return team && team !== 'FA' ? '<img class="nl" src="' + D.nflLogo(team) + '" alt="' + D.esc(team) + '" title="' + D.esc(team) + '">' : ''; };
  D.OURPOS = { QB:1, RB:1, WR:1, TE:1 };
  // weekly stat lines for players ("245 PASS YDS · 2 PASS TD"), cached briefly in memory
  var SX = {}, WK = {};
  var ESPNX = { GBP:'GB', KCC:'KC', NEP:'NE', NOS:'NO', SFO:'SF', TBB:'TB', LVR:'LV', JAC:'JAX', WAS:'WSH' };
  function nkey(n){ return String(n || '').toLowerCase().replace(/[.'\u2019]/g, '').replace(/\s+(jr|sr|ii|iii|iv|v)$/, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(); }
  D.stats = function(w, ids, live){
    if(D.LOCAL){ if(SX.demo) return Promise.resolve(); return fetch('demo/stats.json').then(function(r){ return r.json(); }).then(function(o){ SX.demo = o; }).catch(function(){}); }
    var c = WK[w], now = Date.now();
    if(c && (!live || now - c.t < 20000)) return c.p;
    var p = fetch('/data/espn?W=' + w, { cache:'no-cache' }).then(function(r){ return r.json(); }).then(function(o){ WK[w].o = o || {}; }).catch(function(){ WK[w].o = WK[w].o || {}; });
    WK[w] = { t:now, p:p, o:(c && c.o) || null };
    return p;
  };
  D.statOf = function(w, id){
    if(D.LOCAL) return (SX.demo && SX.demo[id]) || '';
    var c = WK[w]; if(!c || !c.o) return '';
    var i = D.pinfo(id), nm = nkey(i[0]), tm = String(i[2] || '').toUpperCase(), s = c.o[nm + '|' + (ESPNX[tm] || tm)];
    if(s == null){ for(var k in c.o){ if(k.split('|')[0] === nm){ s = c.o[k]; break; } } }
    return s && s !== 'NO STATS' ? s : '';
  };
  // a whole week is one MFL call for every player who scored, shared by every page and player card
  var WSC = {};
  D.scores = function(w, ids){
    if(/^\d+$/.test(String(w))){
      var k = String(w); WSC[k] = WSC[k] || D.api('playerScores', 'W=' + w + '&YEAR=' + D.Y).then(function(j){ var o = {}; D.arr(j && j.playerScores && j.playerScores.playerScore).forEach(function(s){ if(s.score !== '' && s.score != null) o[s.id] = D.num(s.score); }); return o; }).catch(function(){ delete WSC[k]; return null; });
      return WSC[k].then(function(all){ var o = {}; if(all) ids.forEach(function(id){ if(id in all) o[id] = all[id]; }); return o; });
    }
    var jobs = []; for(var i = 0; i < ids.length; i += 100) jobs.push(D.api('playerScores', 'W=' + w + '&YEAR=' + D.Y + '&PLAYERS=' + ids.slice(i, i + 100).join(',')).catch(function(){ return null; }));
    return Promise.all(jobs).then(function(rs){ var o = {}; rs.forEach(function(j){ D.arr(j && j.playerScores && j.playerScores.playerScore).forEach(function(s){ if(s.score !== '' && s.score != null) o[s.id] = D.num(s.score); }); }); return o; });
  };
  D.pinfo = function(id){ return (PI && PI[id]) || ['Player ' + id, '', '']; };

  D.records = function(){
    return D.api('leagueStandings').then(function(j){
      var R = {}, order = [], ST = {};
      D.arr(j && j.leagueStandings && j.leagueStandings.franchise).forEach(function(f){ if(!D.NAME[f.id]) return; var t = D.num(f.h2ht); R[f.id] = D.num(f.h2hw) + '-' + D.num(f.h2hl) + (t ? '-' + t : ''); ST[f.id] = { w:D.num(f.h2hw), l:D.num(f.h2hl), t:t, pf:D.num(f.pf) }; order.push(f.id); });
      return { rec:R, order:order, st:ST };
    }).catch(function(){ return { rec:{}, order:D.IDS.slice(), st:{} }; });
  };

  // ---------- sign-in ----------
  var ME = null;
  // real money (dues, fines, the penalty pool, prize pots) is for signed-in members only: owners, the commish and press passes.
  // pages mark money bits with class dcm (shown signed in) / dcnm (shown signed out); <html class="dcin"> flips them
  D.authed = function(){ return D.me().then(function(m){ return !!(m && (m.franchise || m.media)); }).catch(function(){ return false; }); };
  D.me = function(){
    if(ME) return ME;
    if(D.LOCAL){ var f = ''; try{ f = localStorage.getItem('dcDemoMe') || ''; }catch(e){} if(f === 'media'){ ME = Promise.resolve({ user:'Demo Writer', franchise:'', media:true, title:'Senior Writer', mid:'mdemo' }); return ME; } ME = Promise.resolve(f ? { user:'demo', franchise:f, commish:D.COMMISH.indexOf(f) > -1, clerk:D.CLERK.indexOf(f) > -1 || D.COMMISH.indexOf(f) > -1 } : {}); return ME; }
    ME = fetch('/auth/me', { credentials:'same-origin' }).then(function(r){ return r.json(); }).catch(function(){ return {}; });
    return ME;
  };
  function signIn(){
    var v = document.createElement('div'); v.className = 'veil';
    v.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="Sign in"><div class="bar mono"><span>OWNER SIGN-IN</span><button type="button" aria-label="Close" data-x>\u00d7</button></div>' +
      '<img class="hero" src="img/hocking-hills-2026.webp" alt="Dubcey Fantasy Football \u00b7 Hocking Hills 2026">' +
      '<form><h2>Owners only</h2><p>Sign in with the email and password you use for MyFantasyLeague to set lineups, bid on waivers and make trades right here.</p>' +
      '<div class="err" hidden></div>' +
      '<label class="mono">MFL email or username<input name="username" type="text" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="you@example.com" required></label>' +
      '<label class="mono">Password<input name="password" type="password" autocomplete="current-password" required></label>' +
      '<button class="btn" type="submit">SIGN IN</button>' +
      '<div class="fine mono">Your password goes straight to MFL to sign you in. This site never stores it.</div><button type="button" class="pswap mono" data-press>DUBCEY MEDIA? SIGN IN WITH YOUR PRESS PASS \u2192</button></form></div>';
    document.body.appendChild(v);
    var form = v.querySelector('form'), err = v.querySelector('.err'), btn = form.querySelector('button');
    function close(){ v.remove(); }
    v.addEventListener('click', function(e){ if(e.target === v || e.target.hasAttribute('data-x')) close(); });
    document.addEventListener('keydown', function k(e){ if(e.key === 'Escape'){ close(); document.removeEventListener('keydown', k); } });
    form.username.focus();
    var press = false;
    v.querySelector('[data-press]').addEventListener('click', function(){
      press = !press; err.hidden = true;
      form.querySelector('h2').textContent = press ? 'Dubcey Media' : 'Owners only';
      form.querySelector('p').textContent = press ? 'Sign in with the name and password from your press pass to post stories, quick hits and player graphics.' : 'Sign in with the email and password you use for MyFantasyLeague to set lineups, bid on waivers and make trades right here.';
      form.username.parentNode.firstChild.textContent = press ? 'Press name' : 'MFL email or username'; form.username.placeholder = press ? 'Your name' : 'you@example.com';
      form.querySelector('.fine').hidden = press; this.textContent = press ? '\u2190 BACK TO OWNER SIGN-IN' : 'DUBCEY MEDIA? SIGN IN WITH YOUR PRESS PASS \u2192';
      v.querySelector('.bar span').textContent = press ? 'PRESS SIGN-IN' : 'OWNER SIGN-IN'; form.username.focus();
    });
    form.addEventListener('submit', function(e){
      e.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = 'SIGNING IN\u2026';
      var body = { username:form.username.value.trim(), password:form.password.value };
      if(press){
        var pg = D.LOCAL ? Promise.resolve({ ok:true }) : fetch('/press/login', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ name:body.username, password:body.password }) }).then(function(r){ return r.json(); });
        pg.then(function(r){ if(r && r.ok){ if(D.LOCAL){ try{ localStorage.setItem('dcDemoMe', 'media'); }catch(e){} } location.href = D.href('press'); return; } throw (r && r.error) || 'Sign-in failed.'; })
          .catch(function(m){ err.textContent = typeof m === 'string' ? m : 'Couldn\u2019t reach the site. Try again.'; err.hidden = false; btn.disabled = false; btn.textContent = 'SIGN IN'; });
        return;
      }
      var go = D.LOCAL ? Promise.resolve({ ok:true, franchise:'0001' }) : fetch('/auth/login', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(function(r){ return r.json(); });
      go.then(function(r){
        if(r && r.ok){ if(D.LOCAL){ try{ localStorage.setItem('dcDemoMe', r.franchise); }catch(e){} } location.reload(); return; }
        throw (r && r.error) || 'Sign-in failed.';
      }).catch(function(m){ err.textContent = typeof m === 'string' ? m : 'Couldn\u2019t reach MFL. Try again.'; err.hidden = false; btn.disabled = false; btn.textContent = 'SIGN IN'; });
    });
  }
  D.signIn = signIn;
  function signOut(){
    if(D.LOCAL){ try{ localStorage.removeItem('dcDemoMe'); }catch(e){} location.reload(); return; }
    fetch('/auth/logout', { credentials:'same-origin' }).then(function(){ location.reload(); });
  }

  // ---------- header ----------
  var NAV = [['scores', 'SCORES'], ['nfl', 'NFL GAMES'], ['standings', 'STANDINGS'], ['schedule', 'SCHEDULE'], ['teams', 'TEAMS'], ['players', 'PLAYERS'], ['wire', 'THE WIRE'], ['dispatch', 'DISPATCH'], ['history', 'HISTORY'], ['finances', 'FINANCES'], ['rules', 'BYLAWS'], ['myteam', 'MY TEAM'], ['ideas', 'SUGGESTION BOX'], ['clerk', 'CLERK\u2019S OFFICE']];
  // top menu: six sections, most with a dropdown of their pages and tabs
  var GROUPS = [
    { t:'SCORES', p:['scores', 'nfl'], items:[['scores', 'LEAGUE SCORES'], ['nfl', 'NFL GAMES']] },
    { t:'LEAGUE', p:['standings', 'schedule', 'teams', 'bracket', 'bowl'], items:[['bowl', 'DUBCEY BOWL'], ['bracket', 'PLAYOFF BRACKET'], ['standings', 'STANDINGS'], ['standings#power', 'POWER RANKINGS'], ['standings#odds', 'PLAYOFF ODDS'], ['schedule', 'SCHEDULE'], ['teams', 'TEAMS'], ['teams#all', 'ALL ROSTERS']] },
    { t:'PLAYERS', p:['players', 'wire'], items:[['players', 'ALL PLAYERS'], ['players#top', 'TOP SCORERS'], ['players#news', 'NEWS & INJURIES'], ['wire', 'THE WIRE']] },
    { t:'DISPATCH', p:['dispatch'], href:'dispatch' },
    { t:'HISTORY', p:['history','rfa-history','vault'], items:[['history#champions', 'CHAMPIONS'], ['history#teams', 'TROPHY CASE'], ['history#h2h', 'HEAD-TO-HEAD'], ['history#records', 'RECORDS'], ['history#standings', 'PAST STANDINGS'], ['history#rosters', 'ROSTERS'], ['history#drafts', 'DRAFTS'], ['rfa-history', 'RFA HISTORY'], ['history#defunct', 'DEFUNCT'], ['vault', 'THE VAULT']] },
    { t:'CLUBHOUSE', p:['clubhouse', 'finances', 'rules', 'clerk', 'rfa', 'lottery', 'probowl', 'helmets', 'ideas'], items:[['clubhouse', 'CLUBHOUSE HOME'], ['finances', 'FINANCES'], ['rules', 'BYLAWS'], ['clerk', 'CLERK\u2019S OFFICE'], ['lottery', 'ROOKIE LOTTERY'], ['rfa', 'RFA'], ['probowl', 'PRO BOWL'], ['helmets', 'HELMET LAB'], ['ideas', 'SUGGESTION BOX']] },
    { t:'MY TEAM', p:['myteam'], href:'myteam', cls:'ngmt' }
  ];
  function gHref(x){ var i = x.indexOf('#'); return i < 0 ? D.href(x) : D.href(x.slice(0, i)) + x.slice(i); }
  function navHTML(active){
    return GROUPS.map(function(g){ var on = g.p.indexOf(active) > -1;
      if(!g.items) return '<div class="ng' + (g.cls ? ' ' + g.cls : '') + '"><a class="nt' + (on ? ' on' : '') + '" href="' + gHref(g.href) + '">' + g.t + '</a></div>';
      return '<div class="ng"><a class="nt' + (on ? ' on' : '') + '" href="' + gHref(g.items[0][0]) + '" aria-haspopup="true">' + g.t + '<i class="car" aria-hidden="true">\u25be</i></a><div class="ndd" role="menu">' +
        g.items.map(function(x){ var pg = x[0].split('#')[0], cur = pg === active && (x[0].indexOf('#') < 0 ? !location.hash || location.hash === '#' : location.hash.indexOf(x[0].slice(x[0].indexOf('#'))) === 0);
          return '<a role="menuitem" class="' + (cur ? 'on' : '') + (x[0] === 'finances' ? ' dcm' : '') + '" href="' + gHref(x[0]) + '">' + x[1] + '</a>'; }).join('') + '</div></div>';
    }).join('');
  }
  D.shell = function(active){
    var top = D.$('top');
    top.innerHTML = '<div class="in"><a class="brand" href="' + D.href('') + '" aria-label="Dubcey Chronicle home"><span class="bh"><img src="' + D.helm('x') + '" alt=""><span class="bp mono">EST. 2001</span></span><span class="wm"><b>Dubcey</b><span class="wmr"><span class="b26 mono">\u201926</span><i class="mono">Chronicle</i></span></span></a>' +
      '<nav class="nav navg mono">' + navHTML(active) + '</nav>' +
      '<div class="who" id="who"></div></div>';
    mobileNav(active);
    return Promise.all([D.me(), D.teamsReady]).then(function(x){
      var me = x[0], w = D.$('who');
      document.documentElement.classList.toggle('dcin', !!(me && (me.franchise || me.media)));
      var bi = top.querySelector('.brand img'); if(bi) bi.src = D.helm('x');
      if(me && me.media){
        w.innerHTML = '<a class="mine press" href="' + D.href('press') + '" title="Press Desk"><img class="ppass xs" src="' + D.PRESS_SM + '" alt=""><b>' + D.esc(me.user) + '</b></a><span class="outs"><a class="out mono' + (active === 'press' ? ' on' : '') + '" href="' + D.href('press') + '">PRESS DESK</a><button class="out mono" type="button">SIGN OUT</button></span>';
        w.querySelector('button.out').addEventListener('click', signOut);
      } else if(me && me.franchise){
        w.innerHTML = '<a class="mine" href="' + D.href('myteam') + '" title="' + D.esc(D.NAME[me.franchise]) + '"><img src="' + D.helm(me.franchise) + '" alt=""><b>' + D.esc(D.SHORT[me.franchise] || 'MY TEAM') + '</b></a>' + '<span class="outs"><a class="out mono' + (active === 'ideas' ? ' on' : '') + '" href="' + D.href('ideas') + '" title="Report a bug or suggest a feature">SUGGEST</a>' + (me.commish ? '<a class="out mono' + (active === 'commish' ? ' on' : '') + '" href="' + D.href('commish') + '">COMMISH</a><a class="out mono' + (active === 'press' ? ' on' : '') + '" href="' + D.href('press') + '">PRESS</a>' : '') + '<button class="out mono" type="button">SIGN OUT</button></span>';
        w.querySelector('button.out').addEventListener('click', signOut);
      } else {
        w.innerHTML = '<button class="btn" type="button">SIGN IN</button>';
        w.querySelector('.btn').addEventListener('click', signIn);
      }
      mobileMe(me, active);
      return me || {};
    });
  };

  // ---------- phone navigation: bottom tab bar + full "More" sheet (CSS shows it under 761px) ----------
  var TABS = [['', 'HOME', 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z'], ['scores', 'SCORES', 'M4 5h16v14H4zM12 5v14M4 12h16'], ['standings', 'STANDINGS', 'M5 20V10M12 20V4M19 20v-7'], ['myteam', 'MY TEAM', 'M12 3c4.5 0 8 3 8 8v2l-2 1v4h-5l-1-3H7a3 3 0 0 1-3-3v-1c0-4.5 3.5-8 8-8z']];
  function ico(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function mobileNav(active){
    var old = document.getElementById('mbar'); if(old) old.remove(); old = document.getElementById('msheet'); if(old) old.remove();
    var inMore = !TABS.some(function(t){ return t[0] === (active || ''); }) && active !== 'home';
    var bar = document.createElement('nav'); bar.id = 'mbar'; bar.className = 'mbar mono'; bar.setAttribute('aria-label', 'Sections');
    bar.innerHTML = TABS.map(function(t){ var on = (t[0] || 'home') === (active || 'home'); return '<a href="' + D.href(t[0]) + '" class="' + (on ? 'on' : '') + '">' + ico(t[2]) + '<span>' + t[1] + '</span></a>'; }).join('') +
      '<button type="button" class="' + (inMore ? 'on' : '') + '" data-more aria-expanded="false">' + ico('M4 7h16M4 12h16M4 17h16') + '<span>MORE</span></button>';
    var sh = document.createElement('div'); sh.id = 'msheet'; sh.className = 'msheet'; sh.hidden = true;
    sh.innerHTML = '<div class="msb"><div class="msh mono"><span>THE DUBCEY CHRONICLE · ’26</span><button type="button" data-close aria-label="Close">×</button></div>' +
      GROUPS.filter(function(g){ return g.items; }).map(function(g){ return '<div class="msgh mono">' + g.t + '</div><div class="msg">' + g.items.map(function(x){ var pg = x[0].split('#')[0]; return '<a href="' + gHref(x[0]) + '" class="' + (pg === active && x[0].indexOf('#') < 0 ? 'on' : '') + (x[0] === 'finances' ? ' dcm' : '') + '">' + x[1].replace('THE ', '') + '</a>'; }).join('') + '</div>'; }).join('') +
      '<div class="msgh mono">MORE</div><div class="msg"><a href="' + D.href('dispatch') + '" class="' + (active === 'dispatch' ? 'on' : '') + '">DISPATCH</a></div>' +
      '<div class="msme" id="msme"></div></div>';
    document.body.appendChild(bar); document.body.appendChild(sh); document.body.classList.add('hasmbar');
    function set(open){ sh.hidden = !open; bar.querySelector('[data-more]').setAttribute('aria-expanded', open ? 'true' : 'false'); document.documentElement.classList.toggle('mlock', open); }
    bar.querySelector('[data-more]').addEventListener('click', function(){ set(sh.hidden); });
    sh.addEventListener('click', function(e){ if(e.target === sh || e.target.closest('[data-close]') || e.target.closest('.msg a')) set(false); });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && !sh.hidden) set(false); });
  }
  function mobileMe(me, active){
    var m = document.getElementById('msme'); if(!m) return;
    if(me && me.media){
      m.innerHTML = '<a class="msteam" href="' + D.href('press') + '"><img class="ppass xs" src="' + D.PRESS_SM + '" alt=""><span><b>' + D.esc(me.user) + '</b><i class="mono">' + D.esc((me.title || 'DUBCEY MEDIA').toUpperCase()) + ' \u00b7 PRESS DESK</i></span></a><div class="msrow mono"><button type="button" data-so>SIGN OUT</button></div>';
      m.querySelector('[data-so]').addEventListener('click', signOut);
    } else if(me && me.franchise){
      m.innerHTML = '<a class="msteam" href="' + D.href('myteam') + '"><img src="' + D.helm(me.franchise) + '" alt=""><span><b>' + D.esc(D.NAME[me.franchise]) + '</b><i class="mono">LINEUP · TRADES · WAIVERS</i></span></a>' +
        '<div class="msrow mono">' + (me.commish ? '<a href="' + D.href('commish') + '" class="' + (active === 'commish' ? 'on' : '') + '">COMMISH TOOLS</a><a href="' + D.href('press') + '" class="' + (active === 'press' ? 'on' : '') + '">PRESS DESK</a>' : '') + '<button type="button" data-so>SIGN OUT</button></div>';
      m.querySelector('[data-so]').addEventListener('click', signOut);
    } else {
      m.innerHTML = '<button class="btn msin" type="button">SIGN IN WITH MFL</button>';
      m.querySelector('.msin').addEventListener('click', signIn);
    }
  }

  /* ---------- Dubcey Media: bylined stories, quick hits and player graphics (posted from the Press Desk) ---------- */
  D.PRESS_IMG = 'h/press-pass.webp';
  D.PRESS_SM = 'h/press-pass-sm.webp';
  // the RDPC press pass; 'sm' is the little header/byline version
  D.pressPass = function(name, size){ return '<img class="ppass' + (size === 'sm' ? ' sm' : '') + '" src="' + (size === 'sm' ? D.PRESS_SM : D.PRESS_IMG) + '" alt="' + D.esc(name || 'RDPC') + ' press pass" title="' + D.esc(name || 'RDPC') + ' \u00b7 Dubcey Media">'; };
  var PRESS = null;
  D.press = function(){
    if(!PRESS) PRESS = Promise.all([D.content('stories'), D.content('hits'), D.content('pgfx')]).then(function(r){
      var st = (r[0] && r[0].items) || [], hi = (r[1] && r[1].items) || [], ph = D.photoList(r[2]), by = {};
      st = st.filter(function(x){ return !x.draft; }).sort(function(a, b){ return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at; });
      hi = hi.filter(function(x){ return !x.exp || x.exp > Date.now(); }).sort(function(a, b){ return b.at - a.at; });
      ph.forEach(function(x){ (x.players || []).forEach(function(q){ (by[q.id] = by[q.id] || []).push(x); }); });
      return { stories:st, hits:hi, photos:ph, gfx:by };
    }).catch(function(){ return { stories:[], hits:[], photos:[], gfx:{} }; });
    return PRESS;
  };
  // press photos (trade graphics, edits, anything): { items:[{ id, url, cap, players:[{id,n}], teams:[], at, by, mid }] }; older single-graphic map still read
  D.photoList = function(raw){
    raw = raw || {}; var L = (raw.items || []).slice();
    Object.keys(raw.map || {}).forEach(function(pid){ var g = raw.map[pid]; if(g && g.url) L.push({ id:'old' + pid, url:g.url, cap:'', players:[{ id:pid, n:g.n || '' }], teams:[], at:g.at || 0, by:g.by || '', mid:g.mid || '' }); });
    return L.sort(function(a, b){ return b.at - a.at; });
  };
  // a row of photo thumbnails; tapping one opens the viewer with the whole row
  D.photoStrip = function(L, cls){
    if(!L || !L.length) return '';
    var set = L.map(function(x){ return x.id; }).join(',');
    return '<div class="phs' + (cls ? ' ' + cls : '') + '" data-pset="' + D.esc(set) + '">' + L.map(function(x){ return '<button type="button" class="phx" data-photo="' + D.esc(x.id) + '"><img src="' + D.esc(D.pressImg(x.url)) + '" alt="" loading="lazy">' + (x.cap ? '<span>' + D.esc(x.cap) + '</span>' : '') + '</button>'; }).join('') + '</div>';
  };
  D.openPhotos = function(ids, id){
    D.press().then(function(P){
      var L = (ids && ids.length ? ids.map(function(k){ return P.photos.filter(function(x){ return x.id === k; })[0]; }).filter(Boolean) : P.photos), i = Math.max(0, L.map(function(x){ return x.id; }).indexOf(id));
      if(!L.length) return;
      var v = document.createElement('div'); v.className = 'phv'; document.body.appendChild(v); document.documentElement.classList.add('nos');
      function tags(x){ return (x.teams || []).map(function(t){ return D.NAME[t] ? '<a class="ptag" href="' + D.href('teams', 'f=' + t) + '"><img src="' + D.helm(t) + '" alt="">' + D.esc(D.SHORT[t]) + '</a>' : ''; }).join('') + (x.players || []).map(function(q){ return '<a class="ptag pl" href="#" data-card="' + D.esc(q.id) + '">' + D.esc(q.n) + '</a>'; }).join(''); }
      function show(){ var x = L[i];
        v.innerHTML = '<button type="button" class="phc" data-x aria-label="Close">\u00d7</button>' + (L.length > 1 ? '<button type="button" class="phn pv" data-pv aria-label="Previous">\u2039</button><button type="button" class="phn nx" data-nx aria-label="Next">\u203a</button>' : '') +
          '<figure><img src="' + D.esc(D.pressImg(x.url)) + '" alt="' + D.esc(x.cap || 'Press photo') + '"><figcaption>' + (x.cap ? '<b>' + D.esc(x.cap) + '</b>' : '') + '<span class="mono">' + D.esc(String(x.by || 'DUBCEY MEDIA').toUpperCase()) + ' \u00b7 ' + ago(x.at) + (L.length > 1 ? ' \u00b7 ' + (i + 1) + ' / ' + L.length : '') + '</span><div class="phtg">' + tags(x) + '</div></figcaption></figure>'; }
      function close(){ v.remove(); if(!document.querySelector('.pstv,#pcard:not([hidden])')) document.documentElement.classList.remove('nos'); document.removeEventListener('keydown', key); }
      function key(e){ if(e.key === 'Escape') close(); if(e.key === 'ArrowRight' && L.length > 1){ i = (i + 1) % L.length; show(); } if(e.key === 'ArrowLeft' && L.length > 1){ i = (i + L.length - 1) % L.length; show(); } }
      v.addEventListener('click', function(e){ var t = e.target; if(t === v || t.closest('[data-x]') || t.closest('[data-card]') || (t.tagName === 'FIGURE')) close(); else if(t.closest('[data-nx]')){ i = (i + 1) % L.length; show(); } else if(t.closest('[data-pv]')){ i = (i + L.length - 1) % L.length; show(); } });
      document.addEventListener('keydown', key); show();
    });
  };
  document.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('[data-photo]'); if(!b || b.closest('.pdg')) return; e.preventDefault(); var c = b.closest('[data-pset]'); D.openPhotos(c ? c.getAttribute('data-pset').split(',') : null, b.getAttribute('data-photo')); });
  D.pressImg = function(u){ return D.LOCAL && /^dcImg:/.test(u || '') ? (localStorage.getItem(u) || '') : u || ''; };
  function ago(t){ var m = (Date.now() - t) / 6e4; if(m < 60) return Math.max(1, Math.round(m)) + 'M AGO'; if(m < 1440) return Math.round(m / 60) + 'H AGO'; if(m < 10080) return Math.round(m / 1440) + 'D AGO'; return new Date(t).toLocaleDateString('en-US', { month:'short', day:'numeric' }).toUpperCase(); }
  D.ago = ago;
  function byline(s){ return '<span class="byl mono">BY ' + D.esc(String(s.by || 'DUBCEY MEDIA').toUpperCase()) + (s.byT ? ' \u00b7 ' + D.esc(String(s.byT).toUpperCase()) : '') + ' \u00b7 ' + ago(s.at) + '</span>'; }
  function lede(t, n){ t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '\u2026' : t; }
  // a story teaser; tap opens the full story
  D.storyCard = function(s, small){
    var im = D.pressImg(s.img), ph = im ? '<img class="psi" src="' + D.esc(im) + '" alt="" loading="lazy">' : (s.teams && s.teams[0] ? '<img class="psh" src="' + D.helm(s.teams[0]) + '" alt="" loading="lazy">' : '<span class="psn mono">DUBCEY<br>MEDIA</span>');
    return '<a class="pst' + (small ? ' sm' : '') + (s.pin ? ' pinned' : '') + '" href="' + D.href('dispatch', 's=' + s.id) + '" data-story="' + D.esc(s.id) + '"><div class="psp">' + ph + '</div><div class="psb">' + (s.kick ? '<div class="kick mono">' + D.esc(s.kick) + '</div>' : '') + '<h3>' + D.esc(s.head) + '</h3>' + (small ? '' : '<p>' + D.esc(lede(s.body, 170)) + '</p>') + byline(s) + '</div></a>';
  };
  D.storyFull = function(s){
    var im = D.pressImg(s.img), body = String(s.body || '').split(/\n\s*\n|\n/).filter(function(x){ return x.trim(); }).map(function(x){ return '<p>' + D.esc(x.trim()) + '</p>'; }).join('');
    var tags = (s.teams || []).map(function(id){ return D.NAME[id] ? '<a class="ptag" href="' + D.href('teams', 'f=' + id) + '"><img src="' + D.helm(id) + '" alt="">' + D.esc(D.SHORT[id]) + '</a>' : ''; }).join('') +
      (s.players || []).map(function(p){ return '<a class="ptag pl" href="#" data-card="' + D.esc(p.id) + '">' + D.esc(p.n) + '</a>'; }).join('');
    return '<article class="pfull">' + (im ? '<img class="pfi" src="' + D.esc(im) + '" alt="">' : '') + '<div class="pfb">' + (s.kick ? '<div class="kick mono">' + D.esc(s.kick) + '</div>' : '') + '<h1>' + D.esc(s.head) + '</h1>' + byline(s) + '<div class="pft">' + body + '</div>' + (tags ? '<div class="ptags">' + tags + '</div>' : '') + '</div></article>';
  };
  D.openStory = function(id){
    D.press().then(function(P){ var s = P.stories.filter(function(x){ return x.id === id; })[0]; if(!s) return;
      var v = document.createElement('div'); v.className = 'veil pstv'; v.innerHTML = '<div class="pss" role="dialog" aria-modal="true" aria-label="Story"><button type="button" class="wvx" data-x aria-label="Close">\u00d7</button>' + D.storyFull(s) + '</div>';
      document.body.appendChild(v); document.documentElement.classList.add('nos');
      function close(){ v.remove(); document.documentElement.classList.remove('nos'); }
      v.addEventListener('click', function(e){ if(e.target === v || e.target.closest('[data-x]')) close(); if(e.target.closest('[data-card]')) close(); });
      document.addEventListener('keydown', function k(e){ if(e.key === 'Escape'){ close(); document.removeEventListener('keydown', k); } });
    });
  };
  document.addEventListener('click', function(e){ var a = e.target.closest && e.target.closest('[data-story]'); if(a && !e.metaKey && !e.ctrlKey){ e.preventDefault(); D.openStory(a.getAttribute('data-story')); } });
  // drop the ticker + Press Box into any page that has #qhits / #pressSec
  D.pressMount = function(o){
    o = o || {};
    return D.press().then(function(P){
      var q = document.getElementById('qhits'); if(q) q.innerHTML = D.hitsHTML(P.hits);
      var sec = document.getElementById('pressSec'), box = document.getElementById('press');
      if(sec && box && P.stories.length){ var L = P.stories.slice(0, o.n || 99); box.innerHTML = L.map(function(s, i){ return D.storyCard(s, o.n && i > 0); }).join(''); sec.hidden = false; }
      var ps = document.getElementById('photoSec'), pb = document.getElementById('photos');
      if(ps && pb && P.photos.length){ pb.innerHTML = D.photoStrip(P.photos.slice(0, o.np || 24)); ps.hidden = false; }
      var m = /[?&]s=([^&]+)/.exec(location.search); if(o.open && m) D.openStory(decodeURIComponent(m[1]));
      if(o.open && location.hash === '#press' && sec && !sec.hidden) sec.scrollIntoView();
      return P;
    });
  };
  // quick hits ticker
  D.hitsHTML = function(H){
    if(!H || !H.length) return '';
    var items = H.slice(0, 12).map(function(h){ return '<span class="qh">' + (h.team && D.NAME[h.team] ? '<img src="' + D.helm(h.team) + '" alt="">' : '') + '<b>' + D.esc(h.text) + '</b><i class="mono">' + D.esc(String(h.by || '').toUpperCase()) + ' \u00b7 ' + ago(h.at) + '</i></span>'; }).join('');
    return '<div class="qhbar"><span class="qhk mono">QUICK HITS</span><div class="qhw"><div class="qht">' + items + items + '</div></div></div>';
  };

  // any element with data-card="MFL player id" opens the player card (loaded on first use)
  var PC = null;
  document.addEventListener('click', function(e){
    var c = e.target.closest && e.target.closest('[data-card]'); if(!c || c.closest('#pcard')) return;
    e.preventDefault(); e.stopPropagation();
    var id = c.getAttribute('data-card');
    if(D.openCard) return D.openCard(id);
    if(!PC){ PC = new Promise(function(res){ var s = document.createElement('script'); s.src = 'js/pcard.js?v=' + D.V; s.onload = res; document.head.appendChild(s); }); }
    PC.then(function(){ D.openCard(id); });
  }, true);
})();
