// 배경 그림. 모두 코드로 그리므로 내려받을 파일이 없고 어떤 화면 크기에도 맞는다.
(function () {
  const TAU = Math.PI * 2;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const many = (n, seed, f) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => f(r, i)); };
  const mod = (a, b) => ((a % b) + b) % b;
  function sky(c, w, h, ...cs) { const g = c.createLinearGradient(0, 0, 0, h); cs.forEach((x, i) => g.addColorStop(i / (cs.length - 1), x)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  function glow(c, x, y, r, rgb, a, sy = 1) {
    c.save(); c.translate(x, y); c.scale(1, sy);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.5, `rgba(${rgb},${a * .4})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
  }
  function ridge(c, w, h, base, amp, seed, color) {
    c.beginPath(); c.moveTo(0, h);
    for (let i = 0; i <= 80; i++) { const x = i / 80; c.lineTo(x * w, h * (base - amp * (Math.sin(x * 5 + seed) * .5 + Math.sin(x * 11 + seed * 2.3) * .28 + Math.sin(x * 27 + seed * 4.1) * .09))); }
    c.lineTo(w, h); c.fillStyle = color; c.fill();
  }
  const STAR = many(190, 7, r => ({ x: r(), y: r() * .85, s: .4 + r() * r() * 1.5, p: r() * TAU, v: .5 + r() * 1.6 }));
  const CLOUD = many(34, 21, r => ({ x: r(), y: r(), s: .16 + r() * .24, v: .002 + r() * .005, a: .1 + r() * .2 }));
  const DUST = many(70, 31, r => ({ x: r(), y: r(), s: .6 + r() * 1.8, v: .004 + r() * .012, p: r() * TAU }));
  const BOKEH = many(26, 44, r => ({ x: r(), y: r() * .8, s: .02 + r() * .05, p: r() * TAU, a: .1 + r() * .22 }));
  const FLAKE = many(150, 53, r => ({ x: r(), y: r(), s: .7 + r() * r() * 3.2, p: r() * TAU }));
  const PINE = many(34, 61, (r, i) => ({ x: i / 33 + (r() - .5) * .03, s: .1 + r() * .17 }));
  const PETAL = many(46, 71, r => ({ x: r(), y: r(), s: .008 + r() * .013, p: r() * TAU, v: .02 + r() * .03 }));
  const GLINT = many(190, 83, r => ({ x: r(), y: r(), p: r() * TAU, v: .5 + r() * 1.5 }));
  const RAY = many(9, 97, r => ({ a: r(), w: .03 + r() * .07, p: r() * TAU }));
  const flame = (c, x, y, s, t, p) => {
    const k = 1 + .07 * Math.sin(t * 7 + p) + .05 * Math.sin(t * 12.7 + p * 2), lean = s * .1 * Math.sin(t * 2.3 + p);
    glow(c, x, y - s * .5, s * 5, '255,164,72', .32 * k);
    for (const [q, col] of [[1, '#ff9a3c'], [.68, '#ffd27a'], [.36, '#fff7dd']]) {
      const H = s * 1.7 * k * q, W = s * .42 * q; c.beginPath(); c.moveTo(x, y);
      c.bezierCurveTo(x - W * 1.7, y - H * .25, x - W * .5 + lean, y - H * .7, x + lean, y - H); c.bezierCurveTo(x + W * .5 + lean, y - H * .7, x + W * 1.7, y - H * .25, x, y); c.fillStyle = col; c.fill();
    }
  };
  const DOVE = many(7, 131, (r, i) => ({ x: r(), y: .12 + r() * .5, s: .045 + r() * .06, v: .012 + r() * .014, p: r() * TAU }));
  const WHEAT = many(230, 141, (r, i) => ({ x: r() * 1.04 - .02, d: Math.sqrt(i / 230), p: r() * TAU, l: .85 + r() * .3 }));
  const TOWN = many(26, 151, (r, i) => ({ x: i / 25 + (r() - .5) * .03, w: .025 + r() * .035, h: .035 + r() * .06, dome: r() > .72, lit: r() > .35, p: r() * TAU }));
  const TILE = many(400, 163, r => ({ a: (r() - .5) * .7, b: (r() - .5) * .7, k: r(), p: r() * TAU }));
  const crossPath = (c, x, y, s) => { const t = s * .12; c.beginPath(); c.rect(x - t / 2, y - s, t, s); c.rect(x - s * .3, y - s * .74, s * .6, t); }; // y: 바닥
  // 한 점에서 퍼지는 빛줄기
  const beams = (c, x, y, L, rgb, al, t, n = 14) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + t * .02 + .1 * Math.sin(i * 5), q = .05 + .045 * Math.abs(Math.sin(i * 2.7)), k = al * (.55 + .45 * Math.sin(t * .4 + i * 1.9)), g = c.createRadialGradient(x, y, 0, x, y, L); g.addColorStop(0, `rgba(${rgb},${k})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - q) * L, y + Math.sin(a - q) * L); c.lineTo(x + Math.cos(a + q) * L, y + Math.sin(a + q) * L); c.fill(); } };
  const dove = (c, x, y, s, f, col) => { // f: 날갯짓 -1..1
    c.save(); c.translate(x, y); c.rotate(-.12 + f * .04); c.fillStyle = col; const wing = (k, a) => { c.globalAlpha = a; c.beginPath(); c.moveTo(s * .2 * k, 0); c.bezierCurveTo(s * .1, -s * .5 * f - s * .12, -s * .15, -s * 1.05 * f - s * .2, -s * .55, -s * 1.15 * f - s * .1); c.bezierCurveTo(-s * .5, -s * .7 * f, -s * .42, -s * .3 * f + s * .06, -s * .28, s * .07); c.fill(); };
    wing(.7, .72); c.globalAlpha = 1; c.beginPath(); c.moveTo(s * .66, -s * .1); c.bezierCurveTo(s * .52, -s * .24, s * .36, -s * .17, s * .24, -s * .09); c.bezierCurveTo(0, -s * .12, -s * .3, -s * .02, -s * .5, s * .03); c.lineTo(-s * .86, -s * .04); c.lineTo(-s * .8, s * .07); c.lineTo(-s * .88, s * .16); c.lineTo(-s * .46, s * .13); c.bezierCurveTo(-s * .1, s * .24, s * .3, s * .17, s * .46, -s * .02); c.fill(); wing(1.1, 1); c.restore();
  };
  const LEAF = many(54, 171, r => ({ x: r(), y: r(), s: .016 + r() * .03, p: r() * TAU, v: .018 + r() * .03, k: Math.floor(r() * 5) }));
  const FLY = many(46, 181, r => ({ x: r(), y: .3 + r() * .65, s: .4 + r() * .9, p: r() * TAU, v: .3 + r() * .7 }));
  const RAIN = many(190, 191, r => ({ x: r() * 1.1, y: r(), l: .04 + r() * .08, v: .9 + r() * .8, a: .1 + r() * .28 }));
  const DROP = many(80, 197, r => ({ x: r(), y: r(), s: .003 + r() * r() * .011, p: r(), v: r() > .78 ? .03 + r() * .06 : 0 }));
  const PUFF = many(9, 211, (r, i) => ({ x: i / 9 + r() * .06, y: .1 + r() * .5, s: .07 + r() * .1, v: .004 + r() * .006, b: many(9, 300 + i, (q, k) => { const x = (k / 8 - .5) * 2.1 + (q() - .5) * .16; return { x, y: -q() * .5 * (1 - Math.abs(x) * .6), r: .34 + q() * .34 }; }) }));
  // 뭉게구름: 아래는 평평하고 위는 몽글몽글하다
  const puff = (c, x, y, s, b, top, low) => { const g = c.createLinearGradient(0, y - s * 1.2, 0, y + s * .4); g.addColorStop(0, top); g.addColorStop(1, low); c.fillStyle = g; c.save(); c.beginPath(); c.rect(x - s * 3, y - s * 3, s * 6, s * 3.22); c.clip(); c.beginPath(); for (const q of b) { const k = q.r * (1.25 - Math.abs(q.x) * .35); c.moveTo(x + q.x * s + k * s, y + q.y * s); c.arc(x + q.x * s, y + q.y * s, k * s, 0, TAU); } c.fill(); c.restore(); };
  const maple = (c, s, col) => { c.fillStyle = col; c.beginPath(); const T = [[-90, 1], [-62, .5], [-38, .92], [-14, .48], [14, .74], [44, .3], [90, .36], [136, .3], [166, .74], [194, .48], [218, .92], [242, .5]]; T.forEach(([a, k], i) => { const q = a * Math.PI / 180, z = i % 2 ? k * 1.05 : k; c.lineTo(Math.cos(q) * s * z, Math.sin(q) * s * z); }); c.closePath(); c.fill(); c.strokeStyle = col; c.lineWidth = s * .07; c.beginPath(); c.moveTo(0, s * .2); c.lineTo(0, s * .95); c.stroke(); };
  const butterfly = (c, x, y, s, f, col, a) => { c.save(); c.translate(x, y); c.rotate(a); for (const m of [1, -1]) { c.save(); c.scale(m * (.25 + .75 * Math.abs(f)), 1); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .3, -s * 1.1, s * 1.3, -s * 1.1, s, -s * .2); c.bezierCurveTo(s * .9, s * .1, s * .3, s * .1, 0, 0); c.fill(); c.globalAlpha = .8; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .5, 0, s * 1, s * .4, s * .6, s * .8); c.bezierCurveTo(s * .3, s * .9, s * .1, s * .4, 0, 0); c.fill(); c.restore(); } c.fillStyle = '#4a3a3a'; c.fillRect(-s * .05, -s * .4, s * .1, s * .9); c.restore(); };
  // 멀리 나는 새 떼
  const flock = (c, w, h, t, y, n, col, v) => { c.strokeStyle = col; c.lineWidth = Math.max(1, h * .003); c.lineCap = 'round'; const X = (mod(t * v, 1.5) - .2) * w; for (let i = 0; i < n; i++) { const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1), s = h * .013, x = X - Math.abs(k) * h * .045, q = h * (y + k * .017 + .008 * Math.sin(t * .7 + i)), f = Math.sin(t * 4.2 + i * 1.3) * s * .7; c.beginPath(); c.moveTo(x - s, q - f); c.quadraticCurveTo(x - s * .4, q - f * .2 - s * .25, x, q); c.quadraticCurveTo(x + s * .4, q - f * .2 - s * .25, x + s, q - f); c.stroke(); } c.lineCap = 'butt'; };
  // 위 모서리에서 드리운 포도 덩굴
  const vine = (c, h, t, p) => {
    c.strokeStyle = '#2a0b1c'; c.lineWidth = h * .008; c.beginPath(); c.moveTo(-h * .02, h * .1); c.bezierCurveTo(h * .15, h * .02, h * .28, h * .12, h * .52, h * .035); c.stroke();
    const leaf = (x, y, s, a, col) => { c.save(); c.translate(x, y); c.rotate(a + .06 * Math.sin(t * .9 + x)); c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40 * TAU, r = s * (.72 + .2 * Math.cos(q * 5) + .1 * Math.cos(q)); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.fill(); c.strokeStyle = '#ffffff14'; c.lineWidth = h * .002; for (const q of [-.9, 0, .9]) { c.beginPath(); c.moveTo(-s * .6, 0); c.lineTo(Math.cos(q) * s * .75, Math.sin(q) * s * .7); c.stroke(); } c.restore(); };
    const bunch = (x, y, s, k) => { c.save(); c.translate(x, y); c.rotate(.05 * Math.sin(t * .7 + k)); c.strokeStyle = '#2a0b1c'; c.lineWidth = h * .004; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s * 1.6); c.stroke(); [3, 4, 3, 2, 1].forEach((n, row) => { for (let i = 0; i < n; i++) { const gx = (i - (n - 1) / 2) * s * 1.05, gy = s * (1.7 + row * .95), g = c.createRadialGradient(gx - s * .2, gy - s * .22, s * .05, gx, gy, s * .6); g.addColorStop(0, `rgba(226,140,190,${.85 + .15 * Math.sin(t * .8 + i + row * 2 + k)})`); g.addColorStop(.35, '#8c2f66'); g.addColorStop(1, '#3d1035'); c.fillStyle = g; c.beginPath(); c.arc(gx, gy, s * .58, 0, TAU); c.fill(); } }); c.restore(); };
    bunch(h * .13, h * .06, h * .032, p); bunch(h * .36, h * .08, h * .026, p + 1.4); leaf(h * .06, h * .07, h * .07, .5, '#4d5a2c'); leaf(h * .23, h * .06, h * .062, 1.4, '#3c4a26'); leaf(h * .3, h * .055, h * .045, .2, '#5b6a34'); leaf(h * .47, h * .05, h * .045, .8, '#46542a');
  };
  const frond = (c, L, bend, col, n = 26) => { // 종려나무 잎 한 줄기 (원점에서 오른쪽으로)
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = L * .009; const at = u => [L * u, bend * L * u * u]; c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 12; i++) c.lineTo(...at(i / 12)); c.stroke();
    for (let i = 2; i <= n; i++) { const u = i / n, [x, y] = at(u), a = Math.atan(2 * bend * u), l = L * .34 * Math.sin(Math.PI * Math.min(.96, u * .82 + .14)); for (const q of [-1, 1]) { const b = a + q * (.95 - u * .45), ex = x + Math.cos(b) * l, ey = y + Math.sin(b) * l + l * .12, m = L * .013; c.beginPath(); c.moveTo(x - Math.sin(b) * m, y + Math.cos(b) * m); c.quadraticCurveTo((x + ex) / 2 - Math.sin(b) * m * 1.6, (y + ey) / 2 + Math.cos(b) * m * 1.6, ex, ey); c.quadraticCurveTo((x + ex) / 2 + Math.sin(b) * m * 1.6, (y + ey) / 2 - Math.cos(b) * m * 1.6, x + Math.sin(b) * m, y - Math.cos(b) * m); c.fill(); } }
  };
  const GLASS = ['#1d3f8f', '#7a1f4d', '#c23a4b', '#e08a2e', '#1f6f78', '#4b2a83', '#2f63b5', '#e3b341'];
  const P = {
    cross: { name: '십자가 언덕', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#2a2a5e', '#7b4a7d', '#e07f6c', '#ffd08a'); const x = w * .5, y = h * .74; c.globalCompositeOperation = 'lighter'; beams(c, x, y - h * .16, Math.hypot(w, h) * .8, '255,214,150', .26, t); c.globalCompositeOperation = 'source-over'; glow(c, x, y - h * .14, h * (.5 + .02 * Math.sin(t * .6)), '255,238,196', .85);
      for (const q of CLOUD.slice(0, 20)) glow(c, (mod(q.x + t * q.v * 1.4, 1.5) - .25) * w, h * (.08 + q.y * .5), w * q.s, '255,205,190', q.a * .8, .16);
      ridge(c, w, h, .84, .05, 2, '#5b3557'); c.fillStyle = '#1b1230'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .93); c.quadraticCurveTo(w * .3, h * .9, w * .5, h * .77); c.quadraticCurveTo(w * .7, h * .9, w, h * .92); c.lineTo(w, h); c.fill();
      for (const [q, s] of [[-.2, .15], [0, .24], [.2, .15]]) { crossPath(c, x + q * h, h * (q ? .845 : .79), h * s); c.fill(); }
    } },
    resur: { name: '부활의 아침', move: 1, dim: 45, draw(c, w, h, t) {
      c.fillStyle = '#0d0a12'; c.fillRect(0, 0, w, h); const x = w * .5, y = h * .52, R = h * .33, b = 1 + .05 * Math.sin(t * .5);
      for (const q of CLOUD) glow(c, q.x * w, q.y * h, w * q.s * .6, '96,74,84', q.a * .7, .6);
      c.save(); c.beginPath(); c.moveTo(x - R, y + R * .95); c.bezierCurveTo(x - R * 1.15, y - R * .5, x - R * .55, y - R * 1.05, x, y - R); c.bezierCurveTo(x + R * .6, y - R * 1.05, x + R * 1.12, y - R * .4, x + R, y + R * .95); c.closePath(); c.clip(); const g = c.createLinearGradient(0, y - R, 0, y + R); g.addColorStop(0, '#ffdf9e'); g.addColorStop(.6, '#fff6dc'); g.addColorStop(1, '#ffc97e'); c.fillStyle = g; c.fillRect(x - R * 1.3, y - R * 1.2, R * 2.6, R * 2.4); glow(c, x, y, R * 1.1, '255,250,225', .45); ridge(c, w, h, .84, .04, 3, '#d99b63'); c.restore();
      c.globalCompositeOperation = 'lighter'; glow(c, x, y, h * .95 * b, '255,206,130', .5); beams(c, x, y, Math.hypot(w, h) * .75, '255,222,160', .3 * b, t, 16); for (const d of DUST) { const a = d.p, k = mod(d.y + t * d.v * 1.5, 1); c.fillStyle = `rgba(255,236,190,${.5 * (1 - k)})`; c.beginPath(); c.arc(x + Math.cos(a) * k * w * .55, y + Math.sin(a) * k * h * .6, d.s * h / 520, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#0a070d'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .87); c.quadraticCurveTo(w * .3, h * .82, x, h * .835); c.quadraticCurveTo(w * .7, h * .82, w, h * .88); c.lineTo(w, h); c.fill();
      const sx = x + R * 1.72, sy = h * .6, sr = R * .82, k = c.createRadialGradient(sx - sr * .55, sy - sr * .2, sr * .1, sx, sy, sr); k.addColorStop(0, '#a07a5c'); k.addColorStop(.45, '#54403c'); k.addColorStop(1, '#1b141a'); c.fillStyle = k; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
    } },
    chapel: { name: '예배당 창문', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#1a1420', '#2a1e28', '#120d15'); const n = 3, W = Math.min(w * .15, h * .22), H = h * .5, y = h * .1, arch = (x, o = 0) => { c.beginPath(); c.moveTo(x - W / 2 - o, y + H + o); c.lineTo(x - W / 2 - o, y + W * .75); c.quadraticCurveTo(x - W / 2 - o, y + W * .2, x, y - W * .1 - o * 1.4); c.quadraticCurveTo(x + W / 2 + o, y + W * .2, x + W / 2 + o, y + W * .75); c.lineTo(x + W / 2 + o, y + H + o); c.closePath(); };
      for (let i = 0; i < n; i++) { const x = w * (.5 + (i - 1) * .3), lit = .82 + .18 * Math.sin(t * .35 + i * 1.4); arch(x, h * .018); c.fillStyle = '#0b080d'; c.fill(); c.save(); arch(x); c.clip(); const g = c.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, '#fff3cf'); g.addColorStop(.55, '#f7c98a'); g.addColorStop(1, '#c97a55'); c.globalAlpha = lit; c.fillStyle = g; c.fillRect(x - W, y - W, W * 2, H + W * 2);
        for (let r = 0; r < 9; r++) for (let k = 0; k < 3; k++) { c.globalAlpha = .3 + .25 * Math.sin(t * .5 + r * 1.3 + k * 2.2 + i); c.fillStyle = GLASS[(r * 2 + k * 3 + i) % 8]; const cw = W / 3, ch = H / 8; c.fillRect(x - W / 2 + k * cw, y + (r - .6) * ch, cw, ch); } c.globalAlpha = 1; c.strokeStyle = '#1a1218'; c.lineWidth = h * .006; for (let r = 0; r < 10; r++) { c.beginPath(); c.moveTo(x - W, y + (r - .6) * H / 8); c.lineTo(x + W, y + (r - .6) * H / 8); c.stroke(); } for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x + k * W / 6, y - W); c.lineTo(x + k * W / 6, y + H); c.stroke(); } c.restore();
        c.globalCompositeOperation = 'lighter'; const q = c.createLinearGradient(0, y + H * .2, 0, h * 1.05), s = h * (.2 + .02 * Math.sin(t * .2)); q.addColorStop(0, `rgba(255,218,160,${.24 * lit})`); q.addColorStop(1, 'rgba(255,200,140,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x - W / 2, y + H * .15); c.lineTo(x + W / 2, y + H * .15); c.lineTo(x + W * .95 + s, h * 1.05); c.lineTo(x - W * .75 + s, h * 1.05); c.fill(); c.globalCompositeOperation = 'source-over'; }
      for (const d of DUST) { c.fillStyle = `rgba(255,232,190,${.22 + .2 * Math.sin(t * .8 + d.p)})`; c.beginPath(); c.arc(mod(d.x + .015 * Math.sin(t * .25 + d.p) + t * .002, 1) * w, mod(d.y - t * d.v * .5, 1) * h, d.s * h / 560, 0, TAU); c.fill(); }
    } },
    glasscross: { name: '빛나는 유리 십자가', move: 1, dim: 30, draw(c, w, h, t) {
      c.fillStyle = '#080614'; c.fillRect(0, 0, w, h); const s = h / 11, nx = Math.ceil(w / s) + 2, ny = 13, x0 = w / 2 - Math.round(nx / 2) * s - s / 2, y0 = -s * .5, at = (i, j) => { const q = TILE[(i * 17 + j * 31) % 400]; return [x0 + (i + q.a * .55) * s, y0 + (j + q.b * .55) * s]; }, mid = Math.round(nx / 2);
      c.lineWidth = Math.max(1, h * .0045); c.strokeStyle = '#080614'; c.lineJoin = 'round';
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = TILE[(i * 23 + j * 7) % 400], on = (i === mid && j > 0 && j < 11) || (j === 4 && Math.abs(i - mid) < 3), A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1);
        for (const [k, tri] of [[0, [A, B, C]], [1, [A, C, D]]]) { c.beginPath(); tri.forEach((p, z) => z ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = on ? ['#ffe9ad', '#ffd36b', '#fff6da'][(i + j + k) % 3] : ['#1b2f7a', '#2a1c66', '#14506b', '#4a1c5c', '#233f97', '#5a1f45'][Math.floor(q.k * 5.99 + k) % 6]; c.globalAlpha = on ? .86 + .14 * Math.sin(t * .8 + q.p + k) : .5 + .4 * Math.sin(t * .5 + q.p + k * 1.7) * Math.sin(t * .19 + i * .5 + j); c.fill(); c.globalAlpha = 1; c.stroke(); } }
      c.globalCompositeOperation = 'lighter'; const y = y0 + 4.5 * s; glow(c, w / 2, y, h * (.55 + .03 * Math.sin(t * .6)), '255,206,120', .4); beams(c, w / 2, y, Math.hypot(w, h) * .6, '255,220,150', .12, t, 12); c.globalCompositeOperation = 'source-over';
    } },
    dove: { name: '비둘기와 빛', move: 1, dim: 35, draw(c, w, h, t) {
      sky(c, w, h, '#4f86b8', '#8fb9d6', '#f2dcc0'); const x = w * .72, y = h * .06; glow(c, x, y, h * .9, '255,248,222', .85); c.globalCompositeOperation = 'lighter'; beams(c, x, y, Math.hypot(w, h), '255,246,214', .15, t, 18); c.globalCompositeOperation = 'source-over';
      for (const q of CLOUD) glow(c, (mod(q.x + t * q.v, 1.5) - .25) * w, h * (.45 + q.y * .6), w * q.s, '255,255,255', q.a * 1.5, .22);
      for (const d of DOVE) { const glide = Math.max(0, Math.sin(t * .35 + d.p)), f = glide > .55 ? .55 + .05 * Math.sin(t * 2) : Math.sin(t * 5.2 + d.p); dove(c, (mod(d.x + t * d.v, 1.3) - .15) * w, (d.y + .035 * Math.sin(t * .5 + d.p)) * h, d.s * h * 1.7, f, '#fffdf6'); }
    } },
    star: { name: '베들레헴의 별', move: 1, dim: 10, draw(c, w, h, t) {
      sky(c, w, h, '#050a24', '#12235a', '#3a4684', '#9a7a86'); const u = h / 700; for (const s of STAR) { c.globalAlpha = .4 + .45 * Math.sin(t * s.v + s.p); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * w, s.y * h * .85, s.s * u * 1.3, 0, TAU); c.fill(); } c.globalAlpha = 1;
      const x = w * .7, y = h * .2, p = 1 + .1 * Math.sin(t * 1.3) + .05 * Math.sin(t * 3.1); c.globalCompositeOperation = 'lighter'; glow(c, x, y, h * .42 * p, '190,210,255', .55); glow(c, x, y, h * .1 * p, '255,255,255', 1);
      const g = c.createLinearGradient(0, y, 0, h * .84); g.addColorStop(0, `rgba(225,232,255,${.5 * p})`); g.addColorStop(1, 'rgba(225,232,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - h * .004, y); c.lineTo(x + h * .004, y); c.lineTo(x + h * .06, h * .84); c.lineTo(x - h * .06, h * .84); c.fill(); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#fff'; for (const [a, l] of [[0, .13], [Math.PI / 2, .09], [Math.PI / 4, .045], [-Math.PI / 4, .045]]) { c.save(); c.translate(x, y); c.rotate(a); const L = l * h * p, q = h * .006; c.beginPath(); c.moveTo(0, -L); c.quadraticCurveTo(q, -q, q * 1.6, 0); c.quadraticCurveTo(q, q, 0, L); c.quadraticCurveTo(-q, q, -q * 1.6, 0); c.quadraticCurveTo(-q, -q, 0, -L); c.fill(); c.restore(); }
      ridge(c, w, h, .82, .06, 2, '#3b3863'); ridge(c, w, h, .9, .05, 5, '#23224a'); const b = h * .93;
      for (const q of TOWN) { const X = q.x * w, W = q.w * w, H = q.h * h; c.fillStyle = '#0d1030'; c.fillRect(X - W / 2, b - H, W, H + h * .1); if (q.dome) { c.beginPath(); c.arc(X, b - H, W * .36, Math.PI, 0); c.fill(); } if (q.lit) { const a = .75 + .2 * Math.sin(t * 2.3 + q.p) * Math.sin(t * .9 + q.p); glow(c, X, b - H * .5, h * .03, '255,190,100', a * .6); c.fillStyle = `rgba(255,206,128,${a})`; c.fillRect(X - h * .005, b - H * .5 - h * .008, h * .01, h * .016); } } c.fillStyle = '#080a20'; c.fillRect(0, b + h * .012, w, h);
    } },
    wheat: { name: '황금 밀밭', move: 1, dim: 25, draw(c, w, h, t) {
      sky(c, w, h, '#5b5a94', '#d98a78', '#ffcf86', '#f2b25c'); glow(c, w * .3, h * .5, h * .7, '255,240,190', .9); for (const q of CLOUD.slice(0, 16)) glow(c, (mod(q.x + t * q.v, 1.5) - .25) * w, h * (.08 + q.y * .32), w * q.s, '255,220,200', q.a, .16); ridge(c, w, h, .6, .05, 4, '#a96a58');
      const g = c.createLinearGradient(0, h * .58, 0, h); g.addColorStop(0, '#d99a48'); g.addColorStop(1, '#6d3f1c'); c.fillStyle = g; c.fillRect(0, h * .62, w, h * .4); c.lineCap = 'round';
      for (const q of WHEAT) { const y = h * (.66 + q.d * .42), L = h * (.07 + q.d * .27) * q.l, x = q.x * w, b = L * (.12 + .2 * Math.sin(t * .9 - q.x * 7 + q.d * 2) + .05 * Math.sin(t * 2.3 + q.p)), m = q.d, col = `rgb(${Math.round(236 - m * 80)},${Math.round(176 - m * 78)},${Math.round(88 - m * 52)})`; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = L * .018; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + b * .2, y - L * .6, x + b, y - L); c.stroke(); const a = Math.atan2(-L * .4, b * .8);
        for (let k = 0; k < 6; k++) { const px = x + b - Math.cos(a) * k * L * .045, py = y - L - Math.sin(a) * k * L * .045; for (const z of [-1, 1]) { c.beginPath(); c.ellipse(px + Math.cos(a + z * 1.57) * L * .02, py + Math.sin(a + z * 1.57) * L * .02, L * .036, L * .014, a + z * .45, 0, TAU); c.fill(); } } c.lineWidth = L * .006; for (const z of [-.25, 0, .25]) { c.beginPath(); c.moveTo(x + b, y - L); c.lineTo(x + b + Math.cos(a + z) * L * .16, y - L + Math.sin(a + z) * L * .16); c.stroke(); } }
      c.lineCap = 'butt';
    } },
    palm: { name: '종려나무 잎', move: 1, dim: 25, draw(c, w, h, t) {
      sky(c, w, h, '#0f4a45', '#1f7560', '#0c3a38'); c.globalCompositeOperation = 'lighter'; glow(c, w * .55, h * .1, h * .95, '255,240,180', .5); beams(c, w * .55, -h * .15, Math.hypot(w, h) * 1.1, '255,240,190', .13, t, 20); for (const b of BOKEH) glow(c, b.x * w, b.y * h * 1.2, b.s * h * 1.5, '220,255,190', b.a * (.5 + .3 * Math.sin(t * .6 + b.p))); c.globalCompositeOperation = 'source-over';
      const set = [[0, 1.02, -.62, .8, '#0a2f2b', 0], [0, .72, -.12, .62, '#124b3c', 1], [1, 1.02, -.62, .8, '#0a2f2b', 2], [1, .7, -.1, .62, '#124b3c', 3], [0, -.04, .55, .62, '#0c3831', 4], [1, -.04, .55, .62, '#0c3831', 5], [0, 1.04, -1.05, .58, '#1b6a4c', 6], [1, 1.04, -1.05, .58, '#1b6a4c', 7]];
      for (const [side, y, a, L, col, p] of set) { c.save(); if (side) { c.translate(w, 0); c.scale(-1, 1); } c.translate(-h * .03, y * h); c.rotate(a + .035 * Math.sin(t * .6 + p * 1.3) + .015 * Math.sin(t * 1.5 + p)); frond(c, L * h * 1.05, .25 + .03 * Math.sin(t * .8 + p), col); c.restore(); }
    } },
    galilee: { name: '갈릴리 밤바다', move: 1, dim: 10, draw(c, w, h, t) {
      const y0 = h * .62, mx = w * .3; sky(c, w, y0, '#07112e', '#1a3263', '#4d6a99'); for (const s of STAR) if (s.y < .55) { c.fillStyle = `rgba(255,255,255,${.35 + .35 * Math.sin(t * s.v + s.p)})`; c.beginPath(); c.arc(s.x * w, s.y * h, s.s * h / 640, 0, TAU); c.fill(); } glow(c, mx, h * .2, h * .5, '225,232,255', .5); c.fillStyle = '#f6f3e4'; c.beginPath(); c.arc(mx, h * .2, h * .055, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.rect(0, 0, w, y0); c.clip(); ridge(c, w, h, .62, .08, 2, '#1c2c55'); c.restore(); const g = c.createLinearGradient(0, y0, 0, h); g.addColorStop(0, '#3a568a'); g.addColorStop(.4, '#1a2f5c'); g.addColorStop(1, '#081128'); c.fillStyle = g; c.fillRect(0, y0, w, h - y0);
      for (const q of GLINT) { const d = q.y * q.y, near = q.p < 4.2, x = near ? mx + (q.x - .5) * w * (.07 + d * .4) : q.x * w, W = h * (.016 + d * .13), y = y0 + d * (h - y0); c.fillStyle = `rgba(${near ? '240,240,225' : '130,160,215'},${(near ? .55 : .2) * (.5 + .5 * Math.sin(t * q.v + q.p))})`; c.beginPath(); c.ellipse(x + Math.sin(t * .5 + q.p) * W * .3, y, W, h * (.0014 + d * .004), 0, 0, TAU); c.fill(); }
      const bx = w * (.7 + .02 * Math.sin(t * .1)), by = h * .72 + h * .006 * Math.sin(t * 1.1), s = h * .15; glow(c, bx - s * .55, by - s * .22, s * 1.5, '255,186,96', .5 + .08 * Math.sin(t * 5)); c.save(); c.translate(bx, by); c.rotate(.03 * Math.sin(t * .9)); c.fillStyle = '#0a0d1e'; c.beginPath(); c.moveTo(-s, -s * .16); c.quadraticCurveTo(-s * .7, s * .2, 0, s * .2); c.quadraticCurveTo(s * .75, s * .2, s * 1.05, -s * .2); c.quadraticCurveTo(0, s * .02, -s, -s * .16); c.fill(); c.fillRect(-s * .02, -s * 1.35, s * .045, s * 1.4); c.fillStyle = '#c9c3b2'; c.beginPath(); c.moveTo(s * .05, -s * 1.3); c.quadraticCurveTo(s * (.72 + .05 * Math.sin(t * .8)), -s * .72, s * .7, -s * .2); c.lineTo(s * .05, -s * .16); c.fill(); c.fillStyle = '#ffd489'; c.beginPath(); c.arc(-s * .55, -s * .24, s * .045, 0, TAU); c.fill(); c.restore();
      c.save(); c.globalAlpha = .4; c.fillStyle = '#050a1a'; c.beginPath(); c.ellipse(bx, by + s * .24, s * .95, s * .07, 0, 0, TAU); c.fill(); c.restore();
    } },
    stars: { name: '별이 빛나는 밤', move: 1, dim: 10, draw(c, w, h, t) {
      sky(c, w, h, '#060a22', '#13204d', '#35356f', '#8a5f86'); const u = h / 700;
      for (let i = 0; i < 9; i++) glow(c, w * (.1 + i * .1), h * (.75 - i * .075), h * .24, '150,160,230', .09);
      for (const s of STAR) { c.globalAlpha = .45 + .5 * Math.sin(t * s.v + s.p); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * w, s.y * h, s.s * u * 1.5, 0, TAU); c.fill(); if (s.s > 1.4) glow(c, s.x * w, s.y * h, 11 * u, '190,205,255', .5); }
      c.globalAlpha = 1; const m = mod(t, 9) / 1.1;
      if (m < 1) { const x = w * (.25 + .4 * m), y = h * (.12 + .2 * m), g = c.createLinearGradient(x, y, x - w * .12, y - h * .1); g.addColorStop(0, `rgba(255,255,255,${.9 * Math.sin(m * Math.PI)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * .12, y - h * .1); c.stroke(); }
      ridge(c, w, h, .86, .09, 1, '#1a1c44'); ridge(c, w, h, .95, .07, 4, '#0b0d26');
    } },
    dawn: { name: '새벽 구름', move: 1, dim: 30, draw(c, w, h, t) {
      sky(c, w, h, '#39457c', '#8f6a94', '#dd8d8b', '#f8c493'); glow(c, w * .5, h * .86, h * .75, '255,232,180', .75);
      for (const q of CLOUD) { const x = (mod(q.x + t * q.v, 1.5) - .25) * w, y = h * (.3 + q.y * .75); glow(c, x, y, w * q.s, q.y > .5 ? '255,226,205' : '214,170,196', q.a, .24); glow(c, x + w * .05, y - h * .02, w * q.s * .5, '255,240,226', q.a, .3); }
    } },
    rays: { name: '빛내림', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#2f7288', '#174a60', '#0a2535'); glow(c, w * .2, -h * .1, h * 1.1, '255,244,205', .55); c.globalCompositeOperation = 'lighter';
      for (const r of RAY) { const a = .15 + r.a * 1.15 + .03 * Math.sin(t * .2 + r.p), L = Math.hypot(w, h) * 1.2, x = w * .18, y = -h * .12, g = c.createRadialGradient(x, y, 0, x, y, L * .85), al = .13 + .09 * Math.sin(t * .45 + r.p); g.addColorStop(0, `rgba(255,243,205,${al})`); g.addColorStop(1, 'rgba(255,243,205,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - r.w) * L, y + Math.sin(a - r.w) * L); c.lineTo(x + Math.cos(a + r.w) * L, y + Math.sin(a + r.w) * L); c.fill(); }
      for (const d of DUST) { c.fillStyle = `rgba(255,248,220,${.25 + .22 * Math.sin(t + d.p)})`; c.beginPath(); c.arc(mod(d.x + .02 * Math.sin(t * .2 + d.p), 1) * w, mod(d.y - t * d.v, 1) * h, d.s * h / 600, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over';
    } },
    candle: { name: '촛불', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#170a10', '#321317', '#54221a');
      for (const b of BOKEH) { const x = b.x * w, y = b.y * h, r = b.s * h; c.fillStyle = `rgba(255,170,90,${b.a * (.75 + .25 * Math.sin(t * .7 + b.p))})`; c.beginPath(); c.arc(x, y + 5 * Math.sin(t * .25 + b.p), r, 0, TAU); c.fill(); }
      const n = Math.max(5, Math.round(w / h * 7)); for (let i = 0; i < n; i++) { const x = w * (i + .5) / n, H = h * (.11 + .055 * Math.sin(i * 2.4 + 1)), W = h * .034, g = c.createLinearGradient(0, h - H, 0, h); g.addColorStop(0, '#ffe3b5'); g.addColorStop(.35, '#d99a68'); g.addColorStop(1, '#6b3324'); c.fillStyle = g; c.fillRect(x - W / 2, h - H, W, H); flame(c, x, h - H - h * .004, h * .034, t, i * 1.9); }
    } },
    snow: { name: '눈 내리는 밤', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#0c1a36', '#27436f', '#6f8db3'); glow(c, w * .78, h * .2, h * .35, '225,235,255', .4); c.fillStyle = '#f2f5ff'; c.beginPath(); c.arc(w * .78, h * .2, h * .05, 0, TAU); c.fill();
      ridge(c, w, h, .82, .1, 2, '#48658f');
      for (const p of PINE) { const x = p.x * w, H = p.s * h, y = h * .95; c.fillStyle = '#152a49'; for (let k = 0; k < 4; k++) { const top = y - H * (1 - k * .2), b = top + H * .4, q = H * (.09 + k * .055); c.beginPath(); c.moveTo(x, top); c.lineTo(x - q, b); c.lineTo(x + q, b); c.fill(); } }
      ridge(c, w, h, .94, .03, 5, '#dfe8f6');
      for (const f of FLAKE) { c.fillStyle = `rgba(255,255,255,${.45 + f.s * .13})`; c.beginPath(); c.arc(mod(f.x + .025 * Math.sin(t * .5 + f.p) + t * .004, 1) * w, mod(f.y + t * (.012 + f.s * .012), 1.04) * h, f.s * h / 620, 0, TAU); c.fill(); }
    } },
    spring: { name: '봄 동산', move: 1, dim: 30, draw(c, w, h, t) {
      sky(c, w, h, '#7fb6dc', '#c3dcec', '#fbe3e2'); glow(c, w * .78, h * .16, h * .6, '255,246,214', .8); for (const q of CLOUD.slice(0, 16)) glow(c, (mod(q.x + t * q.v, 1.5) - .25) * w, h * (.08 + q.y * .32), w * q.s * .8, '255,255,255', q.a * 1.6, .25); ridge(c, w, h, .64, .06, 1, '#b9d69a'); ridge(c, w, h, .74, .06, 4, '#93c37d'); ridge(c, w, h, .84, .04, 2, '#6eab62');
      const COL = ['#ff6f91', '#ffb84d', '#fff4f6', '#ff9bb3', '#c98be0', '#ffdf5e']; c.lineCap = 'round'; const list = WHEAT.filter((q, i) => i % 2 === 0);
      for (const q of list) { const y = h * (.83 + q.d * .24), L = h * (.05 + q.d * .13) * q.l, b = L * (.05 + .16 * Math.sin(t * .9 - q.x * 7 + q.p * .3)), x = q.x * w, s = L * .2; c.strokeStyle = '#3f7d45'; c.lineWidth = L * .045; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - L * .5, x + b, y - L); c.stroke(); c.fillStyle = '#4c9152'; for (const m of [1, -1]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + m * L * .28, y - L * .3, x + m * L * .2 + b * .5, y - L * .66); c.quadraticCurveTo(x + m * L * .06, y - L * .3, x, y); c.fill(); }
        c.save(); c.translate(x + b, y - L); c.rotate(b / L); c.fillStyle = COL[Math.floor(q.p / TAU * 5.99)]; c.beginPath(); c.moveTo(-s * .75, -s * .9); c.quadraticCurveTo(-s, s * .5, 0, s * .6); c.quadraticCurveTo(s, s * .5, s * .75, -s * .9); c.lineTo(s * .36, -s * .4); c.lineTo(0, -s * 1.05); c.lineTo(-s * .36, -s * .4); c.closePath(); c.fill(); c.fillStyle = '#0000001c'; c.beginPath(); c.moveTo(0, -s * 1.05); c.quadraticCurveTo(s * .5, 0, 0, s * .6); c.quadraticCurveTo(-s * .5, 0, 0, -s * 1.05); c.fill(); c.restore(); } c.lineCap = 'butt';
      for (let i = 0; i < 6; i++) { const p = i * 2.3, x = mod(i * .19 + t * .012 * (i % 2 ? 1 : -1) + .04 * Math.sin(t * .5 + p), 1.1) - .05, y = .62 + .13 * Math.sin(t * .35 + p) + .02 * Math.sin(t * 1.7 + p); butterfly(c, x * w, y * h, h * (.014 + (i % 3) * .004), Math.sin(t * 7 + p), ['#fff', '#ffd84d', '#a9d2ff'][i % 3], .4 * Math.sin(t * .5 + p)); }
      for (const p of PETAL.slice(0, 16)) { c.save(); c.translate(mod(p.x + t * p.v * .8, 1.1) * w - w * .05, mod(p.y + t * p.v * .5, 1.05) * h); c.rotate(p.p + t * .7); c.fillStyle = '#ffffffb0'; c.beginPath(); c.ellipse(0, 0, p.s * h * .7, p.s * h * .4, 0, 0, TAU); c.fill(); c.restore(); }
    } },
    summer: { name: '여름 바다', move: 1, dim: 30, draw(c, w, h, t) {
      const y0 = h * .48; sky(c, w, y0 * 1.05, '#1f86c9', '#69bde4', '#d7f1f6'); glow(c, w * .82, h * .1, h * .6, '255,252,226', .85); for (const q of PUFF) puff(c, (mod(q.x + t * q.v * .6, 1.3) - .15) * w, y0 * (.62 + q.y * .5), q.s * h * .8, q.b, '#ffffff', '#cfe6f1'); flock(c, w, h, t, .16, 5, '#ffffffd0', .018);
      const g = c.createLinearGradient(0, y0, 0, h * .86); g.addColorStop(0, '#1273ab'); g.addColorStop(.45, '#1fa3bf'); g.addColorStop(1, '#8fe0d6'); c.fillStyle = g; c.fillRect(0, y0, w, h);
      for (const q of GLINT) { const d = q.y * q.y, y = y0 + d * h * .3, W = h * (.012 + d * .09); c.fillStyle = `rgba(255,255,255,${.34 * (.5 + .5 * Math.sin(t * q.v * 1.4 + q.p))})`; c.beginPath(); c.ellipse(q.x * w + Math.sin(t * .5 + q.p) * W * .4, y, W, h * (.0014 + d * .003), 0, 0, TAU); c.fill(); }
      const edge = (y, k) => { c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 60; i++) { const x = i / 60; c.lineTo(x * w, y + h * (.012 * Math.sin(x * 9 + k) + .007 * Math.sin(x * 21 - k * 1.6))); } c.lineTo(w, h); c.closePath(); };
      const roll = Math.sin(t * .55), sh = h * (.86 + .022 * roll); for (let k = 0; k < 3; k++) { const u = mod(t * .055 + k / 3, 1), y = y0 + h * (.12 + u * .27); c.save(); edge(y, k * 2 + t * .3); c.clip(); c.fillStyle = `rgba(255,255,255,${.5 * Math.sin(u * Math.PI)})`; c.fillRect(0, y - h * .03, w, h * (.022 + u * .03)); c.restore(); }
      edge(h * .885, 1); c.fillStyle = '#c9a877'; c.fill(); edge(sh, t * .25); c.fillStyle = '#ffffffd8'; c.fill(); edge(sh + h * .016, t * .25 + .2); const q = c.createLinearGradient(0, h * .86, 0, h); q.addColorStop(0, '#d8bb8c'); q.addColorStop(1, '#f1ddb0'); c.fillStyle = q; c.fill();
    } },
    firefly: { name: '반딧불 여름밤', move: 1, dim: 0, draw(c, w, h, t) {
      sky(c, w, h, '#081a2e', '#12394a', '#1d4a45'); glow(c, w * .24, h * .2, h * .55, '205,225,225', .35); c.fillStyle = '#eef3e2'; c.beginPath(); c.arc(w * .24, h * .2, h * .04, 0, TAU); c.fill(); for (const s of STAR) if (s.y < .5) { c.fillStyle = `rgba(255,255,255,${.3 + .3 * Math.sin(t * s.v + s.p)})`; c.beginPath(); c.arc(s.x * w, s.y * h, s.s * h / 700, 0, TAU); c.fill(); }
      const wood = (y, k, col) => { c.fillStyle = col; for (let i = 0; i < 26; i++) { const x = (i / 25 + .013 * Math.sin(i * 7 + k)) * w, r = h * (.07 + .045 * Math.sin(i * 3.1 + k)); c.beginPath(); c.arc(x + h * .002 * Math.sin(t * .8 + i), y - r * .4, r, 0, TAU); c.fill(); } c.fillRect(0, y, w, h); }; wood(h * .66, 1, '#12343c'); wood(h * .77, 4, '#0c2730'); glow(c, w * .5, h * .82, w * .4, '120,190,150', .13, .3);
      c.lineCap = 'round'; for (const q of WHEAT) { const y = h * (.98 + q.d * .06), L = h * (.05 + q.d * .15) * q.l, b = L * (.2 + .2 * Math.sin(t * .8 - q.x * 7 + q.p * .4)) * (q.p > 3 ? 1 : -1); c.strokeStyle = q.d > .6 ? '#04121a' : '#081d24'; c.lineWidth = h * .004; c.beginPath(); c.moveTo(q.x * w, y); c.quadraticCurveTo(q.x * w, y - L * .6, q.x * w + b, y - L); c.stroke(); } c.lineCap = 'butt';
      c.globalCompositeOperation = 'lighter'; for (const f of FLY) { const a = Math.max(0, Math.sin(t * f.v + f.p)) ** 1.5, x = (f.x + .035 * Math.sin(t * .21 * f.v + f.p) + .012 * Math.sin(t * .7 + f.p * 2)) * w, y = (f.y + .035 * Math.cos(t * .27 * f.v + f.p * 1.4)) * h; glow(c, x, y, h * .035 * f.s, '205,255,120', a * .9); c.fillStyle = `rgba(250,255,205,${a})`; c.beginPath(); c.arc(x, y, h * .0035 * f.s, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over';
    } },
    autumn: { name: '가을 단풍', move: 1, dim: 25, draw(c, w, h, t) {
      sky(c, w, h, '#6a7fa8', '#d9a583', '#f6cf93'); glow(c, w * .3, h * .34, h * .75, '255,236,190', .8); for (const q of CLOUD.slice(0, 12)) glow(c, (mod(q.x + t * q.v, 1.5) - .25) * w, h * (.06 + q.y * .3), w * q.s, '255,232,214', q.a, .15);
      const C = ['#b8402a', '#d8692b', '#e79a35', '#c4552e', '#f0b84a'], hill = (y, k, n, a) => { for (let i = 0; i < n; i++) { const x = i / (n - 1) + .01 * Math.sin(i * 9 + k), r = h * (.045 + .02 * Math.sin(i * 4.3 + k)), yy = h * (y - .06 * Math.sin(x * 5 + k) - .02 * Math.sin(x * 13 + k)); c.globalAlpha = a; c.fillStyle = C[(i * 3 + k) % 5]; c.beginPath(); c.arc(x * w, yy, r, 0, TAU); c.arc(x * w + r * .6, yy + r * .5, r * .8, 0, TAU); c.fill(); } c.globalAlpha = 1; };
      ridge(c, w, h, .64, .06, 3, '#a98a94'); hill(.74, 1, 46, .7); ridge(c, w, h, .8, .06, 1, '#8f4a30'); hill(.86, 3, 40, .95); ridge(c, w, h, .95, .04, 3, '#5a2c22');
      for (const f of LEAF) { const x = mod(f.x + t * f.v * .45 + .035 * Math.sin(t * .9 + f.p), 1.12) - .06, y = mod(f.y + t * f.v, 1.15) - .07; c.save(); c.translate(x * w, y * h); c.rotate(f.p + .9 * Math.sin(t * .8 + f.p) + t * .15); c.scale(.35 + .65 * Math.abs(Math.sin(t * .7 + f.p)), 1); maple(c, f.s * h, C[f.k]); c.restore(); }
    } },
    winter: { name: '눈 덮인 예배당', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#1b2550', '#4c5688', '#b58ba4'); for (const s of STAR) if (s.y < .45) { c.fillStyle = `rgba(255,255,255,${.3 + .3 * Math.sin(t * s.v + s.p)})`; c.beginPath(); c.arc(s.x * w, s.y * h, s.s * h / 700, 0, TAU); c.fill(); } ridge(c, w, h, .72, .1, 2, '#7079a6'); ridge(c, w, h, .82, .05, 5, '#a9b2d3');
      const pine = (x, y, H) => { for (let k = 0; k < 4; k++) { const a = y - H * (1 - k * .2), b = a + H * .4, q = H * (.1 + k * .06); c.fillStyle = '#26375c'; c.beginPath(); c.moveTo(x, a); c.lineTo(x - q, b); c.lineTo(x + q, b); c.fill(); c.fillStyle = '#e8eefb'; c.beginPath(); c.moveTo(x, a); c.lineTo(x - q * .62, a + (b - a) * .62); c.quadraticCurveTo(x - q * .2, a + (b - a) * .42, x, a + (b - a) * .56); c.quadraticCurveTo(x + q * .25, a + (b - a) * .4, x + q * .62, a + (b - a) * .62); c.fill(); } };
      for (const p of PINE) if (Math.abs(p.x - .72) > .11) pine(p.x * w, h * .87, p.s * h * .9);
      const x = w * .72, y = h * .87, s = h * .2, a = .85 + .1 * Math.sin(t * .9) + .04 * Math.sin(t * 3.7); glow(c, x, y - s * .4, s * 2.6, '255,196,120', .4 * a); c.fillStyle = '#3b3557'; c.fillRect(x - s * .1, y - s * .62, s * .95, s * .64); c.fillStyle = '#453d63'; c.fillRect(x - s * .5, y - s * 1.02, s * .42, s * 1.04);
      c.fillStyle = '#eef3fd'; c.beginPath(); c.moveTo(x - s * .12, y - s * .6); c.lineTo(x + s * .06, y - s * .98); c.lineTo(x + s * .8, y - s * .98); c.lineTo(x + s * .94, y - s * .6); c.fill(); c.beginPath(); c.moveTo(x - s * .56, y - s); c.lineTo(x - s * .29, y - s * 1.72); c.lineTo(x - s * .02, y - s); c.fill(); c.fillStyle = '#fff3d0'; crossPath(c, x - s * .29, y - s * 1.68, s * .34); c.fill();
      const win = (X, Y, W, H) => { c.fillStyle = `rgba(255,205,120,${a})`; c.beginPath(); c.moveTo(X - W / 2, Y); c.lineTo(X - W / 2, Y - H * .6); c.quadraticCurveTo(X - W / 2, Y - H, X, Y - H * 1.12); c.quadraticCurveTo(X + W / 2, Y - H, X + W / 2, Y - H * .6); c.lineTo(X + W / 2, Y); c.fill(); }; for (const k of [.1, .35, .6]) win(x + s * k, y - s * .18, s * .12, s * .3); win(x - s * .29, y - s * .62, s * .13, s * .24); win(x - s * .29, y, s * .19, s * .34);
      ridge(c, w, h, .925, .03, 4, '#e3eafa'); glow(c, x, h * .93, h * .3, '255,214,150', .35 * a, .2); for (const f of FLAKE) { c.fillStyle = `rgba(255,255,255,${.45 + f.s * .13})`; c.beginPath(); c.arc(mod(f.x + .025 * Math.sin(t * .5 + f.p) + t * .003, 1) * w, mod(f.y + t * (.01 + f.s * .01), 1.04) * h, f.s * h / 640, 0, TAU); c.fill(); }
    } },
    clear: { name: '맑은 하늘', move: 1, dim: 30, draw(c, w, h, t) {
      sky(c, w, h, '#1d6fb8', '#5aa9dc', '#bfe3f2'); const x = w * .2, y = h * .14; c.globalCompositeOperation = 'lighter'; beams(c, x, y, Math.hypot(w, h) * .8, '255,250,220', .13, t, 16); c.globalCompositeOperation = 'source-over'; glow(c, x, y, h * .5, '255,250,220', .9); glow(c, x, y, h * .12, '255,255,255', 1);
      for (const q of CLOUD.slice(0, 12)) glow(c, (mod(q.x + t * q.v * .6, 1.5) - .25) * w, h * q.y * .4, w * q.s, '255,255,255', q.a, .1); for (const q of [...PUFF].sort((a, b) => a.s - b.s)) puff(c, (mod(q.x + t * q.v * (.5 + q.s * 7), 1.4) - .2) * w, h * (.3 + q.y * 1.05), q.s * h * 1.25, q.b, '#ffffff', '#c4ddee'); flock(c, w, h, t, .36, 7, '#ffffffc0', .014);
    } },
    rain: { name: '비 오는 창가', move: 1, dim: 0, draw(c, w, h, t) {
      sky(c, w, h, '#16222f', '#26394a', '#1b2731'); for (const b of BOKEH) { const k = Math.floor(b.p) % 4; c.fillStyle = `rgba(${['255,190,110', '255,226,170', '150,200,235', '240,140,120'][k]},${b.a * (.65 + .25 * Math.sin(t * .5 + b.p))})`; c.beginPath(); c.arc(b.x * w, h * (.3 + b.y * .8), b.s * h * 1.15, 0, TAU); c.fill(); } glow(c, w * .5, h * .9, w * .5, '255,190,120', .13, .3);
      c.lineCap = 'round'; for (const r of RAIN) { const y = mod(r.y + t * r.v, 1.15) - .1, x = r.x - y * .05; c.strokeStyle = `rgba(200,222,240,${r.a})`; c.lineWidth = h * .0018; c.beginPath(); c.moveTo(x * w, y * h); c.lineTo(x * w - h * r.l * .05, (y + r.l) * h); c.stroke(); } c.lineCap = 'butt';
      for (const d of DROP) { const s = d.s * h, y = d.v ? mod(d.y + t * d.v + .015 * Math.sin(t * 1.3 + d.p * 9), 1.1) - .05 : d.y, x = (d.x + (d.v ? .003 * Math.sin(y * 40 + d.p * 6) : 0)) * w, Y = y * h; if (d.v) { const g = c.createLinearGradient(0, Y - s * 12, 0, Y); g.addColorStop(0, 'rgba(210,230,245,0)'); g.addColorStop(1, 'rgba(210,230,245,.22)'); c.fillStyle = g; c.fillRect(x - s * .4, Y - s * 12, s * .8, s * 12); } const g = c.createRadialGradient(x - s * .3, Y - s * .4, s * .1, x, Y, s * 1.1); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(.4, 'rgba(180,205,225,.28)'); g.addColorStop(1, 'rgba(20,35,50,.55)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, Y, s, s * 1.2, 0, 0, TAU); c.fill(); }
    } },
    rainbow: { name: '비 갠 뒤 무지개', move: 1, dim: 25, draw(c, w, h, t) {
      sky(c, w, h, '#4d7fa8', '#93bfd2', '#f4e3c4'); glow(c, w * .1, h * .3, h * .7, '255,244,206', .7); const R = Math.min(w * .5, h * .95), al = .5 + .12 * Math.sin(t * .4), cols = ['255,84,84', '255,160,70', '255,232,96', '110,214,120', '90,170,245', '110,110,225', '180,110,220'], th = R * .028; c.save(); c.globalAlpha = al; cols.forEach((q, i) => { c.strokeStyle = `rgba(${q},.75)`; c.lineWidth = th * 1.25; c.beginPath(); c.arc(w * .55, h * .98, R - i * th, Math.PI, TAU); c.stroke(); }); c.restore(); glow(c, w * .55, h * .98, R * .8, '255,255,255', .22);
      for (const q of PUFF.slice(0, 7)) puff(c, (mod(q.x * 1.3 + t * q.v * .8, 1.4) - .2) * w, h * (.12 + q.y * .5), q.s * h * .85, q.b, '#fffffff0', '#b9cedaf0'); ridge(c, w, h, .74, .07, 2, '#86b08d'); ridge(c, w, h, .84, .06, 5, '#5c9467'); flock(c, w, h, t, .42, 5, 'rgba(60,85,100,.7)', .015);
      const g = c.createLinearGradient(0, h * .9, 0, h); g.addColorStop(0, '#a9d0dc'); g.addColorStop(1, '#5f97ad'); ridge(c, w, h, .92, .035, 1, '#3f7a50'); c.fillStyle = g; c.beginPath(); c.ellipse(w * .5, h * 1.03, w * .46, h * .085, 0, 0, TAU); c.fill(); for (let i = 0; i < 7; i++) { const u = mod(t * .45 + i * .37, 1), x = w * (.5 + .36 * Math.sin(i * 4.1 + Math.floor(t * .45 + i * .37) * 1.7)), y = h * (.985 + .012 * Math.sin(i * 3)); c.strokeStyle = `rgba(255,255,255,${.6 * (1 - u)})`; c.lineWidth = h * .002; c.beginPath(); c.ellipse(x, y, h * .06 * u, h * .012 * u, 0, 0, TAU); c.stroke(); }
      for (const r of RAIN.slice(0, 34)) { const y = mod(r.y + t * r.v * .8, 1.1) - .05; c.strokeStyle = `rgba(255,255,255,${r.a * .9})`; c.lineWidth = h * .0016; c.beginPath(); c.moveTo(r.x * w, y * h); c.lineTo(r.x * w - h * .002, (y + r.l * .6) * h); c.stroke(); }
    } },
    petal: { name: '흩날리는 벚꽃', move: 1, dim: 30, draw(c, w, h, t) {
      sky(c, w, h, '#6f7fb0', '#b48fb5', '#eab2bf'); for (const b of BOKEH) glow(c, b.x * w, (b.y + .1) * h, b.s * h * 3.4, '255,226,235', b.a * 1.2);
      for (const p of PETAL) { const s = p.s * h * 1.7; c.save(); c.translate(mod(p.x + t * p.v * .7 + .03 * Math.sin(t + p.p), 1.1) * w - w * .05, mod(p.y + t * p.v, 1.1) * h - h * .05); c.rotate(p.p + t * .6); c.scale(1, .45 + .5 * Math.abs(Math.sin(t * .9 + p.p))); c.fillStyle = p.s > .015 ? '#fff0f4' : '#fbc9d6'; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s, s * .2, -s * .7, -s, -s * .12, -s * .8); c.lineTo(0, -s * .58); c.lineTo(s * .12, -s * .8); c.bezierCurveTo(s * .7, -s, s, s * .2, 0, s); c.fill(); c.restore(); }
    } },
    sea: { name: '노을 바다', move: 1, dim: 25, draw(c, w, h, t) {
      const y0 = h * .6; sky(c, w, y0, '#3b2f68', '#a14f78', '#ee8064', '#ffc67c'); glow(c, w / 2, y0, h * .6, '255,226,160', .8); c.fillStyle = '#fff1c9'; c.beginPath(); c.arc(w / 2, y0 - h * .035, h * .075, 0, TAU); c.fill();
      const g = c.createLinearGradient(0, y0, 0, h); g.addColorStop(0, '#d9745f'); g.addColorStop(.3, '#86456f'); g.addColorStop(1, '#241c4a'); c.fillStyle = g; c.fillRect(0, y0, w, h - y0);
      for (const q of GLINT) { const d = q.y * q.y, y = y0 + d * (h - y0), near = q.p < 4, x = near ? w / 2 + (q.x - .5) * w * (.12 + d * .5) : q.x * w, W = h * (.018 + d * .15); c.fillStyle = `rgba(255,${near ? 222 : 170},${near ? 160 : 160},${(near ? .55 : .2) * (.5 + .5 * Math.sin(t * q.v + q.p))})`; c.beginPath(); c.ellipse(x + Math.sin(t * .5 + q.p) * W * .3, y, W, h * (.0015 + d * .004), 0, 0, TAU); c.fill(); }
    } },
    aurora: { name: '오로라', move: 1, dim: 15, draw(c, w, h, t) {
      sky(c, w, h, '#050d22', '#0b2338', '#143c4a'); for (const s of STAR) { c.fillStyle = `rgba(255,255,255,${.4 + .3 * Math.sin(t * s.v + s.p)})`; c.fillRect(s.x * w, s.y * h * .8, s.s * h / 520, s.s * h / 520); } c.globalCompositeOperation = 'lighter'; const n = 90;
      [['64,224,160', .5, 0], ['80,170,235', .38, 2], ['190,110,225', .3, 4]].forEach(([col, y, p]) => { for (let i = 0; i < n; i++) { const x = i / n, k = h * (y + .1 * Math.sin(x * 5 + t * .22 + p) + .04 * Math.sin(x * 13 - t * .35 + p)), L = h * (.34 + .1 * Math.sin(x * 9 + t * .5 + p)), al = .2 + .13 * Math.sin(x * 21 + t * .6 + p), g = c.createLinearGradient(0, k - L, 0, k + L * .22); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.75, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(Math.floor(x * w), k - L, Math.ceil(w / n), L * 1.22); } });
      c.globalCompositeOperation = 'source-over'; ridge(c, w, h, .93, .09, 3, '#050b17');
    } },
    ridge: { name: '안개 낀 산', move: 1, dim: 25, draw(c, w, h, t) {
      sky(c, w, h, '#c98f8a', '#e8bd9f', '#d9b6a6'); glow(c, w * .68, h * .3, h * (.45 + .02 * Math.sin(t * .4)), '255,240,210', .8); for (const q of CLOUD.slice(0, 14)) glow(c, (mod(q.x + t * q.v, 1.5) - .25) * w, h * (.06 + q.y * .3), w * q.s, '255,226,212', q.a * .9, .14);
      flock(c, w, h, t, .2, 9, 'rgba(84,62,84,.75)', .011);
      ['#b58a92', '#8f7389', '#695c7c', '#45466a', '#26304f'].forEach((q, i) => { ridge(c, w, h, .5 + i * .115, .13 - i * .012, i * 2.3 + 1, q); for (let k = 0; k < 4; k++) { const x = mod(k * .38 + i * .21 + t * (.006 + i * .0025) * (i % 2 ? -1 : 1), 1.6) - .3; glow(c, x * w, h * (.63 + i * .105 + .012 * Math.sin(t * .3 + k + i)), w * .3, '238,210,200', .2 + .07 * Math.sin(t * .35 + k * 2 + i), .16); } });
    } },
    field: { name: '푸른 들판', move: 1, dim: 30, draw(c, w, h, t) {
      sky(c, w, h, '#3f86b8', '#9cc7d6', '#f3e6bd'); glow(c, w * .2, h * .12, h * .5, '255,250,220', .5); for (const q of CLOUD.slice(0, 18)) glow(c, (mod(q.x + t * q.v * 1.3, 1.5) - .25) * w, h * (.1 + q.y * .3), w * q.s * .8, '255,255,255', q.a * 1.5, .25);
      flock(c, w, h, t, .25, 7, 'rgba(50,80,100,.7)', .016); ridge(c, w, h, .62, .07, 2, '#7fa58a'); ridge(c, w, h, .7, .08, 5, '#5a9160'); ridge(c, w, h, .8, .07, 1, '#3c7a4b');
      const x = w * .76, y = h * .735, sw = .006 * Math.sin(t * .8); c.fillStyle = '#4a3527'; c.fillRect(x - h * .007, y - h * .1, h * .014, h * .13); for (const [a, b, r, p] of [[0, -.17, .07, 0], [-.05, -.13, .055, 1], [.055, -.125, .055, 2], [-.015, -.2, .045, 3], [.03, -.17, .05, 4]]) { c.fillStyle = p > 2 ? '#2c6b46' : '#1f5236'; c.beginPath(); c.arc(x + (a + sw * (1 + p * .3) + .003 * Math.sin(t * 1.7 + p)) * h, y + b * h, r * h, 0, TAU); c.fill(); }
      for (let k = 0; k < 3; k++) glow(c, (mod(k * .5 + t * .022, 1.5) - .25) * w, h * (.8 + k * .05), w * .2, '20,60,40', .22, .2); ridge(c, w, h, .93, .06, 3, '#235a3b'); // 구름 그림자가 언덕을 지나간다
      c.lineCap = 'round'; for (const q of WHEAT) { const gy = h * (.955 + q.d * .06), L = h * (.022 + (q.l - .85) * .27), b = L * (.15 + .35 * Math.sin(t * 1.1 - q.x * 9 + q.d)); c.strokeStyle = q.p > 3 ? '#2f7349' : '#1b4a31'; c.lineWidth = h * .0032; c.beginPath(); c.moveTo(q.x * w, gy); c.quadraticCurveTo(q.x * w + b * .2, gy - L * .6, q.x * w + b, gy - L); c.stroke(); if (q.p < 1.5) { c.fillStyle = q.p > 1 ? '#ffe9a8' : q.p > .5 ? '#ffffff' : '#ffc9d6'; c.beginPath(); c.arc(q.x * w + b, gy - L, h * .0065, 0, TAU); c.fill(); } } c.lineCap = 'butt';
      for (const d of DUST.slice(0, 26)) { c.fillStyle = `rgba(255,255,240,${.35 + .3 * Math.sin(t + d.p)})`; c.beginPath(); c.arc(mod(d.x + t * d.v * 1.6, 1) * w, h * (.5 + d.y * .45 + .02 * Math.sin(t * .6 + d.p)), d.s * h / 480, 0, TAU); c.fill(); }
    } },
    wine: { name: '포도주 빛', move: 1, dim: 10, draw(c, w, h, t) {
      sky(c, w, h, '#4a1230', '#3a0d27'); const R = Math.max(w, h); glow(c, w * .5, h * .45, R * .7, '150,48,88', .55); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) glow(c, w * (.5 + .42 * Math.sin(t * (.07 + k * .017) + k * 1.9)), h * (.5 + .36 * Math.cos(t * (.09 + k * .013) + k * 2.6)), R * (.24 + k * .03), k % 2 ? '190,60,90' : '120,30,90', .2, .8);
      for (const b of BOKEH) { const y = mod(b.y * 1.25 - t * (.008 + b.a * .04), 1.15) - .08; c.fillStyle = `rgba(255,150,170,${b.a * (.3 + .2 * Math.sin(t * .7 + b.p))})`; c.beginPath(); c.arc(b.x * w + h * .015 * Math.sin(t * .4 + b.p), y * h, b.s * h * .55, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over';
      for (const m of [1, -1]) { c.save(); if (m < 0) { c.translate(w, 0); c.scale(-1, 1); } vine(c, h, t, m < 0 ? 2 : 0); c.restore(); }
    } },
    black: { name: '배경 없음', dim: 0, draw(c, w, h) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); } }
  };
  const isImg = id => /^[0-9a-f]{16}$/.test(id || '');
  function thumb(id) { const k = document.createElement('canvas'); k.width = 320; k.height = 180; P[id].draw(k.getContext('2d'), 320, 180, 20); return k; }

  // PC에 연결된 카메라. 한 창에서 한 번만 열고 여러 곳에서 나눠 쓴다. 영상은 이 PC 안에서만 쓰이고 밖으로 보내지 않는다.
  const cam = {
    users: new Set(), main: false, failed: 0, stream: null, busy: false, timer: 0, error: '',
    // 고른 카메라. 브라우저가 번호를 바꿔도 찾을 수 있게 이름도 함께 적어 둔다
    id() { try { return localStorage.getItem('praise.cam') || ''; } catch { return ''; } },
    label() { try { return localStorage.getItem('praise.camname') || ''; } catch { return ''; } },
    pick(v, name) { try { localStorage.setItem('praise.camname', name || ''); localStorage.setItem('praise.cam', v); } catch {} cam.restart(); },
    async find() { const all = await cam.list(), d = cam.id(), n = cam.label(); return all.find(x => x.deviceId === d) || (n && all.find(x => x.label === n)) || null; },
    using() { return cam.stream?.getVideoTracks()[0]?.getSettings().deviceId || ''; },
    async open() {
      if (cam.busy || cam.stream || !cam.users.size) return; cam.busy = true; clearTimeout(cam.timer);
      try {
        const want = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, d = cam.id();
        const ask = v => navigator.mediaDevices.getUserMedia({ audio: false, video: v }), exact = x => ask({ ...want, deviceId: { exact: x.deviceId } });
        const named = (await cam.list()).some(x => x.label); let got = d && await cam.find(), st;
        // 고른 카메라가 빠지면 다른 카메라로 바꾸지 않고 기다린다 (노트북 카메라가 갑자기 회중 화면에 나오지 않게)
        const gone = () => Object.assign(new Error(), { name: 'Missing' });
        if (d && !got && named && cam.label()) throw gone();
        if (got || !d || named) st = await (got ? exact(got) : ask(want));
        else { // 사파리는 한 번 허용하기 전에는 카메라 목록을 감춘다. 먼저 허용을 받고 나서 고른 카메라를 찾는다
          st = await ask({ ...want, deviceId: { ideal: d } }); got = await cam.find();
          if (!got ? cam.label() : st.getVideoTracks()[0].getSettings().deviceId !== got.deviceId) { st.getTracks().forEach(t => t.stop()); if (!got) throw gone(); st = await exact(got); }
        }
        cam.stream = st;
        cam.error = ''; const live = cam.stream; live.getVideoTracks()[0].addEventListener('ended', () => { if (cam.stream === live) { cam.restart(); dispatchEvent(new Event('praise-cam')); } });
        // 사파리는 다른 창이 카메라를 켜면 먼저 켠 창의 영상을 멈출 수 있다. 그때는 회중 화면이 다시 가져온다
        live.getVideoTracks()[0].addEventListener('mute', e => { if (cam.main) setTimeout(() => { if (cam.stream === live && e.target.muted) cam.restart(); }, 1500); });
      } catch (e) { cam.stream = null; cam.error = e?.name || 'none'; cam.failed = Date.now(); clearTimeout(cam.timer); if (cam.error !== 'NotAllowedError') cam.timer = setTimeout(cam.open, 5000); } // 거절했으면 계속 묻지 않는다
      cam.busy = false; if (!cam.users.size) return cam.close(); for (const v of cam.users) cam.show(v); dispatchEvent(new Event('praise-cam'));
    },
    show(v) { if (v.srcObject !== cam.stream) v.srcObject = cam.stream; v.style.visibility = cam.stream ? '' : 'hidden'; if (cam.stream) v.play().catch(() => {}); },
    close() { clearTimeout(cam.timer); cam.stream?.getTracks().forEach(t => t.stop()); cam.stream = null; },
    restart() { cam.close(); cam.open(); },
    add(v) { cam.users.add(v); cam.show(v); cam.open(); },
    drop(v) { cam.users.delete(v); v.srcObject = null; if (!cam.users.size) cam.close(); },
    async list() { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch { return []; } }
  };
  // 아이폰처럼 나중에 연결된 카메라도 바로 목록에 나오게 한다
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (cam.users.size && !cam.stream && cam.error === 'Missing') cam.open(); dispatchEvent(new Event('praise-cam')); });
  addEventListener('storage', e => { if (e.key === 'praise.cam' && cam.users.size) cam.restart(); });

  // 배경 한 겹. set(id, 어둡기%)으로 바꾼다.
  const isPeer = n => /^p:/.test(n || '');
  function layer(urlOf, useCam) {
    const el = document.createElement('div'), veil = document.createElement('div'); el.className = 'bg'; veil.className = 'veil'; el.append(veil); el.setAttribute('aria-hidden', 'true');
    let id = '', node = null, raf = 0, last = 0;
    function frame(now) {
      raf = 0; if (!el.isConnected || !P[id]) return;
      if (now - last > 40) {
        last = now; const k = Math.min(1, 1280 / Math.max(1, el.clientWidth, el.clientHeight)), w = Math.max(2, Math.round(el.clientWidth * k)), h = Math.max(2, Math.round(el.clientHeight * k)), resized = node.width !== w || node.height !== h;
        if (resized) { node.width = w; node.height = h; }
        const move = P[id].move; // 직접 고른 배경이므로 기기의 동작 줄이기 설정과 상관없이 움직인다
        if (move || resized || !node.done) { P[id].draw(node.getContext('2d'), w, h, move ? (Date.now() / 1000) % 1e5 : 20); node.done = true; }
        if (!move) return;
      }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { last = 0; if (!raf && P[id]) raf = requestAnimationFrame(frame); };
    new ResizeObserver(wake).observe(el);
    const drop = n => { if (n.tagName === 'VIDEO') { if (n.dataset.cam) cam.drop(n); else n.srcObject = null; } n.remove(); };
    // 새 배경이 실제로 그려진 뒤에 옛 배경을 치운다. 카메라를 바꿀 때 검은 화면이 끼지 않는다
    function build(cut) {
      const olds = [...el.querySelectorAll('.pic')]; node = null; let video = false; const ms = window.BG.ms; // 서서히 바뀌는 시간. 기기의 동작 줄이기 설정과 상관없이 쓴다
      if (id === 'cam') { if (useCam) { node = document.createElement('video'); node.dataset.cam = 1; video = true; } }
      else if (isPeer(id)) { node = document.createElement('video'); node.dataset.peer = id.slice(2); window.RTC?.mirror(node); video = true; }
      else if (isImg(id)) { node = document.createElement('img'); node.alt = ''; node.onerror = () => { node && (node.style.visibility = 'hidden'); }; node.src = urlOf(id); } else if (P[id]) node = document.createElement('canvas');
      if (!node) { if (cut || !olds.length) { olds.forEach(drop); el.hidden = true; return; } const off = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); setTimeout(() => { olds.forEach(drop); if (!id) el.hidden = true; off.cancel(); }, ms); return; }
      const me = node; let shown = false; me.className = 'pic';
      const show = () => { if (shown) return; shown = true; me.style.opacity = ''; if (!cut) me.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-in-out' }); setTimeout(() => olds.forEach(drop), cut ? 60 : ms + 100); };
      if (video) {
        me.muted = true; me.playsInline = true; me.autoplay = true; me.style.opacity = 0; el.insertBefore(me, veil);
        if (id === 'cam') cam.add(me); else { me.srcObject = window.RTC?.stream(id.slice(2)) || null; me.play().catch(() => {}); }
        me.requestVideoFrameCallback ? me.requestVideoFrameCallback(show) : me.addEventListener('playing', show, { once: true }); setTimeout(show, 3000);
      } else { el.insertBefore(me, veil); if (me.tagName === 'IMG' && !me.complete) { me.style.opacity = 0; me.onload = show; setTimeout(show, 1500); } else show(); }
      wake();
    }
    return { el, set(n, dim, whole, cut) {
      n = P[n] || isImg(n) || n === 'cam' || isPeer(n) ? n : ''; if (n) el.hidden = false; const live = x => x === 'cam' || isPeer(x);
      // '전환: 바로'는 카메라를 바꿀 때만. 곡 배경끼리는 곡 전환 효과를 따른다
      if (n !== id) { const c = !window.BG.ms || (cut && (live(id) || live(n))); if (n) veil.style.opacity = dim / 100; id = n; build(c); return; }
      if (!n) { if (!el.querySelector('.pic')) el.hidden = true; return; } veil.style.opacity = dim / 100;
      if (n === 'cam' && node?.paused && node.srcObject) node.play().catch(() => {}); // 다른 메뉴에 다녀오면 멈춰 있다
      if (isPeer(n) && node) { const s = window.RTC?.stream(n.slice(2)); if (s && (node.srcObject !== s || node.paused)) { node.srcObject = null; node.srcObject = s; node.play().catch(() => {}); } } wake();
    }, retry(n) { if (n === id && node?.style.visibility === 'hidden') { node.src = urlOf(id) + '?r=' + Date.now(); node.style.visibility = ''; } } };
  }
  // 고르기 쉽게 나눈 묶음. 여기에 없는 배경은 마지막 묶음에 들어간다
  const GROUPS = [['cross', '십자가와 부활', ['cross', 'glasscross', 'resur']], ['church', '예배와 성경', ['chapel', 'candle', 'dove', 'star', 'galilee', 'palm', 'wheat', 'wine']], ['season', '봄 여름 가을 겨울', ['spring', 'petal', 'summer', 'firefly', 'autumn', 'snow', 'winter']], ['weather', '날씨', ['clear', 'rain', 'rainbow', 'dawn', 'ridge']], ['nature', '하늘과 자연', ['stars', 'aurora', 'rays', 'sea', 'field']]];
  { const seen = new Set(GROUPS.flatMap(g => g[2])); GROUPS[4][2].push(...Object.keys(P).filter(k => k !== 'black' && !seen.has(k))); }
  const thumbs = new Map(), thumbUrl = id => { if (!thumbs.has(id)) thumbs.set(id, thumb(id).toDataURL('image/jpeg', .82)); return thumbs.get(id); };
  window.BG = { ms: 600, groups: GROUPS, thumbUrl, cam, presets: P, isImg, thumb, layer };
})();
