// ============================================
// 세 갈래: 급한 일, 맡긴 일, 정하실 것. 그리고 일이 지금 누구에게 있는지 보여 주는 작은 그림
//   대표 화면에 나온다. 직원 화면에는 서버가 lanes를 열어 준 뒤에만 나오고(P.lanes), 그 전에는 한 글자도 달라지지 않는다. 직원에게는 급한 일, 내 할 일, 승인 기다림
//   지어내지 않는다: 화면이 이미 받은 자료(할 일의 단계, 맡은 사람, 꺼진 광고)로만 그린다. 서버에 새로 묻는 것이 없다
//   chain 할 일 한 장이 지나는 길(마디와 지금 자리) · big 이름이 붙은 큰 그림(말풍선) · mini 마디만 있는 작은 그림(맨 위 줄)
//   lanes 맨 위 칸 아래의 세 갈래 줄 · fire 광고가 꺼진 곳(빨간 띠) · tri 까닭, 확인한 것, 안 되면 · folks 직원마다 하는 중, 끝, 늦음(휴대폰)
//   끄려면 board.js의 opt.lanes를 false로 준다. 그러면 예전 화면 그대로다
// ============================================
import { esc, iso, band, sug, asked, going } from './model.js';

const IC = {
  plug: '<path d="M9 3v5M15 3v5M6.500 8h11v3.500a5.500 5.500 0 0 1-11 0zM12 17v4"/>',
  talk: '<path d="M4 5.500h16v10.500h-9.500L6 20v-4H4z"/>',
  q: '<path d="M8.300 9a3.800 3.800 0 1 1 5.600 3.300c-1.300.8-1.900 1.500-1.900 3"/><path d="M12 19.200v.1" stroke-width="2.800"/>',
  eye: '<path d="M2.800 12S6 6 12 6s9.200 6 9.200 6-3.200 6-9.200 6-9.200-6-9.200-6z"/><circle cx="12" cy="12" r="2.600"/>',
  ok: '<path d="M5 12.500l4.800 4.800L19.500 7.500"/>',
  no: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  back: '<path d="M8.500 5L4.500 9l4 4M5 9h9a5 5 0 0 1 0 10H8"/>',
  look: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>',
  hand: '<path d="M8.500 5H6v15.500h12V5h-2.500"/><path d="M9 3.500h6v3.500H9zM9.500 11.500h5M9.500 15.500h5"/>',
  stamp: '<path d="M12 3.500a3.200 3.200 0 0 1 2.300 5.400c-.8.900-.9 2.100-.6 3.600H18v4H6v-4h4.300c.3-1.500.2-2.700-.6-3.600A3.200 3.200 0 0 1 12 3.500zM5 20.500h14"/>',
  adj: '<path d="M4 7h16M4 12h16M4 17h16"/><path d="M9 5v4M15 10v4M7.500 15v4" stroke-width="3.400"/>'
};
export const ico = (n, s = 18, c = '') => `<svg${c ? ` class="${c}"` : ''} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* 사람은 이름 첫 글자로. 첫 글자가 같은 사람이 있으면 그 사람들만 끝 글자로 가른다. Claude는 C */
export function letter(n, folk = []) {
  if (!n) return '?'; if (n === 'Claude') return 'C';
  const same = folk.filter((p) => p.name && p.name !== n && p.name[0] === n[0]); return same.length ? n.slice(-1) : n[0];
}
const man = (P, n, l) => ({ p: letter(n, P.folk), l: l || n || '담당 없음' }), I = (i, l) => ({ i, l }), boss = (P) => (P.sv ? '대표님' : ((P.folk || []).find((p) => p.boss) || {}).name || '진형');

/* 할 일 한 장이 지나는 길. at 지금 있는 마디
   시키신 일: 진형 님 → 맡은 사람 → (지켜봄) → 끝 · 올라온 일: 올린 곳 → 진형 님 → 맡은 사람 → (지켜봄) → 끝 · 승인하면 바로 바뀌는 카드는 맡은 사람 자리에 "광고 바꿈" */
export function chain(P, c) {
  const x = c.raw, ord = c.ord && !x.apply, by = (P.folk || []).find((p) => p.id === x.asked_by), look = (x.checks || []).some((k) => k.status !== '취소') || c.stage === 'watch';
  const who = x.apply ? I('adj', '광고 바꿈') : c.stage === 'noone' || !x.worker ? { p: '?', l: '담당 없음' } : man(P, x.worker, c.stage === 'stop' ? '멈춤' : c.stage === 'work' ? (x.status === '진행중' ? '하는 중' : '시작 전') : x.worker);
  /* 직원이 바로 한 일(quick.js): 승인을 거치지 않는다. 값 바꿈은 바꾼 사람 → 지켜봄 → 끝, 광고주 부탁과 꺼진 광고는 시작한 곳 → 맡은 사람 → 끝 */
  if (c.own === 'naver') return { st: [{ p: '?', l: '누군지 모름' }, I('adj', '네이버에서 바꿈'), I('ok', '기록됨')], at: 2, red: false };   // 네이버 설정 기록에서 저절로 올라온 것
  if (c.own) {
    const w = man(P, x.worker, c.own === 'did' ? '바꿈' : c.stage === 'stop' ? '멈춤' : c.stage === 'work' ? (x.status === '대기' ? '시작 전' : '하는 중') : x.worker), s = c.own === 'did' ? [w, I('eye', '지켜봄'), I('ok', '끝')] : [c.own === 'fire' ? I('plug', '꺼짐') : c.own === 'ask' ? I('talk', '클로드 부탁') : I('talk', '광고주'), w, I('ok', c.own === 'fire' ? '켜짐' : '끝')];
    return { st: s, at: c.stage === 'end' ? 2 : 1, red: c.stage === 'stop' || (c.stage === 'work' && !!c.due && c.due < P.today) };
  }
  const st = [...(ord ? [] : [c.src === 'client' ? I('talk', '광고주') : c.src === 'staff' ? man(P, by ? by.name : '', by ? by.name : '직원') : I('look', 'Claude')]), man(P, boss(P), ord ? '시키심' : c.stage === 'ask' ? (P.sv ? '승인 기다림' : '정하실 차례') : '승인'), who, ...(look ? [I('eye', '지켜봄')] : []), c.dec === '반려' ? I('no', '안 함') : I('ok', c.out === '되돌림' ? '되돌림' : '끝')], b = ord ? 0 : 1;
  const at = c.dec === '반려' ? st.length - 1 : c.stage === 'ask' || c.dec ? b : c.stage === 'watch' ? st.findIndex((m) => m.i === 'eye') : c.stage === 'end' ? st.length - 1 : b + 1;
  return { st, at, red: c.stage === 'stop' || c.stage === 'noone' || (!c.dec && c.stage === 'work' && !!c.due && c.due < P.today) };
}

const RED = '#c42632', GO = '#f2f2f2', OFF = '#6e6e6e';
const say = (F) => esc(`일이 지나는 길: ${F.st.map((m, i) => `${m.l}${i === F.at ? '(지금 여기)' : ''}`).join(', ')}`);
/* 큰 그림: 마디마다 이름이 있다. 폭은 칸에 맞춰 늘고 준다 */
export function big(F, w = 380, r = 16) {
  const n = F.st.length, pad = r + 18, x = (i) => pad + (i * (w - 2 * pad)) / Math.max(1, n - 1), y = r + 6, h = y + r + 22; let s = '';
  for (let i = 1; i < n; i++) { const on = i <= F.at; s += `<line x1="${(x(i - 1) + r).toFixed(1)}" y1="${y}" x2="${(x(i) - r).toFixed(1)}" y2="${y}" stroke="${on ? GO : OFF}" stroke-width="${on ? 2 : 1}"${on ? '' : ' stroke-dasharray="3 4"'}/>`; }
  F.st.forEach((m, i) => { const on = i === F.at, ps = i < F.at, c = on ? (F.red ? '#ffffff' : '#212121') : ps ? '#ededed' : '#8f8f8f', cx = x(i).toFixed(1);
    s += on ? `<circle class="pu" cx="${cx}" cy="${y}" r="${r + 5}" fill="none" stroke="${F.red ? '#ff6b74' : '#ffffff'}" stroke-width="2" opacity=".5"/><circle cx="${cx}" cy="${y}" r="${r}" fill="${F.red ? RED : '#ffffff'}"/>` : `<circle cx="${cx}" cy="${y}" r="${r - 0.5}" fill="${ps ? '#3a3a3a' : '#212121'}" stroke="${ps ? '#c4c4c4' : OFF}"${ps ? '' : ' stroke-dasharray="3 3"'}/>`;
    s += m.p ? `<text x="${cx}" y="${(y + r * 0.34).toFixed(1)}" text-anchor="middle" font-size="${(r * 0.94).toFixed(1)}" font-weight="800" fill="${c}">${esc(m.p)}</text>` : `<g transform="translate(${(x(i) - r * 0.62).toFixed(1)} ${(y - r * 0.62).toFixed(1)}) scale(${((r * 1.24) / 24).toFixed(3)})" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${IC[m.i]}</g>`;
    s += `<text x="${cx}" y="${h - 3}" text-anchor="middle" font-size="13" font-weight="${on ? 800 : 500}" letter-spacing="-.4" fill="${on ? '#ffffff' : '#a6a6a6'}">${esc(m.l)}</text>`; });
  return `<svg class="flw" viewBox="0 0 ${w} ${h}" role="img" aria-label="${say(F)}">${s}</svg>`;
}
/* 작은 그림: 마디만. all이 있으면 1번 마디 자리에 지금 일을 들고 있는 사람을 모두 나란히(늦은 사람은 빨간 테) */
export function mini(F, w = 128) {
  const st = F.st, n = st.length, r = 10, x = (i) => r + 3 + (i * (w - 2 * r - 6)) / Math.max(1, n - 1), y = 14; let s = '';
  for (let i = 1; i < n; i++) { const on = i <= F.at; s += `<line x1="${(x(i - 1) + r).toFixed(1)}" y1="${y}" x2="${(x(i) - r).toFixed(1)}" y2="${y}" stroke="${on ? (F.red ? '#ff6b74' : GO) : OFF}" stroke-width="${on ? 2 : 1}"/>`; }
  st.forEach((m, i) => {
    if (F.all && i === 1) { const k = F.all.length; s += F.all.map(([p, l], j) => { const cx = (x(1) + (j - (k - 1) / 2) * 27).toFixed(1); return `<circle cx="${cx}" cy="${y}" r="11" fill="${l ? '#212121' : '#fff'}"${l ? ' stroke="#ff6b74" stroke-width="2"' : ''}/><text x="${cx}" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${l ? '#ff6b74' : '#212121'}">${esc(p)}</text>`; }).join(''); return; }
    const on = i === F.at, ps = i < F.at, c = on ? (F.red ? '#fff' : '#212121') : ps ? '#ededed' : '#8f8f8f', cx = x(i).toFixed(1);
    s += `<circle cx="${cx}" cy="${y}" r="${on ? 11 : 9.5}" fill="${on ? (F.red ? RED : '#fff') : ps ? '#3a3a3a' : '#212121'}"${on ? '' : ` stroke="${ps ? '#c4c4c4' : OFF}"`}/>${m.p ? `<text x="${cx}" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">${esc(m.p)}</text>` : `<g transform="translate(${(x(i) - 6.5).toFixed(1)} ${y - 6.5}) scale(.54)" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${IC[m.i]}</g>`}`; });
  return `<svg class="flw" width="${w}" height="28" viewBox="0 0 ${w} 28" aria-hidden="true">${s}</svg>`;
}

