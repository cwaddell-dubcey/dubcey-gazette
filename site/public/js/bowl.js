/* The Dubcey Bowl. Two jobs:
   1. D.bowlHero(B): the big matchup banner, used on the home page (#dbwl) and at the top of /bowl. It counts down to the
      first kickoff of Week 17, turns into a live scoreboard, then crowns the champion.
   2. The /bowl page (#bowl): who ya got (owners' picks, /data/bowl), tale of the tape, the road here, every meeting,
      third place, the roll of champions and a group-chat poster. */
(function(){
  var D = DC, $ = D.$, esc = D.esc, arr = D.arr, num = D.num, helm = D.helm;
  var KICK = 0;
  D.bowlKick = function(){ return KICK ? Promise.resolve(KICK) : D.api('nflSchedule', 'W=17').then(function(j){ var k = Infinity; arr(j && j.nflSchedule && j.nflSchedule.matchup).forEach(function(m){ var t = num(m.kickoff) * 1000; if(t && t < k) k = t; }); return KICK = k < Infinity ? k : 0; }).catch(function(){ return 0; }); };
  function nm(id){ return esc(D.NAME[id] || ''); }
  function sh(id){ return esc(D.SHORT[id] || D.NAME[id] || ''); }
  function sd(B, id){ return B.seeds.indexOf(id) + 1; }
  function other(g, id){ return g.a === id ? g.b : g.a; }
  function sc(g, id){ return g.a === id ? g.sa : g.sb; }
  function state(g){ return g.win ? 'final' : g.sa != null ? 'live' : 'pre'; }
  function romanOnly(){ return D.bowl().replace(/^Dubcey Bowl /, ''); }
  function togo(y, c){ return c ? c + ' playing' + (y ? ', ' + y + ' to go' : '') : y ? y + ' to go' : 'all done'; }

  D.bowlHero = function(B, kick, onHome){
    var g = B.FN, st = state(g), W = B.weeks[2];
    function side(id, cls){ var s = sc(g, id), r1 = B.R1.filter(function(x){ return x.a === id || x.b === id; })[0], sf = B.SF.filter(function(x){ return x.a === id || x.b === id; })[0];
      return '<div class="dbws ' + cls + (st === 'final' ? (g.win === id ? ' dbwwin' : ' dbwlose') : '') + '">' + (g.win === id ? '<span class="dbwcrown" aria-hidden="true">♛</span>' : '') +
        '<img src="' + helm(id) + '" alt=""><b>' + nm(id) + '</b><i class="mono">' + sd(B, id) + ' SEED · ' + D.recStr(B.rec[id]) + '</i>' +
        (st === 'pre' ? '<span class="dbwroad mono">' + [r1, sf].map(function(x){ return x && x.win === id ? '<s><u>BEAT ' + sh(other(x, id)).toUpperCase() + '</u> <u>' + D.pts(sc(x, id)) + '–' + D.pts(sc(x, other(x, id))) + '</u></s>' : ''; }).join('') + '</span>'
          : '<strong>' + D.pts(s) + '</strong>' + (st === 'live' ? '<span class="dbwroad mono">' + (id === g.a ? togo(g.ya, g.ca) : togo(g.yb, g.cb)).toUpperCase() + '</span>' : '')) + '</div>'; }
    var mid = '<div class="dbwmid"><img src="h/logo.webp" alt="Dubcey">' + (st === 'pre' ? '<em>VS</em>' : '<em class="dbwst' + (st === 'live' ? ' on' : '') + '">' + (st === 'live' ? 'LIVE' : 'FINAL') + '</em>') + '</div>';
    var t = B.TP, ts = state(t);
    return '<div class="dbwlights" aria-hidden="true"></div><div class="dbwghost" aria-hidden="true">' + romanOnly() + '</div>' +
      '<div class="dbwtop"><span class="mono">' + (st === 'final' ? 'THE ' + D.Y + ' CHAMPIONS' : 'THE ' + D.Y + ' CHAMPIONSHIP · WEEK ' + W) + '</span><h2>' + (st === 'final' ? nm(g.win) : 'Dubcey Bowl <u>' + romanOnly() + '</u>') + '</h2>' + (st === 'final' ? '<p class="dbwsub">win ' + esc(D.bowl()) + '</p>' : '') + '</div>' +
      '<div class="dbwgame">' + side(g.a, 'l') + mid + side(g.b, 'r') + '</div>' +
      (st === 'pre' && kick > Date.now() ? '<div class="dbwcd" data-dbwcd="' + kick + '" aria-label="Time to kickoff">' + cd(kick - Date.now()) + '</div>' : '') +
      '<div class="dbwbtns">' + (onHome ? '<a class="btn" href="' + D.href('bowl') + '">' + (st === 'final' ? 'THE WHOLE STORY →' : 'WHO YA GOT? MAKE YOUR PICK →') + '</a>' : '<button type="button" class="btn" data-dbwposter>◩ ' + (st === 'final' ? 'CHAMPIONS' : 'MATCHUP') + ' POSTER</button>') +
        '<a class="btn dbwb2" href="' + (st === 'pre' ? D.href('bracket') : D.href('scores', 'w=' + W + '&m=0')) + '">' + (st === 'pre' ? 'THE BRACKET →' : 'BOX SCORE →') + '</a></div>' +
      (t.a && t.b ? '<a class="dbwthird mono" href="' + D.href('scores', 'w=' + W + '&m=1') + '"><span>THIRD PLACE</span><img src="' + helm(t.a) + '" alt=""><b' + (t.win === t.a ? ' class="w"' : '') + '>' + sh(t.a).toUpperCase() + (t.sa != null ? ' ' + D.pts(t.sa) : '') + '</b><i>' + (ts === 'final' ? 'FINAL' : ts === 'live' ? 'LIVE' : 'VS') + '</i><b' + (t.win === t.b ? ' class="w"' : '') + '>' + (t.sb != null ? D.pts(t.sb) + ' ' : '') + sh(t.b).toUpperCase() + '</b><img class="fl" src="' + helm(t.b) + '" alt=""></a>' : '');
  };
  D.bowlPut = function(el, B, kick, onHome){ var h = D.bowlHero(B, kick, onHome), k = h.replace(/data-dbwcd[\s\S]*?<\/div>/, ''); if(el._h !== k){ el.innerHTML = h; el._h = k; el._cf = 0; } el.hidden = false; if(B.FN.win) D.bowlConfetti(el); return h; };
  function cd(ms){ ms = Math.max(0, ms); var p = function(n){ return (n < 10 ? '0' : '') + n; }; return [[Math.floor(ms / 864e5), 'DAYS'], [Math.floor(ms % 864e5 / 36e5), 'HRS'], [Math.floor(ms % 36e5 / 6e4), 'MIN'], [Math.floor(ms % 6e4 / 1e3), 'SEC']].map(function(x){ return '<span><b>' + p(x[0]) + '</b><i class="mono">' + x[1] + '</i></span>'; }).join('') + '<small class="mono">TO KICKOFF</small>'; }
  setInterval(function(){ [].forEach.call(document.querySelectorAll('[data-dbwcd]'), function(el){ var ms = +el.getAttribute('data-dbwcd') - Date.now(); if(ms <= 0){ el.hidden = true; return; } el.innerHTML = cd(ms); }); }, 1000);

  // gold and red confetti when there's a champion; once per visit, never for people who ask for less motion
  D.bowlConfetti = function(el){
    if(el._cf || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) return; el._cf = 1;
    var c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = el.clientWidth, h = c.height = el.clientHeight, C = ['#E0A72B', '#c8282d', '#F7EFDB', '#9FB4CC'], t0 = Date.now(); c.className = 'dbwcf'; el.appendChild(c);
    var P = Array.from({ length:Math.min(170, w / 6) }, function(_, i){ return { x:Math.random() * w, y:-Math.random() * h * 1.4, v:1.6 + Math.random() * 2.6, s:5 + Math.random() * 7, a:Math.random() * 6, r:.04 + Math.random() * .12, c:C[i % 4] }; });
    (function f(){ var e = Date.now() - t0; if(e > 9000 || !c.isConnected){ c.remove(); return; } x.clearRect(0, 0, w, h); x.globalAlpha = e > 7000 ? (9000 - e) / 2000 : 1; P.forEach(function(p){ p.y += p.v; p.a += p.r; p.x += Math.sin(p.a) * .8; if(p.y > h + 10 && e < 6000) p.y = -10; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); requestAnimationFrame(f); })();
  };

  // ---- group-chat poster (1080×1350): the matchup before the game, the champions after ----
  function img(s){ return new Promise(function(r){ var i = new Image(); i.onload = function(){ r(i); }; i.onerror = function(){ r(null); }; i.src = s; }); }
  function fit(c, t, f, s, max){ do { c.font = f.replace('#', s); s -= 2; } while(c.measureText(t).width > max && s > 12); }
  function sp(c, t, x, y, g){ var w = 0, i; for(i = 0; i < t.length; i++) w += c.measureText(t[i]).width + (i < t.length - 1 ? g : 0); var s = x - w / 2, a = c.textAlign; c.textAlign = 'left'; for(i = 0; i < t.length; i++){ c.fillText(t[i], s, y); s += c.measureText(t[i]).width + g; } c.textAlign = a; }
  function poster(B){
    var g = B.FN, st = state(g), Wd = 1080, Ht = 1350;
    return Promise.all([Promise.all(['400 40px "Alfa Slab One"', '400 40px Shrikhand', '700 40px "Zilla Slab"', '700 20px "Courier Prime"'].map(function(f){ return document.fonts ? document.fonts.load(f).catch(function(){}) : 0; })), img('h/logo.webp'), img(helm(g.a)), img(helm(g.b)), D.bowlKick()]).then(function(L){
      var cv = document.createElement('canvas'), c = cv.getContext('2d'), i, gr; cv.width = Wd; cv.height = Ht;
      gr = c.createLinearGradient(0, 0, 0, Ht); gr.addColorStop(0, '#081425'); gr.addColorStop(.55, '#1b3a63'); gr.addColorStop(1, '#0D1F38'); c.fillStyle = gr; c.fillRect(0, 0, Wd, Ht);
      [[90, -40], [990, -40], [540, -160]].forEach(function(p){ gr = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 760); gr.addColorStop(0, 'rgba(255,244,214,.42)'); gr.addColorStop(.4, 'rgba(255,244,214,.09)'); gr.addColorStop(1, 'rgba(255,244,214,0)'); c.fillStyle = gr; c.fillRect(0, 0, Wd, Ht); });
      c.save(); c.globalAlpha = .07; c.fillStyle = '#F7EFDB'; c.textAlign = 'center'; fit(c, romanOnly(), '400 #px "Alfa Slab One"', 420, 1120); c.fillText(romanOnly(), Wd / 2, 780); c.restore();
      // the field
      c.fillStyle = '#143d2f'; c.beginPath(); c.moveTo(0, 960); c.lineTo(Wd, 960); c.lineTo(Wd, Ht); c.lineTo(0, Ht); c.fill();
      c.save(); c.beginPath(); c.rect(0, 960, Wd, Ht - 960); c.clip(); c.strokeStyle = 'rgba(247,239,219,.2)'; c.lineWidth = 4; for(i = -8; i <= 8; i++){ c.beginPath(); c.moveTo(Wd / 2 + i * 90, 960); c.lineTo(Wd / 2 + i * 230, Ht); c.stroke(); } gr = c.createLinearGradient(0, 960, 0, Ht); gr.addColorStop(0, 'rgba(13,31,56,.7)'); gr.addColorStop(1, 'rgba(8,20,37,.35)'); c.fillStyle = gr; c.fillRect(0, 960, Wd, Ht); c.restore();
      c.fillStyle = '#c8282d'; c.fillRect(0, 0, Wd, 14); c.fillRect(0, Ht - 14, Wd, 14); c.strokeStyle = '#E0A72B'; c.lineWidth = 4; c.strokeRect(34, 44, Wd - 68, Ht - 88);
      c.textAlign = 'center'; if(L[1]) c.drawImage(L[1], Wd / 2 - 68, 76, 136, 136 * L[1].height / L[1].width);
      c.fillStyle = '#F7EFDB'; c.font = '700 25px "Courier Prime"'; sp(c, st === 'final' ? 'THE ' + D.Y + ' CHAMPIONS' : 'THE ' + D.Y + ' CHAMPIONSHIP', Wd / 2, 276, 7);
      var gold = c.createLinearGradient(0, 300, 0, 480); gold.addColorStop(0, '#FBE3A0'); gold.addColorStop(.5, '#E0A72B'); gold.addColorStop(1, '#B47A12');
      var hd = st === 'final' ? D.NAME[g.win] : D.bowl().toUpperCase(); fit(c, hd, '400 #px "Alfa Slab One"', 112, 930); c.fillStyle = '#7d1418'; c.fillText(hd, Wd / 2 + 6, 396); c.fillStyle = gold; c.fillText(hd, Wd / 2, 390);
      c.fillStyle = '#F7EFDB'; var sub = st === 'final' ? 'win ' + D.bowl() : st === 'live' ? 'It’s happening' : 'One game for all of it'; fit(c, sub, '400 #px Shrikhand', 50, 900); c.fillText(sub, Wd / 2, 462);
      [[L[2], g.a, 285, false], [L[3], g.b, 795, true]].forEach(function(p){ var id = p[1], lose = st === 'final' && g.win !== id, w = 440;
        if(p[0]){ var h = w * p[0].height / p[0].width; c.save(); c.globalAlpha = lose ? .45 : 1; c.translate(p[2], 690); if(p[3]) c.scale(-1, 1); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; c.shadowOffsetY = 24; c.drawImage(p[0], -w / 2, -h / 2, w, h); c.restore(); }
        c.fillStyle = lose ? '#9FB4CC' : '#F7EFDB'; fit(c, D.NAME[id], '400 #px "Alfa Slab One"', 44, 430); c.fillText(D.NAME[id], p[2], 926);
        c.fillStyle = '#E0A72B'; c.font = '700 23px "Courier Prime"'; sp(c, sd(B, id) + ' SEED · ' + D.recStr(B.rec[id]), p[2], 1000, 2);
        if(st !== 'pre'){ c.fillStyle = lose ? '#9FB4CC' : '#F7EFDB'; fit(c, D.pts(sc(g, id)), '400 #px "Alfa Slab One"', 96, 420); c.fillText(D.pts(sc(g, id)), p[2], 1110); }
        else { c.fillStyle = '#F7EFDB'; c.font = '700 21px "Courier Prime"'; B.R1.concat(B.SF).filter(function(x){ return x.win === id; }).forEach(function(x, k){ var o = other(x, id); sp(c, 'BEAT ' + (D.SHORT[o] || '').toUpperCase() + ' ' + D.pts(sc(x, id)) + '–' + D.pts(sc(x, o)), p[2], 1046 + k * 36, .5); }); } });
      c.fillStyle = '#c8282d'; c.beginPath(); c.arc(Wd / 2, 690, 50, 0, 7); c.fill(); c.strokeStyle = '#F7EFDB'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#F7EFDB'; c.font = '400 40px "Alfa Slab One"'; c.fillText('VS', Wd / 2, 705);
      c.fillStyle = 'rgba(8,20,37,.8)'; c.fillRect(66, 1150, Wd - 132, 92); c.fillStyle = '#F7EFDB'; c.font = '700 26px "Courier Prime"';
      var l1 = st === 'final' ? 'BY ' + D.pts(Math.round(Math.abs(g.sa - g.sb) * 100) / 100) + ' OVER ' + (D.NAME[other(g, g.win)] || '').toUpperCase() : 'WEEK 17' + (L[4] ? ' · STARTS ' + new Date(L[4]).toLocaleString('en-US', { timeZone:'America/New_York', weekday:'long', hour:'numeric', minute:'2-digit' }).toUpperCase().replace(',', '') + ' ET' : '');
      fit(c, l1, '700 #px "Courier Prime"', 28, 740); sp(c, l1, Wd / 2, 1190, 2);
      c.fillStyle = '#E0A72B'; c.font = '700 21px "Courier Prime"'; var T = B.TP; sp(c, T.a && T.b ? 'THIRD PLACE: ' + (T.win ? (D.NAME[T.win] || '').toUpperCase() : (D.SHORT[T.a] + ' VS ' + D.SHORT[T.b]).toUpperCase()) : '', Wd / 2, 1224, 1.5);
      c.font = '700 22px "Courier Prime"'; sp(c, 'DUBCEY.PARTY/BOWL', Wd / 2, Ht - 62, 6); return cv; });
  }
  function toast(m, bad){ var t = $('toast'); if(!t) return; t.textContent = m; t.className = 'toast mono' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function(){ t.hidden = true; }, 3000); }
  var CARD = null;
  function showPoster(B){
    var m = $('pkm'); if(!m){ m = document.createElement('div'); m.id = 'pkm'; m.className = 'pkm'; document.body.appendChild(m); } m.hidden = false;
    m.innerHTML = '<div class="pkmb"><div class="bar mono"><span>GROUP-CHAT POSTER</span><button type="button" class="pkx" data-dbwx aria-label="Close">✕</button></div><div class="pkmi mono">DRAWING…</div><div class="pkma"></div></div>';
    poster(B).then(function(cv){ var u = cv.toDataURL('image/png'), fn = 'dubcey-bowl-' + romanOnly().toLowerCase() + '.png', im = new Image(); im.src = u; im.alt = D.bowl() + ' poster'; var box = m.querySelector('.pkmi'); box.innerHTML = ''; box.appendChild(im);
      CARD = { fn:fn, b:new Promise(function(r){ cv.toBlob(r, 'image/png'); }) }; var can = false; try{ can = navigator.canShare && navigator.canShare({ files:[new File([new Blob(['x'], { type:'image/png' })], fn, { type:'image/png' })] }); }catch(e){}
      m.querySelector('.pkma').innerHTML = (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write ? '<button type="button" class="btn" data-dbwcopy>COPY IMAGE</button>' : '') + (can ? '<button type="button" class="btn" data-dbwshare>SHARE…</button>' : '') + '<a class="btn ghost2" download="' + fn + '" href="' + u + '">DOWNLOAD</a>'; });
  }

  if(!$('bowl')) return;
  /* ================= the /bowl page ================= */
  var S = { me:{}, B:null, V:null, H:null, W:null, P:null, K:0, pick:'' };
  function votes(){ if(D.LOCAL){ var v = null; try{ v = JSON.parse(localStorage.getItem('dcBowl') || 'null'); }catch(e){} return Promise.resolve(v || { votes:[], me:S.me.franchise || '', closes:0 }); }
    return fetch('/data/bowl', { cache:'no-store', credentials:'same-origin' }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); }
  function who(v){ return v.f === 'media' ? { img:D.PRESS_SM, n:v.n || 'RDPC' } : { img:helm(v.f), n:D.SHORT[v.f] || '' }; }
  function voteHTML(){
    var B = S.B, g = B.FN, V = S.V; if(!V) return '';
    var L = V.votes || [], open = !g.win && g.sa == null && (!V.closes || Date.now() < V.closes), mine = L.filter(function(v){ return v.f === V.me || (V.me === 'media' && v.mine); })[0], can = open && !!V.me, pick = S.pick || (mine && mine.pick) || '', tot = L.length, na = L.filter(function(v){ return v.pick === g.a; }).length;
    var col = function(id){ return '<div class="dbwvc"><div class="dbwvh"><b>' + sh(id) + '</b><span class="mono">' + L.filter(function(v){ return v.pick === id; }).length + '</span></div>' + (L.filter(function(v){ return v.pick === id; }).map(function(v){ var w = who(v); return '<div class="dbwv"><img src="' + esc(w.img) + '" alt=""><div><b>' + esc(w.n) + '</b>' + (v.say ? '<p>“' + esc(v.say) + '”</p>' : '') + '</div></div>'; }).join('') || '<div class="dbwv0 mono">NOBODY YET</div>') + '</div>'; };
    return '<section class="card dbwcard"><div class="bar mono"><span>WHO YA GOT?</span><span>' + (open ? 'CLOSES AT KICKOFF' : 'PICKS ARE IN') + '</span></div>' +
      (can ? '<form class="dbwpick" data-dbwform>' + [g.a, g.b].map(function(id){ return '<button type="button" class="dbwp' + (pick === id ? ' on' : '') + '" data-dbwp="' + id + '" aria-pressed="' + (pick === id) + '"><img src="' + helm(id) + '" alt=""><b>' + nm(id) + '</b></button>'; }).join('') + '<input name="say" maxlength="120" placeholder="Say something (optional)" aria-label="Say something" value="' + esc(mine && mine.say || '') + '"><button class="btn" type="submit"' + (pick ? '' : ' disabled') + '>' + (mine ? 'CHANGE MY PICK' : 'LOCK IT IN') + '</button></form>'
        : open ? '<div class="dbwsign mono"><button type="button" class="btn" data-dbwsign>SIGN IN TO PICK</button></div>' : '') +
      (tot ? '<div class="dbwbar" role="img" aria-label="' + na + ' of ' + tot + ' picked ' + sh(g.a) + '"><span style="width:' + (na / tot * 100) + '%"></span></div>' : '') + '<div class="dbwvs">' + col(g.a) + col(g.b) + '</div></section>';
  }
  function tape(){
    var B = S.B, g = B.FN, W = S.W, H = S.H, ids = [g.a, g.b];
    var sc13 = ids.map(function(id){ return W.map(function(L, i){ var x = L.filter(function(y){ return y.id === id; })[0]; return x ? { w:i + 1, s:x.s, r:x.res, o:x.opp } : null; }).filter(Boolean); });
    var f = function(i, fn){ return fn(sc13[i], ids[i]); }, rows = [];
    var add = function(l, fn, hi){ var v = [f(0, fn), f(1, fn)], n = v.map(function(x){ return x[0]; }); rows.push('<tr><td class="' + (hi && n[0] > n[1] ? 'w' : '') + '">' + v[0][1] + '</td><th class="mono">' + l + '</th><td class="' + (hi && n[1] > n[0] ? 'w' : '') + '">' + v[1][1] + '</td></tr>'); };
    var sum = function(s){ return s.reduce(function(a, x){ return a + x.s; }, 0); }, best = function(s, d){ return s.slice().sort(function(a, b){ return d * (b.s - a.s); })[0]; }, po = function(id){ return B.R1.concat(B.SF).filter(function(x){ return x.win === id; }).reduce(function(a, x){ return a + sc(x, id); }, 0); };
    add('RECORD, WEEKS 1–13', function(s, id){ var r = B.rec[id]; return [r.w + r.t / 2, D.recStr(r)]; }, 1);
    add('POINTS', function(s){ return [sum(s), D.ptsC(sum(s))]; }, 1);
    add('PER WEEK', function(s){ var v = Math.round(sum(s) / s.length * 10) / 10; return [v, v.toFixed(1)]; }, 1);
    add('BEST WEEK', function(s){ var b = best(s, 1); return [b.s, D.pts(b.s) + ' <small class="mono">WK ' + b.w + '</small>']; }, 1);
    add('WORST WEEK', function(s){ var b = best(s, -1); return [b.s, D.pts(b.s) + ' <small class="mono">WK ' + b.w + '</small>']; }, 1);
    add('PLAYOFF POINTS', function(s, id){ return [po(id), D.ptsC(po(id))]; }, 1);
    if(S.P && !g.win){ var p = S.P; add('WEEK 17 PROJECTION', function(s, id){ var v = p.a === id ? p.pa : p.ph; return [v, v.toFixed(1)]; }, 1); }
    if(H) add('TITLES', function(s, id){ var t = (H.champs || []).filter(function(c){ return H.n2id[c[1]] === id; }).map(function(c){ return c[0]; }).sort(); return [t.length, t.length + (t.length ? ' <small class="mono">' + t.join(', ') + '</small>' : '')]; }, 1);
    return '<section class="card dbwcard"><div class="bar mono"><span>TALE OF THE TAPE</span><span>' + esc(D.bowl().toUpperCase()) + '</span></div><table class="dbwtape"><thead><tr><td><img src="' + helm(g.a) + '" alt=""><b>' + sh(g.a) + '</b></td><th></th><td><img class="fl" src="' + helm(g.b) + '" alt=""><b>' + sh(g.b) + '</b></td></tr></thead><tbody>' + rows.join('') + '</tbody></table></section>';
  }
  function road(){
    var B = S.B, g = B.FN, W = S.W, ids = [g.a, g.b], sc13 = ids.map(function(id){ return W.map(function(L, i){ var x = L.filter(function(y){ return y.id === id; })[0]; return x ? { w:i + 1, s:x.s, r:x.res, o:x.opp } : null; }).filter(Boolean); });
    return '<section class="card dbwcard"><div class="bar mono"><span>THE ROAD HERE</span><span>WEEKS 1–16</span></div><div class="dbwroads">' + ids.map(function(id, i){
        var all = sc13[i].concat([B.R1, B.SF].map(function(G, k){ var x = G.filter(function(y){ return y.win === id; })[0]; return x ? { w:B.weeks[k], s:sc(x, id), r:'W', o:other(x, id), po:1 } : null; }).filter(Boolean)), mx = 1000;
        return '<div><h3><img src="' + helm(id) + '" alt="">' + nm(id) + '</h3><div class="dbwbars">' + all.map(function(x){ return '<span class="' + (x.r === 'W' ? 'w' : 'l') + (x.po ? ' po' : '') + '" title="Week ' + x.w + ': ' + D.pts(x.s) + (x.r === 'W' ? ', beat ' : ', lost to ') + sh(x.o) + '"><i style="height:' + Math.round(Math.min(1, x.s / mx) * 100) + '%"></i><b class="mono">' + x.w + '</b></span>'; }).join('') + '</div></div>'; }).join('') + '</div><div class="dbwkey mono"><span class="w">WIN</span><span class="l">LOSS</span><span class="po">PLAYOFFS</span></div></section>';
  }
  function keys(){ var P = S.P, g = S.B.FN; if(!P || g.win) return ''; return '<section class="card dbwcard"><div class="bar mono"><span>PLAYERS TO WATCH</span><span>PROJECTED POINTS</span></div><div class="dbwks">' + [[g.a, P.a === g.a ? P.ksa : P.ksh], [g.b, P.a === g.a ? P.ksh : P.ksa]].map(function(t){ return '<div>' + arr(t[1]).map(function(k){ var i = D.pinfo(k.id); return '<div class="dbwk">' + D.face(k.id, i[1], i[2]) + '<div><b data-card="' + esc(k.id) + '">' + esc(i[0]) + '</b><i class="mono">' + esc(i[1]) + ' · ' + esc(i[2]) + '</i></div><strong>' + k.p.toFixed(1) + '</strong></div>'; }).join('') + '</div>'; }).join('') + '</div></section>'; }
  function series(){
    var H = S.H, g = S.B.FN; if(!H) return ''; var a = g.a, b = g.b, L = [];
    H.games.forEach(function(x){ if(x[0] === +D.Y) return; if((x[2] === a && x[3] === b) || (x[2] === b && x[3] === a)) L.push([x[0], x[1], x[2] === a ? x[4] : x[5], x[2] === a ? x[5] : x[4]]); });
    S.W.forEach(function(W, i){ var x = W.filter(function(y){ return y.id === a && y.opp === b; })[0], y = W.filter(function(z){ return z.id === b; })[0]; if(x && y) L.push([+D.Y, i + 1, x.s, y.s]); });
    if(g.win) L.push([+D.Y, S.B.weeks[2], g.sa, g.sb]);
    L.sort(function(x, y){ return y[0] - x[0] || y[1] - x[1]; }); var w = L.filter(function(x){ return x[2] > x[3]; }).length, l = L.length - w, ld = w === l ? 'TIED ' + w + '–' + l : (w > l ? sh(a) : sh(b)).toUpperCase() + ' LEAD ' + Math.max(w, l) + '–' + Math.min(w, l);
    return '<section class="card dbwcard"><div class="bar mono"><span>EVERY MEETING</span><span>' + ld + '</span></div><div class="dbwser"><table><thead><tr class="mono"><th>YEAR</th><th>WK</th><th>' + sh(a).toUpperCase() + '</th><th>' + sh(b).toUpperCase() + '</th></tr></thead><tbody>' + L.map(function(x){ return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td><td class="' + (x[2] > x[3] ? 'w' : '') + '">' + D.pts(x[2]) + '</td><td class="' + (x[3] > x[2] ? 'w' : '') + '">' + D.pts(x[3]) + '</td></tr>'; }).join('') + '</tbody></table></div><div class="dbwfn mono">SINCE 2003, COUNTING EACH FRANCHISE’S OLD NAMES</div></section>';
  }
  function roll(){
    var H = S.H, g = S.B.FN; if(!H) return ''; var L = H.champs.slice().sort(function(a, b){ return a[0] - b[0]; });
    return '<section class="card dbwcard dbwroll"><div class="bar mono"><span>THE ROLL OF CHAMPIONS</span><span>' + L.length + ' SEASONS</span></div><ol>' + L.map(function(c){ var id = H.n2id[c[1]]; return '<li class="' + (id === g.a || id === g.b ? 'hot' : '') + '"><span>' + D.bowl(c[0]).replace('Dubcey Bowl ', '') + '</span><b>' + esc(c[1]) + '</b><i class="mono">' + c[0] + ((id === g.a || id === g.b) && c[1].replace(/^The /, '') !== String(D.NAME[id]).replace(/^The /, '') ? ' · NOW ' + sh(id).toUpperCase() : '') + '</i></li>'; }).join('') +
      '<li class="next"><span>' + romanOnly() + '</span><b>' + (g.win ? nm(g.win) : '?') + '</b><i class="mono">' + D.Y + '</i></li></ol></section>';
  }
  function draw(){
    var B = S.B; if(!B || !B.FN.a || !B.FN.b){ $('bowl').innerHTML = '<div class="card"><div class="ld mono">THE MATCHUP ISN’T SET YET. <a href="' + D.href('bracket') + '">SEE THE BRACKET →</a></div></div>'; return; }
    if(!$('dbwh')) $('bowl').innerHTML = '<section class="dbwl" id="dbwh"></section><div class="dbwgrid"><div id="dbw1"></div><div id="dbw2"></div></div><div id="dbw3"></div>';
    hero(); $('dbw1').innerHTML = '<div id="dbwv">' + voteHTML() + '</div>' + (S.W ? tape() : ''); $('dbw2').innerHTML = keys() + (S.W ? road() + series() : ''); $('dbw3').innerHTML = roll();
  }
  function hero(){ D.bowlPut($('dbwh'), S.B, S.K, false); }
  function refresh(){ return D.bracket().then(function(B){ var was = S.B && state(S.B.FN); S.B = B; if(was !== state(B.FN)) draw(); else if($('dbwh')) hero(); }); }
  D.shell('bowl').then(function(me){ S.me = me || {}; return Promise.all([D.bracket(), D.bowlKick(), votes()]); }).then(function(r){ S.B = r[0]; S.K = r[1]; S.V = r[2]; draw();
    return Promise.all([D.weeks(D.SEASON.regEnd), fetch('data/history.json').then(function(x){ return x.json(); }).catch(function(){ return null; }), D.previews(17).catch(function(){ return []; })]); }).then(function(r){ S.W = r[0]; S.H = r[1]; var g = S.B && S.B.FN; S.P = g && arr(r[2]).filter(function(p){ return (p.a === g.a && p.h === g.b) || (p.a === g.b && p.h === g.a); })[0] || null; draw(); })
    .catch(function(){ if(!S.B) $('bowl').innerHTML = '<div class="card"><div class="ld mono">COULDN’T LOAD THE DUBCEY BOWL.<br><button type="button" class="btn ghost2 rtry" data-reload>TRY AGAIN</button></div></div>'; });
  setInterval(function(){ if(!document.hidden && S.B) refresh().catch(function(){}); }, 30000);
  document.addEventListener('click', function(e){ var t;
    if(e.target.closest('[data-dbwposter]')) return showPoster(S.B);
    if(e.target.closest('[data-dbwx]') || e.target.id === 'pkm'){ $('pkm').hidden = true; return; }
    if(e.target.closest('[data-dbwsign]')) return D.signIn();
    if(e.target.closest('[data-dbwcopy]')){ navigator.clipboard.write([new ClipboardItem({ 'image/png':CARD.b })]).then(function(){ toast('COPIED — PASTE IT IN THE GROUP CHAT'); }, function(){ toast('COPY DIDN’T WORK — TRY DOWNLOAD', true); }); return; }
    if(e.target.closest('[data-dbwshare]')){ CARD.b.then(function(b){ return navigator.share({ files:[new File([b], CARD.fn, { type:'image/png' })] }); }).catch(function(){}); return; }
    if((t = e.target.closest('[data-dbwp]'))){ S.pick = t.getAttribute('data-dbwp'); var say = document.querySelector('[data-dbwform] input').value; $('dbwv').innerHTML = voteHTML(); document.querySelector('[data-dbwform] input').value = say; } });
  document.addEventListener('submit', function(e){ var f = e.target.closest('[data-dbwform]'); if(!f) return; e.preventDefault(); var mine = (S.V.votes || []).filter(function(v){ return v.f === S.V.me; })[0], pick = S.pick || (mine && mine.pick), b = f.querySelector('[type=submit]'); if(!pick) return; b.disabled = true;
    if(D.LOCAL){ toast('PICKS ONLY SAVE ON THE LIVE SITE', true); b.disabled = false; return; }
    fetch('/data/bowl', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ pick:pick, say:f.querySelector('input').value }) }).then(function(r){ return r.json(); }).then(function(j){ if(!j.ok){ toast(j.error || 'COULDN’T SAVE', true); b.disabled = false; return; } S.V = j; S.pick = ''; $('dbwv').innerHTML = voteHTML(); toast('PICK IS IN'); }).catch(function(){ toast('COULDN’T REACH THE SITE', true); b.disabled = false; }); });
})();
