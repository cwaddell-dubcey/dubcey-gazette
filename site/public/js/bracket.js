/* The playoff bracket: seeds 1–3 (division champs) pick their Week 15 opponents, the two unpicked teams play each other,
   the highest seed left picks again in the semifinals, and the winners meet in Week 17. Built by D.bracket() in core.js;
   the Commish records each pick here. */
(function(){
  var D = DC, $ = D.$, esc = D.esc, helm = D.helm;
  var S = { me:{}, B:null };
  function toast(m, bad){ var t = $('toast'); t.textContent = m; t.className = 'toast mono' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function(){ t.hidden = true; }, 2600); }
  function seedNo(id){ var i = S.B.seeds.indexOf(id); return i > -1 ? i + 1 : ''; }
  function tag(id){ var i = S.B.seeds.indexOf(id), d = D.div(id); return i < 0 ? '' : i < 3 ? '♔ ' + (d ? d.name.toUpperCase() : 'DIVISION') + ' CHAMPS' : i < 6 ? 'BEST RECORD' : 'FREE-FOR-ALL'; }
  function team(id, sc, win, lbl){
    if(!id) return '<div class="bkt bkempty"><span class="bksd"></span><span class="bkn mono">' + (lbl || 'TBD') + '</span><b></b></div>';
    return '<a class="bkt' + (win === id ? ' bkw' : win ? ' bkl' : '') + '" href="' + D.href('teams', 'f=' + id) + '"><span class="bksd">' + seedNo(id) + '</span><img src="' + helm(id) + '" alt=""><span class="bkn"><b>' + esc(D.SHORT[id] || D.NAME[id]) + '</b><i class="mono">' + D.recStr(S.B.rec[id]) + '</i></span><b class="bksc">' + (sc != null ? D.pts(sc) : '') + '</b></a>';
  }
  function game(g, k, lbls){ return '<div class="bkg' + (g.live ? ' bklive' : '') + '">' + (k ? '<div class="bkgk mono">' + k + '</div>' : '') + team(g.a, g.sa, g.win, lbls && lbls[0]) + team(g.b, g.sb, g.win, lbls && lbls[1]) + '</div>'; }
  function draw(){
    var B = S.B; if(!B){ $('bkb').innerHTML = '<div class="card"><div class="ld mono">THE BRACKET ISN’T READY YET.</div></div>'; return; }
    var W = B.weeks, boss = !!S.me.commish, step = B.picks.length;
    $('bkst').textContent = B.champ ? 'FINAL' : B.done >= W[0] ? 'PLAYOFFS UNDER WAY' : B.ffDone ? 'FIELD SET · PICKS NEXT' : B.regDone ? 'SIX SET · TWO TO COME' : 'IF THE SEASON ENDED TODAY';
    // the field
    var cards = B.order.slice(0, 6).map(function(id, i){ return '<a class="bkf' + (i < 3 ? ' bkcrown' : '') + '" href="' + D.href('teams', 'f=' + id) + '"><span class="bkfs">' + (i + 1) + '</span><img src="' + helm(id) + '" alt=""><b>' + esc(D.NAME[id]) + '</b><i class="mono">' + D.recStr(B.rec[id]) + ' · ' + tag(id) + (id === B.pf ? ' · POINTS TITLE' : '') + '</i></a>'; }).join('') +
      [0, 1].map(function(k){ var id = B.ffIn[k]; return id ? '<a class="bkf bkffa" href="' + D.href('teams', 'f=' + id) + '"><span class="bkfs">' + (7 + k) + '</span><img src="' + helm(id) + '" alt=""><b>' + esc(D.NAME[id]) + '</b><i class="mono">' + D.recStr(B.rec[id]) + ' · WON THE FREE-FOR-ALL</i></a>' :
        '<a class="bkf bktbd" href="' + D.href('scores', 'w=' + D.SEASON.ffaWeek) + '"><span class="bkfs">' + (7 + k) + '</span><span class="bkq">?</span><b>Free-For-All</b><i class="mono">WEEK ' + D.SEASON.ffaWeek + ' · ' + B.ffa.map(function(x){ return esc((D.SHORT[x.id] || '').toUpperCase()); }).join(' / ') + '</i></a>'; }).join('');
    var h = '<section class="bkhero"><div class="bkhk mono"><span>THE FIELD</span><span>' + (B.ffDone ? 'ALL EIGHT SET' : 'SIX SET · THE FREE-FOR-ALL DECIDES THE LAST TWO') + '</span></div><div class="bkfield">' + cards + '</div></section>';
    // the picks
    var on = B.ffIn.length === 2 && step < 3 ? step : -1;
    h += '<section class="card bkpick"><div class="bar mono"><span>WEEK ' + W[0] + ' · PICK YOUR OPPONENT</span><span>1 SEED PICKS FIRST</span></div><div class="bkps">' + [0, 1, 2].map(function(i){ var id = B.seeds[i], p = B.picks[i];
      return '<div class="bkp' + (i === on ? ' bkon' : '') + '"><img src="' + helm(id) + '" alt=""><div><b>' + esc(D.SHORT[id]) + '</b><i class="mono">' + (i + 1) + ' SEED · PICK ' + (i + 1) + '</i></div><span class="mono bkpv">' + (p ? 'PICKED <b>' + esc((D.SHORT[p] || '').toUpperCase()) + '</b>' : i === on ? 'ON THE CLOCK' : B.ffIn.length < 2 ? 'AFTER THE FREE-FOR-ALL' : 'WAITING') + '</span>' +
        (boss && i === on ? '<select class="bksel" data-pick="' + i + '"><option value="">Record the pick…</option>' + B.left.map(function(x){ return '<option value="' + x + '">' + esc(D.NAME[x]) + ' (' + seedNo(x) + ')</option>'; }).join('') + '</select>' : '') + '</div>'; }).join('') + '</div>' +
      (B.pool.length ? '<div class="bkpool mono"><span>STILL AVAILABLE</span>' + B.left.map(function(x){ return '<em><img src="' + helm(x) + '" alt="">' + esc((D.SHORT[x] || '').toUpperCase()) + ' (' + seedNo(x) + ')</em>'; }).join('') + '</div>' : '') +
      (boss && B.sfRem.length && !B.raw.sf ? '<div class="bkpool mono"><span>SEMIFINAL PICK · ' + esc((D.SHORT[B.sfTop] || '').toUpperCase()) + ' CHOOSES</span><select class="bksel" data-sf><option value="">Record the pick…</option>' + B.sfRem.filter(function(x){ return x !== B.sfTop; }).map(function(x){ return '<option value="' + x + '">' + esc(D.NAME[x]) + '</option>'; }).join('') + '</select></div>' : '') +
      (boss && (B.picks.length || B.raw.sf) ? '<div class="bkpool mono"><button type="button" class="btn ghost2" data-reset>UNDO THE LAST PICK</button></div>' : '') + '</section>';
    // the bracket
    var unl = B.picks.length === 3 ? null : ['UNPICKED', 'UNPICKED'];
    h += '<section class="bkbr"><div class="bkcol"><div class="bkch mono">ROUND 1 · WEEK ' + W[0] + '</div>' + B.R1.map(function(g, i){ return game(g, i < 3 ? (i + 1) + ' SEED’S PICK' : 'THE TWO NOBODY PICKED', i < 3 ? [null, B.ffIn.length < 2 ? 'TBD' : 'PICK ' + (i + 1)] : unl); }).join('') + '</div>' +
      '<div class="bkcol bksf"><div class="bkch mono">SEMIFINALS · WEEK ' + W[1] + '</div>' + game(B.SF[0], 'HIGHEST SEED’S PICK', ['TOP SEED LEFT', 'ITS PICK']) + game(B.SF[1], 'THE OTHER TWO') + '</div>' +
      '<div class="bkcol bkfn"><div class="bkch mono">' + esc(D.bowl().toUpperCase()) + ' · WEEK ' + W[2] + '</div>' + game(B.FN, 'THE TITLE GAME', ['SEMIFINAL WINNER', 'SEMIFINAL WINNER']) +
      '<div class="bkcup">' + (B.champ ? '<img src="' + helm(B.champ) + '" alt=""><b>' + esc(D.NAME[B.champ]) + '</b><i class="mono">' + esc(D.bowl().toUpperCase()) + ' CHAMPIONS</i>' : '<img class="bklogo" src="h/logo.webp" alt="Dubcey"><b>' + esc(D.bowl()) + '</b><i class="mono">WEEK ' + W[2] + '</i>') + '</div>' +
      '<div class="bkch mono bk3h">THIRD PLACE · WEEK ' + W[2] + '</div>' + game(B.TP, 'THE SEMIFINAL LOSERS<span class="dcm"> · PLAYING FOR A SHARE OF THE POOL</span>', ['SEMIFINAL LOSER', 'SEMIFINAL LOSER']) + '</div></section>';
    h += '<div class="bknote mono">DIVISION CHAMPIONS PICK THEIR FIRST-ROUND OPPONENTS IN SEED ORDER. THE TWO UNPICKED TEAMS PLAY EACH OTHER AND BECOME SEEDS 4–5. IN THE SEMIFINALS THE HIGHEST SEED LEFT PICKS AGAIN. THE SEMIFINAL WINNERS PLAY FOR THE ' + esc(D.bowl().toUpperCase()) + ' TITLE AND THE LOSERS PLAY FOR THIRD PLACE. TIES GO TO MORE BENCH POINTS. <a href="' + D.href('rules') + '#a-playoffs">FULL RULES →</a></div>';
    $('bkb').innerHTML = h;
  }
  function save(P){ return D.save('bracket', P).then(function(r){ if(r && r.ok){ toast('SAVED'); load(); } else toast((r && r.error) || 'COULDN’T SAVE', true); }); }
  function load(){ D.bracket().then(function(B){ S.B = B; draw(); }).catch(function(){ S.B = null; draw(); }); }
  document.addEventListener('change', function(e){
    var p = e.target.closest('[data-pick]'), f = e.target.closest('[data-sf]'); if(!(p || f) || !e.target.value) return;
    var P = JSON.parse(JSON.stringify(S.B.raw || {}));
    if(p){ P.r1 = S.B.picks.concat([e.target.value]); } else P.sf = e.target.value;
    save(P);
  });
  document.addEventListener('click', function(e){
    if(!e.target.closest('[data-reset]')) return;
    var P = JSON.parse(JSON.stringify(S.B.raw || {}));
    if(P.sf) delete P.sf; else P.r1 = (P.r1 || []).slice(0, -1);
    save(P);
  });
  D.shell('bracket').then(function(me){ S.me = me || {}; if(S.B) draw(); });
  load();
})();