/* 급한 일: 충전한 돈이 떨어져 광고가 꺼진 곳과, 승인하셨는데 아직 안 바뀐 광고. 꺼진 곳은 이미 누가 하고 있으면 그 사람에게 불이 켜진다 */
export function fires(P) {
  const off = (P.offs || []).map((h) => { const o = P.C.find((y) => esc(y.n) === h), run = o ? o.r.filter(going) : [], s = o && sug(o), had = s && asked(o, s.t), r = had || run.find((y) => /충전|비즈머니|꺼/.test(y.c.full)) || null, w = r ? (r.c.stage === 'noone' ? '' : r.c.who) : '';
    return { h, o, r, F: { red: 1, at: r ? 1 : 0, st: [I('plug', '꺼짐'), r ? man(P, w, w ? w : '담당 없음') : man(P, P.sv ? P.myName : (o && o.own) || boss(P)), I('ok', '켜짐')] } }; });
  const stuck = P.R.filter((r) => !r.c.dec && r.c.raw.apply && r.c.raw.apply.stuck).map((r) => ({ r, F: { ...chain(P, r.c), red: 1 } }));
  return { off, stuck, n: off.length + stuck.length };
}
/* 맨 위 칸 아래의 세 갈래. 누르면: 급한 일은 첫 곳의 말풍선, 나머지는 그 일만 모아 보기. pick은 tree.js의 모아 보기 단추 글자 */
export function lanes(P, pick) {
  const f = fires(P), L = P.R.filter((r) => !r.c.dec), work = L.filter((r) => band(r.c) === 'work'), ask = L.filter((r) => band(r.c) === 'ask'), ph = P.W <= 820, w = ph ? 140 : Math.round(Math.min(180, Math.max(118, (P.W - 520) / 3)));
  const late = work.filter((r) => r.c.due && r.c.due < P.today), hold = [...new Set(work.map((r) => (r.c.raw.apply ? 'Claude' : r.c.raw.worker || '')))].slice(0, 3).map((n) => [letter(n, P.folk), late.some((r) => (r.c.raw.worker || '') === n)]);
  const top = ask.slice().sort((a, b) => a.i - b.i)[0], B = boss(P), none = (st) => ({ at: -1, st });
  const row = (i, name, n, F, at, cl = '', x = '') => `<button type="button" class="lane${cl}" ${n ? at : 'disabled'} title="${esc(name)} ${n}건">${ico(i, 20, 'li')}<span class="nm">${name}<b${n ? '' : ' class="z"'}>${n}</b>${x}</span>${mini(F, w)}</button>`;
  if (P.sv) {
    const my = L.filter((r) => r.me), lt = my.filter((r) => r.c.due && r.c.due < P.today).length, wt = L.filter((r) => r.ma), t = wt.slice().sort((a, b) => a.i - b.i)[0], me = letter(P.myName, P.folk), z = [man(P, B), { p: me, l: '나' }, I('ok')];
    return `<div class="lns" role="group" aria-label="일이 가는 세 갈래">${row('plug', '급한 일', f.off.length, f.off[0] ? f.off[0].F : none([I('plug'), { p: me, l: '나' }, I('ok')]), f.off.length ? `data-b="${f.off[0].h}"` : '', f.off.length ? ' red' : '')}${row('hand', '내 할 일', my.length, my.length ? { at: 1, st: z, all: [[me, lt > 0]] } : none(z), pick(P, 'my'), '', lt ? `<em>늦음 ${lt}</em>` : '')}${row('stamp', '승인 기다림', wt.length, t ? chain(P, t.c) : none([{ p: me, l: '나' }, man(P, B), I('hand'), I('ok')]), pick(P, 'asked'))}</div>`;
  }
  const f0 = f.off[0] || f.stuck[0];
  return `<div class="lns" role="group" aria-label="일이 가는 세 갈래">${row('plug', '급한 일', f.n, f0 ? f0.F : none([I('plug'), man(P, ''), I('ok')].map((m, i) => (i === 1 ? man(P, B) : m))), f.off.length ? `data-b="${f.off[0].h}"` : f0 ? `data-open="${f0.r.c.id}"` : '', f.n ? ' red' : '')}${row('hand', '맡긴 일', work.length, hold.length ? { at: 1, st: [man(P, B), I('hand'), I('ok')], all: hold } : none([man(P, B), I('hand'), I('ok')]), pick(P, 'band', 'work'), '', late.length ? `<em>늦음 ${late.length}</em>` : '')}${row('stamp', '정하실 것', ask.length, top ? chain(P, top.c) : none([I('look'), man(P, B), I('hand'), I('ok')]), pick(P, 'band', 'ask'))}</div>`;
}
/* 빨간 띠: 광고가 꺼진 곳마다 한 칸. 아무도 안 맡았으면 그 자리에서 시킬 수 있다 */
export function fire(P) {
  const { off } = fires(P); if (!off.length) return '';
  return `<section class="fbz" aria-label="급한 일"><h3>${ico('plug', 18)}급한 일 <b>${off.length}</b><small>충전한 돈이 떨어져 광고가 꺼졌어요</small></h3><div class="fbs">${off.map(({ h, o, r, F }) => `<div class="fbc"><button type="button" class="lk" data-b="${h}">${h}</button>${mini(F, 104)}${r ? `<button type="button" class="fst" data-open="${r.c.id}">${r.c.stage === 'noone' ? '담당 없음' : `${esc(r.c.who)} · ${r.c.stage === 'stop' ? '멈춤' : r.c.raw.status === '진행중' ? '하는 중' : '시작 전'}`}</button>` : P.sv ? `<button type="button" class="bt ok" data-fire="${h}">제가 할게요</button>` : `<button type="button" class="bt" data-go="boss" data-bn="${h}"${o && sug(o) ? ' data-sug="1"' : ''}>일 시키기</button>`}</div>`).join('')}</div></section>`;
}
/* 정하실 때 볼 세 줄: 왜 · 확인(카드에 적힌 숫자) · 안 되면(약속한 기준). 카드에 있는 말만 쓰고, 없는 줄은 뺀다
   위에 지금 값 → 바꿀 값: 입찰가 카드의 표 첫 줄, 또는 카드에 숫자로 적힌 지금과 바꿀 것 */
