(function(){
  var D = DC, $ = D.$, esc = D.esc, arr = D.arr, num = D.num, helm = D.helm;
  var AWID = { "Team of the Week":"0004", "Biggest Bust":"0012", "Luckiest Win":"0005" };
  var REC = {}, LIVE = null;
  D.shell('');
  // paint the playoff banner and the mini scoreboard from this browser's last visit right away, so the page doesn't jump
  // when the live data lands a second later (the live version replaces it; anything over 12 hours old is ignored)
  var HC = 'dcHome:' + D.Y;
  function hcSet(k, v){ try{ var c = JSON.parse(localStorage.getItem(HC) || 'null') || {}; c[k] = v; c.t = Date.now(); localStorage.setItem(HC, JSON.stringify(c)); }catch(e){} }
  (function(){ try{ var c = JSON.parse(localStorage.getItem(HC) || 'null'); if(!c || Date.now() - c.t > 12 * 36e5) return;
    if(c.bwl){ $('dbowl').innerHTML = c.bwl; $('dbowl').hidden = false; }
    if(c.hpo){ $('hpo').href = D.href('bracket'); $('hpo').innerHTML = c.hpo; $('hpo').hidden = false; }
    if(c.slate && !$('slate').innerHTML.trim()) $('slate').innerHTML = c.slate; }catch(e){} })();
  // timed popups from the weekly calendar (Commish → Popups). One at a time; closing keeps it closed until its next window.
  function pop(key, html){
    try{ if(localStorage.getItem(key) && !/[?&]popup=/.test(location.search) && !/[?&]waivers=1/.test(location.search)) return; }catch(e){}
    var v = document.createElement('div'); v.className = 'veil wvpop';
    v.innerHTML = '<div class="wvsheet" role="dialog" aria-modal="true"><button type="button" class="wvx" data-x aria-label="Close">\u00d7</button>' + html + '</div>';
    document.body.appendChild(v);
    function close(){ try{ localStorage.setItem(key, '1'); }catch(e){} v.remove(); }
    v.addEventListener('click', function(e){ if(e.target === v || e.target.closest('[data-x]')) close(); });
    document.addEventListener('keydown', function k(e){ if(e.key === 'Escape'){ close(); document.removeEventListener('keydown', k); } });
  }
  // trade deadline week: countdown popup takes priority over the Commish popups
  function deadlinePop(dl){
    var key = 'dcPop:deadline:' + dl.t + ':' + new Date().toISOString().slice(0, 10);
    var day = new Date(dl.t).toLocaleDateString('en-US', { timeZone:'America/New_York', weekday:'long' });
    var full = new Date(dl.t).toLocaleString('en-US', { timeZone:'America/New_York', weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).replace(' AM', ' a.m.').replace(' PM', ' p.m.');
    pop(key, '<article class="card wvhome note2 tdl"><div class="bar mono"><span>LEAGUE CALENDAR \u00b7 TRADE DEADLINE</span><a href="' + D.href('schedule') + '#calendar">CALENDAR \u2192</a></div>' +
      '<div class="nt2"><h2>Trades close ' + esc(day) + '</h2><p class="mono tdw">' + esc(full.toUpperCase()) + ' ET</p>' +
      '<div class="tdc mono" id="tdc"></div><p>Anything not accepted by then waits until the offseason. Get your offers in.</p>' +
      '<div class="tdb"><a class="btn" href="https://www45.myfantasyleague.com/2026/options?L=18919&amp;O=05" target="_blank" rel="noopener">PROPOSE A TRADE \u2197</a></div></div></article>');
    function tick(){
      var el = document.getElementById('tdc'); if(!el) return clearInterval(iv);
      var ms = dl.t - Date.now();
      if(ms <= 0){ el.innerHTML = '<div class="tdx">TRADES ARE CLOSED</div>'; return clearInterval(iv); }
      var u = [[Math.floor(ms / 864e5), 'DAYS'], [Math.floor(ms % 864e5 / 36e5), 'HRS'], [Math.floor(ms % 36e5 / 6e4), 'MIN'], [Math.floor(ms % 6e4 / 1e3), 'SEC']];
      el.innerHTML = u.map(function(x){ return '<div><b>' + String(x[0]).padStart(2, '0') + '</b><span>' + x[1] + '</span></div>'; }).join('');
    }
    var iv = setInterval(tick, 1000); tick();
  }
  var forceDL = /[?&]popup=deadline/.test(location.search);
  D.tradeDeadline().catch(function(){ return null; }).then(function(dl){
    var wk = dl && (forceDL || dl.t - Date.now() < 7 * 864e5);
    var dismissed = false; try{ dismissed = dl && !forceDL && !!localStorage.getItem('dcPop:deadline:' + dl.t + ':' + new Date().toISOString().slice(0, 10)); }catch(e){}
    if(wk && !dismissed) return deadlinePop(dl);
    if(!forceDL) others();
  });
  function others(){ D.popups().then(function(P){
    var force = (/[?&]popup=([^&]+)/.exec(location.search) || [])[1] || (/[?&]waivers=1/.test(location.search) ? 'waivers' : '');
    var act = P.filter(function(p){ return p.on !== false && (force ? p.id === force : D.inWindow(p)); })[0];
    if(!act) return;
    var stamp = new Date().toISOString().slice(0, 10);
    if(act.kind === 'waivers') D.waiverReport().then(function(m){ if(m.rows.length) pop('dcPop:waivers:' + (m.run || m.label), D.waiverMini(m)); }).catch(function(){});
    else pop('dcPop:' + act.id + ':' + stamp, '<article class="card wvhome note2"><div class="bar mono"><span>' + esc(act.kick || 'FROM THE COMMISH') + '</span>' + (act.link ? '<a href="' + esc(act.link) + '">' + esc(act.linkText || 'GO') + ' \u2192</a>' : '') + '</div><div class="nt2"><h2>' + esc(act.title) + '</h2>' + (act.body ? '<p>' + esc(act.body).replace(/\n/g, '<br>') + '</p>' : '') + '</div></article>');
  }); }

  function shelf(order){
    if($('shu')) $('shu').textContent = ' \u00b7 ' + D.updated();
    $('helms').innerHTML = order.map(function(id, i){
      return '<a class="tm" href="' + D.href('teams', 'f=' + id) + '" title="' + esc(D.NAME[id]) + '"><span class="rk">' + (REC[id] ? i + 1 : '') + '</span><img src="' + helm(id) + '" alt="' + esc(D.NAME[id]) + '"></a>';
    }).join('');
    $('plates').innerHTML = order.map(function(id){ return '<span class="plate">' + esc(REC[id] || '') + '</span>'; }).join('');
  }
  shelf(D.IDS);
  D.records().then(function(r){ REC = r.rec; if(r.order.length) shelf(r.order); slate(); takesRec(); });

  function poSlate(w, sc){
    return D.bracket().then(function(B){
      if(!B || !B.clock || !B.clock.r1 || !B.clock.r1.done) return false;
      var PW = B.weeks, wk = PW.indexOf(+w) > -1 ? +w : PW[0]; if(wk === PW[1] && B.FN.a && B.FN.b) wk = PW[2]; else if(wk === PW[0] && B.SF.every(function(g){ return g.a && g.b; })) wk = PW[1];
      var G = (wk === PW[0] ? B.R1 : wk === PW[1] ? B.SF : [B.FN, B.TP]).filter(function(g){ return g.a && g.b; });
      if(!G.length) return false; if(wk !== +w) sc = {};
      var live = G.some(function(g){ return sc[g.a] || sc[g.b]; });
      $('slate').innerHTML = G.map(function(g){ return '<a class="bug" href="' + D.href(wk === +w ? 'scores' : 'bracket', wk === +w ? 'w=' + wk : '') + '">' + [g.a, g.b].map(function(id, i){ var o = i ? g.a : g.b, w2 = live && (sc[id] || 0) > (sc[o] || 0);
        return '<div class="s' + (w2 ? ' w' : '') + '"><img src="' + helm(id) + '" alt=""><b title="' + esc(D.NAME[id]) + '">' + esc(D.SHORT[id] || id) + '<u class="mono">' + (B.seeds.indexOf(id) + 1) + ' SEED · ' + esc(D.weekName(wk).toUpperCase()) + '</u></b><i>' + (live ? D.pts(sc[id] || 0) : esc(D.recStr(B.rec[id]))) + '</i></div>'; }).join('') + '</a>'; }).join('');
      hcSet('slate', $('slate').innerHTML); return true;
    }).catch(function(){ return false; });
  }
  function slate(){
    if(!LIVE) return;
    var ms = arr(LIVE.matchup), live = ms.some(function(m){ return arr(m.franchise).some(function(f){ return num(f.score) > 0; }); });
    var scm = {}; arr(LIVE.franchise).concat([].concat.apply([], ms.map(function(m){ return arr(m.franchise); }))).forEach(function(f){ scm[f.id] = num(f.score); });
    // playoff weeks (MFL lists franchises, no matchups) and the days after the Free-For-All once the bracket is set
    var isFFA = ms.some(function(m){ return arr(m.franchise).some(function(f){ return f.id === 'AVG'; }); });
    if(!ms.length || isFFA){ poSlate(num(LIVE.week), scm).then(function(ok){ if(!ok && isFFA) ffaSlate(ms); }); return; }
    // Free-For-All week: no head-to-head games (MFL pairs everyone with AVG), so show the four FFA teams with their head starts
    function ffaSlate(ms){
      var sc = {}; ms.forEach(function(m){ arr(m.franchise).forEach(function(f){ sc[f.id] = num(f.score); }); });
      D.seeds().then(function(Z){ if(!Z) return; var F = Z.order.slice(6, 10).map(function(id, i){ var hs = [100, 50, 0, 0][i]; return { id:id, hs:hs, t:(sc[id] || 0) + hs }; }), L = F.slice().sort(function(a, b){ return b.t - a.t; });
        $('slate').innerHTML = [[0, 1], [2, 3]].map(function(pr){ return '<a class="bug" href="' + D.href('scores', 'w=' + D.SEASON.ffaWeek) + '">' + pr.map(function(i){ var x = L[i];
          return '<div class="s' + (i < 2 ? ' w' : '') + '"><img src="' + helm(x.id) + '" alt=""><b title="' + esc(D.NAME[x.id]) + '">' + esc(D.SHORT[x.id] || x.id) + '<u class="mono">FREE-FOR-ALL \u00b7 ' + (x.hs ? '+' + x.hs + ' HEAD START' : 'NO HEAD START') + (i < 2 ? ' \u00b7 IN' : '') + '</u></b><i>' + D.pts(Math.round(x.t * 100) / 100) + '</i></div>'; }).join('') + '</a>'; }).join(''); hcSet('slate', $('slate').innerHTML); });
    }
    $('slate').innerHTML = ms.map(function(m, k){
      var f = arr(m.franchise); if(f.length < 2) return '';
      var s = [num(f[0].score), num(f[1].score)];
      return '<a class="bug" href="' + D.href('scores', 'm=' + k) + '">' + [0, 1].map(function(i){
        var x = f[i], w = live && s[i] > s[1 - i];
        return '<div class="s' + (w ? ' w' : '') + '"><img src="' + helm(x.id) + '" alt=""><b title="' + esc(D.NAME[x.id]) + '">' + esc(D.SHORT[x.id] || x.id) + '</b><i>' + (live ? D.pts(s[i]) : esc(REC[x.id] || '')) + '</i></div>';
      }).join('') + '</a>';
    }).join('');
    hcSet('slate', $('slate').innerHTML);
  }
  function loadLive(){ D.api('liveScoring').then(function(j){ LIVE = j && j.liveScoring; slate(); }).catch(function(){}); }
  loadLive(); setInterval(function(){ if(!document.hidden) loadLive(); }, 60000);

  document.addEventListener('click', function(e){ var c = e.target.closest('.st,.tk'); if(c) c.classList.toggle('open'); });

  var TAKES = null;
  function takesRec(){ if(!TAKES) return; [].forEach.call(document.querySelectorAll('.tk[data-id]'), function(el){ var p = el.querySelector('.plate'); if(p) p.textContent = REC[el.getAttribute('data-id')] || ''; }); }

  D.column().then(function(c){
    var ks = Object.keys(c.weeks || {}).filter(function(k){ return c.weeks[k] && arr(c.weeks[k].dispatch).length; }).sort(function(a, b){ return b - a; });
    if(!ks.length) throw 0;
    var w = ks[0], W = c.weeks[w], Dp = arr(W.dispatch), lead = Dp[0], rest = Dp.slice(1);
    $('disp').innerHTML = '<div class="bar mono"><span>THE DISPATCH · WEEK ' + esc(w) + '</span><span>' + Dp.length + ' STORIES</span></div>' +
      '<div class="lead"><div class="tx"><div class="kick mono">' + esc(lead.kick) + '</div><h1>' + esc(lead.head) + '</h1><p>' + esc(lead.dek) + '</p></div><div class="ph"><img src="' + helm(lead.id) + '" alt=""></div></div>' +
      '<div class="stories">' + rest.map(function(s){
        return '<div class="st"><img src="' + helm(s.id) + '" alt=""><div><div class="kick mono">' + esc(s.kick) + '</div><h2>' + esc(s.head) + '</h2><p>' + esc(s.dek) + '</p></div></div>';
      }).join('') + '</div>';
    $('shk').textContent = 'THE STANDINGS · AFTER WEEK ' + w;
    D.doneWeek().then(function(d){ if(d.w > num(w)) $('shk').textContent = 'THE STANDINGS · AFTER WEEK ' + d.w; });
    var T = W.takes || {}, order = Object.keys(T);
    if(order.length){
      TAKES = T;
      $('takesK').textContent = 'WEEK ' + w + ' · ALL 12 TEAMS';
      $('takes').innerHTML = order.map(function(id){
        return '<div class="tk" data-id="' + esc(id) + '"><div class="th"><img src="' + helm(id) + '" alt=""><b>' + esc(D.NAME[id] || id) + '</b><span class="plate">' + esc(REC[id] || '') + '</span></div><p>' + esc(T[id]) + '</p></div>';
      }).join('');
      $('takesSec').hidden = false;
    }
    var aw = W.awards || {}, ak = Object.keys(aw);
    if(ak.length){
      $('awards').innerHTML = '<div class="bar mono"><span>WEEK ' + esc(w) + ' AWARDS</span></div>' + ak.map(function(k){
        var A = D.award(aw[k]), id = A.id || AWID[k];
        return '<div class="aw">' + (id ? '<img src="' + helm(id) + '" alt="">' : '<span></span>') + '<b class="mono">' + esc(k) + '</b><span>' + esc(A.text) + '</span></div>';
      }).join('');
      $('awards').hidden = false;
    }
    return num(w);
  }).catch(function(){ $('disp').innerHTML = '<div class="bar mono"><span>THE DISPATCH</span></div><div class="ld mono">THE DISPATCH IS ON ITS WAY.</div>'; return null; }).then(function(w){
    return D.doneWeek().then(function(d){ return Math.max(num(w), d.w); });
  }).then(function(w){
    w = num(w); if(!w) return;
    return Promise.all([D.lowScores(Math.min(w, 13)), D.penPool()]).then(function(X){
      var L = X[0], P = X[1]; if(!P.cost) P.cost = P.now = L.length * D.LOW_FINE;
      var cur = L.filter(function(x){ return x.w === w; })[0]; if(!cur) return;
      var tally = {}; L.forEach(function(x){ tally[x.id] = (tally[x.id] || 0) + 1; });
      var pts = cur.s != null ? D.pts(cur.s) + ' pts' : '';
      $('low').innerHTML = '<div class="bar mono"><span><i class="dcm" style="font-style:normal">$' + D.LOW_FINE + ' LOW-SCORE PENALTY</i><i class="dcnm" style="font-style:normal">WEEKLY LOW SCORE</i></span><span>WEEK ' + w + '</span></div>' +
        '<a class="lowhd" href="' + D.href('teams', 'f=' + cur.id) + '"><img src="' + helm(cur.id) + '" alt=""><div><b>' + esc(D.NAME[cur.id]) + '</b><span class="mono">' + esc(pts) + (cur.gap != null ? ' \u00b7 LOW BY ' + D.pts(cur.gap) : '') + '</span></div><i class="mono dcm">\u2212$' + D.LOW_FINE + '</i></a>' +
        (L.length > 1 ? '<div class="lowls">' + L.slice().reverse().slice(1).map(function(x){ return '<div><span class="mono">WK ' + x.w + '</span><b>' + esc(D.SHORT[x.id] || D.NAME[x.id]) + '</b><span class="mono">' + (x.s != null ? D.pts(x.s) : '') + '</span></div>'; }).join('') + '</div>' : '') +
        '<div class="lowft mono dcm"><span>PAID IN ' + D.usd(P.cost) + (P.live ? ' \u00b7 \u20bf' + P.btc.toFixed(6).replace(/0+$/, '') : '') + '</span><span>' + D.usd(P.now) + ' IN THE POOL' + (P.live ? ' TODAY' : '') + '</span></div>';
      // season-high single week (Weeks 1–13) wins 25% of the pool; a new record gets announced
      var rec = null, prev = null;
      L.forEach(function(x){ if(x.top && x.top.s > 0 && (!rec || x.top.s > rec.s)){ prev = rec; rec = { w:x.w, id:x.top.id, s:x.top.s }; } });
      var pot = P.now;
      if(rec){
        $('low').innerHTML += '<div class="pot dcm"><div class="pothd mono"><span>WHERE THE POOL GOES \u00b7 WEEK 14</span></div>' +
          '<div class="potr"><span class="mono">50%</span><b>Week 14 high score</b><i class="mono">' + D.usd(pot * .5) + '</i></div>' +
          '<div class="potr"><span class="mono">25%</span><b>Week 14 runner-up</b><i class="mono">' + D.usd(pot * .25) + '</i></div>' +
          '<a class="potr hold" href="' + D.href('teams', 'f=' + rec.id) + '"><span class="mono">25%</span><b>Best single week <u>' + esc(D.SHORT[rec.id] || D.NAME[rec.id]) + ' \u00b7 ' + D.pts(rec.s) + ' \u00b7 WK ' + rec.w + '</u></b><i class="mono">' + D.usd(pot * .25) + '</i></a>' +
          '<div class="lowft mono"><span>' + (P.live ? 'HELD IN BITCOIN \u00b7 MOVES WITH THE PRICE' : 'PAYOUTS GROW AS FINES COME IN') + '</span><span>SEE FINANCES \u2192</span></div></div>';
        if(rec.w === w){
          var tx = esc(D.NAME[rec.id]) + ' scored ' + D.pts(rec.s) + ' points in Week ' + rec.w + ', the best single week of the season so far.' + (prev ? ' That beats ' + esc(D.SHORT[prev.id] || D.NAME[prev.id]) + '\u2019s ' + D.pts(prev.s) + ' from Week ' + prev.w + '.' : '') + '<span class="dcm"> If nobody tops it by Week 13, it\u2019s worth 25% of the penalty pool, about ' + D.usd(pot * .25) + ' at today\u2019s bitcoin price.</span>';
          var stH = document.querySelector('#disp .stories');
          if(stH && !stH.querySelector('.st.rec')){ var dh = document.createElement('div'); dh.className = 'st rec'; dh.innerHTML = '<img src="' + helm(rec.id) + '" alt=""><div><div class="kick mono">NEW SINGLE-WEEK RECORD \u00b7 WEEK ' + rec.w + '</div><h2>' + esc(D.NAME[rec.id]) + ' sets the high mark</h2><p>' + tx + '</p></div>'; stH.insertBefore(dh, stH.firstChild); }
          pop('dcPop:rec:' + rec.w + ':' + rec.id, '<article class="card wvhome note2"><div class="bar mono"><span>NEW SINGLE-WEEK RECORD</span><span>WEEK ' + rec.w + '</span></div><div class="nt2"><h2>' + esc(D.NAME[rec.id]) + ' \u00b7 ' + D.pts(rec.s) + '</h2><p>' + tx + '</p></div></article>');
        }
      }
      $('low').hidden = false;
      var stA = document.querySelector('#disp .stories');
      if(stA && !stA.querySelector('.st.auto')){
        D.power(w).then(function(PR){ if(!PR.week) return; var s = D.powerStory(PR), dv = document.createElement('div'); dv.className = 'st auto'; dv.innerHTML = '<img src="' + helm(s.id) + '" alt=""><div><div class="kick mono">' + s.kick + '</div><h2><a href="' + D.href('standings') + '#power">' + s.head + '</a></h2><p>' + s.body + '</p></div>'; stA.appendChild(dv); }).catch(function(){});
        D.previews(w + 1).then(function(P){ var p = P[0]; if(!p) return; var dv = document.createElement('div'); dv.className = 'st auto'; dv.innerHTML = '<img src="' + helm(p.pa >= p.ph ? p.a : p.h) + '" alt=""><div><div class="kick mono">WEEK ' + (w + 1) + ' PREVIEW \u00b7 CLOSEST GAME</div><h2><a href="' + D.href('dispatch') + '#prevSec">' + esc(D.SHORT[p.a]) + ' at ' + esc(D.SHORT[p.h]) + '</a></h2><p>MFL projections have ' + esc(D.SHORT[p.a]) + ' at ' + D.pts(Math.round(p.pa * 100) / 100) + ' and ' + esc(D.SHORT[p.h]) + ' at ' + D.pts(Math.round(p.ph * 100) / 100) + ', the tightest projected game of the week.' + (p.div ? ' It\u2019s a division game.' : '') + '</p></div>'; stA.appendChild(dv); }).catch(function(){});
      }
      var st = document.querySelector('#disp .stories');
      if(st && !st.querySelector('.st.low')){
        var dv = document.createElement('div'); dv.className = 'st low';
        dv.innerHTML = '<img src="' + helm(cur.id) + '" alt=""><div><div class="kick mono"><span class="dcm">$' + D.LOW_FINE + ' LOW-SCORE PENALTY</span><span class="dcnm">LOW SCORE</span> \u00b7 WEEK ' + w + '</div><h2>' + esc(D.NAME[cur.id]) + ' <span class="dcm">pays up</span><span class="dcnm">takes the low</span></h2><p>' + (cur.s != null ? 'With ' + D.pts(cur.s) + ' points, the fewest in the league this week' : 'The fewest points in the league this week') + ', ' + esc(D.SHORT[cur.id] || D.NAME[cur.id]) + '<span class="dcm"> owes $' + D.LOW_FINE + ' to the penalty pool.</span><span class="dcnm"> had the low score.</span>' + (tally[cur.id] > 1 ? ' That\u2019s ' + tally[cur.id] + ' times this season.' : '') + '</p></div>';
        st.insertBefore(dv, st.firstChild);
      }
    });
  }).catch(function(){});


  // the playoff field: the lead story on the home page from the end of the regular season until the title game is decided
  function poBanner(){ D.bracket().then(function(B){
    // the Dubcey Bowl is set: the big banner takes over from the bracket one
    if(B && B.FN.a && B.FN.b){ $('hpo').hidden = true; hcSet('hpo', ''); return D.bowlKick().then(function(k){ hcSet('bwl', D.bowlPut($('dbowl'), B, k, true)); }); }
    if(!B || !B.regDone){ $('hpo').hidden = true; hcSet('hpo', ''); return; }
    var O = B.clock && B.clock.field ? B.seeds : B.order, nm = function(id){ return esc(D.SHORT[id] || D.NAME[id]); }, fn = function(id){ return esc(D.NAME[id] || id); }, d = function(id){ var x = D.div(id); return x ? x.name.toUpperCase() : ''; };
    var tile = function(id, i){ return '<span class="hpot' + (i < 3 ? ' c' : '') + '"><u>' + (i + 1) + '</u><img src="' + helm(id) + '" alt=""><b>' + nm(id) + '</b><i class="mono">' + (i < 3 ? '♔ ' + d(id) : i < 6 ? 'BEST RECORD' : 'FREE-FOR-ALL') + ' · ' + D.recStr(B.rec[id]) + '</i></span>'; };
    var k, h, p, r1t = false;
    if(B.champ){ k = esc(D.bowl().toUpperCase()) + ' · FINAL'; h = esc(D.NAME[B.champ]) + ' win ' + esc(D.bowl()); p = 'The ' + D.Y + ' Dubcey champions. See how the bracket played out.'; }
    else if(B.clock && B.clock.field && ((B.clock.sf && B.clock.sf.on) || (B.clock.r1 && B.clock.r1.on))){
      var CR = B.clock.sf && B.clock.sf.on ? B.clock.sf : B.clock.r1, TF = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', hour:'numeric', minute:'2-digit' });
      k = 'ON THE CLOCK · ' + (CR === B.clock.sf ? 'SEMIFINAL PICK' : 'ROUND 1 PICKS'); h = fn(CR.on) + ' are on the clock';
      p = 'Their pick is due by ' + TF.format(new Date(CR.deadline)) + ' ET.' + (CR.ev || []).filter(function(e){ return e.k !== 'miss'; }).map(function(e){ return ' ' + fn(e.by) + (e.k === 'auto' ? ' got ' : ' picked ') + fn(e.pick) + '.'; }).join('');
    }
    else if(B.done < B.weeks[0] && B.picks.filter(Boolean).length === 3 && B.R1.every(function(g){ return g.a && g.b; })){
      var on1 = B.R1.some(function(g){ return g.sa != null; });
      k = (on1 ? 'THE PLAYOFFS · ROUND 1 · WEEK ' : 'THE BRACKET IS SET · ROUND 1 · WEEK ') + B.weeks[0]; h = on1 ? 'Round 1 is live' : 'The champions have picked';
      p = B.R1.map(function(g, i){ return i < 3 ? fn(g.a) + ' picked ' + fn(g.b) + '.' : ' Nobody picked ' + fn(g.a) + ' or ' + fn(g.b) + ', so they play each other.'; }).join(' ').replace(/\.  /g, '. ');
    }
    else if(B.R1.every(function(g){ return g.win; })){
      var sfSet = B.SF.every(function(g){ return g.a && g.b; }), fnSet = B.FN.a && B.FN.b, and = function(L){ return L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L.join(''); };
      if(fnSet){ k = 'THE PLAYOFFS · WEEK ' + B.weeks[2]; h = esc(D.bowl()) + ' is set'; p = fn(B.FN.a) + ' and ' + fn(B.FN.b) + ' play for the title. ' + fn(B.TP.a) + ' and ' + fn(B.TP.b) + ' play for third.'; }
      else if(sfSet){ k = 'THE PLAYOFFS · SEMIFINALS · WEEK ' + B.weeks[1]; h = B.SF.some(function(g){ return g.sa != null; }) ? 'The semifinals are live' : 'The semifinals are set'; p = B.SF.map(function(g){ return fn(g.a) + ' play ' + fn(g.b) + '.'; }).join(' ') + ' The winners meet in ' + esc(D.bowl()) + '.'; }
      else { k = 'THE PLAYOFFS · ROUND 1 · FINAL'; h = 'Four teams left'; p = and(B.R1.map(function(g){ return fn(g.win); })) + ' are in the semifinals. ' + fn(B.sfTop) + ', the highest seed left, pick first' + (B.clock && B.clock.open ? ' on ' + new Date(B.clock.open.sf).toLocaleString('en-US', { timeZone:'America/New_York', weekday:'long' }) + ' at 9 a.m. ET' : '') + '.'; }
    }
    else if(B.done >= B.weeks[0]){ k = 'THE PLAYOFFS'; h = 'The bracket is live'; p = 'Eight teams, three rounds, one Dubcey. Follow every game on the bracket.'; }
    else if(B.ffIn.length === 2){ k = 'THE PLAYOFF FIELD IS SET'; h = 'Eight teams. Now the champions pick.'; p = fn(B.ffIn[0]) + ' and ' + fn(B.ffIn[1]) + ' won the Free-For-All. ' + fn(O[0]) + ' pick their first-round opponent first, then ' + fn(O[1]) + ', then ' + fn(O[2]) + '.'; }
    else { k = 'BREAKING · THE PLAYOFF FIELD'; h = 'The division champions are crowned'; p = fn(O[0]) + ' win ' + esc(D.div(O[0]) ? D.div(O[0]).name : 'their division') + ' and the No. 1 seed' + (B.pf === O[0] ? ', plus the regular-season points title' : '') + '. ' + fn(O[1]) + ' take ' + esc(D.div(O[1]) ? D.div(O[1]).name : 'their division') + ' and No. 2, and ' + fn(O[2]) + ' take ' + esc(D.div(O[2]) ? D.div(O[2]).name : 'their division') + ' and No. 3. The Free-For-All fills the last two spots.'; }
    var tiles = O.slice(0, 6).map(tile).join('') + (B.ffIn.length === 2 ? '' : '<span class="hpot q"><u>+2</u><b>Free-For-All</b><i class="mono">' + B.ffa.map(function(x){ return nm(x.id).toUpperCase(); }).join(' · ') + '</i></span>');
    if(B.ffIn.length === 2) tiles += B.ffIn.map(function(id, j){ return tile(id, 6 + j); }).join('');
    if(!B.champ && B.picks.filter(Boolean).length === 3 && B.R1.every(function(g){ return g.a && g.b; })){
      var rd = B.FN.a && B.FN.b ? 2 : B.SF.every(function(g){ return g.a && g.b; }) ? 1 : 0, RG = rd === 2 ? [B.FN, B.TP] : rd ? B.SF : B.R1;
      r1t = true; tiles = RG.map(function(g, i){ var sa = B.seeds.indexOf(g.a) + 1, sb = B.seeds.indexOf(g.b) + 1, live = g.sa != null && (g.sa || g.sb);
        var side = function(id, s, sc, fl){ return '<span class="hpms' + (g.win === id ? ' w' : '') + '"><img' + (fl ? ' class="fl"' : '') + ' src="' + helm(id) + '" alt=""><b>' + nm(id) + '</b><i class="mono">' + (live ? '<em class="hpsc">' + D.pts(sc) + '</em>' : s + ' SEED · ' + D.recStr(B.rec[id])) + '</i></span>'; };
        return '<span class="hpom"><u class="mono">' + (rd === 2 ? (i ? 'THIRD PLACE' : esc(D.bowl().toUpperCase())) : rd ? (i ? 'THE OTHER SEMIFINAL' : 'THE PICK') : i < 3 ? sa + ' SEED’S PICK' : 'NOBODY PICKED') + (g.win ? ' · FINAL' : g.live ? ' · LIVE' : '') + '</u><span class="hpmr">' + side(g.a, sa, g.sa, false) + '<em class="mono">VS</em>' + side(g.b, sb, g.sb, true) + '</span></span>'; }).join('');
    }
    var el = $('hpo'); el.href = D.href('bracket');
    el.innerHTML = '<div class="hpok mono">' + k + '</div><h2>' + h + '</h2><p>' + p + '</p>' + (B.champ ? '' : '<div class="hpos' + (B.ffIn.length === 2 ? ' hpos8' : '') + (r1t ? ' hpos4' + (rd ? ' hpos2' : '') : '') + '">' + tiles + '</div>') + '<span class="hpob mono">SEE THE BRACKET →</span>';
    el.hidden = false; hcSet('hpo', el.innerHTML);
  }).catch(function(){}); }
  poBanner(); setInterval(function(){ if(!document.hidden) poBanner(); }, 60000);
  // banner at the top of the page for 24 hours after a week's last game ends: who took the low score
  D.doneWeek().then(function(d){
    var now = Date.now(), e = d;
    if(!e.end){ return D.api('nflSchedule', 'W=' + d.w).then(function(s){ var k = 0; arr(s && s.nflSchedule && s.nflSchedule.matchup).forEach(function(g){ k = Math.max(k, num(g.kickoff) * 1000); }); return { w:d.w, end:k ? k + 4 * 3600000 : 0 }; }); }
    return e;
  }).then(function(e){
    var now = Date.now(); if(!e || !e.w || e.w >= D.SEASON.regEnd || !e.end || now - e.end >= 24 * 3600000) return;  // the regular-season finale's low goes in the rail; the playoff field leads the page
      return D.lowScores(e.w).then(function(L){
        var c = L.filter(function(x){ return x.w === e.w; })[0]; if(!c) return;
        var n = L.filter(function(x){ return x.id === c.id; }).length, b = $('lowban');
        b.href = D.href('teams', 'f=' + c.id);
        b.innerHTML = '<img src="' + helm(c.id) + '" alt=""><div class="lbt"><span class="mono">WEEK ' + e.w + ' LOW SCORE<i class="dcm" style="font-style:normal"> \u00b7 $' + D.LOW_FINE + ' PENALTY</i></span><b>' + esc(D.NAME[c.id]) + '</b><i class="mono">' + (c.s != null ? D.pts(c.s) + ' PTS' : '') + (c.gap != null ? ' \u00b7 LOW BY ' + D.pts(c.gap) : '') + (n > 1 ? ' \u00b7 ' + n + ' TIMES THIS SEASON' : '') + '</i></div><em class="mono dcm">\u2212$' + D.LOW_FINE + '</em>';
        b.hidden = false;
      });
  }).catch(function(){});

  // this week in Dubcey history: the best starter performance from this week number in past seasons (data/extras.json)
  Promise.all([fetch('data/extras.json?v=20261106a').then(function(r){ return r.json(); }), D.doneWeek().catch(function(){ return { w:0 }; })]).then(function(X){
    var EX = X[0], w = Math.min(17, Math.max(1, num(X[1] && X[1].w) + 1)), L = arr(EX.tw && EX.tw[w]).filter(function(x){ return x[0] < +D.Y; }).slice(0, 4);
    if(!L.length) return;
    $('twih').innerHTML = '<div class="bar mono"><span>THIS WEEK IN DUBCEY HISTORY</span><span>WEEK ' + w + '</span></div>' + L.map(function(x){
      var nm = x[8] ? '<span class="pk" data-card="' + esc(x[8]) + '">' + esc(x[3]) + '</span>' : esc(x[3]);
      return '<div class="twi">' + (x[1] ? '<img src="' + helm(x[1]) + '" alt="">' : '<span class="twy mono">' + x[0] + '</span>') + '<div><span class="mono twk">' + x[0] + ' · WEEK ' + w + '</span>' +
        '<p>' + nm + ' <i class="mono">' + esc(x[4]) + '</i> put up <b>' + D.pts(x[5]) + '</b> for ' + esc(x[2]) + (x[6] ? (x[7] === 1 ? ' in a win over ' : x[7] === 0 ? ' in a loss to ' : ' against ') + esc(x[6]) : '') + '.</p></div></div>';
    }).join('') + '<a class="twft mono" href="' + D.href('history') + '#records/player">EVERY-ERA RECORDS →</a>';
    $('twih').hidden = false;
  }).catch(function(){});

  D.api('transactions', 'COUNT=40').then(function(j){
    var tx = arr(j && j.transactions && j.transactions.transaction).filter(function(t){ return /BBID_WAIVER|FREE_AGENT|TRADE/.test(t.type) && D.NAME[t.franchise]; }).slice(0, 8);
    if(!tx.length) throw 0;
    var rows = tx.map(function(t){
      if(t.type === 'TRADE') return { f:t.franchise, add:[], drop:[], bid:'', t:t, trade:t.franchise2 };
      var p = String(t.transaction || '').split('|');
      return t.type === 'BBID_WAIVER' ? { f:t.franchise, add:p[0].split(',').filter(Boolean), bid:p[1] || '', drop:String(p[2] || '').split(',').filter(Boolean), t:t } : { f:t.franchise, add:p[0].split(',').filter(Boolean), drop:String(p[1] || '').split(',').filter(Boolean), bid:'', t:t };
    });
    var ids = []; rows.forEach(function(r){ ids = ids.concat(r.add, r.drop); });
    return D.players(ids).then(function(){
      function nm(l){ return l.map(function(id){ return '<span class="pk" data-card="' + esc(id) + '">' + esc(D.pinfo(id)[0]) + '</span>' + D.ij(id); }).join(', '); }
      $('wire').innerHTML = rows.map(function(r){
        var when = new Date(num(r.t.timestamp) * 1000).toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric' });
        var line = r.trade ? '<b>' + esc(D.SHORT[r.f]) + '</b> traded with <b>' + esc(D.SHORT[r.trade] || '') + '</b>'
          : '<b>' + esc(D.SHORT[r.f]) + '</b>' + (r.add.length ? ' <span class="add">+ ' + nm(r.add) + '</span>' : '') + (r.bid ? ' for $' + esc(r.bid) : '') + (r.drop.length ? ' <span class="drop">\u2212 ' + nm(r.drop) + '</span>' : '');
        return '<div class="wi"><img src="' + helm(r.f) + '" alt=""><div>' + line + '<i>' + esc(when) + (r.t.type === 'BBID_WAIVER' ? ' · WAIVER' : r.trade ? ' · TRADE' : ' · FREE AGENT') + '</i></div></div>';
      }).join('');
    });
  }).catch(function(){ $('wire').innerHTML = '<div class="ld mono">NO RECENT MOVES</div>'; });
  D.pressMount({ n:3, np:6 });
})();
