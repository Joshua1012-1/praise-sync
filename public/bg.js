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
  const GLASS = ['#1d3f8f', '#7a1f4d', '#c23a4b', '#e08a2e', '#1f6f78', '#4b2a83', '#2f63b5', '#e3b341'];
  const P = {
    glass: { name: '스테인드글라스', move: 1, dim: 45, draw(c, w, h, t) {
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, w, h);
      const R = Math.hypot(w, h) * .56, rings = [0, .1, .24, .4, .58, .78, 1.02], n = [1, 8, 16, 16, 32, 32]; c.save(); c.translate(w / 2, h / 2);
      c.lineWidth = Math.max(1.2, R * .007); c.strokeStyle = '#0b0820';
      for (let k = 0; k < 6; k++) for (let i = 0; i < n[k]; i++) {
        const off = k % 2 ? .5 : 0, a = (i + off) / n[k] * TAU, b = (i + 1 + off) / n[k] * TAU, r0 = rings[k] * R, r1 = rings[k + 1] * R;
        c.beginPath();
        if (!k) c.arc(0, 0, r1, 0, TAU); else { const m = (a + b) / 2, tip = r1 + (rings[k + 1] - rings[k]) * R * .14; c.arc(0, 0, r0, a, b); c.lineTo(Math.cos(b) * r1, Math.sin(b) * r1); c.quadraticCurveTo(Math.cos(m) * tip * 1.06, Math.sin(m) * tip * 1.06, Math.cos(a) * r1, Math.sin(a) * r1); c.closePath(); }
        c.fillStyle = GLASS[(k * 3 + (i % 2) * (k % 2 ? 2 : 5) + (i % 4 === 0 ? 1 : 0)) % 8]; c.globalAlpha = .62 + .36 * Math.sin(t * .55 + i * 1.7 + k * 2.1) * Math.sin(t * .23 + i + k); c.fill(); c.globalAlpha = 1; c.stroke();
      }
      c.restore(); c.globalCompositeOperation = 'lighter'; glow(c, w * (.5 + .3 * Math.sin(t * .13)), h * (.4 + .2 * Math.cos(t * .17)), h * .8, '255,214,150', .22); c.globalCompositeOperation = 'source-over';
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
    ridge: { name: '안개 낀 산', dim: 25, draw(c, w, h) { sky(c, w, h, '#c98f8a', '#e8bd9f', '#d9b6a6'); glow(c, w * .68, h * .3, h * .45, '255,240,210', .8); ['#b58a92', '#8f7389', '#695c7c', '#45466a', '#26304f'].forEach((q, i) => { ridge(c, w, h, .5 + i * .115, .13 - i * .012, i * 2.3 + 1, q); glow(c, w * (.2 + i * .17), h * (.66 + i * .1), w * .4, '235,205,195', .2, .2); }); } },
    field: { name: '푸른 들판', dim: 30, draw(c, w, h) { sky(c, w, h, '#3f86b8', '#9cc7d6', '#f3e6bd'); for (const q of CLOUD.slice(0, 16)) glow(c, q.x * w, h * (.1 + q.y * .3), w * q.s * .8, '255,255,255', q.a * 1.5, .25); ridge(c, w, h, .62, .07, 2, '#7fa58a'); ridge(c, w, h, .7, .08, 5, '#5a9160'); ridge(c, w, h, .8, .07, 1, '#3c7a4b'); ridge(c, w, h, .93, .06, 3, '#235a3b'); const x = w * .76, y = h * .735; c.fillStyle = '#4a3527'; c.fillRect(x - h * .007, y - h * .1, h * .014, h * .13); c.fillStyle = '#1f5236'; for (const [a, b, r] of [[0, -.17, .07], [-.05, -.13, .055], [.055, -.125, .055]]) { c.beginPath(); c.arc(x + a * h, y + b * h, r * h, 0, TAU); c.fill(); } } },
    wine: { name: '포도주 빛', dim: 0, draw(c, w, h) { sky(c, w, h, '#4a1230', '#4a1230'); glow(c, w * .5, h * .45, Math.max(w, h) * .7, '150,48,88', .55); } },
    black: { name: '검정', dim: 0, draw(c, w, h) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); } }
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
      else if (isPeer(id)) { node = document.createElement('video'); video = true; }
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
      if (!n) return; veil.style.opacity = dim / 100;
      if (n === 'cam' && node?.paused && node.srcObject) node.play().catch(() => {}); // 다른 메뉴에 다녀오면 멈춰 있다
      if (isPeer(n) && node) { const s = window.RTC?.stream(n.slice(2)); if (s && (node.srcObject !== s || node.paused)) { node.srcObject = null; node.srcObject = s; node.play().catch(() => {}); } } wake();
    }, retry(n) { if (n === id && node?.style.visibility === 'hidden') { node.src = urlOf(id) + '?r=' + Date.now(); node.style.visibility = ''; } } };
  }
  window.BG = { ms: 600, cam, presets: P, isImg, thumb, layer };
})();
