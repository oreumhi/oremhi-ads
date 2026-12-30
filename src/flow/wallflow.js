// 관제 화면에 넣을 업무 진행도 자료. 할 일(DB) → 장면이 읽는 모양. 장면은 src/wall/flow.js
// mine: 직원이 보는 화면(서버가 담당 브랜드의 일만 준다). 담당을 정하는 사람은 대표님이라 그렇게 쓴다
import { adapt, strategies } from './board.js';
const OUT = { 좋아짐: '키우기', 그대로: '유지', 나빠짐: '되돌리기', 되돌림: '되돌리기' }, BOSS = '대표님';
export function toFlow(D, now = new Date(), mine = false) {
  if (!D || !D.cards) return null;
  const p = (n) => String(n).padStart(2, '0'), day = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`, nm = (x) => (x === 'Claude' ? x : `${x} 님`);
  const A = D.cards.map((c) => adapt({ log: [], ...c }, day)).filter((c) => !c.dec), S = strategies(A, D.strategies || []);
  const cards = A.map((c) => { const who = c.raw.worker ? nm(c.raw.worker) : '담당 없음', stage = ['stop', 'noone'].includes(c.stage) ? 'work' : c.stage;
    return { id: c.id, brand: c.brand, s: c.s, t: c.t, k: c.by === 'client' || c.by === 'boss' || c.src === 'ask' ? '요청' : c.k === '확인' ? '확인' : '제안', who, hold: stage === 'ask' || c.stage === 'stop' ? BOSS : stage === 'watch' ? 'Claude' : who, stage, due: c.due, days: Math.max(0, Math.floor((now - new Date(c.raw.made_at)) / 864e5)), out: OUT[c.out] || '다음 제안', chk: c.chk }; });
  if (!cards.length) return null;
  const names = [...new Set([BOSS, ...cards.map((c) => c.who), 'Claude'])], n = D.cards.filter((c) => (c.source || 'claude') === 'claude' && c.kind !== '클로드 부탁' && new Date(c.made_at).toDateString() === now.toDateString()).length;
  return { now: `${day}T12:00`, brands: {}, strats: S.map((s) => ({ ...s, why: s.why || '' })), cards, people: names.map((x) => ({ n: x, r: x === BOSS ? '승인' : x === 'Claude' ? '적용, 지켜보기' : x === '담당 없음' ? (mine ? '대표님이 정해요' : '정해 주셔야 해요') : '직원' })), found: { n, sub: '오늘 올린 일' } };
}