export function tri(c, rule) {
  const x = c.raw, v = x.view || {}, a = x.apply && x.apply.rows && x.apply.rows[0], num = (t) => /\d/.test(String(t || '')), pr = a ? [a.item, a.from, a.to] : num(v.now) && num(v.to) ? ['', v.now, v.to] : null;
  const plain = /^(직원이 제안한 일|광고주가 요청한 일)$/.test(c.w), L = [['q', '왜', plain ? c.y : c.w], ['look', '확인', v.big ? `${v.bigk ? `${v.bigk} ` : ''}${v.big}` : ''], ['back', '안 되면', rule]].filter((y) => y[2]);
  return `${pr ? `<span class="pr2">${pr[0] ? `<i>${esc(pr[0])}</i>` : ''}<s>${esc(pr[1])}</s><em>→</em><b>${esc(pr[2])}</b></span>` : ''}${L.length ? `<span class="tri">${L.map(([i, k, t]) => `<span>${ico(i, 18)}<small>${k}</small><i>${esc(t)}</i></span>`).join('')}</span>` : ''}`;
}
/* 직원마다: 하는 중, 오늘 끝낸 것, 늦음. 누르면 그 사람의 일만 모아 본다 */
export function folks(P, pick) {
  const m = new Map(P.who.map((p) => [p.n, { ...p, done: 0 }])); (P.folk || []).forEach((p) => { if (!p.boss && !m.has(p.name)) m.set(p.name, { n: p.name, cnt: 0, late: 0, done: 0 }); });   // 맡은 일이 없는 직원도 0으로 보인다
  P.R.forEach((r) => { const x = r.c.raw; if (r.c.dec || x.apply || x.status !== '완료' || !x.worker || !x.status_at || iso(new Date(x.status_at)) !== P.today) return; const o = m.get(x.worker) || { n: x.worker, cnt: 0, late: 0, done: 0 }; o.done++; m.set(x.worker, o); });
  return [...m.values()].map((p) => ({ ...p, a: letter(p.n, P.folk) })).map((p) => { const b = (t, n, cl = '') => `<span${cl}>${t}<b${n ? '' : ' class="z"'}>${n}</b></span>`; return `<button type="button" class="pb" ${p.cnt ? pick(P, 'who', p.n) : 'disabled'} aria-label="${esc(`${p.n}: 하는 중 ${p.cnt}, 오늘 끝 ${p.done}, 늦음 ${p.late}`)}"><i class="av">${esc(p.a)}</i>${b('하는 중', p.cnt)}${b('끝', p.done)}${b('늦음', p.late, p.late ? ' class="lt"' : '')}</button>`; }).join('');
}
