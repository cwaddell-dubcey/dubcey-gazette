(function(){
  var D = DC, $ = D.$, esc = D.esc, arr = D.arr, num = D.num, helm = D.helm;
  var mq = window.matchMedia('(max-width:760px)'); function NARROW(){ return mq.matches; }
  mq.addEventListener && mq.addEventListener('change', function(){ if(S.data) draw(); });
  var ORDER = { QB:1, RB:2, WR:3, TE:4, PK:5, K:5, Def:6, DEF:6 };
  var qs = new URLSearchParams(location.search);
  var S = { wph:null, cur:0, w:+qs.get('w') || 0, sel:qs.has('m') ? +qs.get('m') : -1, data:null, rec:{}, me:'', benchOpen:false, timer:0, nfl:null };

  D.shell('scores').then(function(me){ S.me = me.franchise || ''; if(S.data) draw(); });
  D.records().then(function(r){ S.rec = r.rec; if(S.data) draw(); });

  function norm(j){
    var L = j && (j.liveScoring || j.weeklyResults);
    if(!L) return null;
    var MS = arr(L.matchup);
    // playoff weeks: MFL lists franchises with no matchups, so pair them from the bracket
    if(!MS.length && L.franchise && S.pairs && S.pairs.length){ var by = {}; arr(L.franchise).forEach(function(f){ by[f.id] = f; }); MS = S.pairs.map(function(p){ return { franchise:[by[p[0]] || { id:p[0] }, by[p[1]] || { id:p[1] }] }; }); }
    return { week:String(L.week || ''), ms:MS.map(function(m){
      return arr(m.franchise).map(function(f){
        var pl = arr((f.players && f.players.player) || f.player).map(function(p){ return { id:p.id, s:num(p.score), st:p.status === 'starter', sec:num(p.gameSecondsRemaining) }; });
        return { id:f.id, score:num(f.score), ytp:num(f.playersYetToPlay), cur:num(f.playersCurrentlyPlaying), sec:num(f.gameSecondsRemaining), pl:pl };
      });
    }).filter(function(m){ return m.length === 2; }) };
  }

  var LAST = D.SEASON.regEnd;
  function load(first){
    if(first) return D.api('liveScoring', 'DETAILS=1').then(function(j){ var d = norm(j); S.cur = d ? +d.week : 0; }).catch(function(){}).then(function(){
      if(!S.w) S.w = Math.min(Math.max(LAST, S.cur), D.ffWeek()); if(!S.cur) S.cur = S.w; return route();
    });
    return route();
  }
  // weeks MFL hasn't reached yet get the preview view; everything else is a scoreboard
  function route(){ S.pv = null; if(S.w > S.cur && S.w !== D.SEASON.ffaWeek) return preview(); return scores(); }
  function scores(){
    var PO = D.SEASON.playoffs && D.SEASON.playoffs[S.w];
    return (PO ? D.playoffGames(S.w) : Promise.resolve(null)).then(function(P){ S.pairs = P; return scores0(); });
  }
  function scores0(){
    var q = 'DETAILS=1' + (S.w && S.w !== S.cur ? '&W=' + S.w : '');
    return D.api('liveScoring', q).then(function(j){
      var d = norm(j); if(!d || !d.ms.length) throw 0;
      var ids = []; d.ms.forEach(function(m){ m.forEach(function(f){ f.pl.forEach(function(p){ ids.push(p.id); }); }); });
      return Promise.all([D.players(ids), nfl(S.w), S.w === S.cur ? projs(S.w, ids) : null, S.w === S.cur ? pvText(S.w) : null]).then(function(){ S.data = d; draw(); schedule(); });
    }).catch(function(){
      if(S.w && S.w !== S.cur) return Promise.all([D.api('weeklyResults', 'W=' + S.w), nfl(S.w)]).then(function(x){ var d = norm(x[0]); if(!d) throw 0; S.data = d; draw(); });
      $('mu').innerHTML = '<div class="ld mono">SCORES AREN\u2019T AVAILABLE RIGHT NOW.<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div>';
    });
  }
  // the Dispatch's written preview for each matchup, shown on the current week until kickoff
  function pvText(w){ if(S.pvTw === w) return Promise.resolve(); return D.column().then(function(c){ S.pvT = (c && c.previews && c.previews[w]) || {}; S.pvTw = w; }).catch(function(){ S.pvT = {}; }); }
  // MFL projections for the current week; live projection = points so far + the unplayed share of the projection
  function projs(w, ids){
    if(S.pj && S.pjw === w) return Promise.resolve();
    return D.api('projectedScores', 'W=' + w + '&PLAYERS=' + ids.join(',')).then(function(j){
      var P = {}; arr(j && j.projectedScores && j.projectedScores.playerScore).forEach(function(x){ if(x.score !== '') P[x.id] = num(x.score); });
      S.pj = P; S.pjw = w;
    }).catch(function(){ S.pj = S.pj || {}; });
  }
  function hasProj(){ return S.w === S.cur && S.pj && S.pjw === S.w && Object.keys(S.pj).length; }
  function lproj(p){
    var pr = S.pj[p.id]; if(pr == null) return p.s;
    var g = S.nfl && S.nfl[D.pinfo(p.id)[2]], left = p.sec;
    if(g && g.kick > Date.now()) left = 3600;
    if(!left || left <= 0) return p.s;
    return p.s + pr * Math.min(1, left / 3600);
  }
  function tproj(f){ return f.pl.reduce(function(a, p){ return p.st ? a + lproj(p) : a; }, 0); }
  // NFL games for the week: who each team plays, kickoff, live clock and score
  function nfl(w){
    return D.api('nflSchedule', 'W=' + w).then(function(j){
      var M = {}; arr(j && j.nflSchedule && j.nflSchedule.matchup).forEach(function(m){
        var t = arr(m.team); if(t.length < 2) return;
        t.forEach(function(x, i){ var o = t[1 - i]; M[x.id] = { opp:o.id, home:x.isHome === '1', kick:num(m.kickoff) * 1000, sec:num(m.gameSecondsRemaining), my:x.score, their:o.score, pos:x.hasPossession === '1', rz:x.inRedZone === '1' }; });
      });
      S.nfl = M;
    }).catch(function(){ S.nfl = S.nfl || {}; });
  }
  function game(t){
    if(!S.nfl || !Object.keys(S.nfl).length) return '';
    var g = S.nfl[t]; if(!g) return t ? '<span class="gi">BYE</span>' : '';
    var vs = (g.home ? 'vs ' : '@ ') + '<img class="nl" src="' + D.nflLogo(g.opp) + '" alt="">' + esc(g.opp), now = Date.now(), sc = g.my != null && g.my !== '' ? num(g.my) + '\u2013' + num(g.their) : '';
    if(g.kick > now && !num(g.my) && !num(g.their)) return '<span class="gi">' + vs + ' \u00b7 ' + esc(new Date(g.kick).toLocaleString(undefined, { weekday:'short', hour:'numeric', minute:'2-digit' }).toUpperCase()) + '</span>';
    if(g.sec > 0 && S.w === S.cur){ var q = g.sec > 3600 ? 'OT' : 'Q' + Math.min(4, 4 - Math.floor((g.sec - 1) / 900)), c = g.sec > 3600 ? g.sec - 3600 : ((g.sec - 1) % 900) + 1;
      return '<span class="gi lv">' + vs + ' \u00b7 ' + q + ' ' + Math.floor(c / 60) + ':' + ('0' + (c % 60)).slice(-2) + (sc ? ' \u00b7 ' + sc : '') + (g.rz ? ' \u00b7 RED ZONE' : '') + '</span>'; }
    var wl = sc ? (num(g.my) > num(g.their) ? ' W' : num(g.my) < num(g.their) ? ' L' : ' T') : '';
    return '<span class="gi">' + vs + ' \u00b7 FINAL' + (sc ? ' ' + sc + wl : '') + '</span>';
  }
  function wantStats(m){
    var live = isLive(), ids = [];
    m.forEach(function(f){ f.pl.forEach(function(p){ if(p.st || S.benchOpen) ids.push(p.id); }); });
    var started = ids.filter(function(id){ var g = S.nfl && S.nfl[D.pinfo(id)[2]]; return !g || g.kick <= Date.now() || S.w < S.cur; });
    if(!started.length) return;
    D.stats(S.w, started, live).then(function(){
      [].forEach.call(document.querySelectorAll('.pr[data-p]'), function(el){ var s = D.statOf(S.w, el.getAttribute('data-p')), x = el.querySelector('.sx'); if(x){ var t = s || x.getAttribute('data-ph'); if(x.textContent !== t){ x.textContent = t; x.classList.toggle('none', !s); } } });
    });
  }
  // poll the current week: every 15s while anyone is on the field, every 60s while players are still to come
  function playing(){ return S.data && S.data.ms.some(function(m){ return m.some(function(f){ return f.cur > 0; }); }); }
  function pending(){ return S.data && S.data.ms.some(function(m){ return m.some(function(f){ return f.cur > 0 || f.ytp > 0; }); }); }
  function isLive(){ return S.w === S.cur && pending(); }
  function schedule(){ clearTimeout(S.timer); S.at = Date.now(); stamp(); if(isLive()) S.timer = setTimeout(function(){ if(!document.hidden) load(); else schedule(); }, playing() ? 15000 : 60000); }
  function stamp(){ var el = $('upd'); if(!el) return; el.hidden = !isLive(); el.textContent = 'UPDATED ' + new Date(S.at).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', second:'2-digit' }).toUpperCase(); }

  function weeks(){
    var h = ''; var FW = D.SEASON.ffaWeek; for(var i = 1; i <= Math.max(S.cur, LAST, FW); i++) h += '<a class="' + (i === S.w ? 'on' : i > S.cur && i !== FW ? 'wfut' : '') + (i === FW ? ' wffa' : '') + '" href="' + D.href('scores', 'w=' + i) + '" data-w="' + i + '"' + (i === FW ? ' title="Week ' + FW + ' Free-For-All"' : '') + '>' + (i === FW ? 'FFA' : i) + '</a>';
    $('weeks').innerHTML = '<span class="wkl mono">WEEK</span>' + h;
    // phones: the week strip scrolls sideways; bring the selected week into view
    var wk = $('weeks'), on = wk.querySelector('.on'); if(on && wk.scrollWidth > wk.clientWidth) wk.scrollLeft = Math.max(0, on.offsetLeft - wk.clientWidth / 2 + on.offsetWidth / 2);
  }

  function draw(){
    var d = S.data; if(!d) return;
    if(!S.wph){ try{ S.wph = JSON.parse(localStorage.getItem(wkey()) || '{}'); }catch(e){ S.wph = {}; } }
    if(!S.H) hist();
    weeks();
    var live = isLive(), started = d.ms.some(function(m){ return m.some(function(f){ return f.score > 0; }); });
    var status = live ? 'LIVE' : (started ? 'FINAL' : 'UPCOMING');
    $('wkK').textContent = 'SCOREBOARD · ' + status + (D.weekName(S.w) ? ' · ' + D.weekName(S.w).toUpperCase() : '');
    $('wkH').textContent = 'Week ' + S.w;
    $('stat').innerHTML = (live ? '<b class="live">\u25cf LIVE</b> · UPDATES EVERY 30 SEC' : (started ? 'FINAL SCORES' : 'GAMES NOT STARTED')) + ' · ' + D.updated();
    if(S.w === D.SEASON.ffaWeek){ ffa(d, live, started); cellar(d, live, started); return; }
    if(S.sel < 0 || S.sel >= d.ms.length){ S.sel = 0; if(S.me) d.ms.forEach(function(m, k){ if(m[0].id === S.me || m[1].id === S.me) S.sel = k; }); }
    $('slate').innerHTML = d.ms.map(function(m, k){
      return '<button type="button" class="bug' + (k === S.sel ? ' on' : '') + '" data-m="' + k + '">' + m.map(function(f, i){
        var w = started && f.score > m[1 - i].score;
        return '<div class="s' + (w ? ' w' : '') + '"><img src="' + helm(f.id) + '" alt=""><b title="' + esc(D.NAME[f.id]) + '">' + esc(D.SHORT[f.id] || f.id) + (hasProj() && (live || !started) ? '<u class="mono">PROJ ' + D.pts(Math.round(tproj(f) * 10) / 10) + (live ? ' \u00b7 ' + pct(i ? 1 - wprob(m) : wprob(m)) : '') + '</u>' : '') + '</b><i>' + (w ? '<em class="mgn">+' + D.pts(Math.round((f.score - m[1 - i].score) * 100) / 100) + '</em>' : '') + (started ? D.pts(f.score) : esc(S.rec[f.id] || '')) + '</i></div>';
      }).join('') + '</button>';
    }).join('');
    if(live && hasProj()) track(d);
    matchup(d.ms[S.sel], live, started);
    cellar(d, live, started);
  }


  /* ---------- Week 14 Free-For-All: ranks 7-10 after Week 13 play everyone at once ----------
     head starts +100 / +50 / 0 / 0; the two best totals (head start included) take the last two playoff spots.
     Ties: more bench points. Everyone else also plays Week 14 for the penalty pool (top two raw scores). */
  var FF_BONUS = [100, 50, 0, 0];
  function ffOrder(){
    if(S.ffo) return Promise.resolve(S.ffo);
    if(S.ffoP) return S.ffoP;
    S.ffoP = D.weeks(D.SEASON.regEnd).then(function(W){
      var R = {}; D.IDS.forEach(function(id){ R[id] = { w:0, l:0, t:0, pf:0 }; });
      W.forEach(function(L){ (L || []).forEach(function(x){ var r = R[x.id]; if(!r) return; r.pf += x.s; if(x.res === 'W') r.w++; else if(x.res === 'L') r.l++; else if(x.res === 'T') r.t++; }); });
      function pct(id){ var r = R[id], g = r.w + r.l + r.t; return g ? (r.w + r.t / 2) / g : 0; }
      function cmp(a, b){ return pct(b) - pct(a) || R[b].pf - R[a].pf; }
      var dw = D.DIVS.map(function(d){ return d.ids.filter(function(id){ return D.NAME[id]; }).sort(cmp)[0]; }).filter(Boolean).sort(cmp);
      var o = dw.concat(D.IDS.filter(function(id){ return dw.indexOf(id) < 0; }).sort(cmp));
      S.ffo = { order:o, rec:R }; return S.ffo;
    }).catch(function(){ S.ffoP = null; return null; });
    return S.ffoP;
  }
  function ffSim(T, N, score){
    var seed = 20261213, rnd = function(){ seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + .5) / 4294967296; };
    T.forEach(function(t){ t.top2 = 0; t.p1 = 0; t.p2 = 0; });
    for(var k = 0; k < N; k++){
      var v = T.map(function(t){ var x = t.mu; if(t.sd > .5){ var u = rnd(), u2 = rnd(); x += t.sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * u2); } return { t:t, x:score(t, x) }; });
      v.sort(function(a, b){ return b.x - a.x || b.t.bench - a.t.bench; });
      v[0].t.p1++; if(v[1]) v[1].t.p2++; v[0].t.top2++; if(v[1]) v[1].t.top2++;
    }
    T.forEach(function(t){ t.top2 /= N; t.p1 /= N; t.p2 /= N; });
  }
  function ffa(d, live, started){
    var el = $('mu'); $('slate').innerHTML = '';
    if(!S.ffo){ el.innerHTML = '<div class="ld mono">SETTING THE FREE-FOR-ALL FIELD…</div>'; ffOrder().then(function(o){ if(o) draw(); else el.innerHTML = '<div class="ld mono">COULDN’T SET THE FIELD.</div>'; }); return; }
    var O = S.ffo.order, R = S.ffo.rec, T = lwTeams({ ms:d.ms.map(function(m){ return m.filter(function(f){ return D.NAME[f.id]; }); }) }), by = {};
    T.forEach(function(t){ by[t.id] = t; });
    var fin = started && !live, proj = hasProj() && !fin;
    // the four Free-For-All teams with their head starts
    var F = O.slice(6, 10).map(function(id, i){ var t = by[id] || { id:id, s:0, mu:0, sd:0, bench:0 }; t.rk = i + 7; t.hs = FF_BONUS[i]; t.tot = t.s + t.hs; t.ptot = t.mu + t.hs; return t; });
    if(proj) ffSim(F, 6000, function(t, x){ return x + t.hs; }); else F.forEach(function(t){ t.top2 = 0; });
    var L = F.slice().sort(function(a, b){ return (started ? b.tot - a.tot : b.ptot - a.ptot) || b.bench - a.bench || a.rk - b.rk; });
    if(fin) L.forEach(function(t, i){ t.top2 = i < 2 ? 1 : 0; });
    var mx = Math.max.apply(null, L.map(function(t){ return Math.max(t.tot, t.ptot); }).concat(200)) * 1.06;
    var rec = function(id){ var r = R[id]; return r ? r.w + '-' + r.l + (r.t ? '-' + r.t : '') : ''; };
    var pc = function(p){ return p >= .995 ? '>99%' : p <= .005 ? '<1%' : Math.round(p * 100) + '%'; };
    if(!S.ff || !by[S.ff] || F.every(function(t){ return t.id !== S.ff; })) S.ff = (F.filter(function(t){ return t.id === S.me; })[0] || L[0]).id;
    var lane = function(t, i){
      var st = fin ? (i < 2 ? 'ADVANCES' : 'ELIMINATED') : started ? (i < 2 ? 'IN RIGHT NOW' : 'OUT RIGHT NOW') : (i < 2 ? 'PROJECTED IN' : 'PROJECTED OUT');
      return (i === 2 ? '<div class="ffcut mono"><span>THE CUT LINE</span><i></i><span>TOP TWO ADVANCE</span></div>' : '') +
        '<button type="button" class="fflane' + (i < 2 ? ' ffin' : ' ffout') + (t.id === S.ff ? ' on' : '') + '" data-ff="' + t.id + '">' +
        '<span class="ffpos">' + (i + 1) + '</span><img src="' + helm(t.id) + '" alt="">' +
        '<span class="ffnm"><b>' + esc(D.NAME[t.id]) + '</b><i class="mono">' + t.rk + 'TH AFTER WEEK ' + D.SEASON.regEnd + ' · ' + rec(t.id) + '</i>' +
        '<span class="ffbar" aria-hidden="true"><u class="ffhs" style="width:' + (t.hs / mx * 100).toFixed(2) + '%"></u><u class="ffpt" style="left:' + (t.hs / mx * 100).toFixed(2) + '%;width:' + (t.s / mx * 100).toFixed(2) + '%"></u>' + (proj ? '<s style="left:' + (Math.min(t.ptot, mx) / mx * 100).toFixed(2) + '%"></s>' : '') + '</span></span>' +
        '<span class="ffhsb mono">' + (t.hs ? '+' + t.hs + '<small>HEAD START</small>' : '+0<small>NO HEAD START</small>') + '</span>' +
        '<span class="fftot"><b>' + D.pts(Math.round(t.tot * 100) / 100) + '</b><i class="mono">' + D.pts(t.s) + ' + ' + t.hs + (proj ? ' · PROJ ' + D.pts(Math.round(t.ptot * 10) / 10) : '') + '</i></span>' +
        '<span class="ffodd">' + (fin ? '' : proj ? '<b>' + pc(t.top2) + '</b><i class="mono">TO ADVANCE</i>' : '') + '<em class="mono ' + (i < 2 ? 'y' : 'n') + '">' + st + '</em></span></button>';
    };
    var sel = null; d.ms.forEach(function(m){ m.forEach(function(f){ if(f.id === S.ff) sel = f; }); });
    var col = '';
    if(sel){ var r1 = rows(sel, true), b1 = rows(sel, false);
      col = '<div class="ffcol"><div class="grp mono"><span>' + esc(D.NAME[sel.id]).toUpperCase() + ' · STARTERS</span><span>' + D.pts(r1.sum) + (r1.proj != null ? ' <em>PROJ ' + D.pts(Math.round(r1.proj * 10) / 10) + '</em>' : '') + '</span></div>' + r1.html +
        (b1.html ? '<button type="button" class="bn mono" data-bench>' + (S.benchOpen ? '▴ HIDE BENCH' : '▾ SHOW BENCH · ' + b1.n) + '<span>' + D.pts(b1.sum) + ' PTS</span></button><div class="bench"' + (S.benchOpen ? '' : ' hidden') + '>' + b1.html + '</div>' : '') + '</div>'; }
    // the rest of the league plays Week 14 for the penalty pool: top two raw scores
    var A = T.map(function(t){ return Object.assign({}, t); }); if(proj) ffSim(A, 6000, function(t, x){ return x; });
    A.sort(function(a, b){ return (started ? b.s - a.s : b.mu - a.mu) || b.bench - a.bench; });
    var inn = O.slice(0, 6), pool = '<article class="card ffpool"><div class="bar mono"><span>WEEK 14 HIGH SCORE<i class="dcm" style="font-style:normal"> · THE PENALTY POOL PAYS OUT</i></span><span>ALL 12 TEAMS · HEAD STARTS DON’T COUNT</span></div>' +
      '<div class="ffpl">' + A.map(function(t, i){ var tag = inn.indexOf(t.id) > -1 ? 'IN THE PLAYOFFS' : O.slice(6, 10).indexOf(t.id) > -1 ? 'FREE-FOR-ALL' : 'SEASON OVER';
        return '<div class="ffpr' + (i < 2 ? ' ffpay' : '') + '"><span class="mono ffpk">' + (i + 1) + '</span><img src="' + helm(t.id) + '" alt=""><span class="ffpn"><b>' + esc(D.SHORT[t.id] || D.NAME[t.id]) + '</b><i class="mono">' + tag + '</i></span>' +
          (i < 2 ? '<span class="mono ffcut2 dcm">' + (i ? '25%' : '50%') + ' OF THE POOL</span>' : '<span></span>') +
          '<span class="ffps"><b>' + D.pts(t.s) + '</b>' + (proj ? '<i class="mono">PROJ ' + D.pts(Math.round(t.mu * 10) / 10) + (t.p1 + t.p2 > .005 ? ' · TOP 2 ' + pc(t.p1 + t.p2) : '') + '</i>' : '') + '</span></div>'; }).join('') + '</div>' +
      '<div class="ffpft mono"><span class="dcm">HALF THE POOL TO THE WEEK’S HIGH SCORE, A QUARTER TO SECOND. HEAD STARTS DON’T COUNT HERE.</span><span class="dcnm">THE WEEK’S TWO BEST RAW SCORES, ALL 12 TEAMS.</span></div></article>';
    el.innerHTML = '<div class="ffhero"><div class="ffk mono">WEEK ' + S.w + ' · ' + (fin ? 'FINAL' : live ? '● LIVE' : 'BEFORE KICKOFF') + '</div><h2>The Free-For-All</h2><p>Four teams, one week, no opponents. The top two totals, head start included, take the last two playoff spots.</p></div>' +
      '<div class="ffboard">' + L.map(lane).join('') + '</div>' +
      (function(){ var pf = O.slice().sort(function(a, b){ return R[b].pf - R[a].pf; })[0], chip = function(id, k, tag){ var dv = D.div(id); return '<div class="ffsd' + (k < 3 ? ' ffcrown' : '') + '"><span class="mono ffsn">' + (k + 1) + '</span><img src="' + helm(id) + '" alt=""><span><b>' + esc(D.SHORT[id] || D.NAME[id]) + '</b><i class="mono">' + rec(id) + ' \u00b7 ' + tag(dv) + '</i></span></div>'; };
        return '<div class="fffield"><div class="fffh mono"><span>THE FIELD SO FAR</span><span>POINTS TITLE: ' + esc((D.SHORT[pf] || D.NAME[pf]).toUpperCase()) + ' \u00b7 ' + (Math.round(R[pf].pf * 100) / 100).toLocaleString('en-US') + ' PTS</span></div><div class="ffsds">' +
          O.slice(0, 3).map(function(id, k){ return chip(id, k, function(dv){ return '\u2654 ' + (dv ? dv.name.toUpperCase() : 'DIV CHAMP'); }); }).join('') +
          O.slice(3, 6).map(function(id, k){ return chip(id, k + 3, function(){ return 'BEST RECORD'; }); }).join('') +
          '<div class="ffsd fftbd"><span class="mono ffsn">+2</span><span><b>Free-For-All</b><i class="mono">TOP TWO JOIN THEM</i></span></div></div><div class="ffnote2 mono">SEEDS 1\u20133 PICK THEIR FIRST-ROUND OPPONENTS IN ORDER. THE TWO UNPICKED TEAMS PLAY EACH OTHER AS SEEDS 4\u20135.</div></div>'; })() +
      '<div class="ffnote mono">7TH GETS +100, 8TH GETS +50. TIES GO TO MORE BENCH POINTS.' + (proj ? ' ODDS: SAME PROJECTIONS AS THE WIN PROBABILITY, SIMULATED 6,000 TIMES.' : '') + ' TAP A TEAM FOR ITS LINEUP.</div>' +
      col + pool;
    wantStats([sel || d.ms[0][0], sel || d.ms[0][0]]);
  }

  /* ---------- Cellar Watch: who pays the weekly low-score fine (Weeks 1-13) ----------
     same model as win probability: each team's live projection with a spread for what's left; simulate the week and
     count how often each team finishes lowest (ties: fewer bench points pays). Seeded, so the odds don't jitter between polls */
  function lwTeams(d){ var T = []; d.ms.forEach(function(m){ m.forEach(function(f){ var mu = 0, v = 0, bench = 0;
    f.pl.forEach(function(p){ if(!p.st){ bench += p.s; return; } var e = hasProj() ? lproj(p) : p.s, r = e - p.s; mu += e; if(r > .01){ var sd = Math.max(4, r * .6); v += sd * sd; } });
    T.push({ id:f.id, s:f.score, mu:mu, sd:Math.sqrt(v), bench:bench, n:0 }); }); }); return T; }
  function lwSim(T){
    var seed = 20261129, rnd = function(){ seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + .5) / 4294967296; };
    var N = 5000, mins = [];
    for(var k = 0; k < N; k++){ var lo = Infinity, who = null;
      for(var i = 0; i < T.length; i++){ var t = T[i], x = t.mu;
        if(t.sd > .5){ var u = rnd(), u2 = rnd(); x += t.sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * u2); }
        if(x < lo || (x === lo && who && t.bench < who.bench)){ lo = x; who = t; } }
      who.n++; mins.push(lo); }
    mins.sort(function(a, b){ return a - b; });
    T.forEach(function(t){ t.p = t.n / N; });
    return { med:mins[Math.floor(N * .5)], hi:mins[Math.floor(N * .9)] };
  }
  function cellar(d, live, started){
    var el = $('cellar'); if(!el) return;
    if(S.w > D.SEASON.regEnd || !started && !hasProj()){ el.hidden = true; el.innerHTML = ''; return; }
    if(!S.lows && S.cur > 1){ S.lows = 'wait'; D.lowScores(S.cur).then(function(L){ S.lows = L; if(S.data) cellar(S.data, isLive(), true); }).catch(function(){ S.lows = []; }); }
    var T = lwTeams(d), sim = null, fin = !live && started, fine = D.LOW_FINE;
    if(!fin && hasProj()) sim = lwSim(T);
    else T.forEach(function(t){ t.p = 0; });
    var now = T.slice().sort(function(a, b){ return a.s - b.s || a.bench - b.bench; })[0];
    if(fin && Array.isArray(S.lows)){ var pk = S.lows.filter(function(x){ return x.w === S.w; })[0]; if(pk) T.forEach(function(t){ if(t.id === pk.id) now = t; }); }
    if(fin) now.p = 1;
    var L = T.slice().sort(function(a, b){ return fin ? ((b === now) - (a === now) || a.s - b.s || a.bench - b.bench) : (b.p - a.p || a.mu - b.mu); });
    var lpct = function(p){ return p >= .995 ? '>99%' : p <= 0 ? '0%' : p < .01 ? '<1%' : Math.round(p * 100) + '%'; };
    var top = L.slice(0, 5), mx = Math.max(.01, top[0].p);
    var rows = top.map(function(t, i){
      return '<div class="lwr' + (t === now ? ' lwnow' : '') + '"><i class="mono">' + (i + 1) + '</i><img src="' + helm(t.id) + '" alt=""><div class="lwn"><b>' + esc(D.SHORT[t.id] || t.id) + (t === now && !fin ? '<em class="mono">HOLDS THE LOW</em>' : '') + '</b><small class="mono">' + (fin ? 'FINAL ' + D.pts(t.s) + ' · BENCH ' + D.pts(Math.round(t.bench * 100) / 100) : 'NOW ' + D.pts(t.s) + (sim ? ' · PROJ ' + D.pts(Math.round(t.mu * 10) / 10) : '')) + '</small>' +
        (fin ? '' : '<div class="lwbar"><u style="width:' + (t.p / mx * 100).toFixed(1) + '%"></u></div>') + '</div><span class="lwp">' + (fin ? (i ? D.pts(t.s) : '<i class="dcm" style="font-style:normal">$' + fine + '</i><i class="dcnm" style="font-style:normal">LOW</i>') : lpct(t.p)) + '</span></div>'; }).join('');
    var rest = L.slice(5).map(function(t){ return esc((D.SHORT[t.id] || t.id).toUpperCase()) + ' ' + (fin ? D.pts(t.s) : lpct(t.p)); }).join(' · ');
    // this season's fines (weeks before this one), plus this week's if it's final
    var paid = {}, nPaid = 0; (Array.isArray(S.lows) ? S.lows : []).forEach(function(x){ if(x.w < S.w || (x.w === S.w && fin)){ paid[x.id] = (paid[x.id] || 0) + 1; nPaid++; } });
    var shame = Object.keys(paid).sort(function(a, b){ return paid[b] - paid[a]; }).map(function(id){ return '<em><img src="' + helm(id) + '" alt="">' + esc((D.SHORT[id] || id).toUpperCase()) + ' <i>×' + paid[id] + '</i></em>'; }).join('');
    var side = '<div class="lwbx"><div class="mono">' + (fin ? 'TOOK THE LOW' : 'HOLDING THE LOW RIGHT NOW') + '</div><div class="lwv"><img src="' + helm(now.id) + '" alt="">' + esc(D.SHORT[now.id]) + ' · ' + D.pts(now.s) + '</div>' +
        '<p>' + (fin ? esc(D.NAME[now.id]) + ' had the lowest score of Week ' + S.w + '.' : (live ? lwLeft(d, now.id) : 'Games haven’t started.') + (sim ? ' Projected to finish at ' + D.pts(Math.round(now.mu * 10) / 10) + '.' : '')) + '</p></div>' +
      (sim ? '<div class="lwbx"><div class="mono">PROJECTED LOW SCORE</div><div class="lwv">≈ ' + Math.round(sim.med) + '</div><p>In 9 of 10 simulations the week’s low lands under ' + Math.round(sim.hi) + '. Clear that and you’re almost certainly safe.</p></div>' : '') +
      (nPaid ? '<div class="lwbx dcm"><div class="mono">PENALTY POOL · ' + D.Y + '</div><div class="lwv">$' + (nPaid * fine).toLocaleString('en-US') + '</div><div class="lwsh">' + shame + '</div></div>' : '');
    el.hidden = false;
    el.innerHTML = '<div class="lwh mono"><span>CELLAR WATCH · ' + (fin ? 'WHO TOOK THE LOW' : 'WHO TAKES THE LOW') + '<i class="dcm" style="font-style:normal"> · $' + fine + ' FINE</i>' + '</span><span>WEEK ' + S.w + (live ? ' · LIVE' : fin ? ' · FINAL' : ' · BEFORE KICKOFF') + '</span></div>' +
      '<div class="lwb"><div class="lwl">' + rows + (rest ? '<div class="lwrest mono">' + (fin ? 'EVERYONE ELSE: ' : 'EVERYONE ELSE: ') + rest + '</div>' : '') +
      (fin ? '' : '<div class="lwk mono">ODDS OF FINISHING LAST · SAME MODEL AS WIN PROBABILITY · TIES: FEWER BENCH POINTS PAYS</div>') + '</div><div class="lws">' + side + '</div></div>';
  }
  function lwLeft(d, id){ var f = null; d.ms.forEach(function(m){ m.forEach(function(x){ if(x.id === id) f = x; }); }); return f ? (f.ytp ? f.ytp + ' still to play' + (f.cur ? ', ' + f.cur + ' playing now' : '') + '.' : f.cur ? f.cur + ' playing now.' : 'Done for the week.') : ''; }

  /* ---------- live win probability ----------
     each starter's unplayed points = his projection x the share of his game left; spread grows with what's still to come
     (sd = 60% of the remaining projection, at least 4), so a matchup tightens toward 0/100 as games finish */
  function Phi(z){ var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function wprob(m){
    var t = m.map(function(f){ var mu = 0, v = 0; f.pl.forEach(function(p){ if(!p.st) return; var e = lproj(p), r = e - p.s; mu += e; if(r > .01){ var sd = Math.max(4, r * .6); v += sd * sd; } }); return { mu:mu, v:v }; });
    var sd = Math.sqrt(t[0].v + t[1].v), d = t[0].mu - t[1].mu;
    return sd < 1 ? (d > 0 ? 1 : d < 0 ? 0 : .5) : Phi(d / sd);
  }
  function pct(p){ return p >= .995 ? '>99%' : p <= .005 ? '<1%' : Math.round(p * 100) + '%'; }
  // a point every poll, kept in this browser for the week (one line per matchup, first team's chance)
  function wkey(){ return 'dcWP:' + D.Y + ':' + S.w; }
  function track(d){
    var H = {}; try{ H = JSON.parse(localStorage.getItem(wkey()) || '{}'); }catch(e){}
    var now = Date.now();
    d.ms.forEach(function(m){ var k = m[0].id + '-' + m[1].id, L = H[k] = H[k] || [], p = Math.round(wprob(m) * 1000) / 1000, last = L[L.length - 1];
      if(!last || (now - last[0] > 50000 && Math.abs(last[1] - p) > .001) || now - last[0] > 900000) L.push([now, p]); if(L.length > 400) L.splice(0, L.length - 400); });
    try{ localStorage.setItem(wkey(), JSON.stringify(H)); }catch(e){}
    S.wph = H;
  }
  function wpStrip(m, live){
    var a = m[0].id, b = m[1].id, p = wprob(m), L = ((S.wph || {})[a + '-' + b] || []).slice();
    if(live) L.push([Date.now(), p]);
    var spark = '';
    if(L.length > 2){
      var t0 = L[0][0], t1 = L[L.length - 1][0] || t0 + 1, W = 600, Hh = 64, pts = L.map(function(x){ return ((x[0] - t0) / Math.max(1, t1 - t0) * W).toFixed(1) + ',' + ((1 - x[1]) * Hh).toFixed(1); }).join(' ');
      var hi = L.reduce(function(m2, x){ return Math.max(m2, x[1]); }, 0), lo = L.reduce(function(m2, x){ return Math.min(m2, x[1]); }, 1);
      spark = '<svg class="wpsv" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="' + W + '" y1="' + Hh / 2 + '" y2="' + Hh / 2 + '"/><polygon points="0,' + Hh / 2 + ' ' + pts + ' ' + W + ',' + Hh / 2 + '"/><polyline points="' + pts + '"/></svg>' +
        '<div class="wpk mono"><span>' + new Date(t0).toLocaleTimeString('en-US', { weekday:'short', hour:'numeric', minute:'2-digit' }).toUpperCase() + '</span><span>RANGE ' + pct(lo) + '\u2013' + pct(hi) + ' FOR ' + esc(D.SHORT[a]).toUpperCase() + '</span><span>NOW</span></div>';
    }
    return '<div class="wps"><div class="wph mono"><span>WIN PROBABILITY' + (live ? ' \u00b7 LIVE' : ' \u00b7 BEFORE KICKOFF') + '</span><span>' + (L.length > 2 ? 'TRACKED WHILE THIS PAGE IS OPEN' : 'MOVES WITH EVERY PLAY') + '</span></div>' +
      '<div class="wpr"><div class="wpt"><img src="' + helm(a) + '" alt=""><b>' + pct(p) + '</b><i class="mono">' + esc(D.SHORT[a]) + '</i></div>' +
      '<div class="wpm"><div class="wpbar"><i style="width:' + (p * 100).toFixed(1) + '%"></i></div>' + spark + '</div>' +
      '<div class="wpt r"><img src="' + helm(b) + '" alt=""><b>' + pct(1 - p) + '</b><i class="mono">' + esc(D.SHORT[b]) + '</i></div></div></div>';
  }

  function shortN(n, pos){ n = String(n || ''); if(/^(Def|DEF|TMDEF|ST)$/.test(pos || '')) return n.split(' ').slice(-1)[0]; var w = n.split(' '); return w.length > 1 ? w[0].charAt(0) + '. ' + w.slice(1).join(' ') : n; }
  function rows(f, starters){
    var list = f.pl.filter(function(p){ return p.st === starters; }).map(function(p){ var i = D.pinfo(p.id); return { id:p.id, s:p.s, sec:p.sec, n:i[0], pos:i[1], tm:i[2] }; })
      .sort(function(a, b){ return ((ORDER[a.pos] || 9) - (ORDER[b.pos] || 9)) || (b.s - a.s); });
    var top = starters ? list.reduce(function(m, p){ return p.s > m ? p.s : m; }, 0) : -1, hp = hasProj();
    return { n:list.length, sum:list.reduce(function(a, p){ return a + p.s; }, 0), proj:hp ? list.reduce(function(a, p){ return a + lproj(p); }, 0) : null, html:list.map(function(p){
      var lv = S.w === S.cur && p.sec > 0 && p.sec < 3600;
      var sx = D.statOf(S.w, p.id), known = S.nfl && Object.keys(S.nfl).length, g = known && S.nfl[p.tm], ph = !g ? (known && p.tm ? 'BYE WEEK' : '\u2014') : (g.kick > Date.now() && S.w >= S.cur ? 'YET TO PLAY' : 'NO STATS');
      return '<div class="pr' + (top > 0 && p.s === top ? ' top' : '') + (lv ? ' on' : '') + '" data-p="' + esc(p.id) + '"><span class="pos ' + esc(p.pos) + '">' + esc(p.pos || '\u2013') + '</span>' +
        '<span class="hs" data-card="' + esc(p.id) + '"><img src="' + D.photo(p.id, p.tm, p.pos) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' + D.nflLogo(p.tm) + '\';this.className=\'lg\'"></span>' +
        '<div style="min-width:0"><div class="n" data-card="' + esc(p.id) + '"><span class="pos mpos ' + esc(p.pos) + '">' + esc(p.pos || '\u2013') + '</span><span class="fn">' + esc(p.n) + '</span><span class="sn">' + esc(shortN(p.n, p.pos)) + '</span>' + D.ij(p.id) + '</div><div class="m mono"><img class="nl" src="' + D.nflLogo(p.tm) + '" alt="' + esc(p.tm) + '" title="' + esc(p.tm) + '">' + (game(p.tm) || esc(p.tm || '')) + '</div><div class="sx mono' + (sx ? '' : ' none') + '" data-ph="' + ph + '">' + esc(sx || ph) + '</div></div>' +
        '<span class="pcol"><span class="p' + (p.s ? '' : ' z') + '">' + D.pts(p.s) + '</span>' + (hp && S.pj[p.id] != null ? '<span class="pj mono">' + (p.s && Math.abs(lproj(p) - p.s) > .05 ? '\u2192 ' + D.pts(Math.round(lproj(p) * 10) / 10) : '<i class="pjk">PROJ </i>' + D.pts(S.pj[p.id])) + '</span>' : '') + '</span></div>';
    }).join('') };
  }

  function matchup(m, live, started){
    var a = m[0], b = m[1];
    var ra = rows(a, true), rb = rows(b, true), ba = rows(a, false), bb = rows(b, false);
    function meta(f){ return live ? (f.ytp + ' YET TO PLAY · ' + f.cur + ' PLAYING') : (S.rec[f.id] ? S.rec[f.id] + ' RECORD' : ''); }
    function col(f, r, bn){
      return '<div><div class="grp mono"><span>STARTERS</span><span>' + D.pts(r.sum) + (r.proj != null ? ' <em>PROJ ' + D.pts(Math.round(r.proj * 10) / 10) + '</em>' : '') + '</span></div>' + r.html +
        (bn.html ? '<button type="button" class="bn mono" data-bench>' + (S.benchOpen ? '\u25b4 HIDE BENCH' : '\u25be SHOW BENCH \u00b7 ' + bn.n) + '<span>' + D.pts(bn.sum) + ' PTS</span></button><div class="bench"' + (S.benchOpen ? '' : ' hidden') + '>' + bn.html + '</div>' : '') + '</div>';
    }
    $('mu').innerHTML =
      '<div class="ph"><img class="hl a" src="' + helm(a.id) + '" alt=""><img class="hl b" src="' + helm(b.id) + '" alt="">' +
      '<span class="plate a">' + esc(S.rec[a.id] || '') + '</span><span class="plate b">' + esc(S.rec[b.id] || '') + '</span>' +
      '</div><div class="sb"><div class="nums"><b class="' + (started && a.score >= b.score ? 'w' : '') + '">' + D.pts(a.score) + '</b><i></i><b class="' + (started && b.score >= a.score ? 'w' : '') + '">' + D.pts(b.score) + '</b></div>' +
      (hasProj() && (live || !started) ? (function(){ var pa = tproj(a), pb = tproj(b), wa = wprob(m); return '<div class="pjl mono"><span>PROJ ' + D.pts(Math.round(pa * 10) / 10) + '</span><b>' + pct(wa) + ' \u2013 ' + pct(1 - wa) + '</b><span>PROJ ' + D.pts(Math.round(pb * 10) / 10) + '</span></div>'; })() : '') + '<span class="st2 mono' + (live ? ' live' : '') + '">' + (live ? '\u25cf LIVE' : started ? 'FINAL' : 'WEEK ' + S.w) + '</span>' + (D.div(a.id) && D.div(a.id) === D.div(b.id) ? D.divTag(a.id, 'Divisional Matchup') : '') + '</div>' +
      '<div class="names"><div><b>' + esc(D.NAME[a.id]) + '</b><span class="mono">' + esc(meta(a)) + '</span></div><div><b>' + esc(D.NAME[b.id]) + '</b><span class="mono">' + esc(meta(b)) + '</span></div></div>' +
      (hasProj() && (live || !started) ? wpStrip(m, live) : '') +
      (started ? '' : histHTML(a.id, b.id, S.w === S.cur && S.pvT ? (S.pvT[a.id + '-' + b.id] || S.pvT[b.id + '-' + a.id] || null) : null)) +
      '<div class="cols mir">' + col(a, ra, ba) + col(b, rb, bb) + '</div>';
    wantStats(m);
  }

  // ---------- upcoming weeks: matchup graphics, projections and series history ----------
  var HP = null;
  function hist(){ HP = HP || fetch('data/history.json').then(function(r){ return r.json(); }).then(function(h){ S.H = h; if(S.pv) drawPv(); else if(S.data) draw(); return h; }).catch(function(){ return null; }); return HP; }
  function h2h(a, b){
    var G = (S.H && S.H.games || []).filter(function(g){ return (g[2] === a && g[3] === b) || (g[2] === b && g[3] === a); }).map(function(g){ var sa = g[2] === a ? g[4] : g[5], sb = g[2] === a ? g[5] : g[4]; return { y:g[0], w:g[1], sa:sa, sb:sb, win:sa > sb ? a : sb > sa ? b : '' }; });
    var wa = G.filter(function(g){ return g.win === a; }).length, wb = G.filter(function(g){ return g.win === b; }).length, st = 0, sw = '';
    for(var i = G.length - 1; i >= 0; i--){ if(!G[i].win) break; if(!sw) sw = G[i].win; if(G[i].win !== sw) break; st++; }
    var big = G.slice().sort(function(x, y){ return Math.abs(y.sa - y.sb) - Math.abs(x.sa - x.sb); })[0], close = G.filter(function(g){ return g.win; }).sort(function(x, y){ return Math.abs(x.sa - x.sb) - Math.abs(y.sa - y.sb); })[0];
    return { G:G, wa:wa, wb:wb, st:st, sw:sw, big:big, close:close };
  }
  function sn(id){ return esc(D.SHORT[id] || D.NAME[id] || id); }
  function gl(g, a, b){ var w = g.win || a, l = w === a ? b : a, ws = w === a ? g.sa : g.sb, ls = w === a ? g.sb : g.sa; return sn(w) + ' <u>' + D.pts(ws) + '\u2013' + D.pts(ls) + '</u>'; }
  function histHTML(a, b, txt, keys, byes){
    if(!S.H){ hist(); return '<div class="hx"><div class="ld mono">LOADING THE SERIES HISTORY\u2026</div></div>'; }
    var H = h2h(a, b), G = H.G, last = G[G.length - 1];
    var nw = function(t){ return '<u>' + t + '</u>'; }, lead = H.wa === H.wb ? 'Tied ' + nw(H.wa + '\u2013' + H.wb) : (H.wa > H.wb ? sn(a) + ' ' + nw(H.wa + '\u2013' + H.wb) : sn(b) + ' ' + nw(H.wb + '\u2013' + H.wa));
    var tiles = G.length ? [
      ['ALL-TIME SERIES', lead, G.length + ' MEETINGS SINCE ' + G[0].y],
      ['LAST MEETING', gl(last, a, b), last.y + ' \u00b7 WEEK ' + last.w],
      ['STREAK', H.sw ? sn(H.sw) + ' W' + H.st : '\u2014', H.sw ? (H.st > 1 ? H.st + ' STRAIGHT' : 'WON THE LAST ONE') : ''],
      ['BIGGEST BLOWOUT', gl(H.big, a, b), H.big.y + ' \u00b7 WEEK ' + H.big.w + ' \u00b7 BY ' + D.pts(Math.round(Math.abs(H.big.sa - H.big.sb) * 100) / 100)],
      H.close ? ['CLOSEST GAME', gl(H.close, a, b), H.close.y + ' \u00b7 WEEK ' + H.close.w + ' \u00b7 BY ' + D.pts(Math.round(Math.abs(H.close.sa - H.close.sb) * 100) / 100)] : null
    ].filter(Boolean) : [['ALL-TIME SERIES', 'First meeting', 'THESE TWO HAVE NEVER PLAYED']];
    var key = keys ? keys.map(function(k){ if(!k.k) return ''; var i = D.pinfo(k.k.id), inj = D.INJ && D.INJ[k.k.id]; return '<div class="hxp">' + D.face(k.k.id, i[1], i[2]) + '<div><span class="mono">' + sn(k.f) + ' \u00b7 ' + (k.n ? 'NO. ' + (k.n + 1) + ' PROJECTED' : 'KEY PLAYER') + '</span><b><a href="#" class="hxn" data-card="' + esc(k.k.id) + '">' + esc(i[0]) + '</a>' + (inj && inj.k === 'Q' || inj && inj.k === 'D' ? ' <em class="ij mono">' + esc(inj.k) + '</em>' : '') + '</b><i class="mono">' + esc(i[1] + ' \u00b7 ' + i[2]) + (k.k.p ? ' \u00b7 PROJ ' + D.pts(k.k.p) : '') + '</i></div></div>'; }).join('') : '';
    var pvw = txt ? '<div class="hxw"><span class="hxk mono">THE PREVIEW</span><h3>' + esc(txt.head) + '</h3><p>' + esc(txt.text) + '</p></div>' : '';
    var ser = '<div><span class="hxk mono">THE SERIES</span><div class="hxg">' + tiles.map(function(t){ return '<div><span class="mono">' + t[0] + '</span><b>' + t[1] + '</b><i class="mono">' + t[2] + '</i></div>'; }).join('') + '</div></div>';
    var rec = G.length ? '<div><span class="hxk mono">RECENT MEETINGS</span><div class="hxl">' + G.slice(-5).reverse().map(function(g){ var w = g.win || a; return '<div><span class="mono">' + g.y + ' \u00b7 WK ' + g.w + '</span><img src="' + helm(w) + '" alt=""><b>' + sn(w) + '</b><i class="mono">' + D.pts(w === a ? g.sa : g.sb) + ' \u2013 ' + D.pts(w === a ? g.sb : g.sa) + '</i></div>'; }).join('') + '</div></div>' : '';
    var ply = key ? '<div><span class="hxk mono">PLAYERS TO WATCH</span><div class="hxps">' + key + '</div></div>' : '';
    // everyone on each roster whose NFL team has the week off
    if(byes) ply += '<div><span class="hxk mono">ON BYE THIS WEEK</span><div class="hxby">' + byes.map(function(x){
      return '<div><div class="hxbh"><img src="' + helm(x.f) + '" alt=""><b>' + sn(x.f) + '</b><i class="mono">' + (x.L.length ? x.L.length + ' OUT' : 'FULL STRENGTH') + '</i></div>' +
        (x.L.length ? '<ul>' + x.L.map(function(p){ var i = D.pinfo(p.id); return '<li><span class="pos ' + esc(p.pos) + '">' + esc(p.pos) + '</span><a href="#" data-card="' + esc(p.id) + '">' + esc(i[0]) + '</a><i class="mono">' + esc(p.tm) + '</i></li>'; }).join('') + '</ul>' : '<p class="mono">NOBODY ON BYE</p>') + '</div>'; }).join('') + '</div></div>';
    return '<div class="hx' + (pvw ? '' : ' one') + '">' + (pvw || ply ? '<div class="hxa">' + pvw + ply + '</div>' : '') + '<div class="hxb">' + ser + rec + '</div>' +
      '</div>';
  }
  function preview(){
    clearTimeout(S.timer); S.data = null; $('upd').hidden = true;
    $('wkK').textContent = 'SCOREBOARD \u00b7 UPCOMING'; $('wkH').textContent = 'Week ' + S.w; weeks();
    hist();
    return Promise.all([D.previews(S.w).catch(function(){ return []; }), D.column().catch(function(){ return null; })]).then(function(r){
      if(!r[0].length) throw 0;
      S.pv = r[0].sort(function(x, y){ return x.a < y.a ? -1 : 1; }); S.pvT = (r[1] && r[1].previews && r[1].previews[S.w]) || {}; S.pvTw = S.w; drawPv();
    }).catch(function(){ $('slate').innerHTML = ''; $('mu').innerHTML = '<div class="ld mono">WEEK ' + S.w + ' MATCHUPS AREN\u2019T SET YET.</div>'; });
  }
  // up to three players to watch per side, alternating teams; falls back to the single key player
  function keysOf(p){ var A = p.ksa || (p.ka ? [p.ka] : []), B = p.ksh || (p.kh ? [p.kh] : []), out = [];
    for(var i = 0; i < Math.max(A.length, B.length); i++){ if(A[i]) out.push({ f:p.a, k:A[i], n:i }); if(B[i]) out.push({ f:p.h, k:B[i], n:i }); }
    return out.length ? out : [{ f:p.a, k:p.ka }, { f:p.h, k:p.kh }]; }
  function drawPv(){
    var P = S.pv; if(!P) return; weeks();
    $('stat').innerHTML = 'MATCHUP PREVIEWS';
    if(S.sel < 0 || S.sel >= P.length){ S.sel = 0; if(S.me) P.forEach(function(p, k){ if(p.a === S.me || p.h === S.me) S.sel = k; }); }
    var pj = function(x){ return x ? D.pts(Math.round(x * 10) / 10) : ''; };
    $('slate').innerHTML = P.map(function(p, k){
      return '<button type="button" class="bug' + (k === S.sel ? ' on' : '') + '" data-m="' + k + '">' + [[p.a, p.pa], [p.h, p.ph]].map(function(x){ return '<div class="s"><img src="' + helm(x[0]) + '" alt=""><b title="' + esc(D.NAME[x[0]]) + '">' + sn(x[0]) + (x[1] ? '<u class="mono">PROJ ' + pj(x[1]) + '</u>' : '') + '</b><i>' + esc(S.rec[x[0]] || '') + '</i></div>'; }).join('') + '</button>';
    }).join('');
    var p = P[S.sel], a = p.a, b = p.h, has = p.pa > 0 && p.ph > 0;
    var wp = has ? Math.round(Phi((p.pa - p.ph) / 150) * 100) : 0;
    $('mu').innerHTML =
      '<div class="ph"><img class="hl a" src="' + helm(a) + '" alt=""><img class="hl b" src="' + helm(b) + '" alt="">' +
      '<span class="plate a">' + esc(S.rec[a] || p.ra || '') + '</span><span class="plate b">' + esc(S.rec[b] || p.rh || '') + '</span></div>' +
      '<div class="sb"><div class="nums">' + (has ? '<b>' + pj(p.pa) + '</b><i></i><b>' + pj(p.ph) + '</b>' : '<b>VS</b>') + '</div>' +
      (has ? '<div class="pjl mono"><span>PROJECTED</span><b>' + wp + '% \u2013 ' + (100 - wp) + '%</b><span>PROJECTED</span></div>' : '') +
      '<span class="st2 mono">WEEK ' + S.w + ' PREVIEW</span>' + (p.div ? D.divTag(a, 'Divisional Matchup') : '') + '</div>' +
      '<div class="names"><div><b>' + esc(D.NAME[a]) + '</b><span class="mono">' + esc((S.rec[a] || p.ra) ? (S.rec[a] || p.ra) + ' RECORD' : '') + (p.pwa ? ' \u00b7 POWER NO. ' + p.pwa : '') + '</span></div><div><b>' + esc(D.NAME[b]) + '</b><span class="mono">' + esc((S.rec[b] || p.rh) ? (S.rec[b] || p.rh) + ' RECORD' : '') + (p.pwh ? ' \u00b7 POWER NO. ' + p.pwh : '') + '</span></div></div>' +
      histHTML(a, b, S.pvT[a + '-' + b] || S.pvT[b + '-' + a] || null, keysOf(p), [{ f:a, L:p.ba || [] }, { f:b, L:p.bh || [] }]);
  }

  document.addEventListener('click', function(e){
    var g = e.target.closest('[data-m]');
    if(g && S.pv){ S.sel = +g.getAttribute('data-m'); drawPv(); history.replaceState(null, '', D.href('scores', 'w=' + S.w + '&m=' + S.sel)); return; }
    if(g){ S.sel = +g.getAttribute('data-m'); draw(); history.replaceState(null, '', D.href('scores', 'w=' + S.w + '&m=' + S.sel)); return; }
    var w = e.target.closest('[data-w]');
    if(w){ e.preventDefault(); S.w = +w.getAttribute('data-w'); S.sel = -1; S.data = null; S.pv = null; $('mu').innerHTML = '<div class="ld mono">LOADING WEEK ' + S.w + '\u2026</div>'; weeks(); history.replaceState(null, '', D.href('scores', 'w=' + S.w)); load(); return; }
    var ff = e.target.closest('[data-ff]'); if(ff){ S.ff = ff.getAttribute('data-ff'); S.benchOpen = false; draw(); return; }
    if(e.target.closest('[data-bench]')){ S.benchOpen = !S.benchOpen; draw(); }
  });
  document.addEventListener('visibilitychange', function(){ if(!document.hidden && isLive() && Date.now() - (S.at || 0) > 10000) load(); });
  window.addEventListener('pageshow', function(e){ if(e.persisted && isLive()) load(); });

  load(true);
})();
