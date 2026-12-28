// ============================================
// 바꿀 값: 할 일 글 속의 "10종 모음 입찰가 1,020원 → 970원"을 찾아 맨 위에 한 줄씩 보인다(직원과 대표 화면이 같은 모양)
//   바쁠 때는 값부터 바꾸고, 까닭은 그 아래에서 나중에 본다. 까닭은 접지 않는다. 바꿀 값만 오름히 초록이고 글자 크기는 다른 글과 같다(진형 님이 정하신 모양)
//   글에서 찾은 것만 보인다: 값이 없으면 null이고, 화면은 예전 그대로다. 글은 한 글자도 버리지 않는다(값이 아닌 줄은 모두 아래에 그대로 나온다)
//   줄마다 누르면 표시가 서버에 남는다(flow_tick). 첫 표시가 곧 시작이고, "다 바꿨어요" 한 번이면 끝난다
// ============================================
import { esc } from './model.js';

const U = '(원|%|점|시)?', RE = new RegExp(`^(.{0,80}?)\\s*(\\d[\\d,]*)\\s*${U}\\s*(?:→|->|⇒)\\s*(\\d[\\d,]*)\\s*${U}(.*)$`), num = (s) => Number(String(s).replace(/,/g, '')), fmt = (v, u) => `${num(v).toLocaleString('ko-KR')}${u}`;
const NONE = /^(지금|현재|지금은)?$/, HEAD = /^(먼저 (?:확인하실|볼|보실) 것|바꾸기 전에)\s*:\s*/, LAB = /^(왜|이유|근거|까닭|그대로 두실 것|바꾼 뒤 보실 것|바꾼 뒤|마감)\s*:\s*/;

/* 한 토막: 이름, 지금 값, 바꿀 값. 뒤에 말이 더 있으면(tail) 그 줄은 아래에도 그대로 남긴다 */
function one(s, title) {
  const m = s.match(RE); if (!m || num(m[2]) === num(m[4])) return null;
  const u = m[5] || m[3] || '', u0 = m[3] || u; let name = m[1].replace(/^.*[가-힣)]:\s+/, '').replace(/[\s,(:]+$/, '').trim(); if (NONE.test(name)) name = title;
  return { name, from: fmt(m[2], u0), to: fmt(m[4], u), tail: m[6].replace(/^[\s.,)]+$/, '').trim() };
}
export function vals(text, title = '') {
  const L = String(text || '').split('\n'), rows = [], rest = [], first = []; let when = '', stop = false, n = L.some((s) => /^\s*\d+\.\s/.test(s) && RE.test(s));
  for (const raw of L) {
    const s = raw.trim(), k = s.match(/^\d+\.\s+(.*)$/); if (!s) { rest.push(''); continue; }
    if (LAB.test(s)) stop = true;
    if (HEAD.test(s)) { first.push(s.replace(HEAD, '')); continue; }
    if (stop || (n && !k)) { if (!stop && !rows.length && s.length <= 80 && !when) when = s; else rest.push(raw); continue; }
    if (k && n) { const r = one(k[1], title); rows.push(r ? { ...r } : { name: k[1] }); if (r && r.tail) rest.push(k[1]); continue; }   // 번호가 붙은 줄은 값이 없어도 할 것 하나다
    let hold = ''; const got = []; s.split(/(?<=[,;])\s+/).forEach((y) => { const t = (hold ? `${hold} ` : '') + y.trim(), r = one(t.replace(/[,;]$/, ''), title); if (r) { got.push(r); hold = ''; } else hold = t; });   // "PC, 모바일 시각 0시 → 2시"는 한 덩이다
    if (!got.length) { rest.push(raw); continue; }
    if (hold) got[got.length - 1].tail += ` ${hold}`; rows.push(...got); if (got.some((r) => r.tail)) rest.push(raw);
  }
  while (rest.length && !rest[0]) rest.shift(); while (rest.length && !rest[rest.length - 1]) rest.pop();
  /* sure: 값만 적힌 일. "20시에 다시 100"처럼 뒤에 할 일이 더 있으면 한 번에 끝내는 단추를 내지 않는다 */
  const sure = rows.every((r) => !r.tail || /^[.,]?\s*(근거|이유|왜)\s*:/.test(r.tail)) && (n || !rest.some((x) => x && !LAB.test(x.trim()) && !rows.some((r) => r.tail && x.includes(r.tail))));
  return rows.some((r) => r.to) && rows.length <= 20 ? { when, rows, first, rest, sure } : null;
}
const count = (v) => { const a = v.rows.filter((r) => r.to).length, b = v.rows.length - a; return `바꿀 것 ${a}개${b ? `, 할 것 ${b}개` : ''}`; };
/* done: 표시한 줄 번호. can: 내가 하는 일이라 누를 수 있다. show: 누가 어디까지 바꿨는지 보일 때 */
export function valBox(v, { done = [], can = false, show = false } = {}) {
  const k = v.rows.filter((r, i) => done.includes(i)).length, all = v.rows.length;
  const row = (r, i) => { const on = done.includes(i), t = `<span>${esc(r.name)}</span>${r.to ? `<b><i>${esc(r.from)}</i> → <em>${esc(r.to)}</em></b>` : ''}`;
    return `<li class="${on ? 'on' : ''}">${can ? `<button type="button" role="checkbox" aria-checked="${on}" data-vk="${i}"><s aria-hidden="true"></s>${t}</button>` : `<div>${show ? '<s aria-hidden="true"></s>' : ''}${t}</div>`}</li>`; };
  return `<section class="vl" aria-label="바꿀 값">${v.when ? `<p class="vw">${esc(v.when)}</p>` : ''}<h4>${count(v)}${(can || show) && k ? `<small>${k === all ? '다 바꿨어요' : `${k}개 바꿈, ${all - k}개 남음`}</small>` : ''}</h4><ul>${v.rows.map(row).join('')}</ul>${v.first.length ? `<p class="vf"><b>바꾸기 전에</b>${v.first.map(esc).join('<br>')}</p>` : ''}</section>`;
}
/* 까닭과 나머지 글: 늘 펼쳐 둔다 */
export const valRest = (v) => (v.rest.length ? `<div class="vy">${v.rest.map((s) => { const m = s.trim().match(LAB); return !s.trim() ? '' : m ? `<p><b>${esc(m[1])}</b>${esc(s.trim().slice(m[0].length))}</p>` : `<p>${esc(s.trim())}</p>`; }).join('')}</div>` : '');
/* "다 바꿨어요"를 누르면 대표님 화면에 남는 말 */
export const valMemo = (v) => `적힌 대로 다 바꿨어요: ${v.rows.map((r) => (r.to ? `${r.name} ${r.to}` : r.name)).join(', ')}`.slice(0, 490);
