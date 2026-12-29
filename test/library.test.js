const t = require('node:test'), a = require('node:assert');
const L = require('../public/library.js');
const S = [{ id: 'aaaa', title: '아침의 노래', lyrics: '창가에 빛이', updated: 5 }, { id: 'bbbb', title: '새 노래', lyrics: '아침 이슬', updated: 9 }, { id: 'cccc', title: '지운 노래', deleted: true, updated: 9 }];
const ids = q => L.search(S, q).map(s => s.id).join();
t('제목 먼저, 가사 다음', () => a.equal(ids('아침'), 'aaaa,bbbb'));
t('띄어쓰기 무시와 초성', () => { a.equal(ids('아침의노래'), 'aaaa'); a.equal(ids('ㅅㄴㄹ'), 'bbbb'); a.equal(ids('ㅇㅊㅇ'), 'aaaa'); });
t('빈 검색은 최근 순', () => a.equal(ids(''), 'bbbb,aaaa'));
t('나중에 고친 쪽을 남김', () => { const m = new Map(); L.merge(m, [{ id: 'aaaa', title: '새', updated: 9 }]); a.equal(L.merge(m, [{ id: 'aaaa', title: '옛', updated: 3 }]).length, 0); a.equal(m.get('aaaa').title, '새'); a.equal(L.merge(m, [{ id: '<x>' }, null, { id: 'aaaa', deleted: true, updated: 10 }]).length, 1); });
