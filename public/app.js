(() => {
const app = document.getElementById('app');
const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && !k.includes('-')) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// 올린 사진·GIF는 이 기기에도 보관해서 서버가 재시작되면 다시 올린다
const pics = (() => {
  let db; const open = () => db ||= new Promise((ok, no) => { const q = indexedDB.open('praise', 1); q.onupgradeneeded = () => q.result.createObjectStore('pics'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  const run = async (mode, f) => { try { const d = await open(); return await new Promise((ok, no) => { const q = f(d.transaction('pics', mode).objectStore('pics')); q.onsuccess = () => ok(q.result); q.onerror = no; }); } catch { return null; } };
  return { get: k => run('readonly', s => s.get(k)), put: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)) };
})();
const toastEl = document.getElementById('toast');
let toastT;
function toast(msg, act, fn) {
  const t = toastEl; ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t); // 창이 열려 있으면 그 위에 보이게
  t.replaceChildren(h('span', { style: 'padding-right:8px' }, msg), ...(act ? [h('button', { onclick: () => { t.className = ''; fn(); } }, act)] : []));
  t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', act ? 6000 : 2600);
}

/* ---------- 홈 화면 앱 ---------- */
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller, t0 = Date.now(); let done = false, late = false;
  navigator.serviceWorker.register('/sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  // 새 버전이 오면 첫 화면이거나 방금 연 때만 바로 바꾼다. 예배 진행 중에는 건드리지 않는다.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || done) return; const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName); if (!typing && (location.pathname === '/' || Date.now() - t0 < 8000)) { done = true; location.reload(); } else late = true; });
  // 켜 둔 채 지내던 싱어·연주자·인도자 화면은, 다른 앱에 다녀오거나 잠금을 푼 순간에 새 버전으로 바꾼다
  document.addEventListener('visibilitychange', () => { if (!document.hidden && late && !done && /^\/\d{5}(\/board)?$/.test(location.pathname) && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { done = true; location.reload(); } });
}
// iOS 26부터는 맨 위에 불투명한 고정 띠가 없으면 시스템이 상단을 흐리게 덮는다
if (navigator.standalone) document.documentElement.classList.add('ios-app');
// 홈 화면 앱인데 화면이 상태 표시줄 밑까지 올라가 있고, iOS가 그 높이를 알려 주지 않는 기기(노치 있는 아이폰 등)는 직접 내려 준다
function topGap() {
  const root = document.documentElement; if (!navigator.standalone) return; const t = h('div', { style: 'position:fixed;top:0;height:env(safe-area-inset-top,0px)' }); document.body.append(t); const env = t.offsetHeight; t.remove();
  const tall = Math.max(screen.width, screen.height), under = innerHeight > innerWidth && !env && innerHeight > tall - 15; root.classList.toggle('under-bar', under); root.style.setProperty('--bar', (tall >= 812 ? 50 : 22) + 'px');
}
// 키보드나 회전 뒤에 화면이 위로 밀린 채 남지 않게 되돌린다
const settle = () => { if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && (scrollY || window.visualViewport?.offsetTop)) scrollTo(0, 0); };
for (const ev of ['resize', 'orientationchange', 'pageshow', 'load']) addEventListener(ev, () => { topGap(); setTimeout(() => { topGap(); settle(); }, 300); }); visualViewport?.addEventListener('scroll', settle); visualViewport?.addEventListener('resize', settle); addEventListener('scroll', settle);
const THEMES = { '': ['보라', '#2b1d4f', '#1a1133', '#f08cab'], sea: ['깊은 바다', '#0f3d5c', '#082538', '#7ed3ea'], forest: ['숲', '#1d4635', '#0f281e', '#f0c75e'], wine: ['포도주', '#5a1730', '#33091a', '#f6b79f'], ink: ['먹', '#2d2d31', '#161619', '#ffd166'], sunset: ['노을', '#7a3018', '#431809', '#ffc58f'], sky: ['하늘', '#1f5fae', '#12386b', '#ffd95c'], rose: ['장미', '#8a2f5b', '#4d1732', '#ffc4de'], olive: ['올리브', '#4d5423', '#2a2e10', '#f4dc8a'], gold: ['밤과 금', '#1c2745', '#0e1427', '#e8bf5a'] };
let edge = 'main', themeId = null;
// 아이폰은 앱을 연 순간의 색을 상태 표시줄(시계, 배터리)에 붙잡아 둔다 → 지난번 색을 기억해 처음부터 그 색으로 열고, 달라지면 색 정보를 새로 끼워 다시 읽게 한다
const lastTint = (x => x?.p === location.pathname ? x : null)(store.get('praise.tint')); let shade = '';
function tint(c) {
  edge = c; const t = THEMES[themeId] || THEMES[''], v = c === 'main' ? t[1] : c === 'deep' ? t[2] : c; if (v === shade) return; shade = v;
  document.documentElement.style.setProperty('--edge', v); const old = document.querySelector('meta[name=theme-color]'), m = old.cloneNode(); m.content = v; old.replaceWith(m); const e = document.getElementById('edge'); if (e) e.replaceWith(e.cloneNode());
  store.set('praise.tint', { p: location.pathname, c: v, th: themeId || '' });
}
// 홈 화면 앱을 처음 열었는데 자막 담당이 고른 색이 기억과 다르면, 바로 한 번만 다시 열어 위쪽 색까지 맞춘다
const bornAt = Date.now(), born = lastTint?.c; function matchBar() { if (!navigator.standalone || shade === born || Date.now() - bornAt > 8000) return; try { if (sessionStorage.getItem('praise.bar') === shade) return; sessionStorage.setItem('praise.bar', shade); if (store.get('praise.tint')?.c !== shade) return; } catch { return; } location.reload(); }
function useTheme(id) { id = THEMES[id] ? id : ''; if (id === themeId) return; themeId = id; const t = THEMES[id], st = document.documentElement.style; st.setProperty('--violet', t[1]); st.setProperty('--deep', t[2]); st.setProperty('--rose', t[3]); tint(edge); }
// 글자를 꾹 눌러도 메뉴가 뜨지 않게 한다 (입력칸은 붙여 넣어야 하므로 제외)
document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea,a[href]') && matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
// 두 손가락이나 두 번 누르기로 화면이 확대되지 않게 한다
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
let tapAt = 0; document.addEventListener('touchend', e => { const now = Date.now(), quick = now - tapAt < 320; tapAt = now; if (quick && e.cancelable && !e.target.closest?.('button,a,input,textarea,select,label,summary')) e.preventDefault(); }, { passive: false });
document.addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) scrollTo(0, 0); }, 60)); // 키보드가 닫힌 뒤 화면이 밀려 있지 않게
const roomKey = () => (location.hash.match(/^#([0-9a-f]{20})$/) || location.search.match(/[?&]k=([0-9a-f]{20})(?:&|$)/) || [])[1];
const WIDE = 700; // 이보다 넓으면 태블릿·PC 배치
const installed = () => navigator.standalone || ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode:${m})`).matches && !document.fullscreenElement);
let askInstall = null, onInstall = () => {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInstall = e; onInstall(); });
addEventListener('appinstalled', () => { askInstall = null; onInstall(); toast('홈 화면에 추가했어요.'); });
async function install() {
  if (askInstall) { const e = askInstall; askInstall = null; e.prompt(); return; }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inApp = /KAKAOTALK|NAVER|Instagram|FBAN|Line\//i.test(navigator.userAgent), had = store.get('praise.lead');
  const steps = inApp ? ['이 창은 다른 앱 안에서 열린 창이라 추가할 수 없어요.', '메뉴에서 “다른 브라우저로 열기”를 누르세요.', '사파리나 크롬에서 다시 “홈 화면에 추가”를 누르세요.']
    : ios ? ['사파리에서 공유 버튼(네모에서 위로 나가는 화살표)을 누르세요.', '“홈 화면에 추가”를 누르세요.', '오른쪽 위 “추가”를 누르면 끝입니다.', ...(had ? ['홈 화면 앱은 사파리와 저장 공간이 따로입니다. 지금 목록을 옮기려면 사파리의 공유 > PC에서 넘기기에서 6자리 번호를 받아 앱에 입력하세요.'] : [])]
    : ['브라우저 메뉴(점 세 개)를 누르세요.', '“홈 화면에 추가” 또는 “앱 설치”를 누르세요.'];
  const d = h('dialog', { className: 'sheet', onclose: () => d.remove() }, h('h2', {}, '홈 화면에 추가'), h('ol', {}, steps.map(t => h('li', {}, t))), h('button', { className: 'main', onclick: () => d.close() }, '확인')); document.body.append(d); d.showModal();
}

/* ---------- 연결 ---------- */
function connect(code, role, on) {
  let es, last = 0;
  const open = () => {
    es?.close(); last = Date.now();
    es = new EventSource(`/api/rooms/${code}/stream?role=${role}`);
    for (const ev of ['state', 'pos', 'count', 'wait', 'bg', 'sig', 'cues', 'lib', 'hb']) es.addEventListener(ev, e => {
      last = Date.now(); on.line(true); on[ev]?.(JSON.parse(e.data));
    });
    es.onerror = () => { on.line(false); if (es.readyState === 2) last = Math.min(last, Date.now() - 37000); };
  };
  open();
  // 신호가 끊겼거나 화면이 다시 켜지면 새로 연결한다
  setInterval(() => { if (Date.now() - last > 40000) { on.line(false); open(); } }, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 16000) open(); });
  addEventListener('online', open);
  addEventListener('offline', () => on.line(false));
  setInterval(() => fetch('/api/ping').catch(() => {}), 240000); // 무료 서버가 예배 중에 잠들지 않게
}
let lock;
async function keepAwake() { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('click', keepAwake);

/* ---------- 가사 계산 ---------- */
const RULE = { lines: 4, join: false, intro: true, font: '' }; // 모든 곡에 적용되는 나누기 설정
const cache = new Map();
function pagesOf(s) {
  if (!s) return [];
  const n = s.lines || RULE.lines, k = n + '|' + RULE.join + '|' + (s.pl || '') + '|' + (s.tags || '') + '|' + s.lyrics;
  if (!cache.has(k)) { if (cache.size > 300) cache.clear(); cache.set(k, splitLyrics(s.lyrics, n, RULE.join, s.pl, s.tags)); }
  return cache.get(k);
}
// 곡마다 다르게: 제목 화면을 띄울지(skip), 어디서 시작할지(start: 가사의 몇째 줄). 앞 곡에서 이어 부를 때 쓴다
const introOn = s => RULE.intro && !!s && !s.skip;
const startPage = s => { if (!s?.start) return 0; let i = 0; pagesOf(s).forEach((g, k) => { if (g.lines.length && g.at <= s.start) i = k; }); return i; };
const clampPos = (songs, p) => {
  const song = Math.max(0, Math.min(p.song, songs.length - 1)), s = songs[song];
  return { song, page: p.title ? startPage(s) : Math.max(0, Math.min(p.page, pagesOf(s).length - 1)), blank: !!p.blank, black: !!p.black, title: !!p.title && introOn(s), wait: !!p.wait };
};
const startOf = song => ({ song, page: 0, blank: false, title: true }); // 곡의 맨 처음: 제목 화면 (꾸미기에서 끄면 첫 가사)
/* ---------- 글씨체 ---------- */
const FONTS = {
  '': ['기본 고딕', 'IBM Plex Sans KR', 700], black: ['굵은 제목체', 'Black Han Sans', 400], dohyeon: ['도현체', 'Do Hyeon', 400], jua: ['주아체', 'Jua', 400],
  batang: ['고운바탕', 'Gowun Batang', 700], myeongjo: ['나눔명조', 'Nanum Myeongjo', 800], hahmlet: ['함렛', 'Hahmlet', 700], song: ['송명', 'Song Myung', 400],
  gaegu: ['개구체', 'Gaegu', 700], gamja: ['감자꽃', 'Gamja Flower', 400], pen: ['나눔 펜글씨', 'Nanum Pen Script', 400], brush: ['나눔 붓글씨', 'Nanum Brush Script', 400]
};
const fontId = s => s?.font ? (s.font === '-' ? '' : s.font) : RULE.font; // 곡에 따로 정한 글씨체가 먼저 ('-'는 기본 고딕을 따로 고른 것)
function face(box, s) { const id = fontId(s); loadFont(id); box.style.setProperty('--lyric', fontCss(id)); box.style.setProperty('--lyricw', fontOf(id)[2]); return id; }
const fontOf = id => FONTS[id] || FONTS[''];
const fontCss = id => `"${fontOf(id)[1]}","IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function loadFont(id) {
  if (!id || !FONTS[id] || document.getElementById('font-' + id)) return;
  const [, fam, w] = FONTS[id];
  document.head.append(h('link', { id: 'font-' + id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${fam.replace(/ /g, '+')}:wght@${w}&display=swap` }));
}
function useLook(look) {
  const id = look.font, st = document.documentElement.style, [v, x] = look.pos || 'mc';
  RULE.lines = look.lines || 4; RULE.join = !!look.join; RULE.intro = !look.noIntro; RULE.font = id; loadFont(id); useTheme(look.theme);
  st.setProperty('--lh', (look.lh || 142) / 100); st.setProperty('--ls', (look.ls || 0) / 100 + 'em'); st.setProperty('--size', (look.size || 100) / 100);
  st.setProperty('--v', { t: 'start', m: 'center', b: 'end' }[v]); st.setProperty('--h', { l: 'start', c: 'center', r: 'end' }[x]);
 st.setProperty('--lyric', fontCss(id)); st.setProperty('--lyricw', fontOf(id)[2]);
}
// 부를 곡의 글자를 미리 받아 두어 인터넷이 끊겨도 글씨체가 그대로 나오게 한다
function primeFont(songs, look) {
  const by = new Map(); for (const s of songs) { const id = s.font ? (s.font === '-' ? '' : s.font) : look.font || ''; by.set(id, (by.get(id) || '') + s.title + s.lyrics); }
  for (const [id, all] of by) { loadFont(id); const [, fam, w] = fontOf(id), text = [...new Set(all)].join(''), run = () => document.fonts?.load(`${w} 20px "${fam}"`, text).catch(() => {}); document.getElementById('font-' + id)?.addEventListener('load', run, { once: true }); if (text) run(); }
}
let fontT; const onFonts = fn => document.fonts?.addEventListener?.('loadingdone', () => { clearTimeout(fontT); fontT = setTimeout(fn, 60); });

/* ---------- 구간과 신호 ---------- */
// 이어지는 같은 이름의 페이지를 한 구간으로 묶는다
function partsOf(s) {
  const out = [];
  pagesOf(s).forEach((g, i) => { const l = out[out.length - 1]; if (l && l.label === g.label) l.to = i; else out.push({ label: g.label, from: i, to: i }); });
  return out;
}
const toward = w => { const c = w.charCodeAt(w.length - 1) - 0xac00, j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j && j !== 8 ? '으로' : '로'); };
const agoText = ms => ms < 60000 ? Math.floor(ms / 1000) + '초 전' : Math.floor(ms / 60000) + '분 전';
const FRESH = 5000; // 찬양 인도자 신호가 떠 있는 시간
function qrSvg(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.innerHTML = q.createSvgTag({ cellSize: 8, margin: 32, scalable: true }); return d.firstChild; }

const NOLOOK = { cues: null, name: '', theme: '', noTitle: false, noIntro: false, airDim: 25, trans: 900, color: '', tt: { font: '', size: 100, ssize: 100, color: '', pos: 'mc' }, wait: { title: '', sub: '', bg: '', dim: 30, only: false, font: '', size: 100, ssize: 100, color: '', pos: 'mc' }, lines: 4, join: false, size: 100, lh: 142, ls: 0, pos: 'mc', font: '', bg: '', dim: 0, imgs: [] };
const bgOf = (s, look) => s?.bg && (BG.presets[s.bg] || BG.isImg(s.bg) || s.bg === 'cam') ? s.bg : look.bg; // 없어진 배경을 쓰던 곡은 모든 곡의 배경을 따른다
const titleOf = s => s?.title || '제목 없는 곡';
function step(songs, p, d) {
  let { song, page, title, wait } = clampPos(songs, p);
  if (wait) return d > 0 ? { ...p, wait: false, blank: false, black: false } : null; // 예배 전 화면 다음은 그 뒤에 준비된 화면
  if (title && d > 0 && pagesOf(songs[song]).length) return { song, page, blank: false };
  const top = d < 0 && !title && page === startPage(songs[song]); // 시작한 곳에서 뒤로 가면 제목 화면, 제목이 없으면 앞 곡
  if (top && introOn(songs[song])) return startOf(song);
  page += title || top ? d * 1e4 : d;
  if (page >= 0 && page < pagesOf(songs[song]).length) return { song, page, blank: false };
  for (song += d; song >= 0 && song < songs.length; song += d) {
    const n = pagesOf(songs[song]).length;
    if (n) return d > 0 ? startOf(song) : { song, page: n - 1, blank: false };
  }
  return null;
}
// 회중 화면과 똑같은 16:9 무대. 자막의 미리보기도 이것을 써서 보이는 대로 나간다.
const modeOf = p => p.wait ? 'wait' : p.title ? 'title' : '';
function waitText(w) { const d = new Date(); return [w?.title || `${d.getMonth() + 1}월 ${d.getDate()}일 예배`, w?.sub || '']; }
// 지금 화면에 깔 배경: [배경, 어둡기, 사진만 보이기]
function sceneBg(s, look, wait) {
  if (!wait) return [bgOf(s, look), look.dim, false];
  const w = look.wait || NOLOOK.wait, only = w.only && BG.isImg(w.bg); return w.bg ? [w.bg, only ? 0 : w.dim, only] : [look.bg, look.dim, false];
}
// 카메라를 골라 두었으면 배경 대신 카메라가 나간다. 연결이 끊긴 동안에는 원래 배경이 나온다
function airBg(base, pos, look) { const a = pos.air; return a && !(pos.wait && look.wait?.bg) && (a === 'cam' || RTC.stream(a.slice(2))) ? [a, look.airDim ?? 25, false, !!pos.cut] : [...base, !!pos.cut]; }
// 곡 제목이나 예배 이름을 크게 한가운데 쓴다
function cover(box, big, small, o = {}) {
  const [v, x] = o.pos || 'mc', em = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 1 : .6), 0), k = JSON.stringify([big, small, o.size, o.ssize, o.pos]); if (box.firstChild?.dataset?.cover === k && box.children.length === 1) return;
  const el = h('div', { className: 'cover', style: `--n:${Math.max(4, ...big.split('\n').map(em))};--k:${(o.size || 100) / 100};--ks:${(o.ssize || 100) / 100};--cv:${{ t: 'flex-start', m: 'center', b: 'flex-end' }[v]};--ch:${{ l: 'flex-start', c: 'center', r: 'flex-end' }[x]};--ca:${{ l: 'left', c: 'center', r: 'right' }[x]}` }, h('div', {}, h('b', {}, big), small && h('small', {}, small))); el.dataset.cover = k; box.replaceChildren(el);
}
function drawCover(box, mode, s, look, only) {
  const t = look.tt || NOLOOK.tt, w = look.wait || NOLOOK.wait;
  if (mode === 'title') { face(box, t.font ? t : s); return cover(box, titleOf(s), s?.sub || '', t); }
  face(box, w); if (only) box.replaceChildren(); else cover(box, ...waitText(w), w);
}
// 글자 색: 곡이나 화면에 따로 정한 색이 먼저. 어두운 색이면 그림자를 밝게 해서 읽히게 한다
const COLORS = [['#ffffff', '흰색'], ['#fff3c4', '크림'], ['#ffd84d', '노랑'], ['#e8c27a', '금색'], ['#ffb3c7', '분홍'], ['#a8e6ff', '하늘'], ['#b8f2c2', '연두'], ['#111111', '검정']];
const inkOf = (s, look, mode) => (mode === 'wait' ? look.wait?.color : mode === 'title' ? s?.color || look.tt?.color : s?.color) || look.color || '#ffffff';
function ink(el, c) { const n = parseInt(c.slice(1), 16), lum = ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; el.style.setProperty('--tc', c); el.classList.toggle('darkink', lum < .4); }
// 곡이 바뀔 때: 앞 곡의 글자는 서서히 사라지고 새 곡이 서서히 나타난다. 같은 곡 안에서는 바로 넘어간다
function fader(els) {
  let key = null, spot = '';
  return { key: () => key, next(k, at, ms) {
    const first = key === null, move = k !== key, same = !move && at === spot; key = k; spot = at; const old = els[0].parentNode?.querySelectorAll('.ghost') || [];
    if (!same) { old.forEach(g => g.remove()); for (const e of els) for (const a of e.getAnimations?.() || []) a.cancel(); }
    if (first || !move || !ms || !els[0].animate) return () => {};
    for (const e of els) {
      if (!e.childNodes.length || !e.offsetWidth) continue; const g = e.cloneNode(true); g.classList.add('ghost'); g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, { position: 'absolute', inset: 'auto', left: e.offsetLeft + 'px', top: e.offsetTop + 'px', width: e.offsetWidth + 1 + 'px', height: e.offsetHeight + 'px', margin: 0, color: getComputedStyle(e).color, textShadow: getComputedStyle(e).textShadow }); e.after(g);
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * .45, fill: 'forwards', easing: 'ease-in' }); setTimeout(() => g.remove(), ms * .45 + 50);
    }
    return () => { for (const e of els) e.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }); };
  } };
}
const songKey = (songs, pos) => pos.wait ? 'wait' : songs[clampPos(songs, pos).song]?.id || '';
function stage(bgLayer) {
  const title = h('div', { className: 'stitle' }), box = h('div', { className: 'fit' }), el = h('div', { className: 'stage' }, bgLayer?.el, title, box), fade = fader([box, title]);
  return { el, title, box, draw(s, page, look, blank, black, mode) {
    if (mode === 'wait') blank = false; const show = fade.next(mode === 'wait' ? 'wait' : s?.id || '', [page, mode, blank].join(), look.trans ?? 900);
    const only = mode === 'wait' && sceneBg(s, look, true)[2]; ink(el, inkOf(s, look, mode));
    el.classList.toggle('dark', !!black); el.classList.toggle('whole', only); title.textContent = !s || blank || look.noTitle || mode ? '' : titleOf(s); el.classList.toggle('notitle', !!look.noTitle || !!mode);
    if (mode && !blank) drawCover(box, mode, s, look, only); else if (!s || blank) box.replaceChildren(); else fit(box, s, page, 1, true);
    show();
  } };
}
const sizes = new WeakMap(); let fontEpoch = 0; document.fonts?.addEventListener?.('loadingdone', () => { fontEpoch++; }); // 같은 곡의 글자 크기는 한 번만 잰다
// 한 곡 안에서는 글자 크기가 바뀌지 않도록, 가장 긴 페이지에 맞춘다
function fit(box, song, page, scale, big) {
  const pages = pagesOf(song), cur = pages[page];
  const fid = face(box, song); box.replaceChildren(); if (!cur) return;
  const fill = (el, g) => el.replaceChildren(...(g.lines.length ? g.lines : [g.label]).map(l => h('span', {}, l)));
  const el = h('div'), css = document.documentElement.style, memo = [box.clientWidth, box.clientHeight, scale, big, song.size, fid, fontEpoch, ...['--lh', '--ls', '--size'].map(k => css.getPropertyValue(k))].join('|'); box.append(el);
  const known = sizes.get(pages); if (known?.has(memo)) { const [z, one] = known.get(memo); el.style.fontSize = z + 'px'; if (one) el.style.whiteSpace = 'nowrap'; return fill(el, cur); }
  const W = box.clientWidth, H = box.clientHeight, u = big ? H / 560 : 1; if (!W || !H) return; // u: 무대가 작아도 비율이 같게
  // 줄간격을 줄여도 글자가 커지지 않게, 높이는 기본 줄간격(1.42) 이상으로 잰다
  const lh = Math.max(1.42, +css.getPropertyValue('--lh') || 1.42), probe = h('div', { style: `position:absolute;visibility:hidden;display:block;inset:auto;left:0;top:0;line-height:${lh}` }); box.append(probe);
  const words = g => g.lines.length ? g.lines : [g.label];
  probe.style.cssText += ';width:max-content;white-space:nowrap;font-size:100px'; probe.replaceChildren(...pages.flatMap(words).map(l => h('span', {}, l)));
  const wide = 98 * W / probe.offsetWidth, tall = .98 * H / (lh * Math.max(...pages.map(g => words(g).length))); // 줄바꿈 없이 들어가는 가장 큰 크기 (가로, 세로)
  const gap = +css.getPropertyValue('--lh') || 1.42, room = .98 * H / (gap * Math.max(...pages.map(g => words(g).length)) + Math.max(0, 1.5 - gap)); // 간격을 줄인 만큼 직접 키울 수 있는 한도 (받침이 잘리지 않을 여유 포함)
  const pct = song.size / 100 || +css.getPropertyValue('--size') || 1, base = H / 5.8 * pct, own = scale || 1, tiny = wide < 28 * u; let size;
  // 회중 화면은 곡의 글자 수와 상관없이 같은 %면 같은 크기. 화면을 넘칠 때만 줄인다
  if (big && !tiny) size = Math.min(base, wide, room);
  else if (!tiny && own <= 1) size = Math.min(Math.min(wide, tall, H / (big ? 3 : 4.5)) * pct * own, wide, room); // 보통은 절대 줄을 바꾸지 않는다
  else { // 한 줄이 너무 길거나, 싱어가 자기 화면에서 글자를 직접 키웠을 때만 줄을 바꾼다
    let lo = 2, hi = 400; probe.style.width = W + 'px'; probe.style.whiteSpace = 'normal';
    for (const g of pages) { fill(probe, g); let a = 2, b = hi; for (let i = 0; i < 10; i++) { const m = (a + b) / 2; probe.style.fontSize = m + 'px'; probe.offsetHeight <= H ? a = m : b = m; } hi = lo = a; }
    size = big ? Math.min(lo, base, Math.max(wide, 34 * u)) : Math.min(lo, (tiny ? Math.max(wide, 34 * u) : Math.min(wide, tall, H / (big ? 3 : 4.5))) * pct * own);
  }
  probe.remove(); size = Math.max(big ? 2 : 10, size);
  const one = big && !tiny; if (one) el.style.whiteSpace = 'nowrap'; // 작은 미리보기에서 글자 폭이 반올림돼 실제와 다르게 줄이 바뀌는 일을 막는다
  el.style.fontSize = size + 'px'; if (known) known.set(memo, [size, one]); else sizes.set(pages, new Map([[memo, [size, one]]]));
  fill(el, cur);
}

/* ---------- 첫 화면 ---------- */
// QR은 한 번에 하나만 보여 준다 (나란히 두면 멀리서 찍을 때 어느 쪽이 읽힐지 알 수 없다)
function oneQr(m) {
  const kinds = [['싱어', '찍으면 가사가 열려요', ''], ['연주자', '찍으면 싱크보드가 열려요', '/board'], ...(m.bkey ? [['찬양 인도자', '찍으면 신호를 보낼 수 있어요', '/board?k=' + m.bkey]] : [])];
  const root = h('section', { className: 'homeqr', 'aria-label': '입장 QR' });
  const pick = i => root.replaceChildren(h('div', { className: 'tabs' }, kinds.map((k, n) => h('button', { 'aria-pressed': n === i, onclick: () => pick(n) }, k[0]))), h('h2', {}, kinds[i][0] + '용 QR'), qrSvg(location.origin + '/' + m.code + kinds[i][2]), h('p', {}, kinds[i][1]));
  pick(0); return root;
}
function home() {
  tint('main'); useTheme(store.get('praise.lead')?.look?.theme);
  const input = h('input', { id: 'code', inputMode: 'numeric', maxLength: 6, autocomplete: 'off', placeholder: '00000' });
  const mine = store.get('praise.lead');
  const last = store.get('praise.last'), add = h('button', { onclick: install }, '홈 화면에 추가'); add.hidden = installed(); onInstall = () => { add.hidden = installed(); };
  const enter = h('button', { className: mine ? '' : 'rose' }, '가사 보기');
  input.addEventListener('input', () => { enter.textContent = input.value.replace(/\D/g, '').length === 6 ? 'PC 연결하기' : '가사 보기'; });
  const pair = async pin => {
    try {
      const q = await fetch('/api/pair', { method: 'POST', body: JSON.stringify({ pin }) });
      if (q.ok) { const d = await q.json(); location.href = `/lead#${d.code}.${d.key}`; } else toast(q.status === 429 ? '잠시 뒤에 다시 해 주세요.' : '맞지 않거나 시간이 지난 번호예요. 자막 화면에서 새 번호를 받아 주세요.');
    } catch { toast('서버에 연결하지 못했어요. 인터넷을 확인해 주세요.'); }
  };
  const start = async e => {
    if (mine) return location.href = '/lead';
    e.target.disabled = true;
    try {
      const r = await fetch('/api/rooms', { method: 'POST' }); if (!r.ok) throw 0;
      store.set('praise.lead', { ...await r.json(), songs: [], rev: 1, pos: startOf(0) });
      location.href = '/lead';
    } catch { e.target.disabled = false; toast('서버에 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'); }
  };
  app.replaceChildren(h('main', { className: 'home' },
    h('div', {}, h('h1', {}, 'Praise Lyric'), h('p', {}, '자막 담당이 넘기면 모두의 찬양 가사가 같이 넘어갑니다.')),
    mine && h('div', { className: 'mine-go' }, h('button', { className: 'rose', onclick: start }, '내 찬양 목록 이어서 하기')),
    h('form', { onsubmit: e => { e.preventDefault(); const v = input.value.replace(/\D/g, ''); v.length === 5 ? location.href = '/' + v : v.length === 6 ? pair(v) : toast('번호 5자리나 PC 연결 번호 6자리를 입력해 주세요.'); } },
      h('label', {}, '자막 화면에 보이는 번호', input), enter,
      h('button', { type: 'button', className: 'line', onclick: () => { const v = input.value.replace(/\D/g, ''); v.length === 5 ? location.href = `/${v}/board` : toast('방 번호 5자리를 입력해 주세요.'); } }, '연주자용 싱크보드 보기'),
      last && !mine && h('button', { type: 'button', className: 'line', onclick: () => { location.href = last; } }, `지난번 방 ${last.match(/\d{5}/)} 다시 열기`)),
    mine && oneQr(mine),
    h('div', { className: 'leadbox' }, !mine && h('button', { onclick: start }, '자막으로 시작하기'), add, h('p', { style: 'font-size:14px' }, '휴대폰에서 진행하던 목록을 PC로 가져오려면 PC 연결 번호 6자리를 입력하세요.'))));
}

/* ---------- 팀원 화면 ---------- */
// 싱어 화면의 가사 줄: [글, 구간 이름]. 이름은 1절·후렴이 시작되는 첫 줄에만 붙는다
const linesOf = (n, i) => { const g = n[i]; return !g ? [] : g.lines.length ? g.lines.map((t, k) => [t, !k && (!i || n[i - 1].label !== g.label) && g.label || '']) : g.label ? [[g.label, '']] : []; };
// 싱어 화면에 흐리게 미리 보여 줄 앞뒤 두 줄. 곡이 끝나면 다음 곡 제목이 나온다
function around(songs, pos) {
  const p = clampPos(songs, pos), n = pagesOf(songs[p.song]), before = [], after = [], s0 = startPage(songs[p.song]), low = p.page >= s0 ? s0 : 0;
  if (p.wait) return { before, after: songs[p.song] ? [['다음 곡: ' + titleOf(songs[p.song]).replace(/\s*\n\s*/g, ' ')]] : after };
  if (!p.title) for (let i = p.page - 1; i >= low && before.length < 2; i--) before.unshift(...linesOf(n, i));
  for (let i = p.title ? p.page : p.page + 1; i < n.length && after.length < 2; i++) after.push(...linesOf(n, i));
  if (after.length < 2) { const q = songs.slice(p.song + 1).find(s => pagesOf(s).length); if (q) after.push(['다음 곡: ' + titleOf(q).replace(/\s*\n\s*/g, ' ') + (q.key ? ` (${q.key})` : '')], ...(introOn(q) ? [] : linesOf(pagesOf(q), startPage(q)))); }
  return { before: before.slice(-2), after: after.slice(0, 2) };
}
function viewer(code, screen) {
  if (!screen) store.set('praise.last', '/' + code);
  let look = { ...NOLOOK, theme: lastTint?.th || '' }, songs = [], pos = startOf(0), waiting = true, timer, typed = '', typedAt = 0, ch = null, onKeyOf = () => {}, near = 0, linked = false;
  const isNear = () => Date.now() - near < 5000;
  const take = d => { waiting = false; songs = d.songs; pos = d.pos; look = { ...NOLOOK, ...d.look }; draw(); primeFont(songs, look); if (!screen) matchBar(); };
  const pref = store.get('praise.view') || { scale: 1, light: false };
  const bg = BG.layer(id => `/api/rooms/${code}/bg/${id}`, screen); // 카메라 배경은 회중 화면에서만 켠다
  // 전체 화면: 메뉴를 모두 감추고, 되는 기기에서는 브라우저까지 감춘다. 화면을 누르면 돌아온다.
  const page = document.documentElement, fsOn = page.requestFullscreen || page.webkitRequestFullscreen, fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function goFull() {
    root.classList.add('clean'); draw();
    if (fsOn) { try { Promise.resolve(fsOn.call(page)).then(() => phone && window.screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {} return toast('화면을 누르면 메뉴가 다시 나와요.'); }
    if (navigator.standalone) return toast('화면을 누르면 메뉴가 다시 나와요.');
    toast('주소창까지 없애려면 홈 화면에 추가하세요.', '방법 보기', install);
  }
  const unFull = () => { root.classList.remove('clean'); if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); draw(); };
  if (!screen) for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!fsEl()) { root.classList.remove('clean'); draw(); } });
  const bgBtn = h('button', { onclick: () => { pref.nobg = !pref.nobg; save(); } });
  const lost = h('div', { className: 'lost', hidden: true }, '연결이 끊겼어요. 다시 연결하는 중…');
  const st = screen ? stage(bg) : null; // 회중 화면은 항상 16:9
  const name = h('b'), num = h('span'), box = st ? st.box : h('div', { className: 'fit' }), before = h('div', { className: 'ctx' }), after = h('div', { className: 'ctx' }), lane = h('div', { className: 'lane' }, st ? null : [before, box, after]);
  const fade = fader(st ? [box] : [box, before, after]); let seen = null;
  const root = h('main', { className: 'view' + (screen ? ' clean screen' : '') });
  const save = () => { store.set('praise.view', pref); draw(); };
  // 크기 조절: 커질 자리가 없으면 되돌리고 어느 쪽을 줄이면 되는지 알려 준다
  function size(k, d) {
    const was = pref[k] || 1, old = eff; pref[k] = Math.max(.35, Math.min(2.5, +(was + d).toFixed(2))); draw(); const next = k === 'next';
    if (d > 0 && (next ? eff.B <= old.B + .2 : eff.A <= old.A + .2 || eff.B < old.B - .2 || (eff.cut && !old.cut))) { const cap = next && old.cap; pref[k] = was; draw(); return toast(cap ? '다음 가사는 지금 가사보다 크게 할 수 없어요.' : next ? '화면이 꽉 찼어요. 가−로 지금 가사를 줄이면 더 키울 수 있어요.' : '화면이 꽉 찼어요. 다음 가−로 흐린 가사를 줄이면 더 키울 수 있어요.'); }
    store.set('praise.view', pref);
  }
  const theme = h('button', { onclick: () => { pref.light = !pref.light; save(); } });
  const tools = h('div', { className: 'tools', onclick: e => e.stopPropagation() },
    h('button', { 'aria-label': '글자 작게', onclick: () => size('now', -.08) }, '가−'), h('button', { 'aria-label': '글자 크게', onclick: () => size('now', .08) }, '가+'), h('button', { 'aria-label': '다음 가사 작게', onclick: () => size('next', -.12) }, '다음 ', h('span', { className: 'nb' }, '가−')), h('button', { 'aria-label': '다음 가사 크게', onclick: () => size('next', .12) }, '다음 ', h('span', { className: 'nb' }, '가+')), theme, bgBtn,
    h('button', { className: 'full', onclick: goFull }, '전체 화면'));
  if (st) root.append(st.el); else root.append(bg.el, lost, h('div', { className: 'meta' }, name, num), lane, tools);
  // 지금 가사는 늘 한가운데, 앞뒤 두 줄은 그 바로 위아래에 흐리게. 처음에는 셋을 합쳐 화면을 꽉 채운다.
  // 두 크기는 따로 움직인다: 하나를 키워도 다른 하나는 그대로고, 화면이 다 차면 더 키우지 않는다.
  let eff = { A: 0, B: 0 }, laid = '';
  function compose(cur, c, src, s) {
    const W0 = lane.clientWidth, H = lane.clientHeight; if (!W0 || !H) return;
    // 구간 이름(1절, 후렴) 자리: 가사가 가운데에 있도록 양쪽에 똑같이 비워 둔다. 한 곡 안에서는 늘 같은 너비
    const tf = Math.round(Math.max(15, Math.min(28, H * .07))), wide = t => Math.min(5, [...t].reduce((a, x) => a + (/[\x00-\x7f]/.test(x) ? .6 : 1), 0)), most = Math.max(0, ...(s && !pos.title && !pos.wait || c.after.some(x => x[1]) ? pagesOf(s) : []).map(g => wide(g.label || ''))), col = most ? Math.ceil(tf * (most + .7)) : 0, W = W0 - col * 2;
    const line = ([t, , tag]) => tag ? [h('i', { className: 'tag' }, h('em', {}, tag)), t] : [t]; lane.style.setProperty('--col', col + 'px'); lane.style.setProperty('--tf', tf + 'px'); const fid = face(box, src), k = JSON.stringify([cur, c, W, H, col, pref.now, pref.next, fid, fontId(s), fontEpoch]); if (k === laid && box.firstChild) return; laid = k;
    const now = h('div', { className: 'cur' }, cur.map(x => h('span', x[1] === 1 ? {} : { style: `font-size:${x[1]}em` }, ...line(x)))); box.replaceChildren(h('div', {}, now));
    const put = (el, lines) => { face(el, s); el.replaceChildren(...lines.map(([t, tag]) => h('span', {}, ...line([t, 1, tag])))); }; put(before, c.before); put(after, c.after);
    let A = 0, B = 0; const some = () => before.firstChild || after.firstChild, gap = () => some() ? B * .45 + 4 : 0;
    const fits = (a, b) => { A = a; B = b; now.style.fontSize = a + 'px'; before.style.fontSize = after.style.fontSize = b + 'px'; return now.scrollWidth <= W + 1 && before.scrollWidth <= W + 1 && after.scrollWidth <= W + 1 && now.offsetHeight / 2 + gap() + Math.max(before.offsetHeight, after.offsetHeight) <= H / 2; };
    let lo = 13, hi = Math.min(W / 5, H / 3); for (let i = 0; i < 9; i++) { const x = (lo + hi) / 2; fits(x, x * .62) ? lo = x : hi = x; }
    // 줄을 나누지 않아도 크기가 비슷하면 나누지 않는 쪽이 읽기 좋다
    now.classList.add('one'); fits(20, 12); const flat = 20 * W / Math.max(1, now.scrollWidth === now.clientWidth ? Math.max(...[...now.children].map(e => e.offsetWidth)) : now.scrollWidth) * .985; now.classList.remove('one');
    const base = flat < lo && flat >= lo * .8 && fits(flat, flat * .62) ? flat : lo;
    let a = base * (pref.now || 1), b = Math.min(base * .62 * (pref.next || 1), a * .9), cut = false;
    // 이 페이지에서 넘치면 흐린 가사부터 줄이고, 그래도 모자랄 때만 지금 가사를 줄인다
    while (!fits(a, b)) { if (b > 13 && now.scrollWidth <= W + 1) b *= .94; else if (!cut && some()) { cut = true; if (before.children.length > 1) before.firstChild.remove(); if (after.children.length > 1) after.lastChild.remove(); } else { a *= .95; b = Math.min(b, a * .9); if (a < 10) break; } }
    const g = gap(), top = (H - now.offsetHeight) / 2; before.style.top = ''; before.style.bottom = H - top + g + 'px'; after.style.bottom = ''; after.style.top = H - top + g + 'px'; eff = { A, B, cut, cap: b >= a * .9 - .2 };
  }
  if (screen) {
    BG.cam.main = true;
    // 휴대폰 카메라는 키가 있어야 받는다: 주소에 붙은 키, 또는 같은 브라우저의 자막 화면
    const eye = k => { if (k && RTC.can) RTC.eye(code, k, false); }; eye(roomKey()); { const l = store.get('praise.lead'); if (l?.code === code) eye(l.ckey); } onKeyOf = eye;
    addEventListener('praise-peer', () => draw());
    const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
    const hint = h('div', { className: 'hint' }, '스크린으로 쓸 모니터에 이 창을 옮기고, 화면을 두 번 누르면 전체 화면이 됩니다.'); root.append(hint);
    let idle; const awake = () => { root.classList.add('mouse'); clearTimeout(idle); idle = setTimeout(() => root.classList.remove('mouse'), 3500); };
    addEventListener('mousemove', awake); awake(); root.addEventListener('dblclick', full);
    // 같은 PC의 자막 화면과 서버를 거치지 않고 직접 이어진다. 인터넷이 끊겨도 그대로 넘어간다.
    ch = window.BroadcastChannel && new BroadcastChannel('praise.' + code);
    if (ch) ch.onmessage = e => { if (typeof e.data !== 'object') return; near = Date.now(); if (e.data.t === 's') { take(e.data); onKeyOf(e.data.ck); } };
    const here = () => ch?.postMessage({ t: 'here' }); ch?.postMessage({ t: 'hello' }); setInterval(here, 2000);
    const kept = store.get('praise.lead'); if (kept?.code === code && kept.songs?.length) queueMicrotask(() => { if (waiting) take(kept); });
    addEventListener('keydown', e => {
      const d = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) ? -1 : e.code === 'KeyB' ? 0 : e.code === 'KeyG' ? 2 : e.code === 'KeyK' ? 3 : e.code === 'KeyW' ? 4 : /^\d$|^(Enter|Escape|Backspace)$/.test(e.key) ? { t: 'num', k: e.key } : null;
      if (e.shiftKey && /^Digit\d$/.test(e.code)) { e.preventDefault(); if (isNear()) ch.postMessage({ t: 'air', n: +e.code[5] }); return; }
      if (e.code === 'KeyF') full(); if (d === null || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.repeat) return;
      if (isNear()) return ch.postMessage(d);
      // 자막 화면도 인터넷도 없으면 이 창에서 직접 넘긴다
      if (linked || !songs.length || d === 2) return;
      if (typeof d === 'object') { if (/\d/.test(d.k)) return void (typed = (typed + d.k).slice(0, 3)); const n = +typed, had = typed; typed = ''; if (d.k !== 'Enter') return; if (!had) { if (Date.now() - typedAt < 1000) return; pos = { ...(step(songs, pos, 1) || pos), air: pos.air, cut: pos.cut }; } else typedAt = Date.now(); if (n && n <= pagesOf(songs[pos.song]).length) pos = { ...pos, page: n - 1, blank: false, black: false, title: false, wait: false }; }
      else { typed = ''; pos = d === 3 ? { ...pos, black: !pos.black } : d === 4 ? { ...pos, wait: !pos.wait } : d === 0 ? { ...pos, blank: pos.wait || !pos.blank, wait: false } : { ...(step(songs, pos, d) || pos), air: pos.air, cut: pos.cut }; }
      draw();
    });
  } else root.addEventListener('click', () => { if (root.classList.contains('clean')) unFull(); });
  app.replaceChildren(root);
  const msg = t => { name.textContent = '방 번호 ' + code; num.textContent = ''; laid = ''; before.replaceChildren(); after.replaceChildren(); if (st) st.title.textContent = ''; box.replaceChildren(h('div', { style: `font-size:${st ? '3cqw' : '20px'};font-weight:500` }, ...t.map(x => h('span', {}, x)))); };
  // 스마트폰은 언제나 가로 화면: 세로로 들고 있거나 회전 잠금이 켜져 있으면 화면을 옆으로 눕혀 그린다. 태블릿은 돌리는 대로 둔다
  const phone = !screen && matchMedia('(pointer:coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600;
  function draw() {
    if (phone) page.classList.toggle('laid', innerHeight > innerWidth);
    useLook(look); const base = sceneBg(songs[clampPos(songs, pos).song], look, pos.wait), [wantBg0, dim, only0, cut] = screen ? airBg(base, pos, look) : base, wantBg = !screen && wantBg0 === 'cam' ? '' : wantBg0, show = !waiting && wantBg && (screen || !pref.nobg);
    const sk = waiting ? null : songKey(songs, pos), ms = look.trans ?? 900; BG.ms = sk !== null && seen !== null && sk !== seen ? ms : 600; if (sk !== null) seen = sk;
    const only = only0 && !!show; bg.set(show ? wantBg : '', dim, false, cut); BG.ms = 600; root.classList.toggle('whole', only && !screen); root.classList.toggle('onbg', !!show); bgBtn.hidden = !wantBg; bgBtn.textContent = pref.nobg ? '배경 켜기' : '배경 끄기'; theme.hidden = !!show;
    root.classList.toggle('light', !!pref.light && !show && !screen); tint(screen ? '#000000' : pref.light && !show ? '#ffffff' : 'deep'); theme.textContent = pref.light ? '어두운 화면' : '밝은 화면';
    if (waiting) return msg(['자막 담당을 기다리고 있어요.', '자막 담당이 들어오면 가사가 바로 나타납니다.']);
    const fadeIn = st ? () => {} : fade.next(sk, [pos.page, pos.title, pos.blank].join(), Math.min(ms, 500)); // 싱어 화면은 가사를 늦게 보지 않게 짧게
    if (pos.wait) {
      if (st) return st.draw(songs[0], 0, look, false, pos.black, 'wait');
      name.textContent = '예배 전'; num.textContent = ''; box.classList.remove('off'); const [big, small] = waitText(look.wait); compose(only ? [] : [...big.split('\n').map(t => [t, 1]), ...(small ? small.split('\n').map(t => [t, .55]) : [])], only ? { before: [], after: [] } : around(songs, pos), look.wait, null); return fadeIn();
    }
    if (!songs.some(s => pagesOf(s).length)) return msg(['아직 등록된 가사가 없어요.']);
    const p = clampPos(songs, pos), s = songs[p.song], n = pagesOf(s);
    if (st) return st.draw(s, p.page, look, p.blank, p.black, modeOf(p));
    name.textContent = titleOf(s) + (s.key ? ` (${s.key})` : '');
    num.textContent = p.title ? '' : n.length ? [n[p.page].label, `${p.page + 1}/${n.length}`].filter(Boolean).join('  ') : '';
    box.classList.toggle('off', !!p.blank); // 회중 화면에서 가사를 숨겨도 싱어에게는 흐리게 남긴다
    compose(p.title ? [...titleOf(s).split('\n').map(t => [t, 1]), ...(s.sub ? s.sub.split('\n').map(t => [t, .55]) : [])] : linesOf(n, p.page).map(([t, tag]) => [t, 1, tag]), around(songs, p), p.title && look.tt?.font ? look.tt : s, s);
    fadeIn();
  }
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(draw, 80); });
  document.fonts?.ready.then(draw); onFonts(draw); draw(); keepAwake();
  connect(code, screen ? 'screen' : 'view', {
    bg: d => bg.retry(d.id),
    line: ok => { linked = ok; lost.hidden = ok; },
    wait: () => { if (!songs.length) { waiting = true; draw(); } }, // 서버가 재시작돼도 보던 가사는 남긴다
    state: d => { if (!isNear()) take(d); }, // 같은 PC의 자막 화면이 살아 있으면 그쪽이 항상 먼저
    pos: d => { if (!isNear()) { pos = d; draw(); } }
  });
}

