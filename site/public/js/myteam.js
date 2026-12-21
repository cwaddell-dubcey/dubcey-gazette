(function(){
  var D = DC, $ = D.$, esc = D.esc, arr = D.arr, num = D.num, helm = D.helm;
  var PO = { QB:1, RB:2, WR:3, TE:4, PK:5, K:5, Def:6, DEF:6 };
  var S = { me:'', tab:(location.hash || '#lineup').slice(1), week:0, live:null, rules:null, start:{}, lock:{}, dirty:false, R:{}, rec:{}, trade:{ to:'', give:{}, get:{} } };
  (function(){ var q = new URLSearchParams(location.search), to = q.get('to'), g = q.get('get'); if(to){ S.trade.to = to; if(g) S.trade.get[g] = 1; } })();

  function toast(msg, bad){ var t = $('toast'); t.textContent = msg; t.className = 'toast mono' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function(){ t.hidden = true; }, 4200); }
  function tabs(){ [].forEach.call(document.querySelectorAll('#tabs a'), function(a){ a.classList.toggle('on', a.getAttribute('data-t') === S.tab); }); }

  D.shell('myteam').then(function(me){
    S.me = me.franchise || '';
    var f = new URLSearchParams(location.search).get('f');
    if(me.commish && f && D.NAME[f] && f !== S.me){ S.me = f; S.as = 1; S.tab = 'lineup'; }
    if(!S.me){
      $('tabs').hidden = true;
      $('mtb').innerHTML = '<div class="gate card"><img src="img/hocking-hills-2026.webp" alt=""><div><div class="kick mono">OWNERS ONLY</div><h2>Sign in to run your team</h2><p>Set your lineup, answer trade offers and check your waiver claims. Use your MyFantasyLeague login.</p><button class="btn" type="button" id="gateIn">SIGN IN</button></div></div>';
      $('gateIn').addEventListener('click', D.signIn);
      return;
    }
    $('k').textContent = 'MY TEAM · ' + D.NAME[S.me].toUpperCase();
    $('h').textContent = D.SHORT[S.me];
    if(S.as){ $('k').textContent = 'COMMISSIONER \u00b7 SETTING LINEUP FOR ' + D.NAME[S.me].toUpperCase(); $('tabs').innerHTML = '<a href="' + D.href('commish') + '#lineups">\u2190 BACK TO COMMISH</a>'; }
    tabs(); boot();
  });

  function boot(w){
    S.start = {}; S.lock = {}; S.lsec = {}; S.live = null; S.opp = ''; S.nfl = {}; S.pj = {}; S.dirty = false;
    Promise.all([w ? D.api('liveScoring', 'W=' + w) : D.api('liveScoring').then(function(j){
      // default week rolls forward Tuesday 8 p.m. ET, so owners can set next week's lineup early
      var cur = num(j && j.liveScoring && j.liveScoring.week), want = Math.max(cur, D.ffWeek ? num(D.ffWeek()) : 0); S.cur = cur;
      return want > cur ? D.api('liveScoring', 'W=' + want) : j;
    }), D.api('league').catch(function(){ return null; }), D.api('rosters').catch(function(){ return null; }), D.records()]).then(function(r){
      var L = r[0] && r[0].liveScoring; S.week = w || num(L && L.week);
      S.rules = r[1] && r[1].league && r[1].league.starters;
      arr(r[2] && r[2].rosters && r[2].rosters.franchise).forEach(function(f){ S.R[f.id] = arr(f.player).map(function(p){ return p.id; }); });
      S.rec = r[3].rec;
      arr(L && L.matchup).forEach(function(m){ var f = arr(m.franchise); f.forEach(function(x, i){ if(x.id === S.me){ S.live = x; S.opp = f[1 - i] && f[1 - i].id; } }); });
      // playoff weeks: MFL lists the teams with no matchups, so take the lineup from that list and the opponent from the bracket
      if(!S.live) S.live = arr(L && L.franchise).filter(function(x){ return x.id === S.me; })[0] || null;
      if(!S.live && !D.LOCAL) throw 'no lineup data';  // never show a blank lineup just because MFL didn't answer
      if(!S.opp && D.SEASON.playoffs && D.SEASON.playoffs[S.week]) D.playoffGames(S.week).then(function(G){ var g = G.filter(function(x){ return x.indexOf(S.me) > -1; })[0]; if(!g) return; S.opp = g[0] === S.me ? g[1] : g[0]; if(S.tab === 'lineup' && $('save') && !S.dirty) lineup(); });
      var mine = S.live ? arr((S.live.players && S.live.players.player) || S.live.player) : [];
      mine.forEach(function(p){ S.start[p.id] = p.status === 'starter'; S.lsec[p.id] = p.gameSecondsRemaining == null ? null : num(p.gameSecondsRemaining); });
      (S.R[S.me] || []).forEach(function(id){ if(!(id in S.start)) S.start[id] = false; });
      var ids = Object.keys(S.start); Object.keys(S.R).forEach(function(k){ ids = ids.concat(S.R[k]); });
      return Promise.all([D.players(ids), extras()]);
    }).then(function(){ S.bootTry = 0; kickLock(); draw(); }).catch(function(){ if(!S.bootTry){ S.bootTry = 1; $('mtb').innerHTML = '<div class="ld mono">MFL IS SLOW \u2014 TRYING AGAIN\u2026</div>'; setTimeout(function(){ boot(w); }, 2000); return; } S.bootTry = 0; $('mtb').innerHTML = '<div class="ld mono">COULDN\u2019T LOAD YOUR TEAM. TRY AGAIN IN A MINUTE.<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div>'; });
  }
  // each player (starter or bench) locks on his own, only once his own NFL game has kicked off. MFL's schedule decides;
  // if it has no kickoff time for his team, fall back to whether his game clock has started
  function kickLock(){
    if(D.LOCAL) return; var now = Date.now();
    Object.keys(S.start).forEach(function(id){ var g = S.nfl[D.pinfo(id)[2]]; var sec = S.lsec[id]; if(g && g.kick ? g.kick <= now : sec > 0 && sec < 3600) S.lock[id] = true; });
    if(!S.lkT) S.lkT = setInterval(function(){ var n = Object.keys(S.lock).filter(function(k){ return S.lock[k]; }).length; kickLock(); if(S.tab === 'lineup' && Object.keys(S.lock).filter(function(k){ return S.lock[k]; }).length !== n) lineup(); }, 60000);
  }
  // matchup, kickoff, projection and season average for every player on my roster
  S.nfl = {}; S.pj = {}; S.avg = {};
  function extras(){
    var mine = Object.keys(S.start); if(!mine.length || !S.week) return Promise.resolve();
    return Promise.all([
      D.api('nflSchedule', 'W=' + S.week).catch(function(){ return null; }),
      D.api('projectedScores', 'W=' + S.week + '&PLAYERS=' + mine.join(',')).catch(function(){ return null; }),
      D.scores('YTD', mine).catch(function(){ return {}; })
    ]).then(function(r){
      arr(r[0] && r[0].nflSchedule && r[0].nflSchedule.matchup).forEach(function(g){ var t = arr(g.team); if(t.length < 2) return; t.forEach(function(x, i){ var o = t[1 - i]; S.nfl[x.id] = { opp:o.id, home:x.isHome === '1', kick:num(g.kickoff) * 1000, sec:num(g.gameSecondsRemaining), my:x.score, their:o.score, rank:x.passDefenseRank || '', rrank:x.rushDefenseRank || '', spread:x.spread }; }); });
      arr(r[1] && r[1].projectedScores && r[1].projectedScores.playerScore).forEach(function(x){ if(x.score !== '') S.pj[x.id] = num(x.score); });
      var gp = Math.max(1, S.week - 1), y = r[2] || {}; S.avg = {}; Object.keys(y).forEach(function(id){ S.avg[id] = Math.round(y[id] / gp * 100) / 100; });
    });
  }
  function gline(tm){
    var g = S.nfl[tm]; if(!Object.keys(S.nfl).length) return esc(tm || '');
    if(!g) return tm ? esc(tm) + ' · BYE' : 'FREE AGENT';
    var vs = (g.home ? 'VS ' : '@ ') + D.tlogo(g.opp) + esc(g.opp), now = Date.now();
    if(g.sec > 0 && g.kick <= now) return vs + ' · <b class="lvg">LIVE ' + num(g.my) + '–' + num(g.their) + '</b>';
    if(g.kick <= now && (num(g.my) || num(g.their))) return vs + ' · FINAL ' + num(g.my) + '–' + num(g.their);
    return vs + ' · ' + esc(new Date(g.kick).toLocaleString(undefined, { weekday:'short', hour:'numeric', minute:'2-digit' }).toUpperCase());
  }
  function draw(){ tabs(); if(S.tab === 'trades') return trades(); if(S.tab === 'waivers') return waivers(); lineup(); }

  /* ---------- lineup ---------- */
  function limits(){
    var R = S.rules, out = { count:0, pos:{} };
    if(!R) return out;
    out.count = num(R.count);
    arr(R.position).forEach(function(p){ var m = String(p.limit || '').split('-'); out.pos[p.name] = [num(m[0]), num(m[1] || m[0])]; });
    return out;
  }
  function check(){
    var lim = limits(), c = {}, n = 0, bad = [];
    Object.keys(S.start).forEach(function(id){ if(S.start[id]){ n++; var pos = D.pinfo(id)[1]; c[pos] = (c[pos] || 0) + 1; } });
    if(lim.count && n !== lim.count) bad.push('Start exactly ' + lim.count + ' (you have ' + n + ')');
    Object.keys(lim.pos).forEach(function(p){ var k = c[p] || 0, l = lim.pos[p]; if(k < l[0] || k > l[1]) bad.push(p + ': ' + (l[0] === l[1] ? l[0] : l[0] + '\u2013' + l[1]) + ' (you have ' + k + ')'); });
    return { lim:lim, c:c, n:n, bad:bad };
  }
  function prow(id, starter){
    var i = D.pinfo(id), lk = S.lock[id];
    return '<button type="button" class="lu' + (lk ? ' lk' : '') + '" data-p="' + esc(id) + '"' + (lk ? ' disabled' : '') + '><span class="pos ' + esc(i[1]) + '">' + esc(i[1] || '\u2013') + '</span>' + D.face(id, i[1], i[2]) + '<span class="nm2"><span class="nmx" data-card="' + esc(id) + '">' + esc(i[0]) + '</span>' + D.ij(id) + '<i class="mono">' + D.tlogo(i[2]) + esc(i[2]) + '</i><i class="mono gl">' + gline(i[2]) + (lk ? ' \u00b7 LOCKED' : '') + '</i></span>' +
      '<span class="lupj"><b>' + (S.pj[id] != null ? D.pts(S.pj[id]) : '\u2014') + '</b><i class="mono">PROJ</i>' + (S.avg[id] != null ? '<i class="mono av">AVG ' + D.pts(S.avg[id]) + '</i>' : '') + '</span>' +
      '<span class="mv mono">' + (lk ? '\ud83d\udd12' : starter ? 'BENCH \u2193' : 'START \u2191') + '</span></button>';
  }
  function lineup(){
    var ids = Object.keys(S.start).sort(function(a, b){ return (PO[D.pinfo(a)[1]] || 9) - (PO[D.pinfo(b)[1]] || 9); });
    var st = ids.filter(function(id){ return S.start[id]; }), bn = ids.filter(function(id){ return !S.start[id]; }), v = check();
    var opp = S.opp ? '<a class="vs2" href="' + D.href('scores') + '"><span class="mono">WEEK ' + S.week + ' VS</span><img src="' + helm(S.opp) + '" alt=""><b>' + esc(D.NAME[S.opp]) + '</b><span class="mono">' + esc(S.rec[S.opp] || '') + '</span></a>' : '';
    var chips = Object.keys(v.lim.pos).map(function(p){ var l = v.lim.pos[p], k = v.c[p] || 0, ok = k >= l[0] && k <= l[1]; return '<span class="chip mono' + (ok ? '' : ' no') + '">' + p + ' ' + k + '<em>/' + (l[0] === l[1] ? l[0] : l[0] + '\u2013' + l[1]) + '</em></span>'; }).join('') +
      (v.lim.count ? '<span class="chip mono' + (v.n === v.lim.count ? '' : ' no') + '">TOTAL ' + v.n + '<em>/' + v.lim.count + '</em></span>' : '');
    var wp = '', w0 = S.cur || S.week; for(var k = w0; k <= Math.min(17, w0 + 4); k++) wp += '<button type="button" class="' + (k === S.week ? 'on' : '') + '" data-lw="' + k + '">WK ' + k + (k === S.cur ? ' \u00b7 NOW' : '') + '</button>';
    $('mtb').innerHTML = '<div class="luwk mono"><span>SET LINEUP FOR</span><div>' + wp + '</div></div>' + opp +
      '<div class="lugrid"><article class="card"><div class="bar mono"><span>STARTERS' + (Object.keys(S.pj).length ? ' \u00b7 PROJ ' + D.pts(Math.round(st.reduce(function(a, id){ return a + (S.pj[id] || 0); }, 0) * 10) / 10) : '') + '</span><span>PICK ONE TO BENCH</span></div>' + (st.map(function(id){ return prow(id, true); }).join('') || '<div class="ld mono">NO LINEUP SUBMITTED FOR WEEK ' + S.week + ' YET</div>') + '</article>' +
      '<article class="card"><div class="bar mono"><span>BENCH</span><span>PICK ONE TO START</span></div>' + (bn.map(function(id){ return prow(id, false); }).join('') || '<div class="ld mono">BENCH IS EMPTY</div>') + '</article></div>' +
      '<div class="savebar"><div class="chips">' + chips + '</div><div class="sv">' + (v.bad.length ? '<span class="why">' + esc(v.bad[0]) + '</span>' : (S.dirty ? '<span class="why ok mono">UNSAVED CHANGES</span>' : '')) +
      '<button class="btn" type="button" id="save"' + (v.bad.length || !S.dirty ? ' disabled' : '') + '>SAVE LINEUP</button></div></div>';
  }

  /* ---------- trades ---------- */
  function trades(){
    $('mtb').innerHTML = '<div class="duo" style="margin-top:6px"><article class="card" id="pend"><div class="bar mono"><span>TRADE OFFERS</span></div><div class="ld mono">LOADING…</div></article><article class="card" id="prop"></article></div><article class="card" id="bait" style="margin:22px 0 44px"><div class="bar mono"><span>THE TRADE BLOCK</span></div><div class="ld mono">LOADING…</div></article>';
    bait();
    D.api('pendingTrades').then(function(j){
      var T = arr(j && j.pendingTrades && j.pendingTrades.pendingTrade);
      $('pend').innerHTML = '<div class="bar mono"><span>TRADE OFFERS</span><span>' + T.length + ' PENDING</span></div>' + (T.map(function(t){
        var mine = t.offeringteam === S.me, other = mine ? t.offeredto : t.offeringteam;
        var give = String(t.will_give_up || '').split(',').filter(Boolean), get = String(t.will_receive || '').split(',').filter(Boolean);
        var you = mine ? give : get, them = mine ? get : give, fx = D.futParse(t.comments);
        function fli(fromId){ return fx.filter(function(x){ return x.from === fromId; }).map(function(x){ return (x.amt ? '<li class="fx"><span class="pos FX">$</span><span>$' + x.amt + ' in ' + D.NEXT.year + ' auction<i class="mono">NEXT YEAR\u2019S DRAFT DOLLARS</i></span></li>' : '') + (x.pick ? '<li class="fx"><span class="pos FX">R</span><img class="fxh" src="' + helm(x.pick) + '" alt=""><span>' + (x.pick === x.from ? esc(D.SHORT[x.from]) + '\u2019s' : esc(D.SHORT[x.pick]) + '\u2019s') + ' ' + D.NEXT.year + ' rookie pick<i class="mono">ROOKIE DRAFT</i></span></li>' : ''); }).join(''); }
        var meGive = mine ? t.offeringteam : t.offeredto, meGet = mine ? t.offeredto : t.offeringteam;
        function li(l){ return l.map(function(id){ if(/^BB_/.test(id)) return '<li class="fx"><span class="pos FX">$</span><span>$' + num(id.slice(3)) + ' FAAB<i class="mono">' + D.Y + ' BLIND-BID DOLLARS</i></span></li>'; if(/^(FP|DP)_/.test(id)) return '<li class="fx"><span class="pos FX">R</span><span>Draft pick<i class="mono">' + esc(id) + '</i></span></li>'; var i = D.pinfo(id); return '<li><span class="pos ' + esc(i[1]) + '">' + esc(i[1]) + '</span>' + D.face(id, i[1], i[2]) + '<span>' + esc(i[0]) + D.ij(id) + '<i class="mono">' + D.tlogo(i[2]) + esc(i[2]) + '</i></span></li>'; }).join(''); }
        return '<div class="tro"><div class="trh"><img src="' + helm(other) + '" alt=""><div><b>' + esc(D.NAME[other]) + '</b><span class="mono">' + (mine ? 'YOU OFFERED' : 'OFFERED TO YOU') + '</span></div></div>' +
          '<div class="trs"><div><span class="mono">YOU GIVE</span><ul>' + li(you) + fli(meGive) + '</ul></div><div><span class="mono">YOU GET</span><ul>' + li(them) + fli(meGet) + '</ul></div></div>' +
          (D.futText(t.comments) ? '<p class="cm">\u201c' + esc(D.futText(t.comments)) + '\u201d</p>' : '') +
          '<div class="tra">' + (mine ? '<button class="btn ghost2" data-resp="revoke" data-id="' + esc(t.trade_id) + '">WITHDRAW</button>' : '<button class="btn" data-resp="accept" data-id="' + esc(t.trade_id) + '">ACCEPT</button><button class="btn ghost2" data-resp="reject" data-id="' + esc(t.trade_id) + '">DECLINE</button>') + '</div></div>';
      }).join('') || '<div class="ld mono">NO PENDING OFFERS</div>');
    }).catch(function(){ $('pend').innerHTML = '<div class="bar mono"><span>TRADE OFFERS</span></div><div class="ld mono">COULDN\u2019T LOAD OFFERS<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div>'; });
    propose();
  }
  D.future().then(function(x){ S.fut = D.futureCalc(x); if(S.tab === 'trades' && $('prop')) propose(); });
  S.bb = {}; D.api('leagueStandings').then(function(j){ arr(j && j.leagueStandings && j.leagueStandings.franchise).forEach(function(f){ if(f.bbidbalance != null && f.bbidbalance !== '') S.bb[f.id] = num(String(f.bbidbalance).replace(/[^0-9.\-]/g, '')); }); if(S.tab === 'trades' && $('prop')) propose(); }).catch(function(){});
  // trade bait: public league-wide block; you edit your own
  function bait(){
    D.api('tradeBait').then(function(j){
      var B = arr(j && j.tradeBaits && j.tradeBaits.tradeBait), mine = B.filter(function(b){ return b.franchise_id === S.me; })[0] || {}, sel = {};
      String(mine.willGiveUp || '').split(',').forEach(function(id){ if(id) sel[id] = 1; });
      S.baitSel = S.baitSel || sel;
      var ids = []; B.forEach(function(b){ String(b.willGiveUp || '').split(',').forEach(function(id){ if(id) ids.push(id); }); });
      return D.players(ids.concat(S.R[S.me] || [])).then(function(){
        var others = B.filter(function(b){ return b.franchise_id !== S.me && String(b.willGiveUp || '').replace(/,/g, ''); });
        var pl = function(id){ var i = D.pinfo(id); return '<li><span class="pos ' + esc(i[1]) + '">' + esc(i[1]) + '</span>' + D.face(id, i[1], i[2]) + '<span>' + esc(i[0]) + D.ij(id) + '<i class="mono">' + esc(i[2]) + '</i></span></li>'; };
        $('bait').innerHTML = '<div class="bar mono"><span>THE TRADE BLOCK</span><span>EVERYONE CAN SEE THIS</span></div><div class="bt2">' +
          '<div class="btm"><div class="sub mono">YOUR BLOCK \u00b7 TICK WHO YOU\u2019D MOVE</div>' + (S.R[S.me] || []).slice().sort(function(a, b){ return (PO[D.pinfo(a)[1]] || 9) - (PO[D.pinfo(b)[1]] || 9); }).map(function(id){ var i = D.pinfo(id), on = S.baitSel[id]; return '<label class="ck' + (on ? ' on' : '') + '"><input type="checkbox" data-bait value="' + esc(id) + '"' + (on ? ' checked' : '') + '><span class="pos ' + esc(i[1]) + '">' + esc(i[1]) + '</span>' + D.face(id, i[1], i[2]) + '<span>' + esc(i[0]) + '<i class="mono">' + esc(i[2]) + '</i></span></label>'; }).join('') +
            '<input id="bwant" maxlength="200" placeholder="What you want back (e.g. RB help, 2027 $)" value="' + esc(mine.inExchangeFor || '') + '"><button class="btn" type="button" id="bsave">SAVE MY BLOCK</button></div>' +
          '<div class="bto"><div class="sub mono">AROUND THE LEAGUE</div>' + (others.map(function(b){ return '<div class="btt"><div class="trh"><img src="' + helm(b.franchise_id) + '" alt=""><div><b>' + esc(D.NAME[b.franchise_id]) + '</b>' + (b.inExchangeFor ? '<span class="mono">WANTS: ' + esc(String(b.inExchangeFor).toUpperCase()) + '</span>' : '') + '</div><button type="button" class="btn sm ghost2" data-to="' + esc(b.franchise_id) + '">MAKE OFFER</button></div><ul>' + String(b.willGiveUp).split(',').filter(Boolean).map(pl).join('') + '</ul></div>'; }).join('') || '<div class="ld mono">NOBODY HAS ANYONE ON THE BLOCK YET.</div>') + '</div></div>';
      });
    }).catch(function(){ $('bait').innerHTML = '<div class="bar mono"><span>THE TRADE BLOCK</span></div><div class="ld mono">COULDN\u2019T LOAD THE TRADE BLOCK<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div>'; });
  }
  function propose(){
    var t = S.trade, others = D.IDS.filter(function(id){ return id !== S.me; });
    var h = '<div class="bar mono"><span>PROPOSE A TRADE</span><span>' + (t.to ? 'WITH ' + esc(D.SHORT[t.to]).toUpperCase() : 'PICK A TEAM') + '</span></div><div class="pick2">' +
      others.map(function(id){ return '<button type="button" class="' + (id === t.to ? 'on' : '') + '" data-to="' + id + '" title="' + esc(D.NAME[id]) + '"><img src="' + helm(id) + '" alt=""></button>'; }).join('') + '</div>';
    if(t.to){
      function list(f, side){ return (S.R[f] || []).slice().sort(function(a, b){ return (PO[D.pinfo(a)[1]] || 9) - (PO[D.pinfo(b)[1]] || 9); }).map(function(id){ var i = D.pinfo(id), on = t[side][id]; return '<label class="ck' + (on ? ' on' : '') + '"><input type="checkbox" data-side="' + side + '" value="' + esc(id) + '"' + (on ? ' checked' : '') + '><span class="pos ' + esc(i[1]) + '">' + esc(i[1]) + '</span>' + D.face(id, i[1], i[2]) + '<span>' + esc(i[0]) + D.ij(id) + '<i class="mono">' + D.tlogo(i[2]) + esc(i[2]) + '</i></span></label>'; }).join(''); }
      var N = D.NEXT, FT = S.fut || {}, mineF = FT[S.me] || { budget:N.base, picks:[S.me] }, theirF = FT[t.to] || { budget:N.base, picks:[t.to] };
      t.gd = t.gd || 0; t.rd = t.rd || 0; t.gp = t.gp || {}; t.rp = t.rp || {}; t.gf = t.gf || 0; t.rf = t.rf || 0;
      function extra(side, owner, F){
        var d = side === 'give' ? t.gd : t.rd, P2 = side === 'give' ? t.gp : t.rp, fb = side === 'give' ? t.gf : t.rf, bal = S.bb[owner];
        var faab = '<div class="tfx"><div class="sub mono">' + D.Y + ' FAAB \u00b7 ' + esc(D.SHORT[owner]).toUpperCase() + (bal != null ? ' HAS $' + bal : '') + '</div><div class="tfd"><button type="button" data-fb="' + side + '" data-n="-10">\u2212</button><input inputmode="numeric" data-fbv="' + side + '" value="' + fb + '"><button type="button" data-fb="' + side + '" data-n="10">+</button></div></div>';
        return faab + '<div class="tfx"><div class="sub mono">' + N.year + ' AUCTION $ \u00b7 ' + esc(D.SHORT[owner]).toUpperCase() + ' HAS $' + F.budget + '</div><div class="tfd"><button type="button" data-fd="' + side + '" data-n="-1">\u2212</button><input inputmode="numeric" data-fdv="' + side + '" value="' + d + '"><button type="button" data-fd="' + side + '" data-n="1">+</button></div>' +
          (F.picks.length ? F.picks.map(function(p){ var on = P2[p]; return '<label class="ck' + (on ? ' on' : '') + '"><input type="checkbox" data-fp="' + side + '" value="' + p + '"' + (on ? ' checked' : '') + '><span class="pos FX">R</span><img class="fxh" src="' + helm(p) + '" alt=""><span>' + (p === owner ? 'Own' : esc(D.SHORT[p]) + '\u2019s') + ' ' + N.year + ' rookie pick<i class="mono">ROOKIE DRAFT</i></span></label>'; }).join('') : '<div class="sub mono" style="color:#c8282d">NO ' + N.year + ' ROOKIE PICK TO TRADE</div>') + '</div>';
      }
      var ng = Object.keys(t.give).length + (t.gd > 0 ? 1 : 0) + (t.gf > 0 ? 1 : 0) + Object.keys(t.gp).length, nr = Object.keys(t.get).length + (t.rd > 0 ? 1 : 0) + (t.rf > 0 ? 1 : 0) + Object.keys(t.rp).length;
      var after = function(b, d){ return b + d; }, mb = after(mineF.budget, t.rd - t.gd), tb = after(theirF.budget, t.gd - t.rd);
      var warn = function(v){ return v > N.max || v < N.min; };
      h += '<div class="trs2"><div><div class="sub mono">YOU GIVE · ' + ng + '</div>' + list(S.me, 'give') + extra('give', S.me, mineF) + '</div><div><div class="sub mono">YOU GET · ' + nr + '</div>' + list(t.to, 'get') + extra('get', t.to, theirF) + '</div></div>' +
        ((t.gd || t.rd) ? '<div class="tfa mono"><span class="' + (warn(mb) ? 'bad' : '') + '">YOU \u2192 $' + mb + ' IN ' + N.year + '</span><span class="' + (warn(tb) ? 'bad' : '') + '">' + esc(D.SHORT[t.to]).toUpperCase() + ' \u2192 $' + tb + '</span>' + (warn(mb) || warn(tb) ? '<em>OUTSIDE $' + N.min + '\u2013$' + N.max + ' \u00b7 FINE FOR NOW, MUST BE FIXED BY THE AUCTION</em>' : '') + '</div>' : '') +
        '<div id="tchk"></div><div class="tsend"><input id="tcm" placeholder="Add a note (optional)" maxlength="160"><button class="btn" type="button" id="tsend"' + (ng && nr ? '' : ' disabled') + '>SEND OFFER</button></div>';
    }
    $('prop').innerHTML = h;
    if(t.to) tradeCheck();
  }

  /* ---------- trade check: best lineup and playoff odds for both teams, before and after ----------
     player value = half season average, half this week's projection; FAAB, auction dollars and picks aren't valued */
  var VAL = {};
  function bestLU(ids){
    var lim = limits(), tot = lim.count || 10, pick = [], used = {}, cnt = {};
    var pool = ids.filter(function(id){ return D.OURPOS[D.pinfo(id)[1]]; }).map(function(id){ return { id:id, pos:D.pinfo(id)[1], v:VAL[id] || 0 }; }).sort(function(a, b){ return b.v - a.v; });
    Object.keys(lim.pos).forEach(function(p){ pool.filter(function(x){ return x.pos === p; }).slice(0, lim.pos[p][0]).forEach(function(x){ pick.push(x); used[x.id] = 1; cnt[p] = (cnt[p] || 0) + 1; }); });
    pool.forEach(function(x){ if(pick.length >= tot || used[x.id]) return; var l = lim.pos[x.pos]; if(l && (cnt[x.pos] || 0) >= l[1]) return; pick.push(x); used[x.id] = 1; cnt[x.pos] = (cnt[x.pos] || 0) + 1; });
    return { pts:pick.reduce(function(a, x){ return a + x.v; }, 0), ids:used };
  }
  function tradeCheck(){
    var t = S.trade, el = $('tchk'); if(!el) return;
    var give = Object.keys(t.give), get = Object.keys(t.get);
    if(!give.length && !get.length){ el.innerHTML = ''; return; }
    var key = JSON.stringify([t.to, give.sort(), get.sort()]); S.tck = key;
    el.innerHTML = '<div class="tck"><div class="ld mono">CHECKING THE TRADE\u2026</div></div>';
    var mine = S.R[S.me] || [], theirs = S.R[t.to] || [], wk = S.cur || S.week || 1;
    var need = mine.concat(theirs).filter(function(id){ return !(id in VAL); });
    (need.length ? Promise.all([D.api('projectedScores', 'W=' + wk + '&PLAYERS=' + need.join(',')).catch(function(){ return null; }), D.scores('YTD', need).catch(function(){ return {}; })]).then(function(r){
      var P = {}; arr(r[0] && r[0].projectedScores && r[0].projectedScores.playerScore).forEach(function(x){ if(x.score !== '') P[x.id] = num(x.score); });
      var gp = Math.max(1, wk - 1); need.forEach(function(id){ var p = P[id] || 0, a = (r[1][id] || 0) / gp; VAL[id] = p > 0 && a > 0 ? .5 * p + .5 * a : (p || a); });
    }) : Promise.resolve()).then(function(){ return D.oddsLoad().catch(function(){ return null; }); }).then(function(od){
      if(S.tck !== key || !$('tchk')) return;
      var gv = {}, gt = {}; give.forEach(function(id){ gv[id] = 1; }); get.forEach(function(id){ gt[id] = 1; });
      var m0 = bestLU(mine), m1 = bestLU(mine.filter(function(id){ return !gv[id]; }).concat(get)), h0 = bestLU(theirs), h1 = bestLU(theirs.filter(function(id){ return !gt[id]; }).concat(give));
      var dm = m1.pts - m0.pts, dt = h1.pts - h0.pts, odds = null;
      if(od && od.played < 13){ var dl = {}; dl[S.me] = dm; dl[t.to] = dt; var b0 = D.oddsRun(od, null, 3000, 7), b1 = D.oddsRun(od, dl, 3000, 7), f = function(R, id){ return (R.list.filter(function(x){ return x.id === id; })[0] || {}).po || 0; };
        odds = { m:[f(b0, S.me), f(b1, S.me)], t:[f(b0, t.to), f(b1, t.to)] }; }
      var moves = function(a, b){ var inn = Object.keys(b.ids).filter(function(id){ return !a.ids[id]; }), out = Object.keys(a.ids).filter(function(id){ return !b.ids[id]; }); return { inn:inn, out:out }; };
      var pc = function(p){ return p >= .995 ? '>99%' : p <= .005 ? '<1%' : Math.round(p * 100) + '%'; }, sg = function(v){ return (v >= 0 ? '+' : '\u2212') + Math.abs(v).toFixed(1); };
      var edge = dm - dt, verdict = dm >= -2 && dt >= -2 ? 'HELPS BOTH TEAMS' : Math.abs(edge) < 10 ? 'PRETTY EVEN' : edge > 0 ? 'TILTS YOUR WAY' : 'TILTS ' + esc(D.SHORT[t.to]).toUpperCase() + '\u2019S WAY';
      var side = function(id, a, b, d, o){ var mv = moves(a, b), nm = function(L){ return L.map(function(x){ return esc(D.pinfo(x)[0]); }).join(', '); };
        return '<div class="tcs"><div class="tct"><img src="' + helm(id) + '" alt=""><b>' + esc(id === S.me ? 'You' : D.SHORT[id]) + '</b></div>' +
          '<div class="tcr"><span class="mono">BEST LINEUP / WK</span><b>' + a.pts.toFixed(1) + ' \u2192 ' + b.pts.toFixed(1) + '</b><em class="mono ' + (d > .05 ? 'up' : d < -.05 ? 'dn' : '') + '">' + sg(d) + '</em></div>' +
          (o ? '<div class="tcr"><span class="mono">PLAYOFF ODDS</span><b>' + pc(o[0]) + ' \u2192 ' + pc(o[1]) + '</b><em class="mono ' + (o[1] - o[0] > .005 ? 'up' : o[1] - o[0] < -.005 ? 'dn' : '') + '">' + sg((o[1] - o[0]) * 100).replace('.0', '') + ' PTS</em></div>' : '') +
          (mv.inn.length || mv.out.length ? '<div class="tcm mono">' + (mv.inn.length ? '<span class="up">INTO THE LINEUP: ' + nm(mv.inn) + '</span>' : '') + (mv.out.length ? '<span class="dn">OUT OF THE LINEUP: ' + nm(mv.out) + '</span>' : '') + '</div>' : '<div class="tcm mono"><span>NO CHANGE TO THE BEST LINEUP</span></div>') + '</div>'; };
      $('tchk').innerHTML = '<div class="tck"><div class="tckh mono"><span>TRADE CHECK</span><b>' + verdict + '</b></div><div class="tckg">' + side(S.me, m0, m1, dm, odds && odds.m) + side(t.to, h0, h1, dt, odds && odds.t) + '</div>' +
        '<div class="tckn mono">PLAYER VALUE = HALF SEASON AVERAGE, HALF THIS WEEK\u2019S PROJECTION \u00b7 ODDS FROM 3,000 SIMULATED SEASONS \u00b7 FAAB, AUCTION DOLLARS AND PICKS NOT COUNTED</div></div>';
    }).catch(function(){ if($('tchk')) $('tchk').innerHTML = ''; });
  }

  /* ---------- waivers ---------- */
  // MFL's pendingWaivers shape varies; read any "ADD_BID_DROP" strings or {player/amount/drop}-style objects anywhere in it
  function parsePicks(s){ return String(s || '').replace(/^\|/, '').split(',').map(function(x){ var m = /^(\d+)_([\d.]+)_(\d*)$/.exec(x.trim()); return m ? { player:m[1], amount:String(+m[2]), drop:m[3] && !/^0+$/.test(m[3]) ? m[3] : '' } : null; }).filter(Boolean); }
  function pendList(j){
    var out = [];
    (function walk(o){
      if(o == null) return;
      if(typeof o === 'string'){ if(/\d+_[\d.]+_\d*/.test(o)) out = out.concat(parsePicks(o)); return; }
      if(Array.isArray(o)){ o.forEach(walk); return; }
      if(typeof o === 'object'){
        var p = o.player || o.add || o.player_id;
        if(p && /^\d+$/.test(p)){ out.push({ player:p, amount:o.amount || o.bid || '', drop:/^0*$/.test(o.drop || '') ? '' : o.drop }); return; }
        Object.keys(o).forEach(function(k){ walk(o[k]); });
      }
    })(j && j.pendingWaivers);
    return out;
  }
  // fallback: my newest blind-bid request since waivers last ran (the transaction log keeps the whole list on each change)
  function reqList(j){
    var T = arr(j && j.transactions && j.transactions.transaction), ran = 0, best = null, del = 0;
    T.forEach(function(t){ if(t.type === 'BBID_AUTO_PROCESS_WAIVERS') ran = Math.max(ran, num(t.timestamp)); });
    T.forEach(function(t){
      if(t.type !== 'BBID_WAIVER_REQUEST' || t.franchise !== S.me || num(t.timestamp) <= ran) return;
      if(t.action === 'DEL'){ del = Math.max(del, num(t.timestamp)); return; }
      var L = parsePicks(t.transaction), ts = num(t.timestamp);
      if(!best || ts > best.ts || (ts === best.ts && L.length > best.L.length)) best = { ts:ts, L:L };
    });
    return best && best.ts >= del ? best.L : [];
  }
  function waivers(){
    $('mtb').innerHTML = '<article class="card" id="pw" style="max-width:760px"><div class="bar mono"><span>MY WAIVER CLAIMS</span></div><div class="ld mono">LOADING…</div></article>';
    Promise.all([D.api('pendingWaivers').catch(function(){ return null; }), D.api('transactions', 'ME=1').catch(function(){ return null; })]).then(function(r){
      var W = pendList(r[0]); if(!W.length) W = reqList(r[1]);
      S.wv = W; var ids = []; W.forEach(function(w){ ids.push(w.player, w.drop); });
      return D.players(ids.filter(Boolean)).then(function(){
        $('pw').innerHTML = '<div class="bar mono"><span>MY WAIVER CLAIMS</span><span>' + W.length + ' PENDING</span></div>' + (W.map(function(w){
          var a = D.pinfo(w.player), d = w.drop ? D.pinfo(w.drop) : null;
          return '<div class="wc"><span class="pos ' + esc(a[1]) + '">' + esc(a[1]) + '</span>' + D.face(w.player, a[1], a[2]) + '<div><b>' + esc(a[0]) + D.ij(w.player) + '</b><span class="mono">' + D.tlogo(a[2]) + esc(a[2]) + (d ? ' · DROP ' + esc(d[0]) : '') + '</span></div>' + '<div class="wcr">' + (w.amount ? '<em>$' + esc(w.amount) + '</em>' : '') + '<button type="button" class="wcx mono" data-wdel="' + esc(w.player) + '">REMOVE</button></div></div>';
        }).join('') || '<div class="ld mono">NO CLAIMS IN</div>') + '<div class="wcf"><a class="btn" href="' + D.href('players') + '">FIND PLAYERS \u2192</a></div>';
      });
    }).catch(function(){ $('pw').innerHTML = '<div class="bar mono"><span>MY WAIVER CLAIMS</span></div><div class="ld mono">COULDN\u2019T LOAD CLAIMS</div><div class="wcf"><a class="btn" href="' + D.href('players') + '">FIND PLAYERS \u2192</a></div>'; });
  }

  /* ---------- events ---------- */
  window.addEventListener('hashchange', function(){ S.tab = (location.hash || '#lineup').slice(1); if(S.me) draw(); });
  document.addEventListener('click', function(e){
    var lw = e.target.closest('[data-lw]');
    if(lw){ var nw = +lw.getAttribute('data-lw'); if(nw === S.week) return; if(S.dirty && !confirm('Discard unsaved lineup changes for Week ' + S.week + '?')) return; $('mtb').innerHTML = '<div class="ld mono">LOADING WEEK ' + nw + '\u2026</div>'; boot(nw); return; }
    var wd = e.target.closest('[data-wdel]');
    if(wd){
      var pid = wd.getAttribute('data-wdel'), nm = D.pinfo(pid)[0];
      if(!confirm('Remove your claim on ' + nm + '?')) return;
      wd.disabled = true; wd.textContent = '\u2026';
      var rest = (S.wv || []).filter(function(w){ return w.player !== pid; }).map(function(w){ return w.player + '_' + (w.amount || 0) + '_' + (w.drop || '0000'); }).join(',');
      D.act('blindBidWaiverRequest', { PICKS:rest }).then(function(r){
        if(r && r.ok){ toast(r.demo ? 'PREVIEW ONLY \u2014 NOT SENT' : 'CLAIM ON ' + nm.toUpperCase() + ' REMOVED'); waivers(); }
        else { toast((r && r.error) || 'MFL DIDN\u2019T ACCEPT THAT', true); wd.disabled = false; wd.textContent = 'REMOVE'; }
      }).catch(function(){ toast('COULDN\u2019T REACH MFL', true); wd.disabled = false; wd.textContent = 'REMOVE'; });
      return;
    }
    var p = e.target.closest('[data-p]');
    if(p && !p.disabled){ var id = p.getAttribute('data-p'); S.start[id] = !S.start[id]; S.dirty = true; lineup(); return; }
    if(e.target.id === 'save'){
      var b = e.target; b.disabled = true; b.textContent = 'SAVING\u2026';
      var st = Object.keys(S.start).filter(function(id){ return S.start[id]; });
      D.act('lineup', S.as ? { W:S.week, STARTERS:st.join(','), FRANCHISE_ID:S.me } : { W:S.week, STARTERS:st.join(',') }).then(function(r){
        if(r && r.ok){ S.dirty = false; toast(r.demo ? 'PREVIEW ONLY \u2014 LINEUP NOT SENT' : 'LINEUP SAVED'); lineup(); }
        else { toast((r && r.error) || 'MFL DIDN\u2019T ACCEPT THAT LINEUP', true); b.disabled = false; b.textContent = 'SAVE LINEUP'; }
      }).catch(function(){ toast('COULDN\u2019T REACH MFL', true); b.disabled = false; b.textContent = 'SAVE LINEUP'; });
      return;
    }
    var to = e.target.closest('[data-to]');
    if(to){ S.trade = { to:to.getAttribute('data-to'), give:{}, get:{}, gd:0, rd:0, gp:{}, rp:{}, gf:0, rf:0 }; propose(); if(to.closest('#bait')){ var pr = $('prop'); window.scrollTo(0, pr.getBoundingClientRect().top + window.scrollY - 90); } return; }
    var fbb = e.target.closest('[data-fb]'); if(fbb){ var sf = fbb.getAttribute('data-fb') === 'give' ? 'gf' : 'rf', own0 = sf === 'gf' ? S.me : S.trade.to, cmz = $('tcm') ? $('tcm').value : ''; S.trade[sf] = Math.max(0, Math.min(S.bb[own0] != null ? S.bb[own0] : 1000, (S.trade[sf] || 0) + +fbb.getAttribute('data-n'))); propose(); if($('tcm')) $('tcm').value = cmz; return; }
    var fd = e.target.closest('[data-fd]'); if(fd){ var sd = fd.getAttribute('data-fd') === 'give' ? 'gd' : 'rd', cm0 = $('tcm') ? $('tcm').value : ''; S.trade[sd] = Math.max(0, Math.min(D.NEXT.max, (S.trade[sd] || 0) + +fd.getAttribute('data-n'))); propose(); if($('tcm')) $('tcm').value = cm0; return; }
    var rsp = e.target.closest('[data-resp]');
    if(rsp){
      var kind = rsp.getAttribute('data-resp'); rsp.disabled = true;
      D.act('tradeResponse', { TRADE_ID:rsp.getAttribute('data-id'), RESPONSE:kind }).then(function(r){ toast(r && r.ok ? (r.demo ? 'PREVIEW ONLY \u2014 NOT SENT' : kind === 'accept' ? 'TRADE ACCEPTED' : kind === 'reject' ? 'TRADE DECLINED' : 'OFFER WITHDRAWN') : ((r && r.error) || 'MFL REJECTED THAT'), !(r && r.ok)); if(r && r.ok && !r.demo) trades(); else rsp.disabled = false; });
      return;
    }
    if(e.target.id === 'bsave'){
      var bs = e.target; bs.disabled = true;
      D.act('tradeBait', { WILL_GIVE_UP:Object.keys(S.baitSel || {}).join(','), IN_EXCHANGE_FOR:($('bwant').value || '').trim() }).then(function(r){ bs.disabled = false; toast(r && r.ok ? (r.demo ? 'PREVIEW ONLY \u2014 NOT SAVED' : 'TRADE BLOCK SAVED') : ((r && r.error) || 'MFL DIDN\u2019T SAVE THAT'), !(r && r.ok)); if(r && r.ok && !r.demo){ S.baitSel = null; bait(); } });
      return;
    }
    if(e.target.id === 'tsend'){
      var t = S.trade, sb = e.target; sb.disabled = true;
      var parts = [];
      if(t.gd > 0 || Object.keys(t.gp || {}).length) Object.keys(t.gp).concat(Object.keys(t.gp).length ? [] : ['']).forEach(function(p, i){ parts.push({ from:S.me, to:t.to, amt:i === 0 ? t.gd : 0, pick:p }); });
      if(t.rd > 0 || Object.keys(t.rp || {}).length) Object.keys(t.rp).concat(Object.keys(t.rp).length ? [] : ['']).forEach(function(p, i){ parts.push({ from:t.to, to:S.me, amt:i === 0 ? t.rd : 0, pick:p }); });
      var human = parts.filter(function(x){ return x.amt || x.pick; }).map(function(x){ return D.SHORT[x.from] + ' sends ' + D.SHORT[x.to] + ' ' + [x.amt ? '$' + x.amt + ' in ' + D.NEXT.year + ' auction' : '', x.pick ? (x.pick === x.from ? '' : D.SHORT[x.pick] + '\u2019s ') + D.NEXT.year + ' rookie pick' : ''].filter(Boolean).join(' + '); }).join('. ');
      var note = ($('tcm').value || '').trim(), cm = [note, human ? human + '.' : '', D.futTag(parts)].filter(Boolean).join(' ');
      var noPlayers = !(Object.keys(t.give).length || t.gf > 0) || !(Object.keys(t.get).length || t.rf > 0);
      if(noPlayers){ toast('MFL NEEDS A PLAYER OR FAAB ON EACH SIDE', true); sb.disabled = false; return; }
      if(t.gf > (S.bb[S.me] || 0)){ toast('YOU ONLY HAVE $' + (S.bb[S.me] || 0) + ' FAAB', true); sb.disabled = false; return; }
      var gu = Object.keys(t.give).concat(t.gf > 0 ? ['BB_' + Number(t.gf).toFixed(2)] : []), wr = Object.keys(t.get).concat(t.rf > 0 ? ['BB_' + Number(t.rf).toFixed(2)] : []);
      D.act('tradeProposal', { OFFEREDTO:t.to, WILL_GIVE_UP:gu.join(','), WILL_RECEIVE:wr.join(','), COMMENTS:cm }).then(function(r){
        if(r && r.ok){ toast(r.demo ? 'PREVIEW ONLY \u2014 OFFER NOT SENT' : 'OFFER SENT TO ' + D.SHORT[t.to].toUpperCase()); if(!r.demo){ S.trade = { to:'', give:{}, get:{} }; trades(); } else sb.disabled = false; }
        else { toast((r && r.error) || 'MFL REJECTED THE OFFER', true); sb.disabled = false; }
      });
    }
  });
  document.addEventListener('change', function(e){
    var bc = e.target.closest('input[data-bait]'); if(bc){ S.baitSel = S.baitSel || {}; if(bc.checked) S.baitSel[bc.value] = 1; else delete S.baitSel[bc.value]; bc.closest('label').classList.toggle('on', bc.checked); return; }
    var fbv = e.target.closest('input[data-fbv]'); if(fbv){ var kf = fbv.getAttribute('data-fbv') === 'give' ? 'gf' : 'rf', own1 = kf === 'gf' ? S.me : S.trade.to, cmy = $('tcm') ? $('tcm').value : ''; S.trade[kf] = Math.max(0, Math.min(S.bb[own1] != null ? S.bb[own1] : 1000, Math.round(num(fbv.value)))); propose(); if($('tcm')) $('tcm').value = cmy; return; }
    var fv = e.target.closest('input[data-fdv]'); if(fv){ var k2 = fv.getAttribute('data-fdv') === 'give' ? 'gd' : 'rd', cm1 = $('tcm') ? $('tcm').value : ''; S.trade[k2] = Math.max(0, Math.min(D.NEXT.max, Math.round(num(fv.value)))); propose(); if($('tcm')) $('tcm').value = cm1; return; }
    var fp = e.target.closest('input[data-fp]'); if(fp){ var o = S.trade[fp.getAttribute('data-fp') === 'give' ? 'gp' : 'rp'], cm2 = $('tcm') ? $('tcm').value : ''; if(fp.checked) o[fp.value] = 1; else delete o[fp.value]; propose(); if($('tcm')) $('tcm').value = cm2; return; }
    var c = e.target.closest('input[data-side]'); if(!c) return;
    var side = c.getAttribute('data-side'); if(c.checked) S.trade[side][c.value] = 1; else delete S.trade[side][c.value];
    var cm = $('tcm') ? $('tcm').value : ''; propose(); if($('tcm')) $('tcm').value = cm;
  });
})();
