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
  const lyricLines = text => sectionsOf(text).flatMap(x => x.lines);

  // join: 빈 줄에서 나누지 않는다. pl: 페이지별로 직접 정한 줄 수
  function splitLyrics(text, max, join, pl) {
    max = Math.min(8, Math.max(1, Number(max) || 4));
    const secs = sectionsOf(text), own = readPl(pl), pages = [];
    // 인터넷에서 복사하면 줄마다 빈 줄이 끼는 경우가 많다. 그때는 빈 줄을 무시한다.
    const total = secs.reduce((n, x) => n + x.lines.length, 0), blocks = secs.reduce((n, x) => n + (x.lines.length ? x.soft.size + 1 : 0), 0);
    if (max > 1 && total > 3 && blocks === total) join = true;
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
    const m = readPl(pl); if (!m.size) return '';
    const a = lyricLines(before), b = lyricLines(after); let p = 0, q = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
    const out = new Map(); for (const [k, n] of m) if (k <= p && k < b.length) out.set(k, n); else if (k >= a.length - q) out.set(k + b.length - a.length, n);
    return writePl(out);
  }
  Object.assign(splitLyrics, { readPl, writePl, movePl });
  root.splitLyrics = splitLyrics;
  if (typeof module !== 'undefined') module.exports = { splitLyrics };
})(typeof window !== 'undefined' ? window : globalThis);