// 손잡이를 끌어 줄 순서를 바꾼다. 잡은 줄은 그대로 두고 옆 줄을 옮긴다 (잡은 줄을 옮기면 터치가 끊긴다)
function dragRow(e, ul, scroller, done) {
  if (e.button) return; const g = e.currentTarget, li = g.closest('li'), ids = () => [...ul.children].map(c => c.getAttribute('data-id')), was = ids().join();
  e.preventDefault(); g.setPointerCapture(e.pointerId); li.classList.add('drag');
  const mid = q => { const b = q.getBoundingClientRect(); return b.top + b.height / 2; };
  const move = ev => { const w = scroller.getBoundingClientRect(); if (ev.clientY < w.top + 40) scroller.scrollTop -= 10; else if (ev.clientY > w.bottom - 40) scroller.scrollTop += 10; const pr = li.previousElementSibling, nx = li.nextElementSibling; if (pr && ev.clientY < mid(pr)) li.after(pr); else if (nx && ev.clientY > mid(nx)) li.before(nx); };
  const end = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', end); g.removeEventListener('pointercancel', end); li.classList.remove('drag'); if (ids().join() !== was) done(ids()); };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}

/* ---------- 싱크보드 ---------- */
const CUES = ['후렴 한 번 더', '한 번 더', '간주', '엔딩', '처음부터', '다음 곡', '반주만', '반주 없이', '작게', '크게', '한 키 올려서', '기도', '멈춤'];
function board(code) {
  useTheme(lastTint?.th); tint('deep');
  const key = roomKey(); // 있으면 인도자, 없으면 연주자(보기만)
  store.set('praise.last', `/${code}/board` + (key ? '?k=' + key : ''));
  document.title = (key ? '찬양 인도자 ' : '싱크보드 ') + code;
  let songs = [], pos = { song: 0, page: 0 }, waiting = true, sig = null, padKey = '';
  const lost = h('div', { className: 'lost', hidden: true }, '연결이 끊겼어요. 다시 연결하는 중…');
  const title = h('h1'), tone = h('b', { className: 'tone' }), parts = h('ol', { className: 'parts' }), after = h('p', { className: 'after' });
  const say = h('div', { className: 'say', role: 'status', 'aria-live': 'assertive' }), when = h('small'), big = h('section', { className: 'big' }, say, when), pad = h('section', { className: 'pad' });
  const editBtn = key && h('button', { className: 'editbtn', hidden: true, onclick: () => { document.activeElement?.blur(); editing = !editing; padKey = ''; draw(); if (editing) drawEditor(); } }, '편집');
  app.replaceChildren(h('main', { className: 'sb' + (key ? ' lead' : '') }, lost, h('header', {}, h('div', {}, !key && h('span', { className: 'role' }, '연주자'), title), key ? editBtn : tone), !key && parts, !key && big, !key && after, key && pad));
  // 누르면 그 버튼만 바로 색이 바뀌고 2초 뒤에 돌아온다. 보내지 못했으면 곧바로 되돌리고 알린다
  let lit = null, litT; const paintLit = () => { for (const b of pad.querySelectorAll('.keys button')) b.classList.toggle('sent', b.dataset.text === lit); };
  const light = t => { lit = t; clearTimeout(litT); if (t !== null) litT = setTimeout(() => light(null), 2000); paintLit(); };
  async function send(b, on) {
    if (on) light(b.text); const fail = m => { if (on && lit === b.text) light(null); toast(m); }, stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
    try {
      const r = await fetch(`/api/rooms/${code}/signal`, { method: 'POST', headers: { 'X-Board-Key': key }, body: JSON.stringify(b), signal: stop.signal });
      if (!r.ok) return fail(r.status === 403 ? '이 QR은 더 이상 쓸 수 없어요. 자막 담당에게 새 찬양 인도자 QR을 받아 주세요.' : '자막 담당이 들어온 뒤에 보낼 수 있어요.');
      navigator.vibrate?.(30); return true;
    } catch { fail('보내지 못했어요. 인터넷을 확인해 주세요.'); } finally { clearTimeout(t); }
  }
  // 버튼이 남은 화면을 꽉 채우게 칸 수와 글자 크기를 정한다
  function sizeKeys() {
    const k = pad.querySelector('.keys'); if (!k) return; const n = k.children.length, W = k.clientWidth, H = k.clientHeight, gap = 8; if (!n || !W) return; let best = 0, cols = 2;
    for (let c = 2; c <= 7; c++) { const w = (W - gap * (c - 1)) / c, rows = Math.ceil(n / c), q = Math.min(w / 1.7, Math.max(60, (H - gap * (rows - 1)) / rows)); if (w >= 96 && q > best + 1) { best = q; cols = c; } }
    k.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`; const w = (W - gap * (cols - 1)) / cols - 20, rows = Math.ceil(n / cols), hh = Math.max(60, (H - gap * (rows - 1)) / rows) - 12;
    for (const b of k.children) { const words = b.dataset.show.split(' '), len = t => [...t].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e7f ? 1 : .6), 0), one = w / len(b.dataset.show), two = Math.min(w / Math.max(...words.map(len)), w * 1.7 / len(b.dataset.show)); const f1 = Math.min(64, one, hh / 1.25), f2 = Math.min(64, two, hh / 2.5), line1 = f2 < f1 * 1.6; b.style.fontSize = Math.max(16, line1 ? f1 : f2) * .94 + 'px'; b.style.whiteSpace = line1 && f1 >= 17 ? 'nowrap' : ''; // 두 줄로 나누면 훨씬 커질 때만 나눈다
    }
  }
  if (key) new ResizeObserver(() => sizeKeys()).observe(pad);
  function drawPad(s, p) {
    const k = JSON.stringify([p.song, songs.length, s && s.lyrics, s && s.lines, s && s.pl, s && s.tags]); if (k === padKey) return; padKey = k;
    if (editing) return drawEditor();
    const ps = partsOf(s), seen = new Set(), b = (text, to, cls, show = text) => h('button', { className: cls, 'data-text': text, 'data-show': show, onclick: () => send({ text, ...to }, true) }, show);
    pad.className = 'pad';
    // 멘트에 구간 이름이 들어 있으면 자막 화면에서 그 구간으로 바로 갈 수 있게 자리를 함께 보낸다
    const where = t => { const f = t.replace(/\s/g, ''); if (/처음부터/.test(f)) return { song: p.song, page: 0 }; if (/다음곡/.test(f)) return p.song + 1 < songs.length ? { song: p.song + 1, page: 0 } : {}; const x = ps.find(q => q.label && f.includes(q.label.replace(/\s/g, ''))); return x ? { song: p.song, page: x.from } : {}; };
    const all = [...ps.filter(q => q.label && !/간주|엔딩|interlude|ending/i.test(q.label) && !seen.has(q.label) && seen.add(q.label)).map(q => b(toward(q.label), { song: p.song, page: q.from }, 'sec', q.label)), ...cues().map(t => b(t, where(t), 'cue'))];
    pad.replaceChildren(h('div', { className: 'keys main' }, all));
    sizeKeys(); paintLit();
  }
  // 멘트 편집: 이 기기와 방에 함께 저장된다. 나중에 고친 쪽이 남는다.
  let editing = false;
  const mineCues = () => store.get('praise.cues.' + code), cues = () => (mineCues() || { list: CUES }).list;
  const postCues = c => fetch(`/api/rooms/${code}/signal`, { method: 'POST', headers: { 'X-Board-Key': key }, body: JSON.stringify({ cues: c }) }).catch(() => {});
  function saveCues(list) { const c = { at: Math.max(Date.now(), (mineCues()?.at || 0) + 1), list }; store.set('praise.cues.' + code, c); postCues(c); padKey = ''; if (!waiting) editing ? drawEditor() : draw(); }
  function takeCues(c) { const m = mineCues(); if (!key) return; if ((c?.at || 0) > (m?.at || 0)) { store.set('praise.cues.' + code, c); padKey = ''; if (!waiting && !editing) draw(); } else if (m && m.at > (c?.at || 0)) postCues(m); }
  function drawEditor() {
    const list = cues(), fix = f => { const l = [...cues()]; f(l); saveCues(l); }, neu = h('input', { id: 'newcue', maxLength: 40, placeholder: '새 멘트 (예: 다 같이 일어나서)', 'aria-label': '새 멘트' });
    const ul = h('ul', { className: 'cuelist' }, list.map((t, i) => h('li', { 'data-id': String(i) },
      h('input', { value: t, maxLength: 40, 'aria-label': `${i + 1}번째 멘트`, onchange: e => { const v = e.target.value.trim(); if (v) fix(l => { l[i] = v; }); else e.target.value = t; } }),
      h('button', { className: 'del', 'aria-label': t + ' 삭제', onclick: () => { fix(l => l.splice(i, 1)); toast(`‘${t}’ 멘트를 뺐어요.`, '되돌리기', () => fix(l => l.splice(i, 0, t))); } }, '삭제'),
      h('button', { className: 'grip', 'aria-label': t + ' 순서 바꾸기. 끌거나 위아래 화살표 키를 누르세요', onpointerdown: e => dragRow(e, ul, app.firstChild, ids => saveCues(ids.map(n => list[n]))), onkeydown: e => { const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (to < 0 || to >= list.length) return; e.preventDefault(); fix(l => l.splice(to, 0, l.splice(i, 1)[0])); pad.querySelectorAll('.grip')[to]?.focus(); } }, h('i'), h('i'), h('i')))));
    pad.className = 'pad editing'; pad.replaceChildren(h('div', { className: 'edithead' }, h('b', {}, '멘트 편집')),
      h('form', { onsubmit: e => { e.preventDefault(); const v = neu.value.trim(); if (!v) return; if (cues().length >= 40) return toast('멘트는 40개까지 만들 수 있어요.'); fix(l => l.unshift(v)); document.getElementById('newcue')?.focus(); } }, neu, h('button', {}, '추가')), ul,
      h('button', { className: 'editbtn', onclick: () => { const old = cues(); saveCues([...CUES]); toast('기본 멘트로 되돌렸어요.', '취소', () => saveCues(old)); } }, '기본 멘트로 되돌리기'));
  }
  function draw() {
    if (key) { editBtn.hidden = waiting; editBtn.textContent = editing ? '완료' : '편집'; editBtn.classList.toggle('on', editing); }
    if (waiting) { title.textContent = key ? '자막 담당을 기다리고 있어요' : '싱크보드 ' + code; tone.hidden = true; parts.replaceChildren(); say.textContent = '자막 담당을 기다리고 있어요'; when.textContent = after.textContent = ''; return; }
    const p = clampPos(songs, pos), s = songs[p.song], n = pagesOf(s);
    title.textContent = s ? titleOf(s) + (key && s.key ? ` (${s.key})` : '') : '등록된 곡이 없어요'; tone.hidden = !s?.key; tone.textContent = s?.key ? s.key + ' 키' : '';
    parts.replaceChildren(...partsOf(s).map(q => { const on = !p.title && !p.wait && p.page >= q.from && p.page <= q.to; return h('li', { 'aria-current': on, className: p.page > q.to ? 'past' : '' }, q.label || '가사', on && q.to > q.from ? h('small', {}, ` ${p.page - q.from + 1}/${q.to - q.from + 1}`) : ''); }));
    const on = parts.querySelector('[aria-current=true]'); if (on) parts.scrollLeft = on.offsetLeft - parts.clientWidth / 3;
    const nx = songs[p.song + 1]; after.textContent = nx ? `다음 곡: ${titleOf(nx)}${nx.key ? ` (${nx.key} 키)` : ''}` : n.length ? '마지막 곡' : '';
    if (key && !editing) drawPad(s, p); tick();
  }
  function tick() {
    if (waiting) return; const on = sig && Date.now() - sig.at < FRESH; // 5초 뒤에는 사라진다
    say.textContent = on ? sig.text : '신호를 기다리는 중'; when.textContent = ''; big.className = 'big' + (on ? ' fresh' : ' none');
  }
  setInterval(tick, 250); draw(); keepAwake();
  connect(code, 'board', {
    line: ok => lost.hidden = ok, wait: () => { if (!songs.length) { waiting = true; draw(); } },
    state: d => { waiting = false; songs = d.songs; pos = d.pos; useLook({ ...NOLOOK, ...d.look }); padKey = ''; draw(); takeCues(d.look?.cues); matchBar(); }, pos: d => { pos = d; draw(); },
    cues: d => takeCues(d),
    sig: d => { const isNew = d.text && d.id !== sig?.id; sig = d.text ? { ...d, at: Date.now() - d.ago } : null; if (isNew && d.ago < FRESH && !key) navigator.vibrate?.([120, 60, 120]); tick(); if (isNew && d.ago < FRESH) { say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop'); } }
  });
}

/* ---------- 카메라 (휴대폰을 배경 카메라로) ---------- */
function camera(code) {
  tint('#000000'); const key = roomKey() || '', pref = store.get('praise.camera') || {}; pref.id ||= RTC.rid(); const save = () => store.set('praise.camera', pref); save();
  let stream = null, send = null, on = false, me = null, q = null, links = 0, eyes = 0, up = false, bad = '';
  const video = h('video', { muted: true, playsInline: true, autoplay: true }), tally = h('div', { className: 'tally', role: 'status' }), msg = h('p', { className: 'cmsg' }), turn = h('div', { className: 'turn' }, '가로로 눕혀 주세요');
  const name = h('input', { value: pref.name || '', maxLength: 20, placeholder: '예: 왼쪽, 드럼', 'aria-label': '카메라 이름', onchange: () => { pref.name = name.value.trim(); save(); send?.rename(); } });
  const lens = h('select', { 'aria-label': '카메라 고르기', hidden: true, onchange: () => { pref.lens = lens.value; pref.zoom = 0; save(); start(); } });
  const res = h('select', { 'aria-label': '화질', hidden: true, onchange: () => { pref.res = res.value; save(); start(); } }, h('option', { value: '1080', selected: pref.res !== '720' }, '1080p'), h('option', { value: '720', selected: pref.res === '720' }, '720p'));
  const go = h('button', { className: 'rose', onclick: () => start() }, '카메라 켜기'), flip = h('button', { hidden: true, onclick: () => { pref.flip = !pref.flip; save(); video.classList.toggle('mirror', pref.flip); send?.flip(); draw(); } }); // 휴대폰 화면과 회중 화면을 함께 뒤집는다
  // 기기가 허용하는 것만 보여 준다. 아이폰 사파리는 확대와 색 고정은 되지만 초점 고정은 막혀 있다
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const zoomV = h('output'), zoom = h('input', { type: 'range', 'aria-label': '확대', oninput: () => { pref.zoom = +zoom.value; zoomV.textContent = pref.zoom.toFixed(1) + '배'; set({ zoom: pref.zoom }); }, onchange: () => save() }), zoomL = h('label', { className: 'czoom', hidden: true }, '확대', zoom, zoomV);
  const focus = h('button', { hidden: true, onclick: async () => { pref.focus = !pref.focus; save(); await lockFocus(); draw(); } }), wb = h('button', { hidden: true, onclick: async () => { pref.wb = !pref.wb; save(); await set({ whiteBalanceMode: pref.wb ? 'manual' : 'continuous' }); draw(); } });
  const caps = () => { try { return stream?.getVideoTracks()[0]?.getCapabilities?.() || {}; } catch { return {}; } }, has = (k, v) => [].concat(caps()[k] || []).includes(v);
  const set = c => stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [c] }).catch(() => {});
  const lockFocus = () => { const d = stream?.getVideoTracks()[0]?.getSettings().focusDistance; return set(pref.focus ? { focusMode: 'manual', ...(d ? { focusDistance: d } : {}) } : { focusMode: 'continuous' }); };
  async function restore() {
    const z = caps().zoom; zoomL.hidden = !z || !(z.max > z.min);
    if (!zoomL.hidden) { zoom.min = z.min; zoom.max = Math.min(z.max, 10); zoom.step = z.step || .1; const v = Math.max(z.min, Math.min(+zoom.max, pref.zoom || stream.getVideoTracks()[0].getSettings().zoom || 1)); zoom.value = v; zoomV.textContent = v.toFixed(1) + '배'; if (pref.zoom) await set({ zoom: v }); }
    if (pref.wb && has('whiteBalanceMode', 'manual')) setTimeout(() => set({ whiteBalanceMode: 'manual' }), 1500); if (pref.focus && has('focusMode', 'manual')) setTimeout(lockFocus, 1500);
  }
  const guide = () => { const d = h('dialog', { className: 'sheet', onclose: () => d.remove() }, h('h2', {}, '주소창 없이 쓰기'), h('ol', {}, ['지금 이 화면에서 공유 버튼(네모에서 위로 나가는 화살표)을 누르세요. 안 보이면 점 세 개 안에 있습니다.', '“홈 화면에 추가”를 누르고, “웹 앱으로 열기”가 보이면 켜 주세요.', '홈 화면의 “예배 카메라”로 들어와 카메라를 다시 허용하세요.', '아이폰 설정 → 디스플레이 및 밝기 → 자동 잠금을 “안 함”으로 바꾸면 꺼지지 않습니다.'].map(t => h('li', {}, t))), h('button', { className: 'main', onclick: () => d.close() }, '확인')); document.body.append(d); d.showModal(); };
  const full = h('button', { hidden: installed(), onclick: () => { const e = document.documentElement; if (!IOS && e.requestFullscreen) document.fullscreenElement ? document.exitFullscreen() : e.requestFullscreen().catch(() => {}); else guide(); } }, '주소창 없애기');
  // 절전 모드: 촬영과 송출은 그대로 두고 화면만 까맣게 한다. 실수로 닿아도 켜지지 않게 두 번 눌러야 돌아온다
  const sleepMsg = h('p', { className: 'slphint' }), sleepDot = h('div', { className: 'slpstate' }), sleep = h('div', { className: 'slp', hidden: true, role: 'button', 'aria-label': '절전 모드. 두 번 누르면 화면이 켜집니다' }, sleepMsg, sleepDot); let tapped = 0, hintT;
  const hint = t => { sleepMsg.textContent = t; sleepMsg.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => sleepMsg.classList.remove('on'), 3500); };
  const nap = v => { sleep.hidden = !v; root.classList.toggle('asleep', v); tapped = 0; if (v) hint('화면을 두 번 누르면 다시 켜집니다. 영상은 계속 나가고 있어요.'); else video.play().catch(() => {}); keepAwake(); draw(); };
  sleep.addEventListener('pointerup', () => { const now = Date.now(); if (now - tapped < 700) return setTimeout(() => nap(false), 0); tapped = now; hint('한 번 더 누르면 켜집니다.'); });
  const napBtn = h('button', { hidden: true, onclick: () => nap(true) }, '절전 모드');
  video.addEventListener('click', () => { if (stream) root.classList.toggle('bare'); }); // 화면을 누르면 버튼을 감추거나 다시 보인다
  const frame = h('div', { className: 'cframe' }, video, tally); document.body.classList.add('camtab');
  const root = h('main', { className: 'camera' }, frame, turn, h('div', { className: 'cbar' }, msg, h('label', {}, '이름', name), zoomL, h('div', { className: 'cbtn' }, go, napBtn, lens, flip, res, focus, wb, full)), sleep); app.replaceChildren(root);
  function draw() {
    if (video.videoWidth) frame.style.setProperty('--ar', video.videoWidth / video.videoHeight); // 테두리가 영상 모양에 딱 맞게
    root.classList.toggle('onair', on && !!stream); tally.textContent = !stream ? '' : `${me ? me.n + '번 ' : ''}${on ? '방송 중' : '대기 중'}`; go.hidden = !!stream; flip.hidden = res.hidden = napBtn.hidden = !stream; { const okay = stream && links; sleepDot.textContent = !stream ? '카메라가 꺼졌어요. 두 번 눌러 확인해 주세요.' : !okay ? '연결이 끊겼어요. 다시 연결하는 중…' : on ? '방송 중' : '대기 중'; sleepDot.className = 'slpstate' + (!okay ? ' bad' : on ? ' oncam' : ''); } flip.textContent = pref.flip ? '좌우 반전 켜짐' : '좌우 반전'; flip.setAttribute('aria-pressed', !!pref.flip); focus.hidden = !has('focusMode', 'manual'); focus.textContent = pref.focus ? '초점 고정됨' : '초점 고정'; focus.setAttribute('aria-pressed', !!pref.focus); wb.hidden = !has('whiteBalanceMode', 'manual'); wb.textContent = pref.wb ? '색 고정됨' : '색 고정'; wb.setAttribute('aria-pressed', !!pref.wb); turn.hidden = !stream || !(video.videoHeight > video.videoWidth);
    msg.textContent = bad || (!stream ? '이 스마트폰을 예배 화면의 웹캠으로 사용합니다. 소리는 보내지 않습니다.' : links ? '연결됨. 이 화면을 켜 둔 채로 고정해 주세요.' + (q?.w ? ` ${Math.min(q.w, q.h)}p, ${q.mb.toFixed(1)}Mbps` + (q.rtt == null ? '' : `, 신호 왕복 ${q.rtt}ms`) + (q.low ? ' (회중 화면을 열면 더 선명하게 보냅니다)' : on && q.mb < 2.5 && q.why === 'bandwidth' ? '. 와이파이가 느려 화질이 낮아졌어요. 공유기에 가까이 두거나 5GHz로 연결해 주세요.' : q.why === 'cpu' ? '. 스마트폰이 바빠 화질이 낮아졌어요. 720p로 바꿔 보세요.' : q.rtt > 60 ? '. 와이파이가 붐벼 영상이 늦어질 수 있어요. 5GHz로 연결하거나 카메라 수를 줄여 주세요.' : '') : '') : !up ? '서버에 연결하는 중…' : eyes ? 'PC와 연결하는 중… 계속 안 되면 같은 와이파이인지 확인해 주세요.' : '자막 화면을 기다리는 중…');
  }
  async function start() {
    bad = ''; const hd = pref.res !== '720', want = { width: { ideal: hd ? 1920 : 1280 }, height: { ideal: hd ? 1080 : 720 }, frameRate: { ideal: 30 } };
    try {
      stream?.getTracks().forEach(t => t.stop()); const ask = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...want, ...v } }), face = { facingMode: pref.front ? 'user' : 'environment' };
      stream = await (pref.lens ? ask({ deviceId: { exact: pref.lens } }).catch(() => ask(face)) : ask(face));
    } catch (e) { stream = null; bad = e?.name === 'NotAllowedError' ? '카메라 사용이 막혀 있어요. 주소창의 설정에서 카메라를 허용하고 다시 눌러 주세요.' : '카메라를 켜지 못했어요. 다른 앱이 쓰고 있으면 닫고 다시 눌러 주세요.'; return draw(); }
    const t = stream.getVideoTracks()[0]; t.addEventListener('ended', () => { if (stream?.getVideoTracks()[0] === t) { if (document.hidden) stream = null; else start(); draw(); } });
    video.srcObject = stream; video.classList.toggle('mirror', !!pref.flip); video.play().catch(() => {}); keepAwake();
    send ||= RTC.sender(code, key, pref.id, () => pref.name || '', { line: ok => { up = ok; draw(); }, fail: s => { bad = s === 403 ? '이 QR은 더 이상 쓸 수 없어요. 자막 화면에서 카메라 QR을 다시 찍어 주세요.' : s === 503 ? '카메라는 8대까지 연결할 수 있어요.' : ''; draw(); }, me: (m, air) => { me = m || me; on = air; bad = ''; draw(); }, quality: x => { q = x; draw(); }, flip: () => pref.flip, kick: () => { send?.stop(); send = null; stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; on = up = false; me = q = null; links = eyes = 0; zoomL.hidden = lens.hidden = true; if (!sleep.hidden) nap(false); root.classList.remove('bare'); bad = 'PC에서 이 카메라의 연결을 끊었어요. 다시 쓰려면 카메라 켜기를 누르세요.'; draw(); }, links: (n, k) => { links = n; eyes = k; draw(); } });
    send.use(t); const now = t.getSettings().deviceId, side = t.getSettings().facingMode; if (side) { pref.front = side === 'user'; save(); } const lensName = (d, i) => { const m = /^camera2? ?(\d+), facing (front|back)/i.exec(d.label); return m ? `${m[2].toLowerCase() === 'front' ? '앞' : '뒤'} 카메라 (${m[1]}번)` : d.label || `카메라 ${i + 1}`; }; const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId); lens.replaceChildren(...all.map((d, i) => h('option', { value: d.deviceId, selected: d.deviceId === now }, lensName(d, i)))); lens.hidden = all.length < 2; await restore(); draw();
  }
  video.addEventListener('resize', draw); document.addEventListener('visibilitychange', () => { if (!document.hidden && send && (!stream || stream.getVideoTracks()[0].readyState === 'ended')) start(); });
  if (!/^[0-9a-f]{20}$/.test(key) || !RTC.can || !navigator.mediaDevices) { bad = RTC.can && navigator.mediaDevices ? '자막 화면의 공유 → 카메라 QR로 들어와 주세요.' : '이 브라우저에서는 카메라를 쓸 수 없어요. 사파리나 크롬으로 열어 주세요.'; go.disabled = true; }
  draw();
}

/* ---------- 자막 화면 ---------- */
function leader() {
  tint('main');
  const me = uid();
  const link = location.hash.match(/^#(\d{5})\.([0-9a-f]{32})$/);
  let S = store.get('praise.lead');
  if (link) {
    if (S?.code !== link[1]) {
      if (S?.songs?.length) store.set('praise.lead.backup', S);
      S = { code: link[1], key: link[2], songs: [], pos: startOf(0) };
    }
    history.replaceState(null, '', '/lead');
  }
  if (!S) return location.replace('/');
  S.look = { ...NOLOOK, ...S.look }; useLook(S.look);
  const auth = { 'X-Leader-Key': S.key }, urlOf = id => `/api/rooms/${S.code}/bg/${id}`, PC = matchMedia('(hover:hover) and (pointer:fine)').matches, liveBg = BG.layer(urlOf, PC), testBg = BG.layer(urlOf, PC);
  const bgOpen = store.get('praise.bgopen') || {};
  let scope = 'all', tv = false, screens = 0, boards = 0, sig = null;
  let tab = S.songs.length ? 'live' : 'edit', sel = 0, online = false, count = 0, busy = false, wantSongs = !!S.dirty, wantPos = false, retry;
  const keep = () => store.set('praise.lead', S), outPos = () => ({ ...clampPos(S.songs, S.pos), air: S.air || '', cut: !!S.cut }), takePos = d => { S.pos = d; S.air = d.air || ''; S.cut = !!d.cut; };
  if (S.air && Date.now() - (S.airAt || 0) > 3 * 3600e3) S.air = ''; // 지난 예배의 카메라가 갑자기 나오지 않게
  keep(); hold(); navigator.storage?.persist?.().catch(() => {});

  /* 찬양 보관함: 오늘 목록에 넣은 곡은 자동으로 보관된다 */
  const lib = new Map(); let libOk = false, needLib = false, libT, fresh = new Map(), sendT, onLib = () => {};
  const FIELDS = ['title', 'key', 'lyrics', 'lines', 'size', 'font', 'color', 'sub', 'bg', 'pl', 'tags'];
  const saveLib = () => { clearTimeout(libT); libT = setTimeout(async () => { if (libOk && await pics.put('praise.lib', [...lib.values()]) == null) toast('이 기기에 보관함을 저장하지 못했어요. 저장 공간을 확인해 주세요.'); }, 300); };
  const post = b => fetch(`/api/rooms/${S.code}/lib`, { method: 'POST', headers: auth, body: JSON.stringify({ by: me, ...b }) });
  function putLib(s) { s.updated = Math.max(Date.now(), (lib.get(s.id)?.updated || 0) + 1); const c = LIB.clean(s); lib.set(c.id, c); fresh.set(c.id, c); saveLib(); clearTimeout(sendT); sendT = setTimeout(() => { const songs = [...fresh.values()]; fresh.clear(); post({ songs }).catch(() => {}); }, 800); }
  function takeLib(list) { if (LIB.merge(lib, list).length) { saveLib(); onLib(); } }
  async function syncLib() { if (!libOk) { needLib = true; return; } try { const r = await post({ songs: [...lib.values()], all: true }); if (r.ok) takeLib((await r.json()).songs); else if (r.status === 404) needLib = true; } catch {} }
  function shelve() {
    if (!libOk) return; const seen = new Set();
    for (const s of S.songs) {
      if (!s.lib) s.lib = s.lyrics === EX.lyrics ? '-' : s.id;
      if (s.lib === '-' || seen.has(s.lib) || !(s.title.trim() || s.lyrics.trim())) continue; seen.add(s.lib);
      const old = lib.get(s.lib); if (old?.deleted) continue;
      if (!old || FIELDS.some(k => (s[k] || '') !== (old[k] || ''))) putLib({ ...old, ...Object.fromEntries(FIELDS.map(k => [k, s[k]])), id: s.lib, used: old?.used || Date.now() });
    }
  }
  const twins = s => { for (const x of S.songs) if (x !== s && s.lib && s.lib !== '-' && x.lib === s.lib) for (const k of FIELDS) x[k] = s[k]; }; // 같은 곡을 두 번 넣었을 때 함께 고친다
  pics.get('praise.lib').then(a => { LIB.merge(lib, a || []); libOk = true; shelve(); keep(); if (needLib) { needLib = false; syncLib(); } onLib(); });

  // 한 번에 하나씩, 항상 최신 상태만 보낸다 (빠르게 눌러도 순서가 섞이지 않음)
  async function push() {
    if (busy || !(wantSongs || wantPos)) return;
    busy = true; clearTimeout(retry); const full = wantSongs; wantSongs = wantPos = false;
    let ok = false;
    try {
      const r = await fetch('/api/rooms/' + S.code, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Leader-Key': S.key }, body: JSON.stringify({ by: me, pos: outPos(), songs: full ? S.songs : undefined, look: full ? S.look : undefined, rev: S.rev }), signal: AbortSignal.timeout?.(8000) });
      if (r.ok) { ok = true; const j = await r.json(); if (full && j.missing?.length) resend(j.missing); }
      else if (r.status === 404) { wantSongs = true; ok = true; }
      else if (r.status === 403) { busy = false; toast('이 번호를 다른 팀이 쓰고 있어요.', '새 번호 받기', newCode); return; }
      else if (r.status === 413) { busy = false; toast('가사가 너무 많아요. 지난 곡을 지워 주세요.'); return; }
      else throw 0;
    } catch { if (full) wantSongs = true; else wantPos = true; }
    busy = false; S.dirty = wantSongs || wantPos; keep(); stat();
    if (ok) push(); else retry = setTimeout(push, 1500);
  }
  const upload = b => fetch(`/api/rooms/${S.code}/bg`, { method: 'POST', headers: auth, body: b });
  async function resend(ids) { for (const id of ids) { const b = await pics.get(id); if (b) await upload(b).catch(() => {}); } }
  async function hold() { for (const id of S.look.imgs) if (!await pics.get(id)) try { const r = await fetch(urlOf(id)); if (r.ok) await pics.put(id, await r.blob()); } catch {} }
  // 같은 PC의 회중 화면에 서버를 거치지 않고 바로 보낸다
  const ch = window.BroadcastChannel && new BroadcastChannel('praise.' + S.code); let nearAt = 0, primeT;
  const isNear = () => Date.now() - nearAt < 5000;
  function relay() { ch?.postMessage({ t: 's', songs: S.songs, pos: outPos(), look: S.look, ck: S.ckey }); clearTimeout(primeT); primeT = setTimeout(() => primeFont(S.songs, S.look), 1500); }
  if (ch) { ch.onmessage = e => { const d = e.data; if (d?.t === 'hello' || d?.t === 'here') { nearAt = Date.now(); if (d.t === 'hello') relay(); } else if (d?.t === 'num') { if (!numKey(d.k) && d.k === 'Enter') enter(); } else if (d?.t === 'air') airNum(d.n); else if (typeof d === 'number') d === 3 ? dark() : d === 2 ? jump() : d === 4 ? before() : d === 0 ? hideLyric() : move(d); }; setInterval(() => ch.postMessage({ t: 'beat' }), 1500); }
  let typing;
  const changed = (delay = 0) => { S.dirty = true; S.rev = Math.max(Date.now(), (S.rev || 0) + 1); shelve(); keep(); relay(); clearTimeout(typing); typing = setTimeout(() => { wantSongs = true; push(); }, delay); };
  const go = p => { if (!p) return; S.pos = p; wantPos = true; S.dirty = true; if (numBuf) setNum(''); keep(); relay(); push(); drawLive(); };
  async function newCode() {
    try { const r = await fetch('/api/rooms', { method: 'POST' }); if (!r.ok) throw 0; Object.assign(S, await r.json(), { dirty: true, bkey: '', ckey: '', air: '' }); keep(); location.reload(); }
    catch { toast('서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'); }
  }

  const status = h('div', { className: 'stat' }), day = h('span', { className: 'day' }), tick = h('span', { className: 'hms' }), clock = h('time', { className: 'clock', 'aria-label': '오늘 날짜와 현재 시간' }, day, tick);
  function stat() {
    status.className = 'stat' + (online ? '' : ' bad');
    status.textContent = online ? `${count}명 보는 중` + (boards ? `, 싱크보드 ${boards}명` : '') + '' : '인터넷 끊김. ' + (isNear() ? '회중 화면은 계속 나와요' : '다시 연결 중');
  }
  const lname = h('b', { className: 'today' });
  // 주소창 없이 쓰기: 브라우저 메뉴와 상관없이 이 버튼(F 키)으로 켜고 끈다
  const pageEl = document.documentElement, fsNow = () => document.fullscreenElement || document.webkitFullscreenElement, fsOpen = pageEl.requestFullscreen || pageEl.webkitRequestFullscreen;
  const fullBtn = h('button', { className: 'pc scr', hidden: !fsOpen || installed(), title: 'F', onclick: () => fullPage() }, '전체 화면');
  function fullPage() { if (!fsOpen) return; try { Promise.resolve(fsNow() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : fsOpen.call(pageEl)).catch(() => toast('전체 화면으로 바꾸지 못했어요. 버튼을 한 번 더 눌러 주세요.')); } catch { toast('전체 화면으로 바꾸지 못했어요. 버튼을 한 번 더 눌러 주세요.'); } }
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { fullBtn.textContent = fsNow() ? '전체 화면 끝내기' : '전체 화면'; });
  const tE = h('button', { onclick: () => show('edit') }, '곡 편집'), tB = h('button', { onclick: () => show('bg') }, '꾸미기'), tL = h('button', { onclick: () => show('live') }, '진행');
  const body = h('main', { className: 'wrap' });
  const dlg = h('dialog', { className: 'sharedlg', onclick: e => { if (e.target === dlg) dlg.close(); } });
  app.className = 'shell'; app.replaceChildren(h('header', { className: 'bar' }, h('div', { className: 'left' }, h('div', { className: 'tabs' }, tE, tB, tL), status), h('div', { className: 'mid' }, clock, lname), h('div', { className: 'acts' }, fullBtn, h('button', { className: 'pc scr', onclick: openScreen }, '회중 화면 열기'), h('button', { className: 'rose', onclick: share }, '공유'))), body, dlg);
  const drawName = () => { const v = S.look.name || '오늘 부를 곡'; if (lname.textContent !== v) lname.textContent = lname.title = v; };
  function show(t) {
    if (t === 'live' && tab === 'edit' && pagesOf(S.songs[sel]).length && sel !== S.pos.song && !S.songs[S.pos.song]) S.pos = startOf(sel);
    tab = t; tB.setAttribute('aria-pressed', t === 'bg'); tE.setAttribute('aria-pressed', t === 'edit'); tL.setAttribute('aria-pressed', t === 'live'); draw(); drawSig(); body.scrollTop = 0;
  }

  const draw = () => tab === 'edit' ? drawEdit() : tab === 'bg' ? drawBg() : drawLive();
  // 모니터가 두 대면 회중 화면을 다른 모니터에 바로 띄운다 (크롬·엣지, 처음 한 번 허용 필요)
  async function openScreen() {
    let at = 'width=1280,height=720', placed = false;
    if (window.getScreenDetails && screen.isExtended) try {
      const d = await getScreenDetails(), o = d.screens.find(x => x !== d.currentScreen);
      if (o) { at = `left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight}`; placed = true; }
    } catch {}
    const w = open(`/${S.code}/screen`, 'praise-screen', 'popup,' + at);
    if (!w) return toast(placed ? '모니터 사용을 허용했어요. 회중 화면 열기를 한 번 더 눌러 주세요.' : '창이 막혔어요. 주소창 옆에서 팝업을 허용해 주세요.');
    w.focus(); toast(placed ? '다른 모니터에 띄웠어요. 그 화면을 두 번 누르면 꽉 찹니다.' : '창을 회중 쪽 모니터로 옮기고 두 번 눌러 주세요.');
  }
  /* 찬양 인도자 신호: 메뉴 바로 아래 고정된 한 줄. 신호가 없어도 자리를 비워 두어 화면이 밀리지 않는다 */
  const sText = h('div', { className: 'st', role: 'status', 'aria-live': 'assertive' }), lamp = h('i'), onAir = h('div', { className: 'onair-badge', role: 'img' }, lamp, 'ON AIR'); // 회중 화면이 열려 있으면 빨간불
  const sGo = h('button', { className: 'rose', onclick: () => jump() }), sClr = h('button', { onclick: () => fetch(`/api/rooms/${S.code}/board?clear`, { method: 'POST', headers: auth }).catch(() => toast('지우지 못했어요.')) }, '확인');
  const panel = h('aside', { className: 'sig', 'aria-label': '찬양 인도자 신호' }, onAir, sText, h('div', { className: 'sa' }, sGo, sClr));
  app.append(panel);
  const target = () => { const s = sig && sig.song != null && S.songs[sig.song]; return s && pagesOf(s)[sig.page] ? { song: sig.song, page: sig.page, blank: false } : null; };
  function jump() { const t = target(); if (t) go(t); }
  function drawSig() {
    if (sig && Date.now() - sig.at >= FRESH) sig = null; // 5초 뒤에는 사라진다
    panel.className = 'sig ' + (sig ? 'fresh' : 'none'); sText.textContent = sig ? sig.text : '찬양 인도자 신호를 기다리는 중'; const t = target(); sGo.hidden = !t; sClr.hidden = !sig;
    if (t) { const g = pagesOf(S.songs[t.song])[t.page]; sGo.textContent = `${t.song !== S.pos.song ? titleOf(S.songs[t.song]) : g.label || t.page + 1 + '페이지'} 띄우기 (G)`; }
  }


  /* 시계와 상태 */
  function drawInfo() {
    drawName(); const d = new Date(), z = n => String(n).padStart(2, '0'), put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
    put(day, `${d.getMonth() + 1}월 ${d.getDate()}일(${'일월화수목금토'[d.getDay()]})`); put(tick, `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`);
    if (!online) stat(); const on = !!(screens || isNear()); onAir.classList.toggle('on', on); onAir.setAttribute('aria-label', on ? '회중 화면이 켜져 있음' : '회중 화면이 꺼져 있음');
    lamp.style.opacity = !on || Date.now() % 1000 < 550 ? 1 : .15; // 기기의 동작 줄이기 설정과 상관없이 1초에 한 번 깜빡인다
  }
  setInterval(drawInfo, 150); setInterval(drawSig, 250);

  /* 배경 */
  // 사진은 줄여서 올리고, GIF는 움직임이 살아 있도록 원본 그대로 올린다
  async function shrink(f) {
    if (f.type === 'image/gif' || (f.type === 'image/webp' && f.size < 8e6)) return f;
    const m = await createImageBitmap(f), k = Math.min(1, 1920 / Math.max(m.width, m.height)), c = h('canvas', { width: Math.round(m.width * k), height: Math.round(m.height * k) });
    c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
  }
  const setBg = id => {
    mark();
    if (scope === 'wait') { S.look.wait = { ...S.look.wait, bg: id, dim: BG.presets[id] ? BG.presets[id].dim : 30 }; changed(); return drawBg(); }
    if (scope === 'all') S.look.bg = id; else { const s = S.songs.find(x => x.id === scope); if (s) { s.bg = id; twins(s); } }
    if (BG.presets[id]) S.look.dim = BG.presets[id].dim; else if (id === 'cam') S.look.dim = 25; else if (BG.isImg(id)) S.look.dim = Math.max(35, S.look.dim);
    changed(); drawBg();
  };
  async function addPics(files) {
    for (const f of files) {
      if (S.look.imgs.length >= 8) return toast('사진과 GIF는 8개까지 담을 수 있어요. 안 쓰는 것을 지워 주세요.');
      if (f.type === 'image/gif' && f.size > 8 * 1048576) { toast('이 GIF는 8MB가 넘어요. 더 작은 파일을 골라 주세요.'); continue; }
      toast('올리는 중…');
      try {
        const b = await shrink(f), r = await upload(b);
        if (!r.ok) { toast(r.status === 415 ? 'JPG, PNG, WebP, GIF 파일만 쓸 수 있어요.' : r.status === 413 ? '파일이 8MB를 넘어요.' : r.status === 507 ? '서버 저장 공간이 찼어요. 잠시 뒤 다시 해 주세요.' : '올리지 못했어요. 다시 해 주세요.'); continue; }
        const { id } = await r.json(); await pics.put(id, b); if (!S.look.imgs.includes(id)) S.look.imgs.push(id); toast('배경에 넣었어요.'); setBg(id);
      } catch { toast('이 파일을 열거나 올리지 못했어요. 인터넷과 파일 형식을 확인해 주세요.'); }
    }
  }
  // 꾸미기 되돌리기: 바꾸기 직전 모습을 30번까지 기억한다
  const past = []; let lastTag = '', lastAt = 0;
  const undoBtn = h('button', { className: 'main', disabled: true, onclick: () => { const v = past.pop(); if (!v) return; lastTag = ''; const { songs, ...look } = JSON.parse(v); Object.assign(S.look, look); for (const s of S.songs) if (s.id in songs) { [s.bg, s.size, s.font, s.color, s.skip, s.start] = songs[s.id]; twins(s); } changed(); drawBg(); undoBtn.disabled = !past.length; } }, '되돌리기');
  function mark(tag) {
    const now = Date.now(), same = tag && tag === lastTag && now - lastAt < 1200; lastTag = tag || ''; lastAt = now; if (same) return; // 막대를 한 번 끄는 동안은 한 번으로 센다
    const look = Object.fromEntries(['size', 'lh', 'ls', 'pos', 'dim', 'font', 'bg', 'theme', 'noTitle', 'noIntro', 'trans', 'color', 'tt', 'wait'].map(k => [k, S.look[k]]));
    past.push(JSON.stringify({ ...look, songs: Object.fromEntries(S.songs.map(s => [s.id, [s.bg || '', s.size || 0, s.font || '', s.color || '', !!s.skip, s.start || 0]])) })); if (past.length > 30) past.shift(); undoBtn.disabled = false;
  }
  const MAC = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints; let camHelp = false, CHROMY = /Chrome|Edg|Firefox/.test(navigator.userAgent);
  let onCam = () => {}; addEventListener('praise-cam', () => { if (tab === 'bg') onCam(); });
  // 글자를 쓰거나 막대를 끄는 동안 화면을 새로 만들면 입력이 끊긴다. 그때는 미리보기만 고치고, 손을 뗀 뒤에 새로 그린다
  let paintBg = () => {}, lateBg = false;
  function softBg() { const a = document.activeElement; if (body.contains(a) && a.matches('textarea,input:not([type=file],[type=checkbox])')) { lateBg = true; paintBg(); } else drawBg(); }
  body.addEventListener('focusout', () => { if (lateBg) setTimeout(() => { if (lateBg && tab === 'bg') softBg(); }, 300); });
  function drawBg() {
    lateBg = false;
    const wt = scope === 'wait', w = S.look.wait; if (S.look.bg === 'black') S.look.bg = ''; // 배경 없음이 곧 검정이다
    S.look.tt ||= { ...NOLOOK.tt }; if (!wt && scope !== 'all' && !S.songs.some(s => s.id === scope)) scope = 'all';
    useLook(S.look);
    const y = body.scrollTop, y2 = body.querySelector('.bgs>.fields')?.scrollTop || 0, song = S.songs.find(s => s.id === scope), at = song || S.songs[clampPos(S.songs, S.pos).song], shown = wt ? sceneBg(at, S.look, true)[0] : song ? bgOf(song, S.look) : S.look.bg, own = wt ? w.bg : song ? song.bg || '' : S.look.bg, stg = stage(testBg);
    const card = (id, name, pic) => h('button', { className: 'bgc', 'aria-pressed': own === id, onclick: () => setBg(id) }, pic, h('span', {}, name));
    const file = h('input', { type: 'file', id: 'pic', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, hidden: true, onchange: e => { const a = [...e.target.files]; e.target.value = ''; addPics(a); } });
    const pic = id => h('img', { src: BG.thumbUrl(id), alt: '' }), preset = id => card(id, BG.presets[id].name, pic(id));
    // 묶음은 눌러서 펴고 접는다. 처음에는 지금 쓰는 배경이 든 묶음만 펴져 있다
    const groups = BG.groups.map(([gid, name, ids]) => {
      const mine = ids.includes(shown), open = bgOpen[gid] ?? mine, grid = h('div', { className: 'bgg' }), fill = () => { if (!grid.firstChild) grid.append(...ids.map(preset)); };
      if (open) fill(); return h('details', { className: 'bggroup' + (mine ? ' on' : ''), 'data-g': gid, open, ontoggle: e => { bgOpen[gid] = e.target.open; store.set('praise.bgopen', bgOpen); if (e.target.open) fill(); } },
        h('summary', {}, h('b', {}, name), h('small', {}, mine ? `${BG.presets[shown].name} 사용 중` : `${ids.length}개`), h('span', { className: 'peek' }, ids.slice(0, 4).map(pic))), grid);
    });
    const dim = h('input', { type: 'range', id: 'dim', min: 0, max: 80, step: 5, value: wt ? w.dim : S.look.dim, disabled: wt ? !w.bg : !shown, oninput: e => { mark('dim'); if (wt) S.look.wait = { ...S.look.wait, dim: +e.target.value }; else S.look.dim = +e.target.value; paint(); changed(200); } });
    const camBox = h('div', { className: 'cambox', hidden: shown !== 'cam' });
    const camUi = async () => {
      if (shown !== 'cam' || !camBox.isConnected) return; const err = BG.cam.error, all = await BG.cam.list();
      if (!PC) return camBox.replaceChildren(h('p', {}, '카메라 선택은 회중 화면을 띄운 PC에서 해 주세요.'));
      const using = BG.cam.using() || BG.cam.id(), phone = all.find(d => /iphone|아이폰/i.test(d.label) && !/desk|데스크/i.test(d.label)), choose = d => { BG.cam.pick(d.deviceId, d.label); };
      const why = { NotAllowedError: '카메라 사용이 막혀 있어요. 주소창 왼쪽 아이콘에서 카메라를 허용해 주세요.', NotReadableError: '다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 닫아 주세요.', Missing: `‘${BG.cam.label()}’ 연결이 끊겼어요. 다시 연결되면 자동으로 나옵니다.` }[err] || '연결된 카메라를 찾지 못했어요.';
      const list = all.filter(d => d.deviceId), lost = err === 'Missing';
      // 달라진 것이 없으면 다시 그리지 않는다 (목록을 고르거나 버튼을 누르는 중에 바뀌면 눌리지 않는다)
      const sig = JSON.stringify([err, using, BG.cam.label(), all.map(d => [d.deviceId, d.label])]); if (camBox.dataset.sig === sig) return; camBox.dataset.sig = sig;
      camBox.replaceChildren(...[err && h('p', { className: 'bad' }, why),
        list.length > 0 && h('label', {}, '사용할 카메라', h('select', { id: 'camera', onchange: e => { const d = list.find(x => x.deviceId === e.target.value); if (d) choose(d); } }, lost && h('option', { value: '', selected: true }, `${BG.cam.label()} (연결 끊김)`), list.map((d, i) => h('option', { value: d.deviceId, selected: !lost && d.deviceId === using }, d.label || `카메라 ${i + 1}`)))),
        h('button', { id: 'manycams', className: 'main', onclick: () => { kind = 'cam'; share(); } }, '스마트폰을 웹캠으로 사용하기'), h('p', { className: 'mute' }, '아이폰, 안드로이드 모두 됩니다. QR을 찍으면 무선으로 연결되고 8대까지 쓸 수 있습니다.'),
        phone && phone.deviceId !== using && h('button', { className: 'main', id: 'useiphone', onclick: () => choose(phone) }, '아이폰 카메라로 바꾸기'),
        h('button', { id: 'camagain', onclick: () => { BG.cam.restart(); toast('카메라를 다시 찾고 있어요.'); } }, '카메라 다시 찾기'),
        MAC && !phone && h('details', { open: camHelp, ontoggle: e => { camHelp = e.target.open; } }, h('summary', {}, '아이폰을 QR 없이 맥에 바로 연결하려면'), CHROMY && h('div', { className: 'tip' }, h('p', {}, h('b', {}, '아이폰 카메라는 사파리에서 열어야 잘 잡힙니다. '), '크롬은 아이폰이 연결돼 있어도 목록에 보여 주지 않는 경우가 있어요. 링크를 복사해 사파리 주소창에 붙여 넣으면 이 방이 곡과 함께 그대로 열립니다.'),
          h('button', { className: 'main', id: 'tosafari', onclick: () => { const u = `${location.origin}/lead#${S.code}.${S.key}`; navigator.clipboard.writeText(u).then(() => toast('복사했어요. 사파리를 열고 주소창에 붙여 넣으세요.')).catch(() => toast('복사하지 못했어요. 공유 → 다른 사람에게 자막 맡기기에서 복사해 주세요.')); } }, '사파리에서 열 링크 복사')), h('ol', {}, ['맥에서 FaceTime을 열고 메뉴 막대의 비디오에 아이폰이 있는지 봅니다. 거기에도 없으면 아래를 확인하세요.', '맥북과 아이폰이 같은 Apple 계정인지 확인합니다. 와이파이와 블루투스만 같아서는 안 됩니다.', '아이폰 설정 → 일반 → AirPlay 및 연속성 → 연속성 카메라를 켭니다.', '아이폰의 개인용 핫스팟과 맥의 인터넷 공유, AirPlay, Sidecar를 끕니다.', '케이블로 맥북에 꽂고, 아이폰에서 이 컴퓨터를 신뢰한 뒤 화면을 잠급니다.'].map(t => h('li', {}, t))), h('p', { className: 'mute' }, 'iPhone XR 이후 기종(iOS 16 이상)과 macOS 13 이상에서 됩니다.'))].filter(Boolean));
    };
    onCam = camUi; queueMicrotask(camUi);
    const paint = () => { useLook(S.look); testBg.set(shown, sceneBg(null, wt ? S.look : { ...S.look, bg: shown }, wt)[1]); if (wt) return stg.draw(at, 0, S.look, false, false, 'wait'); if (tv) return stg.draw(at, 0, S.look, false, false, 'title'); const pg = pagesOf(at); at && pg.length ? stg.draw(at, at === S.songs[S.pos.song] ? clampPos(S.songs, S.pos).page : 0, S.look) : stg.draw({ title: '곡 제목', lyrics: '가사가 이렇게\n보여요', lines: 0 }, 0, S.look); };
    const setWait = k => e => { mark('w' + k); S.look.wait = { ...S.look.wait, [k]: e.target.value }; paint(); changed(300); };
    // 제목 화면(tt)과 예배 전 화면(wait)의 글자 모양
    const box = wt ? 'wait' : 'tt', setBox = (k, v) => { S.look[box] = { ...S.look[box], [k]: v }; };
    const typeDial = (k, name, max) => { const now = S.look[box][k] || 100, out = h('output', {}, now + '%'); return h('label', {}, h('span', { className: 'lab' }, name, out), h('input', { type: 'range', id: 'c-' + k, min: 40, max, step: 5, value: now, oninput: e => { mark(box + k); setBox(k, +e.target.value); out.textContent = e.target.value + '%'; paint(); changed(150); } })); };
    const setSong = k => e => { song[k] = e.target.value; twins(song); paint(); changed(300); };
    const area = (id, name, max, value, placeholder, oninput) => h('label', {}, name, h('textarea', { id, rows: 2, maxLength: max, value, placeholder, oninput }));
    // 글씨체와 글자 색을 어디에 적용할지: 모든 가사 / 이 곡 / 제목 화면 / 예배 전 화면
    const own2 = wt || tv ? S.look[box] : song, where2 = wt ? '예배 전 화면' : tv ? '제목 화면' : song ? titleOf(song) + '만' : '모든 곡', same2 = wt || tv ? '가사와 같게' : '모든 곡과 같게';
    const put = (k, v) => { mark(); if (wt || tv) setBox(k, v); else if (song) { song[k] = v; twins(song); } else S.look[k] = v; changed(); drawBg(); };
    const fontBlock = () => { const base = tv ? fontId(song) : S.look.font || ''; return h('div', {}, h('h3', {}, `글씨체 (${where2})`), h('div', { className: 'fonts' },
      own2 && h('button', { 'aria-pressed': !own2.font, onclick: () => put('font', '') }, h('span', { style: `font-family:${fontCss(base)};font-weight:${fontOf(base)[2]}` }, same2), h('small', {}, fontOf(base)[0])),
      Object.entries(FONTS).map(([id, f]) => { loadFont(id); return h('button', { 'aria-pressed': own2 ? own2.font === (id || '-') : (S.look.font || '') === id, onclick: () => put('font', own2 ? id || '-' : id) }, h('span', { style: `font-family:${fontCss(id)};font-weight:${f[2]}` }, '주를 찬양해'), h('small', {}, f[0])); }))); };
    const colorBlock = () => { const cur = own2 ? own2.color || '' : S.look.color || '#ffffff', free = cur && !COLORS.some(c => c[0] === cur); return h('div', {}, h('h3', {}, `글자 색 (${where2})`), h('div', { className: 'inks' },
      own2 && h('button', { 'aria-pressed': !cur, onclick: () => put('color', '') }, same2),
      COLORS.map(([c, t]) => h('button', { 'aria-pressed': cur === c, onclick: () => put('color', c) }, h('i', { style: `background:${c}` }), t)),
      h('label', { className: free ? 'on' : '' }, h('input', { type: 'color', id: 'inkfree', value: cur || S.look.color || '#ffffff', onchange: e => put('color', e.target.value) }), '직접 고르기')), h('p', { className: 'mute' }, '회중 화면에 나오는 색입니다. 싱어 휴대폰은 읽기 쉬운 색 그대로 나옵니다.')); };
    const slide = (k, name, min, max, step, show) => { const out = h('output', {}, show(S.look[k])); return h('label', {}, h('span', { className: 'lab' }, name, out), h('input', { type: 'range', id: 'r-' + k, min, max, step, value: S.look[k], oninput: e => { mark(k); S.look[k] = +e.target.value; out.textContent = show(S.look[k]); paint(); changed(150); } })); };
    const sizeDial = () => {
      const now = () => song?.size || S.look.size, out = h('output', {}, now() + '%');
      return h('div', { className: 'sizedial' }, h('label', {}, h('span', { className: 'lab' }, song ? '글자 크기 (이 곡만)' : '글자 크기', out), h('input', { type: 'range', id: 'r-size', min: 40, max: 160, step: 5, value: now(), oninput: e => { mark('size' + scope); const v = +e.target.value; if (song) { song.size = v; twins(song); } else S.look.size = v; out.textContent = v + '%'; paint(); changed(150); } })));
    };
    const NAMES = { t: '위', m: '가운데', b: '아래', l: '왼쪽', c: '중앙', r: '오른쪽' };
    const spots = h('div', { className: 'spots', role: 'group', 'aria-label': '가사 위치' }, ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'].map(q => h('button', { 'aria-label': NAMES[q[0]] + ' ' + NAMES[q[1]], 'aria-pressed': (wt || tv ? S.look[box].pos || 'mc' : S.look.pos) === q, onclick: e => { mark(); if (wt || tv) setBox('pos', q); else S.look.pos = q; for (const c of spots.children) c.setAttribute('aria-pressed', c === e.currentTarget); paint(); changed(); } }, h('i'), h('i'))));
    body.replaceChildren(h('div', { className: 'bgs' },
      h('section', { className: 'side' }, h('div', { className: 'seg two', role: 'group', 'aria-label': '꾸밀 화면' }, h('button', { 'aria-pressed': !wt && !tv, onclick: () => { if (wt || tv) { if (wt) scope = 'all'; tv = false; drawBg(); } } }, '가사 화면'), h('button', { 'aria-pressed': tv, disabled: !S.songs.length, onclick: () => { tv = true; if (!S.songs.some(x => x.id === scope)) scope = S.songs[clampPos(S.songs, S.pos).song].id; drawBg(); } }, '제목 화면'), h('button', { 'aria-pressed': wt, onclick: () => { tv = false; scope = 'wait'; drawBg(); } }, '예배 전 화면')), h('div', { className: 'now' }, stg.el),
        ...(wt ? [
          h('div', { className: 'texts' }, area('wtitle', '큰 글씨', 120, w.title, waitText({})[0], setWait('title')), area('wsub', '작은 글씨', 160, w.sub, '예: 교회 이름, 예배 시간', setWait('sub'))),
          h('p', { className: 'mute' }, '큰 글씨를 비워 두면 그날 날짜가 자동으로 나옵니다.'),
          h('div', { className: 'dials' }, typeDial('size', '큰 글씨 크기', 200), typeDial('ssize', '작은 글씨 크기', 250), h('label', {}, h('span', { className: 'lab' }, '배경 어둡게'), dim)),
          BG.isImg(w.bg) && h('label', { className: 'chk' }, h('input', { type: 'checkbox', id: 'wonly', checked: w.only, onchange: e => { mark(); S.look.wait = { ...S.look.wait, only: e.target.checked }; paint(); changed(); } }), '글자 없이 사진만 보이기'),
          h('div', { className: 'place' }, spots, h('div', { className: 'backs' }, undoBtn))] : tv && song ? [
          h('label', { className: 'pickone' }, '꾸밀 곡', h('select', { id: 'scope', onchange: e => { scope = e.target.value; drawBg(); } }, S.songs.map(s => h('option', { value: s.id, selected: scope === s.id }, titleOf(s))))),
          h('div', { className: 'texts' }, area('ttitle', '제목', 120, song.title, '곡 제목', setSong('title')), area('tsub', '소제목', 120, song.sub || '', '예: 시편 23편', setSong('sub'))),
          h('div', { className: 'dials' }, typeDial('size', '제목 크기', 200), typeDial('ssize', '소제목 크기', 250)),
          h('div', { className: 'place' }, spots, h('div', { className: 'backs' }, undoBtn)),
          h('div', { className: 'flow' }, h('label', { className: 'chk' }, h('input', { type: 'checkbox', id: 'skip', checked: !song.skip, disabled: S.look.noIntro, onchange: e => setSkip(song, !e.target.checked, drawBg) }), S.look.noIntro ? '모든 곡의 제목 화면이 꺼져 있음' : '이 곡 제목 화면 띄우기'), startPick(song, drawBg)),
          h('p', { className: 'mute' }, '제목과 소제목은 이 곡에만, 크기와 위치는 모든 제목 화면에 적용됩니다.')] : [
        h('label', { className: 'pickone' }, '꾸밀 곡', h('select', { id: 'scope', onchange: e => { scope = e.target.value; drawBg(); } }, h('option', { value: 'all', selected: scope === 'all' }, '모든 곡'), S.songs.map(s => h('option', { value: s.id, selected: scope === s.id }, [titleOf(s), s.size ? `${s.size}%` : '', s.font ? fontOf(s.font)[0] : '', s.bg ? '배경 따로' : ''].filter(Boolean).join(', '))))),
        song && h('p', { className: 'mute' }, '글자 크기, 글씨체, 배경은 이 곡에만 적용됩니다.'),
        h('div', { className: 'dials' }, sizeDial(), slide('lh', '줄 간격', 100, 220, 5, v => (v / 100).toFixed(2)), slide('ls', '자간', -8, 30, 1, v => (v > 0 ? '+' : '') + v),
          h('label', {}, h('span', { className: 'lab' }, '배경 어둡게'), dim)),
        h('div', { className: 'place' }, spots, h('div', { className: 'backs' }, undoBtn, h('button', { onclick: () => { mark(); if (song) { song.size = 0; twins(song); changed(); drawBg(); return toast('이 곡의 글자 크기를 모든 곡과 같게 했어요.'); } for (const k of ['size', 'lh', 'ls', 'pos']) S.look[k] = NOLOOK[k]; changed(); drawBg(); toast('글자 크기, 간격, 위치를 처음 값으로 돌렸어요.'); } }, song ? '크기 모든 곡과 같게' : '처음 값으로'))),
        h('div', { className: 'checks' }, h('label', { className: 'chk' }, h('input', { type: 'checkbox', id: 'showtitle', checked: !S.look.noTitle, onchange: e => { mark(); S.look.noTitle = !e.target.checked; paint(); changed(); } }), '가사 위에 곡 제목 작게 표시'),
        h('label', { className: 'chk' }, h('input', { type: 'checkbox', id: 'intro', checked: !S.look.noIntro, onchange: e => { mark(); S.look.noIntro = !e.target.checked; useLook(S.look); changed(); } }), '곡을 시작할 때 제목 화면 먼저 보이기'))])),
      h('section', { className: 'fields' },
        h('div', {}, h('div', { className: 'headrow' }, h('h3', {}, wt ? '예배 전 화면 배경' : song ? `배경 (${titleOf(song)}만)` : '배경')),
          h('div', { className: 'bgg' }, card('', wt ? '가사 배경과 같게' : song ? '모든 곡과 같게' : '배경 없음', h('div', { className: 'none' })), wt || song ? card('black', '배경 없음', h('div', { className: 'none' })) : null, card('cam', '카메라 영상', h('div', { className: 'camcard' }, 'CAM')),
            S.look.imgs.map(id => h('div', { className: 'mine' }, card(id, '내 배경', h('img', { src: urlOf(id), alt: '' })), h('button', { className: 'x', 'aria-label': '이 배경 지우기', onclick: () => {
              S.look.imgs = S.look.imgs.filter(i => i !== id); if (S.look.bg === id) S.look.bg = ''; if (S.look.wait.bg === id) S.look.wait = { ...S.look.wait, bg: '' }; for (const s of S.songs) if (s.bg === id) s.bg = ''; if (![...lib.values()].some(x => x.kind === 'set' && x.look?.imgs?.includes(id))) pics.del(id); changed(); drawBg(); } }, '지우기'))),
            h('button', { className: 'bgc add', onclick: () => file.click() }, '사진·GIF 추가')), file, camBox, h('div', { className: 'bggroups' }, groups),
          h('p', { className: 'mute' }, 'GIF는 8MB까지. 카메라는 프로젝터가 연결된 PC의 것을 쓰고, 영상은 회중 화면에만 나옵니다.')),
        fontBlock(), colorBlock(),
        !wt && h('div', {}, h('h3', {}, '곡이 바뀔 때'), h('div', { className: 'seg', id: 'trans', role: 'group', 'aria-label': '곡이 바뀔 때' }, [[0, '바로'], [900, '부드럽게'], [1800, '천천히']].map(([v, t]) => h('button', { 'aria-pressed': (S.look.trans ?? 900) === v, onclick: () => { mark(); S.look.trans = v; changed(); drawBg(); } }, t))), h('p', { className: 'mute' }, '다른 곡으로 넘어갈 때 가사와 배경이 서서히 바뀝니다. 같은 곡 안에서는 늘 바로 넘어갑니다.')),
        h('div', {}, h('h3', {}, '앱 색상'), h('p', { className: 'mute' }, '자막, 싱어, 연주자, 찬양 인도자 화면의 색이 함께 바뀝니다.'), h('div', { className: 'themes' }, Object.entries(THEMES).map(([id, t]) => h('button', { 'aria-pressed': (S.look.theme || '') === id, onclick: () => { mark(); S.look.theme = id; changed(); drawBg(); } }, h('i', { style: `background:linear-gradient(90deg,${t[1]} 0 45%,${t[2]} 45% 75%,${t[3]} 75%)` }), t[0])))))));
    paintBg = paint; paint(); requestAnimationFrame(() => stg.el.isConnected && paint());
    body.scrollTop = y; body.querySelector('.bgs>.fields').scrollTop = y2;
  }
  addEventListener('dragover', e => { if (tab === 'bg') e.preventDefault(); });
  addEventListener('drop', e => { if (tab === 'bg') { e.preventDefault(); addPics([...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); } });

  /* 편집 */
  const EX = { title: '예시 곡', key: 'G', lines: 0, lyrics: '[1절]\n아침 빛이 창가에 머물 때\n조용히 두 손을 모읍니다\n오늘도 걸어갈 이 길 위에\n주님 함께하심을 믿습니다\n\n[후렴]\n우리 한목소리로 노래해\n마음을 모아 함께 노래해\n\n[간주]\n\n[2절]\n저녁 별이 하늘에 켜질 때\n지나온 하루를 돌아봅니다' };
  const add = s => { S.songs.push({ id: uid(), title: '', key: '', lines: 0, lyrics: '', ...s }); sel = S.songs.length - 1; changed(); drawEdit(); document.getElementById('title')?.focus(); };
  // 나누는 줄 수가 바뀌어도 지금 부르는 가사에 그대로 머문다
  function resplit(fn) {
    const s = S.songs[S.pos.song], before = pagesOf(s).slice(0, S.pos.page).reduce((n, g) => n + (g.lines.length || .001), 0);
    fn(); useLook(S.look); const p = pagesOf(s); let n = 0, i = 0;
    while (i < p.length - 1 && n + (p[i].lines.length || .001) <= before + 1e-6) n += p[i++].lines.length || .001;
    S.pos = { ...S.pos, page: i }; changed();
  }
  // 제목 끄기, 시작할 곳. 오늘 목록의 이 순서에만 적용한다 (보관함의 곡은 그대로)
  const startPick = (s, done) => {
    const seen = {}, ps = partsOf(s).filter(q => pagesOf(s)[q.from].lines.length), now = startPage(s); if (ps.length < 2) return null;
    return h('select', { className: 'from', 'aria-label': `${titleOf(s)} 시작할 곳`, onchange: e => { e.target.blur(); mark(); s.start = +e.target.value; changed(); done(); } }, ps.map((q, k) => { const l = q.label || `${q.from + 1}페이지`, n = seen[l] = (seen[l] || 0) + 1; return h('option', { value: k ? pagesOf(s)[q.from].at : 0, selected: k ? now >= q.from && now <= q.to : now <= q.to }, k ? `${l}${n > 1 ? ` (${n}번째)` : ''}부터` : '처음부터'); }));
  };
  const setSkip = (s, v, done) => { mark(); s.skip = v; changed(); done(); };
  function titleRow(s, i, next) {
    const on = introOn(s), pg = h('button', { className: 'pg' + (on ? '' : ' off'), onclick: () => go(startOf(i)) }, h('i', {}, h('span', {}, next ? '' : '0')), h('div', {}, titleOf(s), !on && h('small', {}, '제목 없이 가사부터')));
    return { pg, el: h('section', { className: 'part titled' + (next ? ' next' : ''), 'aria-label': next ? '다음 곡' : '제목 화면' }, h('h3', {}, next ? '다음 곡' : '제목'), h('div', { className: 'set one' }, pg, startPick(s, drawLive), RULE.intro && h('button', { className: 'tgl', 'aria-label': `${titleOf(s)} ${s.skip ? '제목 켜기' : '제목 끄기'}`, onclick: e => { e.currentTarget.blur(); setSkip(s, !s.skip, drawLive); } }, s.skip ? '제목 켜기' : '제목 끄기'))) };
  }
  // 순서를 바꾸거나 지워도 지금 부르는 곡은 그대로 유지
  function rearrange(fn) {
    const cur = S.songs[S.pos.song]?.id, picked = S.songs[sel]?.id;
    fn();
    const at = (id, d) => { const i = S.songs.findIndex(s => s.id === id); return i < 0 ? Math.max(0, Math.min(d, S.songs.length - 1)) : i; };
    const i = S.songs.findIndex(s => s.id === cur);
    S.pos = i < 0 ? { ...S.pos, ...startOf(at(null, S.pos.song)), blank: S.pos.blank } : { ...S.pos, song: i };
    sel = at(picked, sel); changed(); drawEdit();
  }
  function dropSong(i) {
    const gone = S.songs[i], old = { ...S.pos }; rearrange(() => S.songs.splice(i, 1));
    toast(`‘${titleOf(gone)}’ 곡을 목록에서 삭제했어요.`, '되돌리기', () => { rearrange(() => S.songs.splice(i, 0, gone)); S.pos = old; sel = i; changed(); show(tab); });
  }
  const dragSong = (e, ul) => dragRow(e, ul, body, ids => rearrange(() => S.songs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))));

  /* 보관함 창 */
  const webUrl = q => 'https://www.google.com/search?q=' + encodeURIComponent(q.trim() + ' 찬양 가사');
  const libDlg = h('dialog', { className: 'lib', onclose: () => { onLib = () => {}; if (tab === 'edit') drawEdit(); }, onclick: e => { if (e.target === libDlg) libDlg.close(); } }); app.append(libDlg);
  function fromLib(it) {
    const same = S.songs.length; S.songs.push({ ...Object.fromEntries(FIELDS.map(k => [k, it[k]])), bg: BG.isImg(it.bg) && !S.look.imgs.includes(it.bg) ? '' : it.bg, id: uid(), lib: it.id }); sel = same;
    putLib({ ...it, bg: S.songs[same].bg, used: Date.now() }); changed();
  }
  /* 찬양 리스트: 여러 곡과 순서, 배경, 글씨체, 글자 크기까지 통째로 저장하고 불러온다 */
  const sets = () => [...lib.values()].filter(x => x.kind === 'set' && !x.deleted).sort((a, b) => b.updated - a.updated);
  function putSet(x) { const c = LIB.clean({ ...x, kind: 'set', updated: Math.max(Date.now(), (lib.get(x.id)?.updated || 0) + 1) }); lib.set(c.id, c); fresh.set(c.id, c); saveLib(); post({ songs: [c] }).then(() => fresh.delete(c.id)).catch(() => {}); return c; }
  function saveSet() {
    if (!S.songs.length) return toast('저장할 곡이 없어요.');
    const d = new Date(), title = (S.look.name || '').trim() || `${d.getMonth() + 1}/${d.getDate()} 찬양`, old = sets().find(x => x.title === title), { cues, ...look } = S.look;
    const c = putSet({ id: old?.id || uid(), title, songs: S.songs.map(x => ({ ...x, id: x.lib && x.lib !== '-' ? x.lib : x.id, updated: 1 })), look: { ...look, name: title } });
    toast(old ? `‘${title}’ 리스트를 새로 저장했어요.` : `‘${title}’ 리스트를 ${S.songs.length}곡으로 저장했어요.`, old ? '되돌리기' : '', () => { putSet(old); onLib(); }); onLib(); return c;
  }
  async function loadSet(x) {
    const old = { songs: S.songs, pos: S.pos, look: { ...S.look } }, imgs = [];
    for (const id of x.look.imgs || []) if (await pics.get(id) || S.look.imgs.includes(id)) imgs.push(id);
    S.songs = x.songs.map(v => {
      const now = lib.get(v.id), src = now && !now.deleted && now.updated > x.updated ? now : v; // 저장한 뒤 가사를 고쳤다면 고친 가사로
      return { ...Object.fromEntries(FIELDS.map(k => [k, src[k]])), bg: BG.isImg(v.bg) && !imgs.includes(v.bg) ? '' : v.bg, id: uid(), lib: now?.deleted ? uid() : v.id, skip: !!v.skip, start: v.start || 0 };
    });
    S.look = { ...NOLOOK, ...x.look, cues: S.look.cues, name: x.title, imgs, bg: BG.isImg(x.look.bg) && !imgs.includes(x.look.bg) ? '' : x.look.bg || '' }; S.look.wait = { ...NOLOOK.wait, ...x.look.wait }; if (BG.isImg(S.look.wait.bg) && !imgs.includes(S.look.wait.bg)) S.look.wait.bg = ''; S.pos = startOf(0); sel = 0; past.length = 0; undoBtn.disabled = true;
    useLook(S.look); changed(); libDlg.close(); show(tab);
    toast(`‘${x.title}’ 리스트를 불러왔어요.`, '되돌리기', () => { Object.assign(S, old); useLook(S.look); changed(); show(tab); });
  }
  async function importFiles(files) {
    let n = 0, bad = 0, seen = 0; const ids = [];
    for (const f of files) try {
      if (/\.pptx$/i.test(f.name)) { const lyrics = await LIB.readPptx(await f.arrayBuffer()); if (!lyrics) throw 0; const id = uid(); putLib({ id, title: f.name.normalize('NFC').replace(/\.pptx$/i, ''), key: '', lyrics, lines: 8, bg: '', used: Date.now() }); n++; seen++; ids.push(id); }
      else { const d = JSON.parse(await f.text()); if (d.app !== 'praise-lyric' || !Array.isArray(d.songs)) throw 0; const got = LIB.restore(lib, d.songs); n += got.length; seen += d.songs.length; for (const g of got) fresh.set(g.id, g); saveLib(); syncLib(); ids.push(...d.songs.filter(x => x?.kind !== 'set').map(x => x?.id)); }
    } catch { bad++; }
    // 보관함에서 지울 때 끊어 둔 오늘 목록의 곡을 되살린 곡과 다시 잇는다
    let tied = false; for (const id of ids) { const x = lib.get(id); if (x && !x.deleted) for (const y of S.songs) if (y.lib === '-' && y.title === x.title && y.lyrics === x.lyrics) { y.lib = id; tied = true; } } if (tied) changed();
    onLib();
    // 보관함에만 있고 오늘 부를 곡에는 없는 곡은 바로 넣을 수 있게 한다 (너무 많으면 직접 고르게)
    const out = [...new Set(ids)].map(id => lib.get(id)).filter(x => x && !x.deleted && !S.songs.some(y => y.lib === x.id)), few = out.length && out.length <= 30;
    const put = () => { for (const x of out) fromLib(x); onLib(); toast(`${out.length}곡을 오늘 부를 곡에 넣었어요.`); };
    toast(bad ? `${bad}개 파일은 읽지 못했어요. Praise Lyric 백업 파일이나 글자가 들어 있는 .pptx만 됩니다.` : !seen ? '이 백업 파일에는 곡이 없어요.' : n ? `${n}개를 보관함에 불러왔어요.` : '보관함에 이미 모두 있어요.', few && !bad ? `오늘 부를 곡에 ${out.length}곡 넣기` : '', put);
  }
  async function backup() {
    const songs = [...lib.values()].filter(x => !x.deleted), many = songs.filter(x => x.kind !== 'set').length, d = new Date(), name = `praise-lyric-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const f = new File([JSON.stringify({ app: 'praise-lyric', v: 1, songs })], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = h('a', { href: URL.createObjectURL(f), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`찬양 ${many}곡과 리스트 ${songs.length - many}개를 파일로 저장했어요.`);
  }
  function openLib(view = 'song') {
    const q = h('input', { id: 'libq', type: 'search', placeholder: '제목, 가사, 초성(ㄴㄱㅌㅇ)', 'aria-label': '보관함 검색', autocomplete: 'off', enterKeyHint: 'search' }), res = h('ul', { className: 'found' }), info = h('p', { className: 'mute', role: 'status' });
    const file = h('input', { type: 'file', id: 'libfile', multiple: true, hidden: true, accept: '.json,.pptx,application/json,application/vnd.openxmlformats-officedocument.presentationml.presentation', onchange: e => { const a = [...e.target.files]; e.target.value = ''; importFiles(a); } });
    const drawSets = () => {
      const a = sets(), t = q.value.trim().replace(/\s/g, ''), hit = a.filter(x => !t || (x.title + x.songs.map(v => v.title).join('')).replace(/\s/g, '').includes(t));
      info.textContent = a.length ? `리스트 ${a.length}개. 불러오면 곡 순서와 배경, 글씨체, 글자 크기까지 그대로 나옵니다.` : '아직 저장한 리스트가 없어요. 아래 버튼으로 지금 목록을 저장해 보세요.';
      res.replaceChildren(...hit.map(x => h('li', {}, h('div', {}, h('b', {}, x.title), h('small', {}, `${x.songs.length}곡: ${x.songs.map(titleOf).join(', ')}`)),
        h('button', { className: 'bare', 'aria-label': x.title + ' 리스트 지우기', onclick: () => { putLib({ id: x.id, deleted: true }); draw(); toast(`‘${x.title}’ 리스트를 지웠어요.`, '되돌리기', () => { putSet(x); onLib(); }); } }, '지우기'), h('button', { className: 'main', 'aria-label': x.title + ' 불러오기', onclick: () => loadSet(x) }, '불러오기'))));
    };
    const saveNow = h('button', { className: 'main', onclick: () => { saveSet(); } }, '지금 목록을 리스트로 저장');
    const tabs = h('div', { className: 'tabs' }, [['song', '찬양'], ['set', '찬양 리스트']].map(([k, n]) => h('button', { onclick: () => { view = k; q.value = ''; draw(); } }, n)));
    const draw = () => {
      [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', (view === 'set') === !!i)); saveNow.hidden = view !== 'set'; q.placeholder = view === 'set' ? '리스트 이름, 곡 제목' : '제목, 가사, 초성(ㄴㄱㅌㅇ)';
      if (view === 'set') return drawSets();
      const all = [...lib.values()].filter(x => !x.deleted && x.kind !== 'set').length, hit = LIB.search([...lib.values()], q.value), t = q.value.trim();
      info.textContent = !all ? '아직 보관한 곡이 없어요. 새로 쓴 곡은 자동으로 여기에 보관됩니다.' : t ? `${hit.length}곡을 찾았어요.` : `모두 ${all}곡, 최근에 부른 순서`;
      res.replaceChildren(...hit.slice(0, 100).map(it => { const n = S.songs.filter(x => x.lib === it.id).length; return h('li', {},
        h('div', {}, h('b', {}, titleOf(it) + (it.key ? ` (${it.key})` : '')), h('small', {}, (splitLyrics(it.lyrics, 8)[0]?.lines[0]) || '가사 없음'), n > 0 && h('small', { className: 'has' }, n > 1 ? `오늘 부를 곡에 ${n}번 들어 있음` : '오늘 부를 곡에 들어 있음')),
        h('button', { className: 'bare', 'aria-label': titleOf(it) + ' 보관함에서 지우기', onclick: () => { putLib({ id: it.id, deleted: true }); const held = S.songs.filter(x => x.lib === it.id); for (const x of held) x.lib = '-'; changed(); draw(); toast('보관함에서 지웠어요.', '되돌리기', () => { putLib({ ...it }); for (const x of held) x.lib = it.id; changed(); onLib(); }); } }, '지우기'),
        h('button', { className: n ? '' : 'main', 'aria-label': titleOf(it) + ' 오늘 목록에 넣기', onclick: () => {
          fromLib(it); const id = S.songs[S.songs.length - 1].id; draw();
          toast(`‘${titleOf(it)}’ 찬양을 오늘 부를 곡 ${S.songs.length}번에 넣었어요.`, '취소', () => { const i = S.songs.findIndex(x => x.id === id); if (i >= 0) rearrange(() => S.songs.splice(i, 1)); onLib(); });
        } }, '이 찬양 넣기')); }),
        ...(t && !hit.some(x => x.title.trim() === t) ? [h('li', { className: 'make' }, h('button', { onclick: () => { libDlg.close(); add({ title: t }); document.getElementById('lyrics')?.focus(); } }, `‘${t}’ 새로 쓰기`), h('a', { href: webUrl(t), target: '_blank', rel: 'noopener' }, '웹에서 가사 찾기'))] : []));
    };
    q.addEventListener('input', draw); onLib = draw;
    libDlg.replaceChildren(h('div', { className: 'lb' }, h('header', {}, h('h2', {}, '찬양 보관함'), h('button', { className: 'bare', onclick: () => libDlg.close() }, '닫기')), tabs, q, info, res, saveNow,
      h('footer', {}, h('button', { onclick: backup }, '백업 파일 저장'), h('button', { onclick: () => file.click() }, '백업·PPT 불러오기'), file)));
    draw(); if (!libDlg.open) libDlg.showModal(); if (innerWidth >= WIDE) q.focus(); else libDlg.querySelector('.bare').blur();
  }

  function drawEdit() {
    const s = S.songs[sel], y0 = body.scrollTop, keepAt = ['.edit>.lineup', '.split'].map(q => { const e = body.querySelector(q); return [q, e?.scrollTop || 0, e?.dataset.id]; });
    const ul = h('ul', { className: 'songs' }, S.songs.map((x, i) => h('li', { className: i === sel ? 'on' : '', 'data-id': x.id },
      h('span', { className: 'no' }, String(i + 1)),
      h('button', { className: 'pick', 'aria-current': i === sel, onclick: () => { sel = i; drawEdit(); if (innerWidth < WIDE) body.querySelector('.fields')?.scrollIntoView(); } }, titleOf(x), h('small', {}, `${pagesOf(x).length}페이지${x.key ? ', ' + x.key : ''}`)),
      h('button', { className: 'del', 'aria-label': titleOf(x) + ' 목록에서 삭제', onclick: () => dropSong(i) }, '삭제'),
      h('button', { className: 'grip', 'aria-label': titleOf(x) + ' 순서 바꾸기. 끌거나 위아래 화살표 키를 누르세요', onpointerdown: e => dragSong(e, ul), onkeydown: e => {
        const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (to < 0 || to >= S.songs.length) return;
        e.preventDefault(); rearrange(() => S.songs.splice(to, 0, S.songs.splice(i, 1)[0])); body.querySelectorAll('.songs .grip')[to]?.focus();
      } }, h('i'), h('i'), h('i')))));
    const list = h('section', { className: 'lineup' }, h('input', { id: 'listname', className: 'listname', value: S.look.name, placeholder: '오늘 부를 곡', maxLength: 40, 'aria-label': '목록 제목', autocomplete: 'off', enterKeyHint: 'done', oninput: e => { S.look.name = e.target.value; changed(400); }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); } }), ul,
      h('div', { className: 'row' }, h('button', { className: 'main', onclick: () => openLib('song') }, '보관함에서 찾기'), h('button', { onclick: () => add() }, '새 곡 쓰기'), S.songs.length > 0 && h('button', { onclick: () => saveSet() }, '리스트 저장'), h('button', { onclick: () => openLib('set') }, '리스트 불러오기'), !S.songs.length && h('button', { onclick: () => add(EX) }, '예시 넣어 보기'),
        S.songs.length > 1 && h('button', { onclick: () => { const old = S.songs, p = S.pos; S.songs = []; S.pos = startOf(0); sel = 0; changed(); drawEdit(); toast('오늘 목록을 비웠어요. 곡은 보관함에 있어요.', '되돌리기', () => { S.songs = old; S.pos = p; changed(); show(tab); }); } }, '목록 비우기')));
    if (!s) return body.replaceChildren(h('div', { className: 'edit' }, list, h('div', { className: 'empty' }, h('p', {}, '새 곡을 쓰거나 보관함에서 찾아 넣으세요. 가사는 자동으로 페이지로 나뉘고 보관됩니다.'))));
    const head = h('h3', { 'aria-live': 'polite' }), grid = h('div', { className: 'pages' });
    // 실제 회중 화면 모양 그대로 줄인 그림
    const shots = new Map();
    const shot = i => { const st = stage(null), id = bgOf(s, S.look); let src = ''; if (BG.presets[id]) { if (!shots.has(id)) shots.set(id, BG.thumbUrl(id)); src = shots.get(id); } else if (BG.isImg(id)) src = urlOf(id); if (src) st.el.style.background = `linear-gradient(rgb(5 3 12/${S.look.dim}%) 0 0),url("${src}") center/cover`; return { el: st.el, go: () => st.draw(s, i, S.look) }; };
    // 이 페이지의 줄 수만 바꾼다. 남거나 모자란 줄은 다음 페이지로 넘어가거나 당겨 온다.
    const setLines = (i, g, d) => {
      const m = splitLyrics.readPl(s.pl); m.set(g.at, g.lines.length + d);
      resplit(() => { s.pl = splitLyrics.writePl(m); twins(s); }); refresh();
      const b = grid.children[i]?.querySelectorAll('.cnt button')[d > 0 ? 1 : 0]; (b?.disabled ? grid.children[i].querySelector('.cnt button:not(:disabled)') : b)?.focus({ preventScroll: true });
    };
    const NAMES = ['1절', '2절', '3절', '4절', '5절', '후렴', '프리코러스', '브릿지', '간주', '엔딩'];
    const setTags = m => { resplit(() => { s.tags = splitLyrics.writePl(m); twins(s); }); refresh(); };
    const namer = (g, i) => { const list = g.label && !NAMES.includes(g.label) ? [g.label, ...NAMES] : NAMES; return h('select', { className: 'nm' + (g.label ? '' : ' off'), 'aria-label': `${i + 1}페이지 구간 이름`, onchange: e => { const m = new Map(splitLyrics.pairs(s.tags)); m.set(g.at, e.target.value || '-'); setTags(m); } }, h('option', { value: '' }, '이름 없음'), list.map(n => h('option', { value: n, selected: n === g.label }, n))); };
    // 이름이 하나도 없을 때 한 번에 붙이기
    const fillNames = kind => { const st = splitLyrics.starts(s.lyrics), at = st.length > 1 ? st : pagesOf(s).filter(g => g.lines.length).map(g => g.at); setTags(new Map(at.map((a, i) => [a, kind === 'verse' ? i + 1 + '절' : i % 2 ? '후렴' : i / 2 + 1 + '절']))); toast('카드 위쪽 이름을 눌러 하나씩 고칠 수 있어요.'); };
    const quick = h('div', { className: 'row quick' }, h('span', { className: 'mute' }, '이름 한 번에 붙이기'), h('button', { onclick: () => fillNames('chorus') }, '1절, 후렴, 2절, 후렴'), h('button', { onclick: () => fillNames('verse') }, '1절, 2절, 3절'));
    const undoPl = h('button', { onclick: () => { const old = s.pl; resplit(() => { s.pl = ''; twins(s); }); refresh(); toast('페이지별 줄 수를 지웠어요.', '되돌리기', () => { resplit(() => { s.pl = old; twins(s); }); drawEdit(); }); } }, '페이지별 줄 수 지우기');
    const small = list.querySelectorAll('.pick')[sel], web = h('a', { className: 'web', target: '_blank', rel: 'noopener' }, '웹에서 가사 찾기');
    let shown = [], gw = 0; new ResizeObserver(() => { const w = grid.clientWidth; if (w && w !== gw) { gw = w; for (const x of shown) x.go(); } }).observe(grid); // 창 크기가 바뀌면 미리보기 글자도 다시 맞춘다
    const refresh = () => {
      web.href = webUrl(s.title); web.hidden = !s.title.trim() || !!s.lyrics.trim(); const p = pagesOf(s); head.textContent = `${p.length}페이지로 나뉘었어요`;
      small.replaceChildren(titleOf(s), h('small', {}, `${p.length}페이지${s.key ? ', ' + s.key : ''}`));
      const pics2 = p.map((g, i) => shot(i));
      grid.replaceChildren(...p.map((g, i) => h('div', { className: 'pg' }, h('i', {}, g.lines.length ? namer(g, i) : h('span', {}, g.label), h('span', {}, String(i + 1))), pics2[i].el,
        g.lines.length ? h('div', { className: 'cnt' + (g.own ? ' own' : ''), role: 'group', 'aria-label': `${i + 1}페이지 줄 수` },
          h('button', { 'aria-label': `${i + 1}페이지 한 줄 줄이기`, disabled: g.lines.length < 2, onclick: () => setLines(i, g, -1) }, '−'), h('span', {}, g.lines.length + '줄'),
          h('button', { 'aria-label': `${i + 1}페이지 한 줄 늘리기`, disabled: g.lines.length >= Math.min(8, g.left), onclick: () => setLines(i, g, 1) }, '+')) : null)));
      shown = pics2; for (const x of pics2) x.go();
      undoPl.hidden = !s.pl; quick.hidden = p.length < 2 || p.some(g => g.label);
    };
    let lazy;
    const field = k => e => { if (k === 'lyrics') { s.pl = splitLyrics.movePl(s.pl, s.lyrics, e.target.value); s.tags = splitLyrics.movePl(s.tags, s.lyrics, e.target.value); } s[k] = e.target.value; twins(s); clearTimeout(lazy); k === 'lyrics' ? lazy = setTimeout(refresh, 180) : refresh(); changed(400); };
    const seg = h('div', { className: 'seg', role: 'group', 'aria-label': '한 페이지에 보일 줄 수' }, [0, 1, 2, 3, 4, 5, 6, 8].map(n => h('button', { 'aria-pressed': (s.lines || 0) === n, onclick: e => { const b = e.currentTarget; resplit(() => { s.lines = n; twins(s); }); for (const c of seg.children) c.setAttribute('aria-pressed', c === b); refresh(); } }, n ? String(n) : '자동')));
    body.replaceChildren(h('div', { className: 'edit' }, list, h('section', { className: 'fields' }, h('div', { className: 'write' },
      h('div', { className: 'row' }, h('label', { className: 'grow' }, '곡 제목', h('input', { id: 'title', value: s.title, maxLength: 120, oninput: field('title') })), h('label', { className: 'small' }, '키', h('input', { id: 'key', value: s.key, maxLength: 20, oninput: field('key') }))),
      h('label', {}, '소제목', h('input', { id: 'sub', value: s.sub || '', maxLength: 120, placeholder: '제목 아래에 작게 (예: 시편 23편)', oninput: field('sub') })),
      h('label', { className: 'ly' }, '가사', h('textarea', { id: 'lyrics', maxLength: 20000, value: s.lyrics, oninput: field('lyrics'), placeholder: '가사를 붙여 넣으세요.' })), h('div', { className: 'row' }, h('button', { onclick: () => { if (!s.title.trim() && !s.lyrics.trim()) return toast('제목이나 가사를 먼저 써 주세요.'); if (!s.lib || s.lib === '-') s.lib = uid(); const was = lib.get(s.lib); if (was?.deleted) lib.delete(s.lib); changed(); putLib({ ...lib.get(s.lib), ...Object.fromEntries(FIELDS.map(k => [k, s[k]])), id: s.lib, used: Date.now() }); toast(`‘${titleOf(s)}’ 곡을 보관함에 저장했어요.`); } }, '이 곡 보관함에 저장'), web),
      h('p', { className: 'mute' }, '1절, 후렴 같은 이름은 적지 않아도 됩니다. 똑같이 반복되는 부분은 후렴으로 자동 표시되고, 페이지 카드에서 눌러 바꿀 수 있어요. “---”만 적으면 그 자리에서 항상 나뉩니다.')),
      h('div', { className: 'split', 'data-id': s.id }, head,
      h('div', {}, h('b', { style: 'font-size:14px' }, '한 페이지에 몇 줄'), seg, h('label', { className: 'chk' }, h('input', { type: 'checkbox', id: 'breaks', checked: !S.look.join, onchange: e => { resplit(() => { S.look.join = !e.target.checked; }); refresh(); } }), '빈 줄에서도 나누기 (모든 곡)')),
      h('div', {}, h('p', { className: 'mute' }, '위쪽 이름을 누르면 1절, 후렴을 고르고, −와 +로 줄 수를 바꿉니다.'), quick, grid, undoPl)))));
    refresh(); body.scrollTop = y0; for (const [q, y, id] of keepAt) { const e = body.querySelector(q); if (e && (q !== '.split' || id === s.id)) e.scrollTop = y; }
  }

  /* 진행 */
  // 화면 틀은 한 번만 만들고, 넘길 때는 글자만 바꾼다. 배경은 건드리지 않아 깜빡이지 않는다.
  const V = {};
  {
    const e = (k, tag, p, ...kids) => V[k] = h(tag, p, ...kids);
    e('chips', 'div', { className: 'chips' }); V.now = stage(liveBg); e('hid', 'div', { className: 'hid' }, '가사 숨김'); V.now.el.append(V.hid); e('pages', 'div', { className: 'pages' });
    e('cams', 'div', { className: 'cams', hidden: true });
    e('hide', 'button', { onclick: () => hideLyric() }); e('dark', 'button', { onclick: () => dark() }); e('before', 'button', { onclick: () => before() });
    e('root', 'div', { className: 'live' },
      h('section', { className: 'now', 'aria-label': '지금 보이는 가사' }, V.now.el, h('div', { className: 'ctl' }, V.hide, V.dark, V.before), V.chips, V.cams),
      h('section', { className: 'jump', 'aria-label': '누르면 바로 이동' }, V.pages));
    V.left = V.root.firstChild; V.right = V.root.lastChild;
  }
  /* 카메라 전환: 누르면 바로 회중 화면 배경이 바뀐다. 가사는 그대로 위에 남는다 */
  const setAir = a => { S.air = a; S.airAt = Date.now(); wantPos = true; S.dirty = true; keep(); relay(); push(); drawLive(); };
  function airNum(n) { if (!n) return setAir(''); const c = RTC.cams().find(x => x.n === n); if (c) setAir('p:' + c.id); else if (n === 9 && PC) setAir('cam'); else toast(`${n}번 카메라는 연결돼 있지 않아요.`); }
  const tiles = new Map(), mixBtn = h('button', { onclick: () => { S.cut = !S.cut; keep(); relay(); wantPos = true; S.dirty = true; push(); drawCams(); } }), airDim = h('input', { type: 'range', id: 'airdim', min: 0, max: 80, step: 5, 'aria-label': '카메라 어둡게', oninput: e => { S.look.airDim = +e.target.value; changed(200); drawLive(); } });
  const camRow = h('div', { className: 'camrow' }); V.cams.append(h('div', { className: 'camhead' }, h('b', {}, '배경 전환'), mixBtn, h('label', {}, '어둡게', airDim), null), camRow);
  // 맥이나 PC에 떠 있는 창(QuickTime에 띄운 아이폰 화면 등)을 카메라 하나로 가져온다
  const canWin = PC && !!navigator.mediaDevices?.getDisplayMedia; let winNo = 0;
  async function addWin() {
    let st; try { await camLink(); } catch { return toast('서버에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.'); }
    try { st = await navigator.mediaDevices.getDisplayMedia({ audio: false, video: { frameRate: { ideal: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } }, selfBrowserSurface: 'exclude' }); }
    catch (e) { return toast(e?.name === 'NotAllowedError' ? '창을 고르지 않았어요. 창 목록이 안 나왔다면 맥의 시스템 설정 → 개인정보 보호 및 보안 → 화면 및 시스템 오디오 녹음에서 이 브라우저를 켜 주세요.' : '이 브라우저에서는 창을 가져올 수 없어요.'); }
    const t = st.getVideoTracks()[0], nm = `창 ${++winNo}`; try { t.contentHint = 'motion'; } catch {}
    const nop = () => {}, out = RTC.sender(S.code, S.ckey, RTC.rid(), () => nm, { line: nop, fail: s => { if (s === 503) { t.stop(); out.stop(); toast('카메라는 8대까지 연결할 수 있어요.'); } }, kick: () => { t.stop(); out.stop(); }, me: nop, links: nop }, true);
    out.use(t); t.addEventListener('ended', () => { out.stop(); toast(`${nm} 가져오기를 멈췄어요.`); });
  }
  const addWinBtn = h('button', { className: 'tile add', id: 'addwin', onclick: () => addWin() }, '+ 화면 창', h('br'), '가져오기');
  const addCam = h('button', { className: 'tile add', onclick: () => { kind = 'cam'; share(); } }, '+ 스마트폰', h('br'), '웹캠 연결');
  // 끊기: 실수로 닿아도 끊기지 않게 한 번 더 눌러야 한다
  const offBtn = (key, t) => { let sure = 0; const x = h('button', { className: 'tilex', onclick: async () => {
    if (!sure) { x.classList.add('sure'); x.textContent = '끊기?'; sure = setTimeout(() => { sure = 0; x.classList.remove('sure'); x.textContent = '×'; }, 3500); return; }
    clearTimeout(sure); sure = 0; x.disabled = true; const nm = t.name.textContent.replace(/ 연결 중$/, ''), gone = !RTC.cams().some(c => 'p:' + c.id === key);
    if (S.air === key) setAir(''); if (!gone && !await RTC.kick(key.slice(2))) { x.disabled = false; x.classList.remove('sure'); x.textContent = '×'; return toast('끊지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
    if (!gone) toast(`${nm} 연결을 끊었어요.`); drawLive();
  } }, '×'); return x; };
  function drawCams() {
    const all = RTC.cams(), a = S.air || ''; V.cams.hidden = false;
    const want = [{ key: '', no: '0', name: '원래 배경' }, ...all.map(c => ({ key: 'p:' + c.id, no: c.n || '', name: c.name || `카메라 ${c.n || ''}`, id: c.id, live: c.live })), ...(PC || a === 'cam' ? [{ key: 'cam', no: '9', name: '이 PC 카메라' }] : [])];
    if (a.startsWith('p:') && !want.some(w => w.key === a)) want.push({ key: a, no: '', name: '연결 끊김', id: a.slice(2), live: false });
    for (const [k, t] of tiles) if (!want.some(w => w.key === k)) { t.box.remove(); tiles.delete(k); }
    want.forEach((w, i) => {
      let t = tiles.get(w.key);
      if (!t) { t = { no: h('b'), name: h('span') }; t.v = w.id ? RTC.mirror(h('video', { muted: true, playsInline: true, autoplay: true, 'data-peer': w.id })) : h('div', { className: 'ph' }, w.key === 'cam' ? 'CAM' : ''); t.el = h('button', { className: 'tile', onclick: () => setAir(w.key) }, t.v, t.no, t.name); t.box = w.id ? h('div', { className: 'tilebox' }, t.el, t.x = offBtn(w.key, t)) : t.el; tiles.set(w.key, t); }
      if (t.x) t.x.setAttribute('aria-label', `${w.name} 연결 끊기`);
      if (camRow.children[i] !== t.box) camRow.insertBefore(t.box, camRow.children[i] || null);
      t.no.textContent = w.no; t.name.textContent = w.id && !w.live && w.name !== '연결 끊김' ? w.name + ' 연결 중' : w.name; t.el.setAttribute('aria-pressed', a === w.key); t.el.title = PC && w.no !== '' ? `Shift+${w.no}` : '';
      if (w.id) { const s = RTC.stream(w.id); if (t.v.srcObject !== s || (s && t.v.paused)) { t.v.srcObject = null; t.v.srcObject = s; if (s) t.v.play().catch(() => {}); } }
    });
    // 원래 배경 칸에는 지금 곡의 배경을 작게 보여 준다
    const b0 = bgOf(S.songs[clampPos(S.songs, S.pos).song], S.look), t0 = tiles.get('').v; if (t0.dataset.bg !== b0) { t0.dataset.bg = b0; t0.replaceChildren(...(BG.isImg(b0) ? [h('img', { src: urlOf(b0), alt: '' })] : BG.presets[b0] ? [h('img', { src: BG.thumbUrl(b0), alt: '' })] : [])); }
    { const end = canWin ? addWinBtn : addCam; if (camRow.lastChild !== end) camRow.append(addCam, ...(canWin ? [addWinBtn] : [])); }
    mixBtn.textContent = S.cut ? '전환: 바로' : '전환: 부드럽게'; if (document.activeElement !== airDim) airDim.value = S.look.airDim ?? 25;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'live') drawLive(); });
  let was = new Set();
  addEventListener('praise-peer', () => { const now = new Set(RTC.cams().filter(c => c.live).map(c => c.id)); for (const c of RTC.cams()) if (c.live && !was.has(c.id)) toast(`${c.name || '카메라 ' + c.n}이 연결됐어요.`); was = now; if (tab === 'live') drawLive(); });
  async function camLink() { // 카메라 키를 받아 이 화면과 회중 화면에서 영상을 받을 준비를 한다
    if (!S.ckey) { const q = await fetch(`/api/rooms/${S.code}/cam`, { method: 'POST', headers: auth }); if (!q.ok) throw 0; S.ckey = (await q.json()).key; keep(); relay(); } if (RTC.can) RTC.eye(S.code, S.ckey, true); return S.ckey;
  }
  let seenSong = null;
  let chipSig = '', pageRef = null, pageSong = -1, cards = [], groups = [], first = null, introRef;
  const point = (list, i) => { list.forEach((c, n) => c.setAttribute('aria-current', n === i)); };
  function drawLive() {
    drawSig(); if (tab !== 'live') return;
    useLook(S.look);
    if (!S.songs.some(s => pagesOf(s).length)) {
      return body.replaceChildren(h('div', { className: 'empty' }, h('p', {}, '넘길 가사가 아직 없어요.'), h('button', { className: 'main', onclick: () => show('edit') }, '곡 추가하러 가기'), h('button', { onclick: () => before() }, S.pos.wait ? '예배 전 화면 끄기' : '예배 전 화면 띄우기')));
    }
    if (body.firstChild !== V.root) body.replaceChildren(V.root);
    const p = S.pos = clampPos(S.songs, S.pos), s = S.songs[p.song], pages = pagesOf(s);
    // 눕힌 휴대폰은 왼쪽이 좁아 곡 고르기와 카메라를 오른쪽에 둔다
    const flat = matchMedia('(orientation:landscape) and (max-height:500px)').matches, home = flat ? V.right : V.left; if (V.cams.parentNode !== home) flat ? home.prepend(V.cams, V.chips) : home.append(V.chips, V.cams);
    const cs = JSON.stringify(S.songs.map(x => [x.title, x.key]));
    if (cs !== chipSig) { chipSig = cs; V.chips.replaceChildren(...S.songs.map((x, i) => h('button', { onclick: () => go(startOf(i)) }, `${i + 1}번 ${titleOf(x)}`, x.key && h('small', {}, ` ${x.key}`)))); }
    const ni = S.songs.findIndex((x, i) => i > p.song && pagesOf(x).length), nx = S.songs[ni], iref = JSON.stringify([RULE.intro, titleOf(s), s.skip, s.start, ni, nx && [titleOf(nx), nx.skip, nx.start, nx.lyrics, nx.tags, nx.pl, nx.lines, RULE.lines, RULE.join]]);
    if (pages !== pageRef || pageSong !== p.song || introRef !== iref) { introRef = iref;
      pageRef = pages; if (pageSong !== p.song) V.pages.scrollTop = 0; pageSong = p.song;
      // 1절, 후렴처럼 같은 구간의 페이지를 한 묶음으로 묶는다
      cards = pages.map((g, i) => h('button', { className: 'pg', onclick: () => go({ song: S.pos.song, page: i, blank: false }) }, h('i', {}, h('span', {}, String(i + 1))), ...g.lines.map(l => h('div', {}, l))));
      groups = partsOf(s).map(q => h('section', { className: 'part' + (q.label ? '' : ' plain'), 'aria-label': q.label || '가사' }, q.label && h('h3', {}, q.label), h('div', { className: 'set' }, cards.slice(q.from, q.to + 1))));
      first = null; if (RULE.intro) { const t = titleRow(s, p.song); first = t.pg; groups.unshift(t.el); }
      if (nx) groups.push(titleRow(nx, ni, true).el); // 다음 곡을 어떻게 시작할지 지금 곡을 부르는 동안 미리 정한다
      V.pages.replaceChildren(...groups);
    }
    point([...V.chips.children], p.song); const cur = p.title ? first : cards[p.page], lit = p.blank || p.wait ? null : cur; for (const c of [first, ...cards]) c?.setAttribute('aria-current', c === lit); for (const x of groups) x.classList.toggle('on', !!lit && x.contains(lit));
    { const sk = songKey(S.songs, S.pos); BG.ms = seenSong !== null && sk !== seenSong ? S.look.trans ?? 900 : 600; seenSong = sk; } liveBg.set(...airBg(sceneBg(s, S.look, p.wait), outPos(), S.look)); BG.ms = 600; drawCams();
    const c = V.chips.children[p.song], left = V.chips.scrollLeft; if (c.offsetLeft < left || c.offsetLeft + c.offsetWidth > left + V.chips.clientWidth) V.chips.scrollLeft = c.offsetLeft - 20;
    // 지금 페이지가 목록 밖에 있으면 목록만 움직인다
    if (cur) { const a = V.pages.getBoundingClientRect(), g = cur.closest('.part'), c0 = cur.getBoundingClientRect(), b = { top: g.querySelector('.pg') === cur ? g.getBoundingClientRect().top : c0.top, bottom: c0.bottom }; if (b.top < a.top + 4) V.pages.scrollTop += b.top - a.top - 8; else if (b.bottom > a.bottom - 4) V.pages.scrollTop += Math.min(b.bottom - a.bottom + 8, b.top - a.top - 8); }
    V.now.draw(s, p.page, S.look, p.blank, p.black, modeOf(p)); V.hid.hidden = (!p.blank || p.wait) && !p.black; V.hid.textContent = p.black ? '검은 화면' : '가사 숨김';
    drawInfo();
const key = t => PC ? ` (${t})` : '';
    V.before.setAttribute('aria-pressed', p.wait); V.before.textContent = '예배 전 화면' + key('W');
    V.hide.setAttribute('aria-pressed', p.blank); V.hide.textContent = (p.blank ? '가사 보이기' : '가사 숨기기') + key('B'); V.dark.setAttribute('aria-pressed', p.black); V.dark.textContent = (p.black ? '검은 화면 끄기' : '검은 화면') + key('K');
  }
  // 숨긴 상태에서 넘기면 가사가 다시 나타난다
  const move = d => go(step(S.songs, S.pos, d) || (S.pos.blank || S.pos.black ? { ...S.pos, blank: false, black: false } : null));
  const before = () => go({ ...S.pos, wait: !S.pos.wait, black: false }), hideLyric = () => go({ ...S.pos, blank: S.pos.wait || !S.pos.blank, wait: false }), dark = () => go({ ...S.pos, black: !S.pos.black });
  // 숫자를 누르고 엔터를 쳐야 그 페이지로 간다. 엔터 전까지는 자막 화면에만 번호가 보인다. Esc는 취소, 백스페이스는 한 자리 지우기
  let numBuf = '';
  function setNum(v) { numBuf = v.slice(0, 3); numBuf ? V.now.el.setAttribute('data-num', (+numBuf ? numBuf + '페이지로' : introOn(S.songs[S.pos.song]) ? '제목 화면으로' : '0페이지로') + '? Enter') : V.now.el.removeAttribute('data-num'); }
  // 번호로 이동한 뒤 1초 동안은 엔터를 또 눌러도 무시한다 (두 번 눌러 한 장 더 넘어가는 실수 방지)
  let numAt = 0; const enter = () => { if (Date.now() - numAt > 1000) move(1); };
  function fireNum() { numAt = Date.now(); const v = +numBuf, n = pagesOf(S.songs[S.pos.song]).length; setNum(''); if (!v && introOn(S.songs[S.pos.song])) go(startOf(S.pos.song)); else if (v >= 1 && v <= n) go({ song: S.pos.song, page: v - 1, blank: false }); else toast(`${v}페이지는 없어요. 이 곡은 ${n}페이지까지입니다.`); }
  // 숫자와 관련된 키면 처리하고 true
  function numKey(k) {
    if (/^\d$/.test(k)) { setNum(numBuf + k); return true; }
    if (!numBuf) return false;
    if (k === 'Enter') fireNum(); else if (k === 'Escape') setNum(''); else if (k === 'Backspace') setNum(numBuf.slice(0, -1)); else return false;
    return true;
  }
  const onKey = e => {
    if (tab !== 'live' || dlg.open || libDlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.shiftKey && /^Digit\d$/.test(e.code)) { e.preventDefault(); if (!e.repeat) airNum(+e.code[5]); return; }
    if (!e.repeat && numKey(e.key)) return e.preventDefault();
    if (e.key === 'Enter') { if (e.target.closest?.('button,a,summary')) return; e.preventDefault(); if (!e.repeat) enter(); return; }
    if (e.code === 'KeyG') return jump(); if (e.code === 'KeyK') return dark(); if (e.code === 'KeyW') return before(); if (e.code === 'KeyF' && !e.repeat) return fullPage();
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { if (e.repeat) return e.preventDefault(); if (e.key === ' ' && e.target.closest?.('button')) return; e.preventDefault(); move(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); if (!e.repeat) move(-1); }
    else if (e.code === 'KeyB') hideLyric();
  };
  addEventListener('keydown', onKey);
  // 마우스로 누른 버튼에 초점이 남으면 엔터나 스페이스에 다시 눌리므로 풀어 준다 (키보드로 이동한 초점은 그대로)
  app.addEventListener('click', e => { if (tab === 'live' && e.detail > 0) e.target.closest('button')?.blur(); });
  let sx, sy, swiped = 0;
  body.addEventListener('touchstart', e => { const n = e.target.closest('.now'); sx = n ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
  body.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = Date.now(); move(dx < 0 ? 1 : -1); } }, { passive: true });
  // 버튼 대신 송출 화면을 누른다: 오른쪽은 다음, 왼쪽은 이전
  V.now.el.addEventListener('click', e => { if (Date.now() - swiped < 500) return; const b = V.now.el.getBoundingClientRect(); move(e.clientX > b.left + b.width * .4 ? 1 : -1); });

  /* 공유 */
  let kind = 'sing';
  async function cueKey() { if (!S.bkey) { const q = await fetch(`/api/rooms/${S.code}/board`, { method: 'POST', headers: auth }); if (!q.ok) throw 0; S.bkey = (await q.json()).key; keep(); } return S.bkey; }
  async function share() {
    if (kind === 'cue') try { await cueKey(); } catch { kind = 'sing'; toast('찬양 인도자 QR을 만들지 못했어요. 연결 상태를 확인해 주세요.'); }
    try { await camLink(); } catch { if (kind === 'cam') { kind = 'sing'; toast('카메라 QR을 만들지 못했어요. 연결 상태를 확인해 주세요.'); } }
    const root = location.origin + '/' + S.code, url = kind === 'cam' ? root + '/cam?k=' + S.ckey : kind === 'sing' ? root : root + '/board' + (kind === 'cue' ? '?k=' + S.bkey : ''), lead = `${location.origin}/lead#${S.code}.${S.key}`;
    const KIND = { sing: ['싱어', '카메라로 찍으면 가사가 열려요'], play: ['연주자', '카메라로 찍으면 싱크보드가 열려요'], cue: ['찬양 인도자', '카메라로 찍으면 신호를 보낼 수 있어요'], cam: ['카메라', '스마트폰을 웹캠으로 사용합니다'] };
    const copy = (t, m) => navigator.clipboard ? navigator.clipboard.writeText(t).then(() => toast(m)).catch(() => toast('복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.')) : toast('복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.');
    const pinBox = h('div', {}, h('p', {}, `PC에서 ${location.host}에 들어가 연결 번호를 입력하세요. 휴대폰과 PC 어느 쪽에서나 넘길 수 있습니다.`), h('button', { onclick: async e => {
      const b = e.currentTarget; b.disabled = true;
      try { const r = await fetch(`/api/rooms/${S.code}/pair`, { method: 'POST', headers: auth }); if (!r.ok) throw 0; const { pin } = await r.json(); b.replaceWith(h('div', { className: 'board pin', 'aria-label': 'PC 연결 번호 ' + pin }, [...pin].map(c => h('b', {}, c))), h('p', {}, '5분 동안 한 번만 쓸 수 있어요.')); }
      catch { b.disabled = false; dlg.close(); toast('번호를 받지 못했어요. 연결 상태를 확인해 주세요.'); }
    } }, 'PC 연결 번호 받기'));
    dlg.replaceChildren(h('div', { className: 'share' }, h('div', { className: 'tabs' }, Object.entries(KIND).map(([k, v]) => h('button', { 'aria-pressed': k === kind, onclick: () => { kind = k; share(); } }, v[0]))), h('h2', {}, KIND[kind][1]), qrSvg(url),
      h('div', { className: 'board', 'aria-label': '방 번호 ' + S.code }, [...S.code].map(c => h('b', {}, c))), h('div', { className: 'url' }, kind === 'cam' ? '웹캠으로 쓸 스마트폰마다 이 QR을 찍으세요. 아이폰과 안드로이드 모두 되고, PC와 같은 와이파이에서 8대까지 연결됩니다.' : kind === 'cue' ? '찬양 인도자에게만 보여 주세요. 이 QR로 들어온 사람은 신호를 보낼 수 있습니다.' : url),
      h('div', { className: 'btns' }, h('button', { className: 'rose', onclick: () => { dlg.close(); copy(url, `${KIND[kind][0]}용 링크를 복사했어요.`); } }, `${KIND[kind][0]}용 링크 복사`),
        h('button', { className: 'bare', onclick: () => dlg.close() }, '닫기')),
      kind === 'cam' && canWin && h('details', {}, h('summary', {}, '다른 카메라 앱을 쓰려면 (맥과 아이폰)'), h('p', {}, '아이폰 화면을 맥에 띄운 뒤 그 창을 가져옵니다.'), h('ol', {}, ['아이폰을 케이블로 맥에 꽂고 이 컴퓨터를 신뢰합니다.', '맥에서 QuickTime Player를 열고 파일 → 새로운 동영상 녹화를 누릅니다.', '녹화 버튼 옆 화살표에서 화면(또는 카메라)을 아이폰으로 고릅니다. 녹화는 누르지 않아도 됩니다.', '아이폰에서 카메라 앱을 열고 가로로 눕힙니다. 버튼을 숨길 수 있는 앱이면 숨깁니다.', '아래 버튼을 누르고 QuickTime 창을 고릅니다.'].map(t => h('li', {}, t))), h('button', { onclick: () => { dlg.close(); addWin(); } }, '화면 창 가져오기')),
      h('details', {}, h('summary', {}, 'PC에서 넘기기'), pinBox),
      h('details', {}, h('summary', {}, '빔프로젝터에 띄우기'), h('p', {}, '프로젝터가 연결된 PC에서 아래 주소를 열면 가사와 배경만 나옵니다.'), h('p', { className: 'url' }, root + '/screen'), h('button', { onclick: () => { dlg.close(); copy(root + '/screen' + (S.ckey ? '?k=' + S.ckey : ''), '스크린 주소를 복사했어요.'); } }, '스크린 주소 복사')),
      h('details', {}, h('summary', {}, '다른 사람에게 자막 맡기기'), h('p', {}, '이 링크를 가진 사람은 가사를 넘기고 고칠 수 있어요. 함께 진행할 사람에게만 보내세요.'), h('button', { onclick: () => { dlg.close(); copy(lead, '자막용 링크를 복사했어요.'); } }, '자막용 링크 복사'))));
    if (!dlg.open) dlg.showModal();
  }

  let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => tab === 'bg' ? softBg() : drawLive(), 80); });
  document.fonts?.ready.then(drawLive); onFonts(() => tab === 'live' ? drawLive() : tab === 'bg' && softBg());
  stat(); show(tab); keepAwake(); relay(); // 이미 떠 있는 회중 화면을 자막 화면에 맞춘다
  connect(S.code, 'lead', {
    line: ok => { online = ok; stat(); if (ok && (wantSongs || wantPos)) push(); },
    count: d => { count = d.n; screens = d.screens; boards = d.boards; stat(); drawInfo(); },
    sig: d => { const isNew = d.text && d.id !== sig?.id; sig = d.text ? { ...d, at: Date.now() - d.ago } : null; drawSig(); if (isNew) { sText.classList.remove('pop'); void sText.offsetWidth; sText.classList.add('pop'); panel.getAnimations?.().forEach(a => a.cancel()); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) panel.animate?.([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 420, iterations: 3 }); } },
    bg: d => { liveBg.retry(d.id); testBg.retry(d.id); },
    wait: () => { needLib = true; if (S.songs.length || S.rev) { wantSongs = true; push(); } },
    lib: d => { if (d.by !== me) takeLib(d.songs); },
    cues: d => { if ((d?.at || 0) > (S.look.cues?.at || 0)) { S.look.cues = d; changed(); } }, // 찬양 인도자의 멘트도 이 기기에 함께 보관
    state: d => {
      if (!d.by || needLib) { needLib = false; syncLib(); cueKey().catch(() => {}); camLink().catch(() => {}); }
      if (d.by === me) return;
      // 새로 연결됐을 때는 더 나중에 고친 쪽을 따른다 (오래된 기기가 새 목록을 덮지 않게)
      if (!d.by && (S.rev || 0) > (d.rev || 0)) { wantSongs = true; return push(); }
      if (!d.by && S.dirty) { if ((S.rev || 0) === (d.rev || 0)) { wantPos = true; return push(); } S.dirty = wantSongs = wantPos = false; }
      const typingNow = body.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
      if (!d.by && JSON.stringify([d.songs, d.pos, d.look]) === JSON.stringify([S.songs, outPos(), S.look])) return;
      if (S.dirty) return;
      const first = !S.songs.length && d.songs.length && !typingNow;
      S.rev = d.rev; S.songs = d.songs; takePos(d.pos); S.look = { ...NOLOOK, ...d.look }; useLook(S.look); hold(); relay(); sel = Math.max(0, Math.min(sel, S.songs.length - 1)); keep();
      if (first) show('live'); else if (tab === 'bg') softBg(); else if (tab !== 'edit') draw(); else if (typingNow) toast('다른 기기에서 곡 목록을 바꿨어요.', '새로 보기', drawEdit); else drawEdit();
    },
    pos: d => { if (d.by === me || S.dirty) return; takePos(clampPos(S.songs, d)); S.air = d.air || ''; S.cut = !!d.cut; keep(); relay(); drawLive(); }
  });
}

const room = location.pathname.match(/^\/(\d{5})(?:\/(screen|board|cam))?$/);
room ? room[2] === 'board' ? board(room[1]) : room[2] === 'cam' ? camera(room[1]) : viewer(room[1], !!room[2]) : location.pathname === '/lead' ? leader() : home();
})();
