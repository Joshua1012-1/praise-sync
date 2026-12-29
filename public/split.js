// 가사 → 페이지 나누기. 브라우저와 테스트에서 함께 씁니다.
(function (root) {
  const NAME = '(?:\\d+\\s*절|후렴|전주|간주|후주|프리\\s*코러스|코러스|벌스|브릿지|브리지|엔딩|인트로|아웃트로|태그|pre-?\\s*chorus|chorus|verse|bridge|intro|outro|ending|interlude|tag|[vcb]\\d)';
  const LABEL = new RegExp('^[(<【]?\\s*' + NAME + '\\s*\\d*\\s*(?:[(]?\\s*(?:[x×]\\s*\\d+|\\d+\\s*번|반복)\\s*[)]?)?\\s*[)>】]?\\s*[:.]?$', 'i');

  function labelOf(line) {
    const b = line.match(/^\[(.{1,20})\]$/);
    if (b) return b[1].trim();
    return LABEL.test(line) ? line.replace(/^[(<【\s]+|[>】:.\s]+$/g, '').replace(/^([^(]*)\)$/, '$1').trim() : null;
  }

  function chunk(lines, max) {
    const out = [];
    for (let i = 0; i < lines.length; i += max) out.push(lines.slice(i, i + max));
    // 마지막 페이지에 한 줄만 남으면 앞 페이지에서 한 줄을 가져온다
    const last = out[out.length - 1], prev = out[out.length - 2];
    if (prev && last.length === 1 && prev.length > 2) last.unshift(prev.pop());
    return out;
  }

  // join: 빈 줄에서 나누지 않고 구간 안에서 max줄씩 채운다
  function splitLyrics(text, max, join) {
    max = Math.min(8, Math.max(1, Number(max) || 4));
    const blocks = [];
    let label = '', used = true, cur = [];
    const flush = () => { if (cur.length) { blocks.push({ label, lines: cur }); cur = []; used = true; } };
    const closeLabel = () => { if (!used) blocks.push({ label, lines: [] }); };
    for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (!line) { flush(); continue; }
      if (/^[-=]{3,}$/.test(line)) { flush(); blocks.push({ cut: true }); continue; }
      const l = labelOf(line);
      if (l !== null) { flush(); closeLabel(); label = l; used = false; continue; }
      cur.push(line);
    }
    flush(); closeLabel();

    // 인터넷에서 복사하면 줄마다 빈 줄이 끼는 경우가 많다. 그때는 빈 줄을 무시한다.
    const real = blocks.filter(b => !b.cut && b.lines.length);
    let list = blocks;
    if (join || (max > 1 && real.length > 3 && real.every(b => b.lines.length === 1))) {
      list = [];
      for (const b of blocks) {
        const p = list[list.length - 1];
        if (p && !p.cut && !b.cut && p.label === b.label && p.lines.length && b.lines.length) p.lines.push(...b.lines);
        else list.push(b.cut ? b : { label: b.label, lines: [...b.lines] });
      }
    }
    const pages = [];
    for (const b of list) {
      if (b.cut) continue;
      if (!b.lines.length) pages.push({ label: b.label, lines: [] });
      else for (const lines of chunk(b.lines, max)) pages.push({ label: b.label, lines });
    }
    return pages;
  }
  root.splitLyrics = splitLyrics;
  if (typeof module !== 'undefined') module.exports = { splitLyrics };
})(typeof window !== 'undefined' ? window : globalThis);
