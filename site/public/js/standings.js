(function(){
  var D = DC, $ = D.$, esc = D.esc, arr = D.arr, num = D.num, helm = D.helm;
  var ME = '';
  D.shell('standings').then(function(me){ ME = me.franchise || ''; [].forEach.call(document.querySelectorAll('[data-id="' + ME + '"]'), function(el){ el.classList.add('me'); }); });

  function hv(){ return location.hash === '#power' ? 'power' : location.hash === '#odds' ? 'odds' : 'table'; }
  var SV = hv(), PR = null, OD = null;
  function sv(){
    [].forEach.call(document.querySelectorAll('#stabs [data-v]'), function(a){ a.classList.toggle('on', a.getAttribute('data-v') === SV); });
    $('vtab').hidden = SV !== 'table'; $('vpow').hidden = SV !== 'power'; $('vodds').hidden = SV !== 'odds';
    if(SV === 'power') power();
    if(SV === 'odds') odds();
  }
  window.addEventListener('hashchange', function(){ SV = hv(); sv(); });

  var SIMS = 10000;
  var SD = null;
  function seedTag(id){ var i = SD.order.indexOf(id); return i < 3 ? '<i class="dlead mono">\u2654 DIV CHAMP \u00b7 ' + (i + 1) + ' SEED</i>' : i < 6 ? '<i class="dlead mono stin">IN \u00b7 ' + (i + 1) + ' SEED</i>' : i < 10 ? '<i class="dlead mono stffa">FREE-FOR-ALL \u00b7 ' + (i + 1) + 'TH</i>' : '<i class="dlead mono stout">ELIMINATED</i>'; }
  function odds(){
    if(OD){ drawOdds(); return; }
    D.oddsLoad().then(function(d){ OD = D.oddsRun(d, null, SIMS); drawOdds(); })
      .catch(function(){ $('vodds').innerHTML = '<div class="card"><div class="ld mono">PLAYOFF ODDS AREN\u2019T AVAILABLE RIGHT NOW.</div></div>'; });
  }
  function pc(p){ if(p >= .9995) return '100%'; if(p <= 0) return '\u2013'; if(p > .99) return '>99%'; if(p < .01) return '<1%'; return Math.round(p * 100) + '%'; }
  function heat(p){ return p <= 0 ? '' : ' style="background:rgba(16,37,66,' + (.06 + p * .82).toFixed(2) + ');color:' + (p > .45 ? '#F7EFDB' : '#102542') + '"'; }
  function drawOdds(){
    var O = OD, L = O.list;
    if(!O.left){ titleOdds(); return; }
    var bub = L.filter(function(t){ return t.po > .2 && t.po < .8; }).sort(function(a, b){ return Math.abs(a.po - .5) - Math.abs(b.po - .5); })[0];
    var lock = L[0], dv = D.DIVS.map(function(d){ var m = L.filter(function(t){ return d.ids.indexOf(t.id) > -1; }).sort(function(a, b){ return b.div - a.div; }); return { d:d, t:m[0], two:m[1] }; });
    $('vodds').innerHTML = '<div class="pwh">' +
      '<div class="pwc top"><span class="mono">MOST LIKELY 1 SEED</span><img src="' + helm(L.slice().sort(function(a, b){ return b.seed[0] - a.seed[0]; })[0].id) + '" alt=""><b>' + esc(D.NAME[L.slice().sort(function(a, b){ return b.seed[0] - a.seed[0]; })[0].id]) + '</b><i class="mono">' + pc(L.slice().sort(function(a, b){ return b.seed[0] - a.seed[0]; })[0].seed[0]) + ' TO FINISH NO. 1 \u00b7 ' + O.left + ' WEEK' + (O.left > 1 ? 'S' : '') + ' LEFT</i></div>' +
      (bub ? '<div class="pwc"><span class="mono">ON THE BUBBLE</span><img src="' + helm(bub.id) + '" alt=""><b>' + esc(D.SHORT[bub.id]) + '</b><i class="mono">' + pc(bub.po) + ' TO GET IN</i></div>' : '') +
      '<div class="pwc"><span class="mono">DIVISION RACES</span>' + dv.map(function(x){ return '<i class="mono odv"><img src="' + helm(x.t.id) + '" alt="">' + esc(x.d.name).toUpperCase() + ': ' + esc(D.SHORT[x.t.id]).toUpperCase() + ' ' + pc(x.t.div) + '</i>'; }).join('') + '</div>' +
      '</div><article class="card pwt"><div class="bar mono"><span>PLAYOFF ODDS \u00b7 AFTER WEEK ' + O.played + '</span><span>' + SIMS.toLocaleString('en-US') + ' SIMULATED SEASONS</span></div>' +
      '<div class="odr hd mono"><span></span><span>TEAM</span><span>RECORD</span><span class="px">PROJ/WK</span><span>MAKE PLAYOFFS</span><span>WIN DIV (TOP 3)</span><span class="px">1 SEED</span><span>FREE-FOR-ALL</span></div>' +
      L.map(function(t){ return '<a class="odr' + (t.id === ME ? ' me' : '') + '" href="' + D.href('teams', 'f=' + t.id) + '"><img src="' + helm(t.id) + '" alt=""><span class="tn2"><b>' + esc(D.NAME[t.id]) + '</b>' + D.divTag(t.id) + '</span><span class="mono">' + t.w + '-' + t.l + '</span><span class="mono px">' + Math.round(t.mu) + '</span>' +
        '<span class="opw"><span class="opb"><i class="' + (t.po >= .8 ? 'hi' : t.po >= .4 ? 'md' : 'lo') + '" style="width:' + (t.po * 100).toFixed(1) + '%"></i></span><b class="mono">' + pc(t.po) + '</b></span>' +
        '<span class="oc mono"' + heat(t.div) + '>' + pc(t.div) + '</span><span class="oc mono px"' + heat(t.seed[0]) + '>' + pc(t.seed[0]) + '</span>' +
        '<span class="oc mono"' + heat(t.ffa) + ' title="' + (t.ffa ? 'Wins the Free-For-All ' + pc(t.ffaIn) + ' of the time it lands there' : '') + '">' + pc(t.ffa) + '</span></a>'; }).join('') +
      '<div class="fnote mono"><span>MAKE PLAYOFFS INCLUDES WINNING A WEEK 14 FREE-FOR-ALL SPOT</span><span>PROJ/WK = HALF SEASON AVERAGE, HALF THIS WEEK\u2019S BEST PROJECTED LINEUP</span><span>DIVISION WINNERS ARE SEEDS 1\u20133 AND PICK THEIR OPPONENTS \u00b7 TIES GO TO TOTAL POINTS</span></div></article>';
  }

  /* ---------- after Week 13: odds to win the Dubcey Bowl ----------
     each team's week ~ normal(average of its last 6 weeks, spread of its season). The bracket follows the rules;
     picks not made yet are guessed as "take the weakest team left" (by that average). Finished games keep their real result. */
  function titleOdds(){
    var el = $('vodds'); el.innerHTML = '<div class="card"><div class="ld mono">RUNNING THE BRACKET 10,000 TIMES…</div></div>';
    Promise.all([D.bracket(), D.weeks(D.SEASON.regEnd)]).then(function(X){
      var B = X[0], W = X[1]; if(!B) throw 0;
      var M = {}; D.IDS.forEach(function(id){ var s = []; W.forEach(function(L){ (L || []).forEach(function(r){ if(r.id === id) s.push(r.s); }); }); var last = s.slice(-6), mu = last.reduce(function(a, x){ return a + x; }, 0) / Math.max(1, last.length), all = s.reduce(function(a, x){ return a + x; }, 0) / Math.max(1, s.length), sd = Math.sqrt(s.reduce(function(a, x){ return a + (x - all) * (x - all); }, 0) / Math.max(1, s.length - 1)) || 100; M[id] = { mu:mu, sd:sd }; });
      var seed = 20261208, rnd = function(){ seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + .5) / 4294967296; };
      var g = function(id){ var u = rnd(), v = rnd(); return M[id].mu + M[id].sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); };
      var C = {}; B.order.slice(0, 10).forEach(function(id){ C[id] = { inn:0, sf:0, fn:0, win:0 }; });
      var N = 10000, weak = function(L){ return L.slice().sort(function(a, b){ return M[a].mu - M[b].mu; })[0]; };
      function play(a, b, done){ if(done) return done; return g(a) >= g(b) ? a : b; }
      for(var k = 0; k < N; k++){
        var seeds = B.seeds.slice(0, 6), ff;
        if(B.ffIn.length === 2) ff = B.ffIn; else ff = B.ffa.map(function(x){ return { id:x.id, rk:x.rk, t:g(x.id) + x.hs }; }).sort(function(a, b){ return b.t - a.t; }).slice(0, 2).sort(function(a, b){ return a.rk - b.rk; }).map(function(x){ return x.id; });
        seeds = seeds.concat(ff); seeds.forEach(function(id){ C[id].inn++; });
        var pool = seeds.slice(3), picks = [];
        for(var i = 0; i < 3; i++){ var p = B.picks[i] && pool.indexOf(B.picks[i]) > -1 ? B.picks[i] : weak(pool); picks.push(p); pool = pool.filter(function(x){ return x !== p; }); }
        var un = pool.sort(function(a, b){ return seeds.indexOf(a) - seeds.indexOf(b); });
        var r1 = [0, 1, 2].map(function(i){ var real = B.R1[i] && B.R1[i].a === seeds[i] && B.R1[i].b === picks[i] ? B.R1[i].win : ''; return play(seeds[i], picks[i], real); });
        var r4real = B.R1[3] && B.R1[3].a === un[0] && B.R1[3].b === un[1] ? B.R1[3].win : ''; r1.push(play(un[0], un[1], r4real));
        r1.forEach(function(id){ C[id].sf++; });
        var rank = function(id){ var i = seeds.indexOf(id); return i < 3 ? i : un.indexOf(id) > -1 ? 3 + un.indexOf(id) : 10 + i; };
        var rem = r1.slice().sort(function(a, b){ return rank(a) - rank(b); }), top = rem[0], opp = B.raw.sf && rem.indexOf(B.raw.sf) > 0 && top === B.sfTop ? B.raw.sf : weak(rem.slice(1)), oth = rem.filter(function(x){ return x !== top && x !== opp; });
        var s1 = play(top, opp, B.SF[0].a === top && B.SF[0].b === opp ? B.SF[0].win : ''), s2 = play(oth[0], oth[1], B.SF[1].win && [oth[0], oth[1]].indexOf(B.SF[1].win) > -1 ? B.SF[1].win : '');
        C[s1].fn++; C[s2].fn++;
        C[play(s1, s2, B.champ && [s1, s2].indexOf(B.champ) > -1 ? B.champ : '')].win++;
      }
      var L = Object.keys(C).map(function(id){ var c = C[id]; return { id:id, seed:B.seeds.indexOf(id) + 1, ffa:B.seeds.indexOf(id) < 0 || B.seeds.indexOf(id) > 5, inn:c.inn / N, sf:c.sf / N, fn:c.fn / N, win:c.win / N, mu:M[id].mu }; }).filter(function(t){ return t.inn > 0; }).sort(function(a, b){ return b.win - a.win || b.fn - a.fn; });
      var fav = L[0], dog = L.filter(function(t){ return !t.ffa; }).slice().sort(function(a, b){ return a.win - b.win; })[0];
      el.innerHTML = '<div class="pwh"><div class="pwc top"><span class="mono">FAVORITE · ' + esc(D.bowl().toUpperCase()) + '</span><img src="' + helm(fav.id) + '" alt=""><b>' + esc(D.NAME[fav.id]) + '</b><i class="mono">' + pc(fav.win) + ' TO WIN IT ALL</i></div>' +
        '<div class="pwc"><span class="mono">LONGEST SHOT IN THE FIELD</span><img src="' + helm(dog.id) + '" alt=""><b>' + esc(D.SHORT[dog.id]) + '</b><i class="mono">' + pc(dog.win) + ' TO WIN IT ALL</i></div>' +
        '<div class="pwc"><span class="mono">' + (B.ffIn.length === 2 ? 'THE FIELD IS SET' : 'FREE-FOR-ALL · TO GET IN') + '</span>' + (B.ffIn.length === 2 ? '<i class="mono odv">8 TEAMS · PICKS ' + B.picks.length + ' OF 3 MADE</i>' : B.ffa.map(function(x){ var t = C[x.id]; return '<i class="mono odv"><img src="' + helm(x.id) + '" alt="">' + esc(D.SHORT[x.id]).toUpperCase() + ' ' + pc(t.inn / N) + '</i>'; }).join('')) + '</div></div>' +
        '<article class="card pwt"><div class="bar mono"><span>TITLE ODDS · ' + esc(D.bowl().toUpperCase()) + '</span><span>' + N.toLocaleString('en-US') + ' SIMULATED BRACKETS</span></div>' +
        '<div class="odr tdr hd mono"><span></span><span>TEAM</span><span>SEED</span><span class="px">AVG/WK</span><span>MAKE PLAYOFFS</span><span>SEMIFINALS</span><span class="px">REACH THE BOWL</span><span>WIN THE BOWL</span></div>' +
        L.map(function(t){ return '<a class="odr tdr' + (t.id === ME ? ' me' : '') + '" href="' + D.href('teams', 'f=' + t.id) + '"><img src="' + helm(t.id) + '" alt=""><span class="tn2"><b>' + esc(D.NAME[t.id]) + '</b>' + D.divTag(t.id) + '</span><span class="mono">' + (t.ffa ? 'FFA' : t.seed) + '</span><span class="mono px">' + Math.round(t.mu) + '</span>' +
          '<span class="oc mono"' + heat(t.inn) + '>' + pc(t.inn) + '</span><span class="oc mono"' + heat(t.sf) + '>' + pc(t.sf) + '</span><span class="oc mono px"' + heat(t.fn) + '>' + pc(t.fn) + '</span>' +
          '<span class="opw"><span class="opb"><i class="' + (t.win >= .25 ? 'hi' : t.win >= .1 ? 'md' : 'lo') + '" style="width:' + Math.min(100, t.win / Math.max(.01, fav.win) * 100).toFixed(1) + '%"></i></span><b class="mono">' + pc(t.win) + '</b></span></a>'; }).join('') +
        '<div class="fnote mono"><span>AVG/WK = LAST SIX WEEKS</span><span>PICKS NOT MADE YET ARE GUESSED: EACH CHAMPION TAKES THE WEAKEST TEAM LEFT</span><span>FINISHED GAMES COUNT AS PLAYED · <a href="' + D.href('bracket') + '">THE BRACKET →</a></span></div></article>';
    }).catch(function(){ el.innerHTML = '<div class="card"><div class="ld mono">TITLE ODDS AREN’T AVAILABLE RIGHT NOW.</div></div>'; });
  }
  function power(){
    if(PR){ drawPower(); return; }
    D.api('liveScoring').then(function(j){ var w = num(j && j.liveScoring && j.liveScoring.week) || 1; return D.power(w); }).then(function(p){ PR = p; drawPower(); })
      .catch(function(){ $('vpow').innerHTML = '<div class="card"><div class="ld mono">POWER RANKINGS AREN\u2019T AVAILABLE YET.</div></div>'; });
  }
  function drawPower(){
    var L = PR.list; if(!PR.week){ $('vpow').innerHTML = '<div class="card"><div class="ld mono">POWER RANKINGS START AFTER WEEK 1.</div></div>'; return; }
    var top = L[0], up = L.slice().sort(function(a, b){ return b.mv - a.mv; })[0], dn = L.slice().sort(function(a, b){ return a.mv - b.mv; })[0];
    var hi = L[0].score || 1;
    $('vpow').innerHTML = '<div class="pwh">' +
      '<div class="pwc top"><span class="mono">NO. 1 \u00b7 WEEK ' + PR.week + '</span><img src="' + helm(top.id) + '" alt=""><b>' + esc(D.NAME[top.id]) + '</b><i class="mono">' + top.w + '-' + top.l + ' \u00b7 ALL-PLAY ' + top.apw + '-' + top.apl + '</i></div>' +
      (up && up.mv > 0 ? '<div class="pwc"><span class="mono">BIGGEST RISER</span><img src="' + helm(up.id) + '" alt=""><b>' + esc(D.SHORT[up.id]) + '</b><i class="mono up">\u25b2 ' + up.mv + ' TO NO. ' + up.rk + '</i></div>' : '') +
      (dn && dn.mv < 0 ? '<div class="pwc"><span class="mono">BIGGEST FALL</span><img src="' + helm(dn.id) + '" alt=""><b>' + esc(D.SHORT[dn.id]) + '</b><i class="mono dn">\u25bc ' + (-dn.mv) + ' TO NO. ' + dn.rk + '</i></div>' : '') +
      '</div><article class="card pwt"><div class="bar mono"><span>POWER RANKINGS \u00b7 AFTER WEEK ' + PR.week + '</span><span>40% POINTS \u00b7 40% ALL-PLAY \u00b7 20% LAST 3 WEEKS</span></div>' +
      '<div class="pwr2 hd mono"><span>#</span><span></span><span>TEAM</span><span>RECORD</span><span class="px">ALL-PLAY</span><span class="px">POINTS</span><span class="px">LAST 3 AVG</span><span>POWER</span></div>' +
      L.map(function(t){ return '<a class="pwr2' + (t.id === ME ? ' me' : '') + '" href="' + D.href('teams', 'f=' + t.id) + '"><b class="n2">' + t.rk + '</b><span class="mv mono ' + (t.mv > 0 ? 'up' : t.mv < 0 ? 'dn' : '') + '">' + (t.mv > 0 ? '\u25b2' + t.mv : t.mv < 0 ? '\u25bc' + (-t.mv) : '\u2013') + '</span><span class="tn2"><img src="' + helm(t.id) + '" alt=""><b>' + esc(D.NAME[t.id]) + '</b></span><span class="mono">' + t.w + '-' + t.l + '</span><span class="mono">' + t.apw + '-' + t.apl + '</span><span class="mono">' + D.pts(t.pf) + '</span><span class="mono">' + D.pts(Math.round(t.r3 * 100) / 100) + '</span><span class="pws"><i style="width:' + (t.score / hi * 100).toFixed(1) + '%"></i><em class="mono">' + t.score.toFixed(1) + '</em></span></a>'; }).join('') +
      '<div class="fnote mono"><span>ALL-PLAY = YOUR RECORD IF YOU PLAYED ALL 11 TEAMS EVERY WEEK</span><span>ARROWS = CHANGE SINCE LAST WEEK</span></div></article>';
  }
  sv();
  Promise.all([D.api('leagueStandings'), D.api('schedule').catch(function(){ return null; }), D.api('league').catch(function(){ return null; })]).then(function(r){
    var F = arr(r[0] && r[0].leagueStandings && r[0].leagueStandings.franchise).filter(function(f){ return D.NAME[f.id]; });
    if(!F.length) throw 0;
    var lg = (r[2] && r[2].league) || {}, cut = num(lg.playoffTeams) || 6;
    var T = F.map(function(f, i){
      var w = num(f.h2hw), l = num(f.h2hl), t = num(f.h2ht), g = w + l + t;
      var dv = String(f.divwlt || '').split('-');
      return { id:f.id, rk:i + 1, dw:num(dv[0]), dl:num(dv[1]), w:w, l:l, t:t, g:g, pct:g ? (w + t / 2) / g : 0, pf:num(f.pf), pa:num(f.pa), strk:f.strk || '', eff:f.eff ? num(f.eff) : null, faab:f.bbidbalance || '' };
    });
    var played = Math.max.apply(null, T.map(function(x){ return x.g; })) || 0;
    $('k').textContent = 'THE STANDINGS · AFTER WEEK ' + played + ' · ' + D.updated();

    // shelf
    $('helms').innerHTML = T.map(function(x){ return '<a class="tm" data-id="' + x.id + '" href="' + D.href('teams', 'f=' + x.id) + '" title="' + esc(D.NAME[x.id]) + '"><span class="rk">' + x.rk + '</span><img src="' + helm(x.id) + '" alt="' + esc(D.NAME[x.id]) + '"></a>'; }).join('');
    $('plates').innerHTML = T.map(function(x){ return '<span class="plate">' + x.w + '-' + x.l + (x.t ? '-' + x.t : '') + '</span>'; }).join('');

    // power: 45% record, 40% points for, 15% lineup efficiency
    var maxPF = Math.max.apply(null, T.map(function(x){ return x.pf; })) || 1, minPF = Math.min.apply(null, T.map(function(x){ return x.pf; }));
    T.forEach(function(x){ var pfn = maxPF > minPF ? (x.pf - minPF) / (maxPF - minPF) : .5; x.pow = .45 * x.pct + .40 * pfn + .15 * (x.eff != null ? x.eff / 100 : .5); });
    var P = T.slice().sort(function(a, b){ return b.pow - a.pow; }); P.forEach(function(x, i){ x.prk = i + 1; });

    // table
    var hasEff = T.some(function(x){ return x.eff != null; }), hasFaab = T.some(function(x){ return x.faab; });
    var cols = '<span>#</span><span>TEAM</span><span>W-L</span><span>PCT</span><span>PF</span><span>PA</span><span>DIFF</span><span>STRK</span>' + (hasEff ? '<span>EFF</span>' : '') + (hasFaab ? '<span>FAAB</span>' : '');
    var gt = '28px minmax(0,1fr) 62px 54px 78px 78px 70px 52px' + (hasEff ? ' 54px' : '') + (hasFaab ? ' 74px' : '');
    $('tbl').style.setProperty('--gt', gt);
    function row(x, inDiv){
      var d = x.pf - x.pa, mv = x.rk - x.prk;
      return '<a class="sr' + '' + (x.id === ME ? ' me' : '') + '" data-id="' + x.id + '" href="' + D.href('teams', 'f=' + x.id) + '">' +
        '<span class="rk">' + x.rk + '</span><span class="tn2"><img src="' + helm(x.id) + '" alt=""><span class="nm4"><b>' + esc(D.NAME[x.id]) + '</b>' + (inDiv !== undefined ? '<span class="tg4">' + (SD && SD.done ? seedTag(x.id) : inDiv ? '<i class="dlead mono">DIV LEADER</i>' : '') + ((x.dw || x.dl) ? '<i class="dvr mono">' + x.dw + '-' + x.dl + ' DIV</i>' : '') + '</span>' : '') + '</span></span>' +
        '<span class="wl">' + x.w + '-' + x.l + (x.t ? '-' + x.t : '') + '</span><span>' + x.pct.toFixed(3).replace(/^0/, '') + '</span><span>' + D.ptsC(x.pf) + '</span><span>' + D.ptsC(x.pa) + '</span>' +
        '<span class="' + (d >= 0 ? 'up' : 'dn') + '">' + (d >= 0 ? '+' : '\u2212') + D.ptsC(Math.abs(d)) + '</span><span class="' + (/^W/.test(x.strk) ? 'up' : /^L/.test(x.strk) ? 'dn' : '') + '">' + esc(x.strk || '\u2013') + '</span>' +
        (hasEff ? '<span>' + (x.eff != null ? x.eff.toFixed(1) + '%' : '\u2013') + '</span>' : '') + (hasFaab ? '<span>' + esc(String(x.faab).replace('.00', '')) + '</span>' : '') +
        '</a>';
    }
    var view = 'div';
    function table(){
      var note = '';
      var tg = '<div class="seg mono vtog"><button type="button" data-v="div" class="' + (view === 'div' ? 'on' : '') + '">DIVISIONS</button><button type="button" data-v="all" class="' + (view === 'all' ? 'on' : '') + '">OVERALL</button></div>';
      if(view === 'all'){
        $('tbl').innerHTML = '<div class="bar mono"><span>REGULAR SEASON</span>' + tg + '<span></span></div><div class="sr hd mono">' + cols + '</div>' + T.map(function(x){ return row(x); }).join('') + note;
      } else {
        $('tbl').innerHTML = '<div class="bar mono"><span>REGULAR SEASON</span>' + tg + '<span></span></div>' + D.DIVS.map(function(d){
          var L = T.filter(function(x){ return d.ids.indexOf(x.id) > -1; });
          var lead = L[0]; return D.divBanner(d, lead ? '<span class="mono">' + (SD && SD.done ? '\u2654 CHAMPION' : 'LEADER') + '</span><img src="' + helm(lead.id) + '" alt=""><b>' + esc(D.SHORT[lead.id]) + '</b><i class="mono">' + lead.w + '-' + lead.l + '</i>' : '') + '<div class="sr hd mono">' + cols + '</div>' + L.map(function(x, i){ return row(x, i === 0); }).join('');
        }).join('') + note;
      }
      [].forEach.call(document.querySelectorAll('#tbl [data-id="' + ME + '"]'), function(el){ el.classList.add('me'); });
    }
    table();
    D.seeds().then(function(z){ if(z && z.done){ SD = z; table(); } });
    $('tbl').addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if(b){ view = b.getAttribute('data-v'); table(); } });

    // power rankings
    $('pow').innerHTML = '<div class="bar mono"><span>POWER RANKINGS</span><span>WHO\u2019S ACTUALLY GOOD</span></div>' + P.map(function(x){
      var mv = x.rk - x.prk;
      return '<div class="pwr" data-id="' + x.id + '"><b class="n2">' + x.prk + '</b><img src="' + helm(x.id) + '" alt=""><div><b>' + esc(D.NAME[x.id]) + '</b><span class="mono">' + x.w + '-' + x.l + ' · ' + D.pts(x.pf) + ' PF' + (mv ? ' · <em class="' + (mv > 0 ? 'up' : 'dn') + '">' + (mv > 0 ? 'UNDERRATED BY ' + mv : 'OVERRATED BY ' + (-mv)) + '</em>' : '') + '</span></div></div>';
    }).join('');

    // remaining schedule / strength of schedule
    var W = arr(r[1] && r[1].schedule && r[1].schedule.weeklySchedule), last = num(lg.lastRegularSeasonWeek) || 14;
    var pct = {}; T.forEach(function(x){ pct[x.id] = x.pct; });
    var rem = {}; T.forEach(function(x){ rem[x.id] = []; });
    W.forEach(function(wk){
      var n = num(wk.week); if(n <= played || n > last) return;
      arr(wk.matchup).forEach(function(m){ var f = arr(m.franchise); if(f.length === 2 && rem[f[0].id] && rem[f[1].id]){ rem[f[0].id].push([n, f[1].id]); rem[f[1].id].push([n, f[0].id]); } });
    });
    var S = T.map(function(x){ var o = rem[x.id]; return { id:x.id, o:o, sos:o.length ? o.reduce(function(a, p){ return a + (pct[p[1]] || 0); }, 0) / o.length : 0 }; }).filter(function(x){ return x.o.length; }).sort(function(a, b){ return b.sos - a.sos; });
    if(S.length){
      $('sos').innerHTML = '<div class="bar mono"><span>ROAD AHEAD</span><span>HARDEST REMAINING SCHEDULE FIRST</span></div>' + S.map(function(x){
        return '<div class="ra" data-id="' + x.id + '"><img src="' + helm(x.id) + '" alt="" class="me2"><div class="sm"><b>' + esc(D.SHORT[x.id]) + '</b><span class="mono">OPP ' + x.sos.toFixed(3).replace(/^0/, '') + '</span></div><div class="nx">' +
          x.o.slice(0, 5).map(function(p){ return '<span title="Week ' + p[0] + ': ' + esc(D.NAME[p[1]]) + '"><img src="' + helm(p[1]) + '" alt=""><i class="mono">W' + p[0] + '</i></span>'; }).join('') + '</div></div>';
      }).join('');
    } else $('sos').hidden = true;
  }).catch(function(){ $('tbl').innerHTML = '<div class="ld mono">STANDINGS AREN\u2019T AVAILABLE RIGHT NOW.<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div>'; });
})();
