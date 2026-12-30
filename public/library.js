// 찬양 보관함: 검색, 병합, 백업 파일, PPT 불러오기. 화면과 무관한 부분만 둔다.
(function (root) {
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const flat = s => String(s || '').normalize('NFC').toLowerCase().replace(/[\s.,!?'"“”‘’·\-_()[\]]/g, '');
  const cho = s => [...flat(s)].map(c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : c; }).join('');
  function search(items, q) {
    const live = items.filter(s => !s.deleted && s.kind !== 'set'), f = flat(q), byNew = (a, b) => (b.used || b.updated) - (a.used || a.updated);
    if (!f) return live.sort(byNew);
    const onlyCho = [...f].every(c => CHO.includes(c));
    const score = s => { const t = flat(s.title); if (t === f) return 5; if (t.startsWith(f)) return 4; if (t.includes(f)) return 3; if (onlyCho) { const c = cho(s.title); return c.startsWith(f) ? 2.5 : c.includes(f) ? 2 : 0; } return flat(s.lyrics).includes(f) ? 1 : 0; };
    return live.map(s => [score(s), s]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || byNew(a[1], b[1])).map(x => x[1]);
  }
  const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const num = v => Number.isFinite(v) && v > 0 ? Math.min(v, Date.now() + 864e5) : 0;
  const cleanPl = v => typeof v === 'string' && v.length < 1500 && /^\d{1,4}:[1-8](,\d{1,4}:[1-8])*$/.test(v) ? v : '';
  const cleanTags = v => typeof v === 'string' && v.length < 3000 && /^\d{1,4}:[^,:<>]{1,12}(,\d{1,4}:[^,:<>]{1,12})*$/.test(v) ? v : '';
  function clean(s) {
    if (!s || !/^[\w-]{4,40}$/.test(s.id || '')) return null;
    if (s.deleted) return { id: s.id, updated: num(s.updated), deleted: true };
    if (s.kind === 'set') return { id: s.id, kind: 'set', title: txt(s.title, 60), songs: (Array.isArray(s.songs) ? s.songs : []).slice(0, 80).map(x => clean({ ...x, kind: '', id: x?.id })).filter(x => x && !x.deleted), look: cleanLook(s.look), updated: num(s.updated) };
    return { id: s.id, title: txt(s.title, 120), key: txt(s.key, 20), lyrics: txt(s.lyrics, 20000), lines: Number.isInteger(s.lines) && s.lines >= 0 && s.lines <= 8 ? s.lines : 0, size: Number.isFinite(s.size) && s.size >= 40 && s.size <= 160 ? s.size : 0, font: fontKey(s.font), color: hex(s.color), sub: txt(s.sub, 120), bg: txt(s.bg, 40), pl: cleanPl(s.pl), tags: cleanTags(s.tags), ...(s.skip === true && { skip: true }), ...(Number.isInteger(s.start) && s.start > 0 && s.start < 1e4 && { start: s.start }), updated: num(s.updated), used: num(s.used) };
  }
  const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '', fontKey = v => /^(-|[a-z]{2,20})$/.test(v) ? v : '';
  const cleanType = t => ({ font: fontKey(t?.font), size: t?.size >= 40 && t.size <= 200 ? t.size : 100, ssize: t?.ssize >= 40 && t.ssize <= 250 ? t.ssize : 100, color: hex(t?.color), pos: /^[tmb][lcr]$/.test(t?.pos) ? t.pos : 'mc' });
  // 리스트에 함께 저장하는 자막 설정
  function cleanLook(l) {
    const o = {}; for (const k of ['name', 'theme', 'font', 'bg', 'pos']) o[k] = txt(l?.[k], 40);
    for (const k of ['lines', 'size', 'lh', 'ls', 'dim', 'airDim', 'trans']) if (Number.isFinite(l?.[k])) o[k] = l[k];
    o.join = !!l?.join; o.noTitle = !!l?.noTitle; o.noIntro = !!l?.noIntro; o.color = hex(l?.color); o.tt = cleanType(l?.tt); const w = l?.wait; if (w) o.wait = { ...cleanType(w), title: txt(w.title, 120), sub: txt(w.sub, 160), bg: txt(w.bg, 40), dim: Number.isFinite(w.dim) ? w.dim : 30, only: !!w.only }; o.imgs = (Array.isArray(l?.imgs) ? l.imgs : []).filter(i => /^[0-9a-f]{16}$/.test(i)).slice(0, 8); return o;
  }
  // 같은 곡은 나중에 고친 쪽을 남긴다. 바뀐 곡 목록을 돌려준다.
  function merge(map, list) {
    const out = [];
    for (const raw of Array.isArray(list) ? list.slice(0, 3000) : []) { const s = clean(raw), old = s && map.get(s.id); if (s && (!old || s.updated > old.updated)) { map.set(s.id, s); out.push(s); } }
    return out;
  }

  // 백업 파일 불러오기: 지운 곡은 되살리고, 남아 있는 곡은 더 나중에 고친 쪽을 남긴다
  function restore(map, list) {
    return merge(map, (Array.isArray(list) ? list : []).map(s => { const old = map.get(s?.id); return old?.deleted && !s.deleted ? { ...s, updated: Math.max(Date.now(), old.updated + 1) } : s; }));
  }

  /* PPT(.pptx) 읽기: 슬라이드 한 장을 한 페이지로 */
  async function unzip(buf) {
    const v = new DataView(buf), b = new Uint8Array(buf), dec = new TextDecoder(); let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    const files = new Map(); let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const n = v.getUint16(p + 28, true), name = dec.decode(b.subarray(p + 46, p + 46 + n));
      files.set(name, { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) }); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async name => {
      const f = files.get(name); if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), part = b.subarray(s, s + f.size);
      const t = f.how === 0 ? dec.decode(part) : await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return new DOMParser().parseFromString(t, 'application/xml');
    };
  }
  async function readPptx(buf) {
    const get = await unzip(buf), pres = await get('ppt/presentation.xml'), rels = await get('ppt/_rels/presentation.xml.rels'); if (!pres || !rels) throw new Error('pptx');
    const to = new Map([...rels.getElementsByTagName('Relationship')].map(r => [r.getAttribute('Id'), r.getAttribute('Target')])), pages = [];
    for (const s of pres.getElementsByTagName('p:sldId')) {
      const x = await get('ppt/' + (to.get(s.getAttribute('r:id')) || '').replace(/^\/?(ppt\/)?/, '')); if (!x) continue;
      const lines = [];
      for (const p of x.getElementsByTagName('a:p')) {
        let up = p; while (up && up.nodeName !== 'p:sp') up = up.parentNode;
        if (up && ['sldNum', 'ftr', 'dt'].includes(up.getElementsByTagName('p:ph')[0]?.getAttribute('type'))) continue;
        let t = ''; for (const n of p.getElementsByTagName('*')) if (n.nodeName === 'a:t') t += n.textContent; else if (n.nodeName === 'a:br') t += '\n';
        lines.push(...t.split(/[\n\v]/).map(l => l.trim()).filter(Boolean));
      }
      if (lines.length) pages.push(lines.join('\n'));
    }
    return pages.join('\n---\n');
  }
  root.LIB = { search, clean, cleanLook, cleanPl, cleanTags, merge, restore, readPptx };
  if (typeof module !== 'undefined') module.exports = root.LIB;
})(typeof window !== 'undefined' ? window : globalThis);
