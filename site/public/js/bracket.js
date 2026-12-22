/* The playoff bracket: seeds 1–3 (division champs) pick their Week 15 opponents, the two unpicked teams play each other,
   the highest seed left picks again in the semifinals, and the winners meet in Week 17. Built by D.bracket() in core.js;
   the Commish records each pick here. */
(function(){
  var D = DC, $ = D.$, esc = D.esc, helm = D.helm;
  var S = { me:{}, B:null };
  // ---- the pick clock ----
  var DAYF = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', weekday:'long', month:'short', day:'numeric' });
  var TF = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', hour:'numeric', minute:'2-digit' });
  function tm(t){ return TF.format(new Date(t)).replace(' ', ' ') + ' ET'; }
  function dur(ms){ ms = Math.max(0, ms); var h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3), s = Math.floor(ms % 60e3 / 1e3); return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function took(ms){ var m = Math.round(ms / 60e3); return m < 1 ? 'UNDER A MINUTE' : m < 60 ? m + ' MIN' : Math.floor(m / 60) + ' HR' + (m % 60 ? ' ' + m % 60 + ' MIN' : ''); }
  function sh(id){ return esc((D.SHORT[id] || D.NAME[id] || '').toUpperCase()); }
  function skew(){ var K = S.B && S.B.clock; return K && K.now ? K.now - K._at : 0; }
  function nowS(){ return Date.now() + skew(); }
  function rdOf(K){ return K.sf && K.sf.line ? 'sf' : 'r1'; }
  // the seed shown on the card: champs 1–3 by seed; in the semis, the unpicked pair are 4–5
  function sd(id){ var B = S.B, i = B.seeds.indexOf(id); if(i < 3) return i + 1; var u = B.unpicked.indexOf(id); return u > -1 && B.weeks && S.round === 'sf' ? 4 + u : i + 1; }
  function clockHTML(){
    var B = S.B, K = B.clock; if(!K) return '';
    var rd = rdOf(K), R = K[rd], open = K.open[rd], now = nowS(), me = S.me.franchise || K.me, boss = !!(S.me.commish || K.commish), W = B.weeks;
    S.round = rd;
    var lbl = rd === 'sf' ? 'SEMIFINALS · WEEK ' + W[1] : 'ROUND 1 · WEEK ' + W[0];
    var h = '<section class="card pkc"><div class="bar mono"><span>' + lbl + ' · PICK YOUR OPPONENT</span><span>' + K.clockH + '-HOUR CLOCK</span></div>';
    if(!K.field){
      h += '<div class="pkwait"><div class="pkbig mono">PICKS OPEN</div><div class="pkwhen">' + esc(DAYF.format(new Date(open))) + ' · ' + tm(open) + '</div><div class="pkcd mono" data-cd="' + open + '">' + dur(open - now) + '</div><div class="pksub mono">THE 1 SEED GOES FIRST · ' + K.clockH + ' HOURS A PICK · THE CLOCK RESETS AFTER EVERY PICK</div></div>';
      return h + (boss ? '<div class="pkadm mono"><button type="button" class="btn ghost2" data-pk="start" data-rd="r1">START THE CLOCK NOW</button></div>' : '') + '</section>';
    }
    if(!R){ // round 1 is set; the semifinal clock waits on Week 15
      return h + '<div class="pkwait"><div class="pkbig mono">THE BRACKET IS SET</div><div class="pksub mono">SEMIFINAL PICK OPENS ' + esc(DAYF.format(new Date(K.open.sf)).toUpperCase()) + ' · ' + tm(K.open.sf) + '</div><button type="button" class="btn" data-pkcard="set">◩ GROUP-CHAT CARD</button></div></section>';
    }
    if(!R.started && !R.on && !R.done){
      h += '<div class="pkwait"><div class="pkbig mono">' + (rd === 'sf' ? 'THE SEMIFINAL PICK OPENS' : 'PICKS OPEN') + '</div><div class="pkwhen">' + esc(DAYF.format(new Date(open))) + ' · ' + tm(open) + '</div><div class="pkcd mono" data-cd="' + open + '">' + dur(open - now) + '</div><div class="pksub mono">' + sh(R.line[0]) + ' (' + sd(R.line[0]) + ' SEED) PICKS FIRST</div>' + (rd === 'sf' ? '<button type="button" class="btn" data-pkcard="res0">◩ ROUND 1 RESULTS CARD</button>' : '') + '</div>';
      if(rd === 'sf') h += '<div class="pkk2 mono">' + sh(R.line[0]) + ' CAN PICK</div><div class="pkav">' + R.pool.filter(function(x){ return x !== R.line[0]; }).map(function(x){ return '<div class="pkt2"><span class="bksd">' + sd(x) + '</span><img src="' + helm(x) + '" alt=""><span><b>' + esc(D.NAME[x]) + '</b><i class="mono">' + D.recStr(B.rec[x]) + ' · ' + D.ptsC(B.rec[x] ? B.rec[x].pf : 0) + ' PF</i></span></div>'; }).join('') + '</div>';
      return h + (boss ? '<div class="pkadm mono"><button type="button" class="btn ghost2" data-pk="start" data-rd="' + rd + '">START THE CLOCK NOW</button></div>' : '') + '</section>';
    }
    if(R.on){
      var on = R.on, mine = on === me, can = mine || boss, pct = Math.min(100, Math.max(0, (R.deadline - now) / (K.clockH * 3600e3) * 100));
      h += '<div class="pkon"><img src="' + helm(on) + '" alt=""><div><div class="pkk mono">' + (mine ? 'YOU’RE ON THE CLOCK' : 'ON THE CLOCK') + '</div><b>' + esc(D.NAME[on]) + '</b><i class="mono">' + sd(on) + ' SEED' + (R.missed.indexOf(on) > -1 ? ' · LAST CHANCE — MISS IT AND YOU GET THE HIGHEST SEED LEFT' : '') + '</i></div>' +
        '<div class="pkt"><div class="pkcd mono" data-cd="' + R.deadline + '">' + dur(R.deadline - now) + '</div><div class="pkbar"><span data-bar="' + R.deadline + '" style="width:' + pct.toFixed(1) + '%"></span></div><i class="mono">PICK BY ' + tm(R.deadline) + '</i></div></div>';
      var av = R.avail.filter(function(x){ return x !== on; });
      h += '<div class="pkk2 mono">' + (can ? (mine ? 'TAP A TEAM TO PICK YOUR OPPONENT' : 'COMMISH: RECORD THE PICK FOR ' + sh(on)) : 'AVAILABLE') + '</div><div class="pkav">' + av.map(function(x){
        return '<' + (can ? 'button type="button" data-pick="' + x + '"' : 'div') + ' class="pkt2"><span class="bksd">' + sd(x) + '</span><img src="' + helm(x) + '" alt=""><span><b>' + esc(D.NAME[x]) + '</b><i class="mono">' + D.recStr(B.rec[x]) + ' · ' + D.ptsC(B.rec[x] ? B.rec[x].pf : 0) + ' PF</i></span></' + (can ? 'button' : 'div') + '>'; }).join('') + '</div>';
      if(!me && !boss) h += '<div class="pkk2 mono">IS IT YOUR PICK? <a href="' + D.href('myteam') + '">SIGN IN</a> TO MAKE IT HERE.</div>';
    } else if(R.done){
      h += '<div class="pkwait"><div class="pkbig mono">' + (rd === 'sf' ? 'THE SEMIFINALS ARE SET' : 'THE BRACKET IS SET') + '</div>' + (rd === 'r1' ? '<div class="pksub mono" style="margin-top:8px">THE SEMIFINAL PICK OPENS ' + esc(DAYF.format(new Date(K.open.sf)).toUpperCase()) + ' · ' + tm(K.open.sf).toUpperCase() + '</div>' : '') + '<button type="button" class="btn" data-pkcard="set">◩ GROUP-CHAT CARD</button></div>';
    }
    // the log
    var ev = (R.ev || []).slice().reverse();
    if(ev.length) h += '<div class="pklog">' + ev.map(function(e, i){
      var n = R.ev.length - 1 - i;
      if(e.k === 'miss') return '<div class="pkl pkmiss"><span class="mono">' + tm(e.at) + '</span><b>⏱ ' + esc(D.NAME[e.by]) + ' ran out of time</b><i class="mono">' + (rd === 'sf' ? 'THE NEXT SEED PICKS INSTEAD' : 'LOSES ITS TURN · DROPS BEHIND THE NEXT SEED') + '</i></div>';
      return '<div class="pkl"><span class="mono">' + tm(e.at) + '</span><img src="' + helm(e.by) + '" alt=""><b>' + esc(D.SHORT[e.by] || D.NAME[e.by]) + (e.k === 'auto' ? ' gets ' : ' picks ') + esc(D.NAME[e.pick]) + '</b><i class="mono">' + (e.k === 'auto' ? 'CLOCK RAN OUT · ASSIGNED' : 'TOOK ' + took(e.took)) + '</i><button type="button" class="btn ghost2" data-pkcard="' + n + '">◩ CARD</button></div>'; }).join('') + '</div>';
    if(boss) h += '<div class="pkadm mono"><span>COMMISH</span>' + ((R.ev || []).some(function(e){ return e.k === 'pick'; }) ? '<button type="button" class="btn ghost2" data-pk="undo" data-rd="' + rd + '">UNDO LAST PICK</button>' : '') + '</div>';
    return h + '</section>';
  }
  function tick(){
    var now = nowS(), stale = false;
    document.querySelectorAll('[data-cd]').forEach(function(el){ var t = +el.getAttribute('data-cd'); el.textContent = dur(t - now); if(t - now < 60e3) el.classList.add('pklow'); if(t <= now) stale = true; });
    document.querySelectorAll('[data-bar]').forEach(function(el){ var t = +el.getAttribute('data-bar'); el.style.width = Math.max(0, Math.min(100, (t - now) / (S.B.clock.clockH * 3600e3) * 100)).toFixed(2) + '%'; });
    if(stale && !S.busy && now - (S.lastLoad || 0) > 4000) load();
  }

  // ---- the group-chat card: a 1080×1350 PNG ----
  var IMG = {};
  function img(src){ return IMG[src] = IMG[src] || new Promise(function(res){ var i = new Image(); i.onload = function(){ res(i); }; i.onerror = function(){ res(null); }; i.src = src; }); }
  function fonts(){ return Promise.all(['400 40px "Alfa Slab One"', '400 40px Shrikhand', '700 40px "Zilla Slab"', '700 20px "Courier Prime"'].map(function(f){ return document.fonts && document.fonts.load(f).catch(function(){}); })); }
  function fit(c, txt, font, size, max){ do { c.font = font.replace('#', size); size -= 2; } while(c.measureText(txt).width > max && size > 12); return size + 2; }
  function spaced(c, t, x, y, sp, align){ var w = 0, i; for(i = 0; i < t.length; i++) w += c.measureText(t[i]).width + (i < t.length - 1 ? sp : 0); var sx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, ta = c.textAlign; c.textAlign = 'left'; for(i = 0; i < t.length; i++){ c.fillText(t[i], sx, y); sx += c.measureText(t[i]).width + sp; } c.textAlign = ta; }
  function frame(c, Wd, Ht){
    var g = c.createLinearGradient(0, 0, Wd, Ht); g.addColorStop(0, '#102542'); g.addColorStop(1, '#1b3a63'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
    c.save(); c.globalAlpha = .05; c.strokeStyle = '#F7EFDB'; c.lineWidth = 18; for(var x = -Ht; x < Wd; x += 70){ c.beginPath(); c.moveTo(x, Ht); c.lineTo(x + Ht, 0); c.stroke(); } c.restore();
    c.fillStyle = '#c8282d'; c.fillRect(0, 0, Wd, 14); c.fillRect(0, Ht - 14, Wd, 14);
    c.strokeStyle = '#E0A72B'; c.lineWidth = 4; c.strokeRect(34, 44, Wd - 68, Ht - 88);
  }
  function helmAt(c, im, cx, cy, w, flip){ if(!im) return; var h = w * im.height / im.width; c.save(); c.translate(cx, cy); if(flip) c.scale(-1, 1); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 30; c.shadowOffsetY = 16; c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }
  function makeCard(kind){
    var B = S.B, K = B.clock, rd = S.round, R = K[rd], Wk = rd === 'sf' ? B.weeks[1] : B.weeks[0], e = kind === 'set' ? null : R.ev[+kind];
    var pair = e ? [e.by, e.pick] : null, nx = null;
    if(e){ var later = R.ev.slice(+kind + 1); if(!later.length && R.on) nx = { id:R.on, dl:R.deadline }; }
    var games = kind === 'set' ? (rd === 'sf' && R.games ? R.games : B.R1.map(function(g){ return [g.a, g.b]; })) : null;
    var srcs = ['h/logo.webp'].concat(pair || [].concat.apply([], games || [])).map(function(x){ return x === 'h/logo.webp' ? x : helm(x); });
    return Promise.all([fonts()].concat(srcs.map(img))).then(function(L){
      var I = L.slice(1), Wd = 1080, Ht = 1350, cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht; var c = cv.getContext('2d');
      frame(c, Wd, Ht);
      if(I[0]){ c.drawImage(I[0], Wd / 2 - 60, 74, 120, 120 * I[0].height / I[0].width); }
      c.fillStyle = '#E0A72B'; c.font = '700 26px "Courier Prime"'; spaced(c, D.bowl().toUpperCase() + ' PLAYOFFS', Wd / 2, 250, 6, 'center');
      c.fillStyle = '#9FB4CC'; c.font = '700 22px "Courier Prime"'; spaced(c, (rd === 'sf' ? 'SEMIFINALS' : 'ROUND 1') + ' · WEEK ' + Wk, Wd / 2, 286, 5, 'center');
      if(pair){
        var auto = e.k === 'auto', head = auto ? 'TIME’S UP' : 'THE PICK IS IN';
        c.fillStyle = '#F7EFDB'; c.textAlign = 'center'; fit(c, head, '400 #px "Alfa Slab One"', 112, 900); c.fillText(head, Wd / 2, 410);
        var sub = (D.SHORT[e.by] || D.NAME[e.by]) + (auto ? ' gets ' : ' picks ') + (D.SHORT[e.pick] || D.NAME[e.pick]);
        c.fillStyle = '#E0A72B'; fit(c, sub, '400 #px Shrikhand', 64, 900); c.fillText(sub, Wd / 2, 500);
        helmAt(c, I[1], 290, 720, 430, false); helmAt(c, I[2], 790, 720, 430, true);
        c.fillStyle = '#c8282d'; c.beginPath(); c.arc(Wd / 2, 720, 62, 0, 7); c.fill(); c.strokeStyle = '#F7EFDB'; c.lineWidth = 5; c.stroke();
        c.fillStyle = '#F7EFDB'; c.font = '400 54px "Alfa Slab One"'; c.textAlign = 'center'; c.fillText('VS', Wd / 2, 740);
        [[e.by, 270], [e.pick, 810]].forEach(function(t){
          var id = t[0], x = t[1], r = B.rec[id];
          c.fillStyle = '#E0A72B'; c.font = '400 40px "Alfa Slab One"'; c.textAlign = 'center'; c.fillText(sd(id) + ' SEED', x, 920);
          c.fillStyle = '#F7EFDB'; fit(c, D.NAME[id], '700 #px "Zilla Slab"', 46, 430); c.fillText(D.NAME[id], x, 976);
          c.fillStyle = '#9FB4CC'; c.font = '700 24px "Courier Prime"'; spaced(c, D.recStr(r) + ' · ' + D.ptsC(r ? r.pf : 0) + ' PF', x, 1016, 2, 'center');
        });
        c.fillStyle = 'rgba(13,31,56,.75)'; c.fillRect(70, 1070, Wd - 140, nx ? 150 : 100);
        c.fillStyle = '#F7EFDB'; c.font = '700 26px "Courier Prime"'; spaced(c, auto ? 'THE CLOCK RAN OUT · ' + tm(e.at).toUpperCase() : 'PICKED ' + tm(e.at).toUpperCase() + ' · TOOK ' + took(e.took), Wd / 2, 1118, 3, 'center');
        if(nx){ c.fillStyle = '#E0A72B'; c.font = '700 26px "Courier Prime"'; spaced(c, 'ON THE CLOCK: ' + (D.SHORT[nx.id] || D.NAME[nx.id]).toUpperCase() + ' (' + sd(nx.id) + ') · UNTIL ' + tm(nx.dl).toUpperCase(), Wd / 2, 1170, 3, 'center'); }
        else if(R.done){ c.fillStyle = '#E0A72B'; c.font = '700 26px "Courier Prime"'; spaced(c, rd === 'sf' ? 'THE SEMIFINALS ARE SET' : 'THE BRACKET IS SET', Wd / 2, 1170, 4, 'center'); }
      } else {
        var head2 = rd === 'sf' ? 'SEMIFINALS SET' : 'THE BRACKET IS SET';
        c.fillStyle = '#F7EFDB'; c.textAlign = 'center'; fit(c, head2, '400 #px "Alfa Slab One"', 100, 900); c.fillText(head2, Wd / 2, 400);
        var n = games.length, top = 450, gh = rd === 'sf' ? 300 : 175;
        games.forEach(function(g, k){
          var y = top + k * gh + (rd === 'sf' ? 40 : 0), mid = y + gh / 2 - 8;
          c.fillStyle = 'rgba(13,31,56,.6)'; c.fillRect(70, y, Wd - 140, gh - 22); c.strokeStyle = '#2C4C78'; c.lineWidth = 2; c.strokeRect(70, y, Wd - 140, gh - 22);
          var hw = rd === 'sf' ? 230 : 150;
          helmAt(c, I[1 + k * 2], 70 + 20 + hw / 2, mid - 4, hw, false); helmAt(c, I[2 + k * 2], Wd - 70 - 20 - hw / 2, mid - 4, hw, true);
          c.textAlign = 'center'; c.fillStyle = '#E0A72B'; c.font = '700 20px "Courier Prime"';
          spaced(c, rd === 'sf' ? (k ? 'THE OTHER TWO' : 'THE PICK') : k < 3 ? sd(g[0]) + ' SEED’S PICK' : 'THE TWO NOBODY PICKED', Wd / 2, mid - 36, 3, 'center');
          var t = (D.SHORT[g[0]] || D.NAME[g[0]]) + '  vs  ' + (D.SHORT[g[1]] || D.NAME[g[1]]);
          c.fillStyle = '#F7EFDB'; fit(c, t, '700 #px "Zilla Slab"', 44, Wd - 140 - hw * 2 - 60); c.fillText(t, Wd / 2, mid + 14);
          c.fillStyle = '#9FB4CC'; c.font = '700 20px "Courier Prime"'; spaced(c, '(' + sd(g[0]) + ') ' + D.recStr(B.rec[g[0]]) + '   ·   (' + sd(g[1]) + ') ' + D.recStr(B.rec[g[1]]), Wd / 2, mid + 48, 2, 'center');
        });
      }
      c.fillStyle = '#E0A72B'; c.font = '700 24px "Courier Prime"'; spaced(c, 'DUBCEY.PARTY/BRACKET', Wd / 2, Ht - 70, 6, 'center');
      return cv;
    });
  }
  // a finished round's scores: k = 0 Round 1, 1 semifinals, 2 the Dubcey Bowl + third place
  function roundGames(k){ var B = S.B; return k === 0 ? B.R1 : k === 1 ? B.SF : [B.FN, B.TP]; }
  function roundDone(k){ return roundGames(k).every(function(g){ return g.win && g.sa != null; }); }
  function resBtn(k){ return roundDone(k) ? '<button type="button" class="btn bkres" data-pkcard="res' + k + '">◩ RESULTS CARD</button>' : ''; }
  function makeResults(k){
    var B = S.B, K = B.clock, G = roundGames(k), n = G.length;
    return Promise.all([fonts(), img('h/logo.webp')].concat([].concat.apply([], G.map(function(g){ return [img(helm(g.a)), img(helm(g.b))]; })))).then(function(L){
      var I = L.slice(2), Wd = 1080, Ht = 1350, cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht; var c = cv.getContext('2d');
      frame(c, Wd, Ht);
      if(L[1]) c.drawImage(L[1], Wd / 2 - 52, 68, 104, 104 * L[1].height / L[1].width);
      c.fillStyle = '#E0A72B'; c.font = '700 24px "Courier Prime"'; spaced(c, D.bowl().toUpperCase() + ' PLAYOFFS · WEEK ' + B.weeks[k], Wd / 2, 226, 5, 'center');
      var hd = k === 0 ? 'ROUND 1 RESULTS' : k === 1 ? 'SEMIFINAL RESULTS' : 'CHAMPIONS';
      c.fillStyle = '#F7EFDB'; c.textAlign = 'center'; fit(c, hd, '400 #px "Alfa Slab One"', 92, 920); c.fillText(hd, Wd / 2, 318);
      var sub = k === 0 ? 'Four teams left' : k === 1 ? 'On to ' + D.bowl() : D.NAME[B.champ];
      c.fillStyle = '#E0A72B'; fit(c, sub, '400 #px Shrikhand', 48, 900); c.fillText(sub, Wd / 2, 378);
      var top = 412, foot = 1120, gh = n === 4 ? 172 : 340, bh = gh - 16;
      G.forEach(function(g, i){
        var y = top + i * gh, x0 = 66, w = Wd - 132, mid = y + bh / 2, hw = n === 4 ? 148 : 188, aw = g.win === g.a;
        c.fillStyle = 'rgba(13,31,56,.62)'; c.fillRect(x0, y, w, bh);
        c.fillStyle = 'rgba(224,167,43,.16)'; c.fillRect(aw ? x0 : Wd / 2, y, w / 2, bh); c.fillStyle = '#E0A72B'; c.fillRect(aw ? x0 : x0 + w - 8, y, 8, bh);
        c.strokeStyle = '#2C4C78'; c.lineWidth = 2; c.strokeRect(x0, y, w, bh);
        [[g.a, g.sa, -1], [g.b, g.sb, 1]].forEach(function(t, s){
          var won = g.win === t[0], hx = Wd / 2 + t[2] * (w / 2 - 16 - hw / 2), tx = Wd / 2 + t[2] * (n === 4 ? 168 : 170);
          c.save(); c.globalAlpha = won ? 1 : .5; helmAt(c, I[i * 2 + s], hx, mid, hw, s === 1); c.restore();
          c.textAlign = 'center'; var nm = D.SHORT[t[0]] || D.NAME[t[0]];
          c.fillStyle = won ? '#F7EFDB' : '#9FB4CC'; fit(c, nm, '700 #px "Zilla Slab"', n === 4 ? 34 : 44, 210); c.fillText(nm, tx, mid - (n === 4 ? 26 : 40));
          c.fillStyle = won ? '#E0A72B' : '#9FB4CC'; fit(c, D.pts(t[1]), '400 #px "Alfa Slab One"', n === 4 ? 50 : 68, 215); c.fillText(D.pts(t[1]), tx, mid + (n === 4 ? 26 : 34));
          c.font = '700 17px "Courier Prime"'; c.fillStyle = won ? '#E0A72B' : '#9FB4CC'; spaced(c, sd(t[0]) + ' SEED' + (won ? ' · ' + (k === 2 ? (i ? '3RD PLACE' : 'CHAMPIONS') : 'ADVANCES') : ''), tx, mid + (n === 4 ? 56 : 76), .5, 'center');
        });
        c.fillStyle = '#F7EFDB'; c.font = '700 20px "Courier Prime"'; c.textAlign = 'center'; c.fillText('VS', Wd / 2, mid + 6);
      });
      // what happens next
      var l1 = '', l2 = '', l3 = '', R = K && K.sf;
      if(k === 0 && R && R.line && !R.done){ var on = R.on || R.line[0]; l1 = 'ON THE CLOCK: ' + (D.NAME[on] || '').toUpperCase();
        l2 = (R.on ? 'PICK BY ' + tm(R.deadline) : 'PICKS OPEN ' + DAYF.format(new Date(K.open.sf)).split(',')[0].toUpperCase() + ' ' + tm(K.open.sf)) + ' · ' + K.clockH + '-HOUR CLOCK';
        var opts = R.pool.filter(function(x){ return x !== on; }).map(function(x){ return D.SHORT[x] || D.NAME[x]; }); l3 = 'Picks from ' + opts.slice(0, -1).join(', ') + ' or ' + opts[opts.length - 1]; }
      else if(k === 0 && B.SF[0].b){ l1 = 'SEMIFINALS · WEEK ' + B.weeks[1]; l2 = B.SF.map(function(g){ return (D.SHORT[g.a] + ' VS ' + D.SHORT[g.b]).toUpperCase(); }).join(' · '); }
      else if(k === 1){ l1 = D.bowl().toUpperCase() + ' · WEEK ' + B.weeks[2]; l2 = ((D.SHORT[B.FN.a] || '') + ' VS ' + (D.SHORT[B.FN.b] || '')).toUpperCase(); }
      if(l1){ c.fillStyle = '#c8282d'; c.fillRect(66, foot, Wd - 132, 132); c.fillStyle = '#F7EFDB'; c.textAlign = 'center'; fit(c, l1, '400 #px "Alfa Slab One"', 36, 890); c.fillText(l1, Wd / 2, foot + (l3 ? 45 : 56));
        c.font = '700 22px "Courier Prime"'; spaced(c, l2, Wd / 2, foot + (l3 ? 79 : 96), 2, 'center'); if(l3){ fit(c, l3, '700 #px "Zilla Slab"', 26, 890); c.fillText(l3, Wd / 2, foot + 113); } }
      c.fillStyle = '#E0A72B'; c.font = '700 22px "Courier Prime"'; spaced(c, 'DUBCEY.PARTY/BRACKET', Wd / 2, Ht - 60, 6, 'center');
      return cv;
    });
  }
  function showCard(kind){
    var m = $('pkm'); if(!m){ m = document.createElement('div'); m.id = 'pkm'; m.className = 'pkm'; document.body.appendChild(m); }
    m.innerHTML = '<div class="pkmb"><div class="bar mono"><span>GROUP-CHAT CARD</span><button type="button" class="pkx" data-pkx>✕</button></div><div class="pkmi mono">DRAWING…</div><div class="pkma"></div></div>'; m.hidden = false;
    (/^res/.test(kind) ? makeResults(+kind.slice(3)) : makeCard(kind)).then(function(cv){
      var blobP = new Promise(function(res){ cv.toBlob(res, 'image/png'); });
      m.querySelector('.pkmi').innerHTML = ''; var im = new Image(); im.src = cv.toDataURL('image/png'); im.alt = 'Matchup card'; m.querySelector('.pkmi').appendChild(im);
      var fn = 'dubcey-' + (/^res/.test(kind) ? 'results-week-' + S.B.weeks[+kind.slice(3)] : kind === 'set' ? 'bracket-set' : 'pick') + '.png', share = navigator.canShare && navigator.canShare({ files:[new File([new Blob(['x'], { type:'image/png' })], fn, { type:'image/png' })] });
      m.querySelector('.pkma').innerHTML = (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write ? '<button type="button" class="btn" data-pkcopy>COPY IMAGE</button>' : '') + (share ? '<button type="button" class="btn" data-pkshare>SHARE…</button>' : '') + '<a class="btn ghost2" download="' + fn + '" href="' + im.src + '">DOWNLOAD</a>';
      S.card = { blobP:blobP, fn:fn };
    });
  }
  document.addEventListener('click', function(e){
    var t;
    if((t = e.target.closest('[data-pkcard]'))) return showCard(t.getAttribute('data-pkcard'));
    if(e.target.closest('[data-pkx]') || e.target.id === 'pkm'){ $('pkm').hidden = true; return; }
    if(e.target.closest('[data-pkcopy]')){ navigator.clipboard.write([new ClipboardItem({ 'image/png':S.card.blobP })]).then(function(){ toast('COPIED — PASTE IT IN THE GROUP CHAT'); }, function(){ toast('COPY DIDN’T WORK — TRY DOWNLOAD', true); }); return; }
    if(e.target.closest('[data-pkshare]')){ S.card.blobP.then(function(b){ return navigator.share({ files:[new File([b], S.card.fn, { type:'image/png' })] }); }).catch(function(){}); return; }
    if((t = e.target.closest('button[data-pick]'))){
      var K = S.B.clock, rd = S.round, R = K[rd], id = t.getAttribute('data-pick'), mine = R.on === (S.me.franchise || K.me);
      if(!confirm((mine ? 'Pick ' : 'Record ' + (D.NAME[R.on] || '') + ' picking ') + D.NAME[id] + '? This can’t be changed.')) return;
      S.busy = true; t.disabled = true;
      D.pickNow({ round:rd, pick:id }).then(function(r){ S.busy = false; if(r && r.ok){ toast('PICK IN'); S.justPicked = true; load(r); } else { t.disabled = false; toast((r && r.error) || 'COULDN’T SAVE', true); } });
      return;
    }
    if((t = e.target.closest('[data-pk]'))){
      var a = t.getAttribute('data-pk'), body = { round:t.getAttribute('data-rd') };
      if(a === 'undo'){ if(!confirm('Undo the last pick?')) return; body.undo = 1; } else { if(!confirm('Start the clock now?')) return; body.start = 1; }
      D.pickNow(body).then(function(r){ if(r && r.ok){ toast('DONE'); load(r); } else toast((r && r.error) || 'COULDN’T SAVE', true); });
    }
  });
  function toast(m, bad){ var t = $('toast'); t.textContent = m; t.className = 'toast mono' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function(){ t.hidden = true; }, 2600); }
  function seedNo(id){ var i = S.B.seeds.indexOf(id); return i > -1 ? i + 1 : ''; }
  function tag(id){ var i = S.B.seeds.indexOf(id), d = D.div(id); return i < 0 ? '' : i < 3 ? '♔ ' + (d ? d.name.toUpperCase() : 'DIVISION') + ' CHAMPS' : i < 6 ? 'BEST RECORD' : 'FREE-FOR-ALL'; }
  function team(id, sc, win, lbl, st){
    if(!id) return '<div class="bkt bkempty"><span class="bksd"></span><span class="bkn mono">' + (lbl || 'TBD') + '</span><b></b></div>';
    return '<a class="bkt' + (win === id ? ' bkw' : win ? ' bkl' : '') + '" href="' + D.href('teams', 'f=' + id) + '"><span class="bksd">' + seedNo(id) + '</span><img src="' + helm(id) + '" alt=""><span class="bkn"><b>' + esc(D.SHORT[id] || D.NAME[id]) + '</b><i class="mono">' + D.recStr(S.B.rec[id]) + (st || '') + '</i></span><b class="bksc">' + (sc != null ? D.pts(sc) : '') + '</b></a>';
  }
  function left(g, y, c){ return !g.live ? '' : ' · ' + (c ? c + ' PLAYING' + (y ? ', ' + y + ' TO PLAY' : '') : y ? y + ' TO PLAY' : 'ALL DONE'); }
  function game(g, k, lbls){
    if(g.sa != null){ var up = g.live && g.sa !== g.sb ? (g.sa > g.sb ? g.a : g.b) : '';
      return '<div class="bkg' + (g.live ? ' bklive' : '') + '"><div class="bkgk mono"><span>' + (k || '') + '</span><b class="' + (g.live ? 'bkon2' : '') + '">' + (g.live ? '● LIVE' : 'FINAL') + '</b></div>' +
        team(g.a, g.sa, g.win, '', left(g, g.ya, g.ca)).replace('class="bkt', 'class="bkt' + (up === g.a ? ' bkup' : '')) + team(g.b, g.sb, g.win, '', left(g, g.yb, g.cb)).replace('class="bkt', 'class="bkt' + (up === g.b ? ' bkup' : '')) +
        '<a class="bkbox mono" href="' + D.href('scores', 'w=' + g.w + '&m=' + boxNo(g)) + '">BOX SCORE →</a></div>'; }
    return '<div class="bkg' + (g.live ? ' bklive' : '') + '">' + (k ? '<div class="bkgk mono">' + k + '</div>' : '') + team(g.a, g.sa, g.win, lbls && lbls[0]) + team(g.b, g.sb, g.win, lbls && lbls[1]) + '</div>'; }
  // where this game sits on the scores page for its week (same order as D.playoffGames)
  function boxNo(g){ var B = S.B, L = (g.w === B.weeks[0] ? B.R1 : g.w === B.weeks[1] ? B.SF : [B.FN, B.TP]).filter(function(x){ return x.a && x.b; }); return Math.max(0, L.indexOf(g)); }
  function draw(){
    var B = S.B; if(!B){ $('bkb').innerHTML = '<div class="card"><div class="ld mono">THE BRACKET ISN’T READY YET.</div></div>'; return; }
    var W = B.weeks, boss = !!S.me.commish, step = B.picks.length;
    var CK = B.clock, CR = CK && CK.field && (CK.sf && (CK.sf.on || CK.sf.started) ? CK.sf : CK.r1);
    $('bkst').textContent = CR && CR.on ? 'ON THE CLOCK · ' + (D.SHORT[CR.on] || '').toUpperCase() : B.champ ? 'FINAL' : B.R1.concat(B.SF, [B.FN, B.TP]).some(function(g){ return g.live; }) ? '● GAMES LIVE' : B.done >= W[0] ? 'PLAYOFFS UNDER WAY' : B.ffDone ? 'FIELD SET · PICKS NEXT' : B.regDone ? 'SIX SET · TWO TO COME' : 'IF THE SEASON ENDED TODAY';
    // the field
    var cards = (B.clock && B.clock.field ? B.seeds : B.order).slice(0, 6).map(function(id, i){ return '<a class="bkf' + (i < 3 ? ' bkcrown' : '') + '" href="' + D.href('teams', 'f=' + id) + '"><span class="bkfs">' + (i + 1) + '</span><img src="' + helm(id) + '" alt=""><b>' + esc(D.NAME[id]) + '</b><i class="mono">' + D.recStr(B.rec[id]) + ' · ' + tag(id) + (id === B.pf ? ' · POINTS TITLE' : '') + '</i></a>'; }).join('') +
      [0, 1].map(function(k){ var id = B.ffIn[k]; return id ? '<a class="bkf bkffa" href="' + D.href('teams', 'f=' + id) + '"><span class="bkfs">' + (7 + k) + '</span><img src="' + helm(id) + '" alt=""><b>' + esc(D.NAME[id]) + '</b><i class="mono">' + D.recStr(B.rec[id]) + ' · WON THE FREE-FOR-ALL</i></a>' :
        '<a class="bkf bktbd" href="' + D.href('scores', 'w=' + D.SEASON.ffaWeek) + '"><span class="bkfs">' + (7 + k) + '</span><span class="bkq">?</span><b>Free-For-All</b><i class="mono">WEEK ' + D.SEASON.ffaWeek + ' · ' + B.ffa.map(function(x){ return esc((D.SHORT[x.id] || '').toUpperCase()); }).join(' / ') + '</i></a>'; }).join('');
    var h = '<section class="bkhero"><div class="bkhk mono"><span>THE FIELD</span><span>' + (B.ffDone ? 'ALL EIGHT SET' : 'SIX SET · THE FREE-FOR-ALL DECIDES THE LAST TWO') + '</span></div><div class="bkfield">' + cards + '</div></section>';
    // the picks
    if(B.clock) h += clockHTML(); else {
    var on = B.ffIn.length === 2 && step < 3 ? step : -1;
    h += '<section class="card bkpick"><div class="bar mono"><span>WEEK ' + W[0] + ' · PICK YOUR OPPONENT</span><span>1 SEED PICKS FIRST</span></div><div class="bkps">' + [0, 1, 2].map(function(i){ var id = B.seeds[i], p = B.picks[i];
      return '<div class="bkp' + (i === on ? ' bkon' : '') + '"><img src="' + helm(id) + '" alt=""><div><b>' + esc(D.SHORT[id]) + '</b><i class="mono">' + (i + 1) + ' SEED · PICK ' + (i + 1) + '</i></div><span class="mono bkpv">' + (p ? 'PICKED <b>' + esc((D.SHORT[p] || '').toUpperCase()) + '</b>' : i === on ? 'ON THE CLOCK' : B.ffIn.length < 2 ? 'AFTER THE FREE-FOR-ALL' : 'WAITING') + '</span>' +
        (boss && i === on ? '<select class="bksel" data-pick="' + i + '"><option value="">Record the pick…</option>' + B.left.map(function(x){ return '<option value="' + x + '">' + esc(D.NAME[x]) + ' (' + seedNo(x) + ')</option>'; }).join('') + '</select>' : '') + '</div>'; }).join('') + '</div>' +
      (B.pool.length ? '<div class="bkpool mono"><span>STILL AVAILABLE</span>' + B.left.map(function(x){ return '<em><img src="' + helm(x) + '" alt="">' + esc((D.SHORT[x] || '').toUpperCase()) + ' (' + seedNo(x) + ')</em>'; }).join('') + '</div>' : '') +
      (boss && B.sfRem.length && !B.raw.sf ? '<div class="bkpool mono"><span>SEMIFINAL PICK · ' + esc((D.SHORT[B.sfTop] || '').toUpperCase()) + ' CHOOSES</span><select class="bksel" data-sf><option value="">Record the pick…</option>' + B.sfRem.filter(function(x){ return x !== B.sfTop; }).map(function(x){ return '<option value="' + x + '">' + esc(D.NAME[x]) + '</option>'; }).join('') + '</select></div>' : '') +
      (boss && (B.picks.length || B.raw.sf) ? '<div class="bkpool mono"><button type="button" class="btn ghost2" data-reset>UNDO THE LAST PICK</button></div>' : '') + '</section>'; }
    // the bracket
    var unl = B.picks.length === 3 ? null : ['UNPICKED', 'UNPICKED'];
    h += '<section class="bkbr"><div class="bkcol"><div class="bkch mono">ROUND 1 · WEEK ' + W[0] + resBtn(0) + '</div>' + B.R1.map(function(g, i){ return game(g, i < 3 ? (i + 1) + ' SEED’S PICK' : 'THE TWO NOBODY PICKED', i < 3 ? [null, B.ffIn.length < 2 ? 'TBD' : 'PICK ' + (i + 1)] : unl); }).join('') + '</div>' +
      '<div class="bkcol bksf"><div class="bkch mono">SEMIFINALS · WEEK ' + W[1] + resBtn(1) + '</div>' + game(B.SF[0], 'HIGHEST SEED’S PICK', ['TOP SEED LEFT', 'ITS PICK']) + game(B.SF[1], 'THE OTHER TWO') + '</div>' +
      '<div class="bkcol bkfn"><div class="bkch mono">' + esc(D.bowl().toUpperCase()) + ' · WEEK ' + W[2] + resBtn(2) + '</div>' + game(B.FN, 'THE TITLE GAME', ['SEMIFINAL WINNER', 'SEMIFINAL WINNER']) +
      '<div class="bkcup">' + (B.champ ? '<img src="' + helm(B.champ) + '" alt=""><b>' + esc(D.NAME[B.champ]) + '</b><i class="mono">' + esc(D.bowl().toUpperCase()) + ' CHAMPIONS</i>' : '<img class="bklogo" src="h/logo.webp" alt="Dubcey"><b>' + esc(D.bowl()) + '</b><i class="mono">WEEK ' + W[2] + '</i>') + '</div>' +
      '<div class="bkch mono bk3h">THIRD PLACE · WEEK ' + W[2] + '</div>' + game(B.TP, 'THE SEMIFINAL LOSERS<span class="dcm"> · PLAYING FOR A SHARE OF THE POOL</span>', ['SEMIFINAL LOSER', 'SEMIFINAL LOSER']) + '</div></section>';
    h += '<div class="bknote mono">DIVISION CHAMPIONS PICK THEIR FIRST-ROUND OPPONENTS IN SEED ORDER. THE TWO UNPICKED TEAMS PLAY EACH OTHER AND BECOME SEEDS 4–5. IN THE SEMIFINALS THE HIGHEST SEED LEFT PICKS AGAIN. THE SEMIFINAL WINNERS PLAY FOR THE ' + esc(D.bowl().toUpperCase()) + ' TITLE AND THE LOSERS PLAY FOR THIRD PLACE. TIES GO TO MORE BENCH POINTS. <a href="' + D.href('rules') + '#a-playoffs">FULL RULES →</a></div>';
    $('bkb').innerHTML = h;
  }
  function save(P){ return D.save('bracket', P).then(function(r){ if(r && r.ok){ toast('SAVED'); load(); } else toast((r && r.error) || 'COULDN’T SAVE', true); }); }
  function load(K){
    S.lastLoad = Date.now();
    var go = function(K){ if(K) K._at = Date.now(); return D.bracket(K || null).then(function(B){ S.B = B; draw();
      if(S.justPicked && B && B.clock){ S.justPicked = false; var R = B.clock[S.round]; if(R && R.ev && R.ev.length) showCard(String(R.ev.length - 1)); } }); };
    (K && K.ok ? go(K) : D.picks().then(go)).catch(function(){ S.B = null; draw(); });
  }
  setInterval(function(){ if(S.B && S.B.clock) tick(); }, 1000);
  setInterval(function(){ if(S.B && !document.hidden && !S.busy) load(); }, 30000);
  document.addEventListener('change', function(e){
    var p = e.target.closest('select[data-pick]'), f = e.target.closest('[data-sf]'); if(!(p || f) || !e.target.value) return;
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
