// 가사 → 페이지 나누기. 브라우저와 테스트에서 함께 씁니다.
(function (root) {
  const NAME = '(?:\\d+\\s*절|후렴|전주|간주|후주|프리\\s*코러스|코러스|벌스|브릿지|브리지|엔딩|인트로|아웃트로|태그|pre-?\\s*chorus|chorus|verse|bridge|intro|outro|ending|interlude|tag|[vcb]\\d)';
  const LABEL = new RegExp('^[(<【]?\\s*' + NAME + '\\s*\\d*\\s*(?:[(]?\\s*(?:[x×]\\s*\\d+|\\d+\\s*번|반복)\\s*[)]?)?\\s*[)>】]?\\s*[:.]?$', 'i');

  function labelOf(line) {
    const b = line.match(/^\[(.{1,20})\]$/);
    if (b) return b[1].trim();
    return LABEL.test(line) ? line.replace(/^[(<【\s]+|[>】:.\s]+$/g, '').replace(/^([^(]*)\)$/, '$1').trim() : null;
  }

  // "12:3,20:2" → 12번째 줄에서 시작하는 페이지는 3줄, 20번째 줄에서 시작하는 페이지는 2줄
  const pairs = v => String(v || '').split(',').map(x => { const i = x.indexOf(':'); return [Number(x.slice(0, i)), x.slice(i + 1)]; }).filter(([a, b]) => a >= 0 && b);
  const readPl = pl => new Map(String(pl || '').split(',').map(x => x.split(':').map(Number)).filter(([a, n]) => a >= 0 && n >= 1 && n <= 8));
  const writePl = m => [...m].sort((a, b) => a[0] - b[0]).map(x => x.join(':')).join(',');

  function sectionsOf(text) {
    // 구간(이름이나 ---로 나뉨)마다 가사 줄과, 빈 줄이 있던 자리(soft)를 모은다
    const out = []; let sec = null, gap = false;
    const open = label => { sec = { label, lines: [], soft: new Set() }; out.push(sec); gap = false; };
    let named = '';
    for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (!line) { gap = true; continue; }
      if (/^[-=]{3,}$/.test(line)) { if (sec && sec.lines.length) sec = null; continue; }
      const l = labelOf(line);
      if (l !== null) { named = l; open(l); sec.named = true; continue; }
      if (!sec) open(named);
      if (gap && sec.lines.length) sec.soft.add(sec.lines.length);
      gap = false; sec.lines.push(line);
    }
    return out;
  }
  const blockKey = l => l.join('').replace(/\s/g, '').toLowerCase();
  // 이름을 적지 않은 곡: 똑같이 반복되는 부분은 후렴, 그 사이는 1절, 2절로 본다
  function autoLabel(secs) {
    if (secs.some(x => x.named)) return secs;
    const blocks = [];
    for (const x of secs) { let a = 0; for (let i = 1; i <= x.lines.length; i++) if (i === x.lines.length || x.soft.has(i)) { blocks.push({ sec: x, a, b: i, key: blockKey(x.lines.slice(a, i)) }); a = i; } }
    const n = new Map(); for (const b of blocks) if (b.key.length >= 8) n.set(b.key, (n.get(b.key) || 0) + 1);
    const again = b => (n.get(b.key) || 0) > 1;
    if (blocks.length < 3 || !blocks.some(again) || blocks.every(again)) return secs;
    const out = []; let verse = 0, last = null;
    for (const b of blocks) {
      const ch = again(b), cur = out[out.length - 1], label = ch ? '후렴' : last === false ? cur.label : ++verse + '절';
      if (cur && cur.label === label && cur.sec === b.sec && last === ch) { cur.soft.add(cur.lines.length); cur.lines.push(...b.sec.lines.slice(b.a, b.b)); }
      else out.push({ sec: b.sec, label, lines: b.sec.lines.slice(b.a, b.b), soft: new Set() });
      last = ch;
    }
    return out;
  }
  // 카드에서 직접 고른 이름을 입힌다. 이름은 그 덩어리(빈 줄 전까지)에만 적용된다.
  function applyTags(secs, tags, join) {
    const m = new Map(pairs(tags)); if (!m.size) return secs;
    const out = []; let at = 0;
    for (const x of secs) {
      const n = x.lines.length; if (!n) { out.push(x); continue; }
      const mark = Array(n).fill(null);
      for (let i = 0; i < n; i++) if (m.has(at + i)) { const t = { label: m.get(at + i) === '-' ? '' : m.get(at + i) }; for (let k = i; k < n && (k === i || !(m.has(at + k) || (!join && x.soft.has(k)))); k++) mark[k] = t; }
      for (let a = 0, i = 1; i <= n; i++) if (i === n || mark[i] !== mark[a]) { out.push({ label: mark[a] ? mark[a].label : x.label, lines: x.lines.slice(a, i), soft: new Set([...x.soft].filter(k => k > a && k < i).map(k => k - a)) }); a = i; }
      at += n;
    }
    return out;
  }
  const lyricLines = text => sectionsOf(text).flatMap(x => x.lines);

  // join: 빈 줄에서 나누지 않는다. pl: 페이지별로 직접 정한 줄 수
  function splitLyrics(text, max, join, pl, tags) {
    max = Math.min(8, Math.max(1, Number(max) || 4));
    let secs = sectionsOf(text); const own = readPl(pl), pages = [];
    // 인터넷에서 복사하면 줄마다 빈 줄이 끼는 경우가 많다. 그때는 빈 줄을 무시한다.
    const total = secs.reduce((n, x) => n + x.lines.length, 0), blocks = secs.reduce((n, x) => n + (x.lines.length ? x.soft.size + 1 : 0), 0);
    if (max > 1 && total > 3 && blocks === total) join = true; else secs = autoLabel(secs);
    secs = applyTags(secs, tags, join);
    let at = 0;
    for (const { label, lines, soft } of secs) {
      if (!lines.length) { pages.push({ label, lines: [], at }); continue; }
      for (let i = 0; i < lines.length;) {
        const left = lines.length - i, mine = own.get(at + i); let n;
        if (mine) n = Math.min(mine, left);
        else {
          let run = left; if (!join) for (let k = 1; k < left; k++) if (soft.has(i + k)) { run = k; break; }
          n = run <= max ? run : run - max === 1 && max > 2 ? max - 1 : max; // 한 줄만 외톨이로 남기지 않는다
        }
        pages.push({ label, lines: lines.slice(i, i + n), at: at + i, left, own: !!mine }); i += n;
      }
      at += lines.length;
    }
    return pages;
  }
  // 가사를 고쳐도 직접 정한 줄 수가 같은 가사를 따라가게 한다
  function movePl(pl, before, after) {
    const m = pairs(pl); if (!m.length) return '';
    const a = lyricLines(before), b = lyricLines(after); let p = 0, q = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
    const out = new Map(); for (const [k, n] of m) if (k <= p && k < b.length) out.set(k, n); else if (k >= a.length - q) out.set(k + b.length - a.length, n);
    return writePl(out);
  }
  // 빈 줄이나 ---로 나뉜 덩어리가 시작하는 줄 번호
  function starts(text) { const out = []; let at = 0; for (const x of sectionsOf(text)) { if (x.lines.length) out.push(at, ...[...x.soft].map(k => at + k)); at += x.lines.length; } return out.sort((a, b) => a - b); }
  Object.assign(splitLyrics, { readPl, writePl, movePl, pairs, starts });
  root.splitLyrics = splitLyrics;
  if (typeof module !== 'undefined') module.exports = { splitLyrics };
})(typeof window !== 'undefined' ? window : globalThis);
