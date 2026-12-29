const t = require('node:test'), a = require('node:assert');
const { splitLyrics: s } = require('../public/split.js');
const shape = p => p.map(x => [x.label, x.lines.length]);
t('빈 줄과 구간 이름', () => a.deepEqual(shape(s('1절\na\nb\n\n(후렴)\nc\nd\n\n[간주]\n2절\ne', 4)), [['1절', 2], ['후렴', 2], ['간주', 0], ['2절', 1]]));
t('한 줄만 남기지 않기', () => a.deepEqual(shape(s('a\nb\nc\nd\ne', 4)), [['', 3], ['', 2]]));
t('줄마다 빈 줄이 있는 복사본', () => a.deepEqual(shape(s('a\n\nb\n\nc\n\nd\n\ne\n\nf', 2)), [['', 2], ['', 2], ['', 2]]));
t('이름 뒤 빈 줄', () => a.deepEqual(shape(s('Verse 1\n\na\nb\n\nChorus x2\nc', 4)), [['Verse 1', 2], ['Chorus x2', 1]]));
t('가사를 구간 이름으로 오해하지 않기', () => a.deepEqual(shape(s('후렴처럼 다시 불러\n1절만 부르네', 4)), [['', 2]]));
t('빈 입력', () => a.deepEqual(s('', 4), []));
t('빈 줄 무시하고 채우기', () => a.deepEqual(shape(s('[1절]\na\nb\n\nc\nd\n\n[후렴]\ne\n---\nf', 4, true)), [['1절', 4], ['후렴', 1], ['후렴', 1]]));
t('페이지마다 줄 수 정하기', () => {
  const x = 'a\nb\nc\nd\ne\nf\ng\nh';
  a.deepEqual(shape(s(x, 4, false, '0:2')), [['', 2], ['', 4], ['', 2]]);
  a.deepEqual(shape(s('a\nb\n\nc\nd', 4, false, '0:3')), [['', 3], ['', 1]]);
  a.deepEqual(shape(s('[1절]\na\n[후렴]\nb\nc', 4, false, '0:5')), [['1절', 1], ['후렴', 2]]);
});
t('가사를 고치면 정한 줄 수가 따라감', () => { a.equal(s.movePl('4:2', 'a\nb\nc\nd\ne\nf', 'x\na\nb\nc\nd\ne\nf'), '5:2'); a.equal(s.movePl('0:2', 'a\nb', ''), ''); });
t('같은 이름이 이어져도 합치지 않음', () => a.deepEqual(shape(s('[후렴]\na\n[후렴]\nb', 4, true)), [['후렴', 1], ['후렴', 1]]));
t('이름 없이도 후렴과 절을 찾음', () => {
  const V1 = '첫 번째 이야기를\n여기서 부르네', C = '다 함께 노래해\n크게 노래해', V2 = '두 번째 이야기를\n이어서 부르네';
  a.deepEqual(s([V1, C, V2, C].join('\n\n'), 4).map(p => p.label), ['1절', '후렴', '2절', '후렴']);
  a.deepEqual(s([V1, V2].join('\n\n'), 4).map(p => p.label), ['', '']);
  a.deepEqual(s('[후렴]\n' + [C, V1, C].join('\n\n'), 4).map(p => p.label), ['후렴', '후렴', '후렴']);
  a.deepEqual(s([V1, C, V2, C].join('\n\n'), 4, false, '', '4:브릿지,2:-').map(p => p.label), ['1절', '', '브릿지', '후렴']);
});
t('고른 이름은 그 덩어리에만', () => a.deepEqual(s('a\nb\n\nc\nd\n\ne', 1, false, '', '2:후렴').map(p => p.label), ['', '', '후렴', '후렴', '']));
t('이름도 가사를 따라감', () => a.equal(s.movePl('2:후렴', 'a\nb\n\nc', 'z\na\nb\n\nc'), '3:후렴'));
