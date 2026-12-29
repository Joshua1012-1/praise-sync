const t = require('node:test'), a = require('node:assert');
const L = require('../public/library.js');
const S = [{ id: 'aaaa', title: '아침의 노래', lyrics: '창가에 빛이', updated: 5 }, { id: 'bbbb', title: '새 노래', lyrics: '아침 이슬', updated: 9 }, { id: 'cccc', title: '지운 노래', deleted: true, updated: 9 }];
const ids = q => L.search(S, q).map(s => s.id).join();
t('제목 먼저, 가사 다음', () => a.equal(ids('아침'), 'aaaa,bbbb'));
t('띄어쓰기 무시와 초성', () => { a.equal(ids('아침의노래'), 'aaaa'); a.equal(ids('ㅅㄴㄹ'), 'bbbb'); a.equal(ids('ㅇㅊㅇ'), 'aaaa'); });
t('빈 검색은 최근 순', () => a.equal(ids(''), 'bbbb,aaaa'));
t('나중에 고친 쪽을 남김', () => { const m = new Map(); L.merge(m, [{ id: 'aaaa', title: '새', updated: 9 }]); a.equal(L.merge(m, [{ id: 'aaaa', title: '옛', updated: 3 }]).length, 0); a.equal(m.get('aaaa').title, '새'); a.equal(L.merge(m, [{ id: '<x>' }, null, { id: 'aaaa', deleted: true, updated: 10 }]).length, 1); });
t('찬양 리스트는 곡 검색에 섞이지 않고 설정까지 보관', () => {
  const set = L.clean({ id: 'set1', kind: 'set', title: '성탄절', updated: 3, songs: [{ id: 'aaaa', title: 'x', lyrics: 'y', bg: 'sea', tags: '0:후렴' }, { id: '!' }], look: { font: 'jua', size: 120, dim: 30, bad: '<x>', imgs: ['zz'] } });
  a.equal(set.songs.length, 1); a.equal(set.songs[0].tags, '0:후렴'); a.equal(set.look.size, 120); a.equal(set.look.bad, undefined); a.equal(L.search([set], '').length, 0);
});

t('백업을 불러오면 지운 곡이 되살아난다', () => {
  const m = new Map(), old = [{ id: 'aaaa', title: '곡', lyrics: '가사', updated: 5 }, { id: 'bbbb', title: '옛', updated: 5 }];
  L.merge(m, old); L.merge(m, [{ id: 'aaaa', deleted: true, updated: 50 }, { id: 'bbbb', title: '새', updated: 50 }]);
  a.equal(L.merge(m, old).length, 0); a.equal(L.restore(m, old).length, 1); a.equal(m.get('aaaa').lyrics, '가사'); a.ok(m.get('aaaa').updated > 50); a.equal(m.get('bbbb').title, '새');
});
