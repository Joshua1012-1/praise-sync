// 외부 패키지 없이 동작하는 실시간 서버 (Server-Sent Events)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { clean, merge, cleanPl, cleanTags } = require('./public/library.js');
const PUB = path.join(__dirname, 'public');
const VER = fs.readdirSync(PUB).sort().reduce((h, f) => h.update(f).update(fs.readFileSync(path.join(PUB, f))), crypto.createHash('sha256')).digest('hex').slice(0, 12);
const MAX_LIB = 4_000_000, MAX_LIB_TOTAL = 120_000_000; // 찬양 보관함 한도
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const MAX_IMG = 8 * 1024 * 1024, MAX_IMGS = 8, MAX_IMG_TOTAL = 160 * 1024 * 1024; // 배경 사진·GIF 한도
const MAX_BODY = 400_000, MAX_ROOMS = 3000, MAX_STREAMS = 300, TTL = 24 * 3600e3;
const rooms = new Map();   // code -> {key, songs, pos, look, imgs, touched}
const pins = new Map();    // PC 연결 번호 -> {code, key, exp}
let libTotal = 0, imgTotal = 0, misses = [];
const streams = new Map(); // code -> Set({res, role})

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};
const send = (res, ev, data) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`);
const cast = (code, ev, data, roles) => { for (const s of streams.get(code) || []) if (!roles || roles.includes(s.role)) send(s.res, ev, data); };
const boardKey = key => crypto.createHash('sha256').update(key + ':board').digest('hex').slice(0, 20); // 인도자가 신호를 보낼 때 쓰는 키
const camKey = key => crypto.createHash('sha256').update(key + ':cam').digest('hex').slice(0, 20); // 카메라 영상을 보내거나 받을 때 쓰는 키
const MAX_PEERS = 8;
function peersOut(r) { const a = [...r.peers].map(([id, p]) => ({ id, ...p })); const d = { cams: a.filter(p => p.kind === 'cam').sort((x, y) => x.n - y.n).map(p => ({ id: p.id, n: p.n, name: p.name, still: p.still, flip: p.flip })), eyes: a.filter(p => p.kind === 'eye').map(p => ({ id: p.id, low: p.low })), air: r.pos.air }; for (const p of r.peers.values()) send(p.res, 'peers', d); }
const sigOut = r => r.sig ? { ...r.sig, at: undefined, ago: Date.now() - r.sig.at } : { text: '' };
const count = code => { const a = [...(streams.get(code) || [])]; return { n: a.filter(s => s.role === 'view').length, screens: a.filter(s => s.role === 'screen').length, boards: a.filter(s => s.role === 'board').length }; };
const dropImg = (r, id) => { const i = r.imgs.get(id); if (i) { imgTotal -= i.data.length; r.imgs.delete(id); } };
const newRoom = key => ({ key, songs: [], pos: cleanPos(), look: cleanLook(), imgs: new Map(), peers: new Map(), camNo: new Map(), kicked: new Set(), lib: new Map(), libSize: 0, rev: 0, touched: Date.now() });
const between = (v, lo, hi, d) => Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : d;
const cleanCues = c => c && Array.isArray(c.list) ? { at: Number.isSafeInteger(c.at) && c.at > 0 ? Math.min(c.at, Date.now() + 864e5) : 0, list: c.list.map(x => str(x, 40).trim()).filter(Boolean).slice(0, 40) } : null; // 찬양 인도자가 직접 만든 멘트
const newer = (a, b) => (b?.at || 0) > (a?.at || 0) ? b : a;
const cleanLook = l => ({ cues: cleanCues(l?.cues), lines: between(l?.lines, 1, 8, 4), join: !!l?.join, size: between(l?.size, 40, 160, 100), lh: between(l?.lh, 100, 220, 142), ls: between(l?.ls, -8, 30, 0), pos: /^[tmb][lcr]$/.test(l?.pos) ? l.pos : 'mc', name: str(l?.name, 40), theme: str(l?.theme, 20), noTitle: !!l?.noTitle, noIntro: !!l?.noIntro, airDim: between(l?.airDim, 0, 80, 25), trans: between(l?.trans, 0, 3000, 900), color: hex(l?.color), tt: cleanType(l?.tt), wait: { ...cleanType(l?.wait), title: str(l?.wait?.title, 120), sub: str(l?.wait?.sub, 160), bg: str(l?.wait?.bg, 40), dim: between(l?.wait?.dim, 0, 80, 30), only: !!l?.wait?.only }, bg: str(l?.bg, 40), font: str(l?.font, 20), dim: Math.min(80, int(l?.dim)), imgs: [...new Set((Array.isArray(l?.imgs) ? l.imgs : []).filter(i => /^[0-9a-f]{16}$/.test(i)))].slice(0, MAX_IMGS) });
// 파일 이름이 아니라 실제 내용으로 그림인지 확인한다
const imgType = b => b.length < 12 ? null : /^GIF8[79]a/.test(b.toString('latin1', 0, 6)) ? 'image/gif' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' && b[0] === 0x89 ? 'image/png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const int = v => Number.isInteger(v) && v >= 0 && v < 10000 ? v : 0;
const cleanPos = p => ({ song: int(p?.song), page: int(p?.page), blank: !!p?.blank, black: !!p?.black, title: !!p?.title, wait: !!p?.wait, air: /^(cam|p:[0-9a-f]{12})$/.test(p?.air) ? p.air : '', cut: !!p?.cut }); // air: 지금 배경으로 나가는 카메라
const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '', spot = v => /^[tmb][lcr]$/.test(v) ? v : 'mc', fontKey = v => /^(-|[a-z]{2,20})$/.test(v) ? v : '';
// 제목 화면과 예배 전 화면의 글자 모양
const cleanType = t => ({ font: fontKey(t?.font), size: between(t?.size, 40, 200, 100), ssize: between(t?.ssize, 40, 250, 100), color: hex(t?.color), pos: spot(t?.pos) });
const cleanSongs = a => a.slice(0, 80).map(s => ({
  id: str(s?.id, 40), title: str(s?.title, 120), key: str(s?.key, 20), bg: str(s?.bg, 40), lib: str(s?.lib, 40), pl: cleanPl(s?.pl), tags: cleanTags(s?.tags),
  lines: Math.min(8, int(s?.lines)), size: s?.size ? between(s.size, 40, 160, 0) : 0, font: fontKey(s?.font), color: hex(s?.color), sub: str(s?.sub, 120), lyrics: str(s?.lyrics, 20000), skip: !!s?.skip, start: Math.min(9999, int(s?.start)) // skip: 이 곡은 제목 화면 없이, start: 시작할 줄
}));
const same = (a, b) => {
  const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
};
const raw = (req, max) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  req.on('data', c => { n += c.length; if (n > max) { no(Object.assign(new Error(), { status: 413 })); req.resume(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', no);
});
const body = async req => { const b = await raw(req, MAX_BODY); try { return JSON.parse(b.toString() || '{}') || {}; } catch { throw Object.assign(new Error(), { status: 400 }); } };

async function handle(req, res) {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  if (p === '/api/ping') return json(res, 200, { ok: true });

  if (p === '/api/rooms' && req.method === 'POST') {
    if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'full' });
    let code; do code = String(crypto.randomInt(10000, 100000)); while (rooms.has(code));
    const key = crypto.randomBytes(16).toString('hex');
    rooms.set(code, newRoom(key));
    return json(res, 200, { code, key });
  }

  // PC 연결: 자막 기기에서 받은 6자리 번호를 PC에 넣으면 진행 권한이 넘어간다 (5분, 한 번만)
  if (p === '/api/pair' && req.method === 'POST') {
    const now = Date.now(); misses = misses.filter(t => now - t < 300e3);
    if (misses.length >= 100) return json(res, 429, { error: 'slow' });
    const pin = str((await body(req)).pin, 6), hit = pins.get(pin); pins.delete(pin);
    if (!hit || hit.exp < now) { misses.push(now); return json(res, 404, { error: 'pin' }); }
    return json(res, 200, { code: hit.code, key: hit.key });
  }
  const pm = p.match(/^\/api\/rooms\/(\d{5})\/(pair|bg|board|signal|lib|cam)(?:\/([0-9a-f]{16}))?$/);
  if (pm) {
    const r = rooms.get(pm[1]);
    if (pm[2] === 'bg' && pm[3] && req.method === 'GET') {
      const i = r?.imgs.get(pm[3]); if (!i) return json(res, 404, { error: 'gone' });
      res.writeHead(200, { 'Content-Type': i.type, 'Content-Length': i.data.length, 'Cache-Control': 'public, max-age=604800, immutable', 'X-Content-Type-Options': 'nosniff' });
      return res.end(i.data);
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'method' });
    if (!r) return json(res, 404, { error: 'gone' });
    if (pm[2] === 'signal') {
      if (!same(boardKey(r.key), String(req.headers['x-board-key'] || ''))) return json(res, 403, { error: 'key' });
      const b = await body(req), text = str(b.text, 40).trim();
      if (b.cues) { r.look.cues = newer(r.look.cues, cleanCues(b.cues)) || null; r.touched = Date.now(); cast(pm[1], 'cues', r.look.cues, ['lead', 'board']); return json(res, 200, { ok: true }); }
      r.sig = text ? { id: crypto.randomBytes(4).toString('hex'), text, at: Date.now(), song: Number.isInteger(b.song) ? int(b.song) : null, page: Number.isInteger(b.page) ? int(b.page) : null } : null;
      r.touched = Date.now(); cast(pm[1], 'sig', sigOut(r), ['lead', 'board']); // 회중 화면과 싱어에게는 보내지 않는다
      return json(res, 200, { ok: true });
    }
    if (!same(r.key, String(req.headers['x-leader-key'] || ''))) return json(res, 403, { error: 'key' });
    if (pm[2] === 'board') { if (url.searchParams.has('clear')) { r.sig = null; cast(pm[1], 'sig', sigOut(r), ['lead', 'board']); } return json(res, 200, { key: boardKey(r.key) }); }
    if (pm[2] === 'cam') return json(res, 200, { key: camKey(r.key) });
    if (pm[2] === 'lib') {
      // 자막 기기끼리 보관함을 맞춘다. 서버에는 잠시만 있고, 실제 보관은 각 기기가 한다.
      const b = JSON.parse((await raw(req, MAX_LIB)).toString() || '{}'), mine = new Map((Array.isArray(b.songs) ? b.songs : []).map(clean).filter(Boolean).map(x => [x.id, x]));
      const size = [...mine.values()].reduce((n, x) => n + (x.updated > (r.lib.get(x.id)?.updated || -1) ? JSON.stringify(x).length - (r.lib.has(x.id) ? JSON.stringify(r.lib.get(x.id)).length : 0) : 0), 0);
      if (r.libSize + size > MAX_LIB || libTotal + size > MAX_LIB_TOTAL) return json(res, 507, { error: 'full' });
      const got = merge(r.lib, [...mine.values()]); r.libSize += size; libTotal += size; r.touched = Date.now();
      if (got.length) cast(pm[1], 'lib', { songs: got, by: str(b.by, 40) }, ['lead']);
      return json(res, 200, { songs: b.all ? [...r.lib.values()].filter(x => x.updated > (mine.get(x.id)?.updated || -1)) : [] });
    }
    if (pm[2] === 'pair') {
      for (const [k, v] of pins) if (v.exp < Date.now() || v.code === pm[1]) pins.delete(k);
      let pin; do pin = String(crypto.randomInt(100000, 1000000)); while (pins.has(pin));
      pins.set(pin, { code: pm[1], key: r.key, exp: Date.now() + 300e3 }); return json(res, 200, { pin });
    }
    const data = await raw(req, MAX_IMG), type = imgType(data); if (!type) return json(res, 415, { error: 'type' });
    const id = crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);
    if (!r.imgs.has(id)) {
      if (r.imgs.size >= MAX_IMGS + 1 || imgTotal + data.length > MAX_IMG_TOTAL) return json(res, 507, { error: 'full' });
      r.imgs.set(id, { type, data }); imgTotal += data.length;
    }
    cast(pm[1], 'bg', { id }); return json(res, 200, { id });
  }

  // 카메라 연결: 휴대폰(cam)과 받는 화면(eye) 사이의 인사만 전한다. 영상은 서버를 거치지 않는다.
  const cm = p.match(/^\/api\/rooms\/(\d{5})\/rtc$/);
  if (cm) {
    const r = rooms.get(cm[1]), ID = /^[0-9a-f]{12}$/; if (!r) return json(res, 404, { error: 'gone' });
    if (!same(camKey(r.key), String(req.headers['x-cam-key'] || ''))) return json(res, 403, { error: 'key' });
    if (req.method === 'POST') {
      const b = await body(req), me = r.peers.get(b.from); if (!me) return json(res, 409, { error: 'peer' });
      if (typeof b.name === 'string') { me.name = str(b.name, 20).trim(); peersOut(r); return json(res, 200, { ok: true }); }
      if (typeof b.flip === 'boolean') { me.flip = b.flip; peersOut(r); return json(res, 200, { ok: true }); } // 좌우 반전: 받는 화면들이 휴대폰과 똑같이 뒤집는다
      // PC에서 카메라 끊기: 휴대폰에 알리고 목록에서 뺀다. 휴대폰에서 '카메라 켜기'를 다시 누르기 전에는 저절로 붙지 않는다
      if (typeof b.kick === 'string') {
        if (me.kind !== 'eye' || !ID.test(b.kick)) return json(res, 403, { error: 'kind' }); const c = r.peers.get(b.kick); if (c && c.kind !== 'cam') return json(res, 403, { error: 'kind' });
        if (r.kicked.size > 200) r.kicked.clear(); r.kicked.add(b.kick); if (c) { send(c.res, 'kick', {}); c.res.end(); r.peers.delete(b.kick); peersOut(r); } return json(res, 200, { ok: true });
      }
      const to = r.peers.get(b.to), d = b.data || {}; if (!to || to.kind === me.kind) return json(res, 404, { error: 'peer' });
      send(to.res, 'rtc', { from: b.from, data: { offer: str(d.offer, 60000) || undefined, answer: str(d.answer, 60000) || undefined, sid: str(d.sid, 20) } }); return json(res, 200, { ok: true });
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'method' });
    const q = url.searchParams, id = q.get('peer') || '', kind = q.get('kind') === 'cam' ? 'cam' : 'eye'; if (!ID.test(id)) return json(res, 400, { error: 'peer' });
    if (kind === 'cam' && r.kicked.has(id)) { if (q.get('fresh') !== '1') return json(res, 410, { error: 'kicked' }); r.kicked.delete(id); }
    const old = r.peers.get(id); if (!old && [...r.peers.values()].filter(x => x.kind === kind).length >= MAX_PEERS) return json(res, 503, { error: 'full' });
    let n = r.camNo.get(id) || Math.min(MAX_PEERS, int(+q.get('n'))); // 서버가 재시작돼도 쓰던 번호를 그대로 쓴다
    if (kind === 'cam') { const used = new Set([...r.peers].filter(([i, x]) => i !== id && x.kind === 'cam').map(([, x]) => x.n)); if (!n || used.has(n)) { n = 1; while (used.has(n)) n++; } if (r.camNo.size > 200) r.camNo.clear(); r.camNo.set(id, n); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    const me = { res, kind, n, name: str(q.get('name'), 20).trim(), low: q.get('low') === '1', still: q.get('still') === '1', flip: q.get('flip') === '1' }; r.peers.set(id, me); old?.res.end(); r.touched = Date.now(); peersOut(r);
    req.on('close', () => { if (r.peers.get(id) === me) { r.peers.delete(id); peersOut(r); } });
    return;
  }

  const m = p.match(/^\/api\/rooms\/(\d{5})(\/stream)?$/);
  if (m && m[2] && req.method === 'GET') {
    const code = m[1], set = streams.get(code) || new Set();
    if (set.size >= MAX_STREAMS) return json(res, 503, { error: 'full' });
    streams.set(code, set);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    const s = { res, role: ['lead', 'screen', 'board'].find(x => x === url.searchParams.get('role')) || 'view' };
    set.add(s);
    const r = rooms.get(code);
    if (r) { r.touched = Date.now(); send(res, 'state', { songs: r.songs, pos: r.pos, look: r.look, rev: r.rev }); if (s.role === 'lead' || s.role === 'board') send(res, 'sig', sigOut(r)); } else send(res, 'wait', {});
    cast(code, 'count', count(code));
    req.on('close', () => { set.delete(s); if (!set.size) streams.delete(code); else cast(code, 'count', count(code)); });
    return;
  }
  if (m && !m[2] && req.method === 'PUT') {
    const code = m[1], key = String(req.headers['x-leader-key'] || ''), b = await body(req);
    if (!/^[0-9a-f]{32}$/.test(key)) return json(res, 403, { error: 'key' });
    let r = rooms.get(code);
    if (r && !same(r.key, key)) return json(res, 403, { error: 'key' });
    if (!r) {
      // 서버가 재시작되면 자막 기기에 저장된 내용으로 같은 방을 되살린다
      if (!Array.isArray(b.songs)) return json(res, 404, { error: 'gone' });
      if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'full' });
      r = newRoom(key); rooms.set(code, r);
    }
    const wasAir = r.pos.air; r.touched = Date.now(); r.pos = cleanPos(b.pos); if (r.pos.air !== wasAir) peersOut(r);
    const by = str(b.by, 40);
    if (Array.isArray(b.songs)) { r.songs = cleanSongs(b.songs); { const had = r.look.cues; r.look = cleanLook(b.look); r.look.cues = newer(r.look.cues, had) || null; } r.rev = Number.isSafeInteger(b.rev) && b.rev > 0 ? b.rev : 0; for (const id of [...r.imgs.keys()]) if (!r.look.imgs.includes(id)) dropImg(r, id); cast(code, 'state', { songs: r.songs, pos: r.pos, look: r.look, rev: r.rev, by }); }
    else cast(code, 'pos', { ...r.pos, by });
    return json(res, 200, { ok: true, missing: r.look.imgs.filter(i => !r.imgs.has(i)) });
  }
  if (p.startsWith('/api/')) return json(res, 404, { error: 'not found' });

  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method' });
  if (p === '/app.webmanifest') { // 화면마다 다른 홈 화면 앱: 싱어, 연주자, 찬양 인도자, 카메라, 회중 화면
    const at = (url.searchParams.get('s') || '').match(/^\/\d{5}(?:\/(screen|board|cam))?$/), k = (url.searchParams.get('k') || '').match(/^[0-9a-f]{20}$/)?.[0]; if (!at) return json(res, 404, { error: 'not found' });
    const name = at[1] === 'cam' ? '예배 카메라' : at[1] === 'board' ? (k ? '찬양 인도자' : '싱크보드') : at[1] === 'screen' ? '회중 화면' : '싱어 가사', start = at[0] + (k ? '?k=' + k : ''), kind = at[1] === 'board' ? (k ? 'lead' : 'board') : at[1] || 'singer', icons = [['192', '192x192'], ['512', '512x512'], ['mask', '512x512', 'maskable']].map(([n, sizes, purpose]) => ({ src: `/icon-${kind}-${n}.png`, sizes, type: 'image/png', ...(purpose && { purpose }) }));
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.webmanifest'))), id: start, start_url: start, name, short_name: name, icons }));
  }
  const file = p === '/' || p === '/lead' || /^\/\d{5}(\/(screen|board|cam))?$/.test(p) ? 'index.html' : p.slice(1);
  if (!/^[\w-]+\.(html|js|css|svg|png|webmanifest)$/.test(file)) { res.writeHead(302, { Location: '/' }); return res.end(); }
  fs.readFile(path.join(PUB, file), (e, data) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    res.end(req.method === 'HEAD' ? undefined : file === 'sw.js' ? data.toString().replaceAll('__VER__', VER) : data);
  });
}
const server = http.createServer((req, res) => handle(req, res).catch(e => {
  if (!res.headersSent) json(res, e.status || (e instanceof SyntaxError ? 400 : 500), { error: 'failed' }); else res.end();
}));
setInterval(() => {
  for (const set of streams.values()) for (const s of set) send(s.res, 'hb', {});
  for (const r of rooms.values()) for (const x of r.peers.values()) send(x.res, 'hb', {});
}, 15000).unref();
setInterval(() => {
  for (const [c, r] of rooms) if (!streams.has(c) && Date.now() - r.touched > TTL) { for (const id of [...r.imgs.keys()]) dropImg(r, id); libTotal -= r.libSize; rooms.delete(c); }
}, 600e3).unref();
if (require.main === module) server.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
module.exports = server;
