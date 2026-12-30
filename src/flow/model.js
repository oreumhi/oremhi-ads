// ============================================
// 승인하기 화면의 자료. 화면(DOM)을 모른다
//   숫자는 받은 자료에서만 만든다. 자료가 없으면 null로 두고, 화면은 "모름"이라고 쓴다
//   adapt 카드 한 장 · join 시키신 일과 그 승인 카드를 한 줄기로, 되돌리라고 시킨 일 잇기 · rank 급한 순서 · clients 광고주 한 번씩 · total 전체 매출 · queue 대표가 볼 순서
//   match 모아 보기(그 일만 남겨 나무를 다시 그림)에 드는 일인지 · sets 어제오늘 승인하거나 시키신 일의 뒷소식
//   sug 그 광고주에 지금 시킬 만한 일(Claude가 권하는 일, 꺼진 곳은 충전 확인) · asked 그 이름으로 이미 시키셨는지
//   verdict 확인해 보니 어땠는지 · toneOf 앞뒤 숫자 짝의 색 · rose 좋아진 결과인지 · wonPair 앞뒤 금액의 짝
//   직원이 보는 화면(me = 직원 번호): mineOf 내 차례인 일 · queueMine 내가 지금 할 순서 · 번호는 늦었거나 오늘까지인 내 일에 붙는다. 대표 화면(me가 빈 글자)의 계산은 그대로다
// ============================================
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* 문장 끝의 "한다, 이다, 있다"를 존댓말로("합니다, 입니다, 있습니다"). Claude가 적어 둔 글을 직원에게 보일 때 쓴다. 끝이 "다"가 아닌 글은 그대로 둔다 */
export const polite = (s) => String(s || '').replace(/([가-힣%])다(?=\s*(?:[.?!)"]|\n|$))/g, (m, c, i, all) => {
  if (c === '%') return '%입니다';
  const jong = (c.charCodeAt(0) - 0xac00) % 28, put = (j) => String.fromCharCode(c.charCodeAt(0) - jong + j);
  const pj = /[가-힣]/.test(all[i - 1] || '') ? (all.charCodeAt(i - 1) - 0xac00) % 28 : 0;
  if (c === '니' && pj === 17) return m;                                                                            // 이미 "합니다"
  if (c === '는' && pj) return '습니다';                                                                             // 찾는다, 않는다
  if (/(먼저|때|거|하나|[해라어에]서)$/.test(all.slice(0, i + 1))) return `${c}입니다`;                                           // 이름말 뒤에서 "이"가 준 것
  if (jong === 0 || jong === 4 || jong === 8) return `${put(17)}니다`;                                               // 한다, 이다, 길다
  return `${c}습니다`;                                                                                               // 있다, 좋다, 했다
});
const WK = '일월화수목금토', DAY = 864e5, num = (n) => Math.round(n).toLocaleString('ko-KR');
const dt = (s) => new Date(`${s}T00:00:00`);
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const md = (s) => { const d = dt(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const wk = (s) => WK[dt(s).getDay()];
export const mdw = (s) => `${md(s)}(${wk(s)})`;
export const gap = (a, b) => Math.round((dt(a) - dt(b)) / DAY);   // a가 b보다 며칠 뒤인지
export const ago = (s, n) => { const d = dt(s); d.setDate(d.getDate() - n); return iso(d); };   // s보다 n일 앞의 날

/* 돈: 2억 3,383만 원 / 2,465만 원 / 8,400원. 늘고 준 금액은 부호를 붙이고, 5천 원이 안 되면 0원 */
export function won(n) {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a < 9999.5) return `${s}${num(a)}원`;
  const m = Math.round(a / 1e4), e = Math.floor(m / 1e4), r = m % 1e4;
  return `${s}${e ? `${num(e)}억` : ''}${e && r ? ' ' : ''}${r || !e ? `${num(r)}만` : ''} 원`;
}
export const dwon = (n) => (Math.abs(n) < 5e3 ? '0원' : `${n > 0 ? '+' : '−'}${won(Math.abs(n))}`);
export const way = (n) => (n >= 5e3 ? 'up' : n <= -5e3 ? 'dn' : 'eq');
/* 앞뒤 금액의 짝: [앞, 뒤]. "54만 → 66만 원"처럼 앞의 "원"을 줄인다(둘 다 만 원 단위이거나 둘 다 원 단위일 때만) */
export const wonPair = (b, a) => { const big = (n) => Math.abs(n) >= 9999.5, x = won(b); return [big(b) === big(a) ? x.replace(/ ?원$/, '') : x, won(a)]; };

const firstLine = (t) => { const x = String(t || '').split(/(?<=[요다]\.)\s|\n/)[0]; return x.length > 70 ? `${x.slice(0, 68)}…` : x; };
/* 첫 문장만 통째로. 그림의 할 일마다 보이는 "왜 한 줄"에 쓴다(중간에서 자르지 않는다) */
export const first = (t) => String(t || '').trim().split(/(?<=[.?!])\s+|\n/)[0].trim();
const PLAIN = /^(대표님이 시키신 일|직원이 제안한 일|광고주가 요청한 일)$/;   // 표시(지시, 직원, 광고주)가 이미 말해 주는 까닭. 되풀이하지 않는다
const WROTE = /님이 시트에 적은 일$|^시트에 다른 사람이 적은 일$/;                  // 누가 적었는지뿐인 까닭. 적은 말에 까닭이 따로 있으면 그것을 먼저 보인다
/* 시트에서 지우신 줄: 끝난 일이 아니라 거둔 일이라 어디에도 그리지 않는다 */
export const alive = (c) => !(c.status !== '완료' && typeof c.result === 'string' && c.result.startsWith('거둠'));
/* 확인할 때 저장한 숫자(하루 평균). 없으면 null: 얼마나 좋아졌는지 말하지 않는다 */
export function gainOf(x) {
  const k = x.checks.filter((y) => y.verdict && y.numbers && y.numbers.days > 0 && y.numbers.after && y.numbers.before).slice(-1)[0];
  return k ? { b: k.numbers.before, a: k.numbers.after, days: k.numbers.days, d: k.numbers.after.sales - k.numbers.before.sales } : null;
}

/* 확인해 보니 어땠는지(좋아짐, 그대로, 나빠짐, 되돌림). 끝낸 일에만 있다 */
export const verdict = (c) => (c.dec || !['watch', 'end'].includes(c.stage) ? '' : c.stage === 'end' ? c.out : c.mid);
/* 앞뒤 숫자 짝의 색. 판정과 숫자가 같은 쪽일 때만 색을 쓴다: up 좋아졌고 매출도 늘었다(뒤가 초록), dn 나빠졌고 매출도 줄었다(뒤가 빨강), eq 그 밖(둘 다 회색). 숫자가 없으면 '' */
export const toneOf = (c) => { const v = verdict(c), g = gainOf(c.raw); return !g ? '' : v === '좋아짐' && g.d >= 5e3 ? 'up' : v === '나빠짐' && g.d <= -5e3 ? 'dn' : 'eq'; };
/* 좋아진 결과인지(그 광고주의 줄기가 초록이 된다) */
export const rose = (r) => verdict(r.c) === '좋아짐';

/* DB 카드 한 장 → 그림에 쓰는 모양
   stage: ask 정하실 것, noone 승인했는데 담당 없음, work 진행 중, stop 직원이 멈춤, watch 지켜보는 중, end 끝 · dec: 보류, 반려 */
export function adapt(c, today) {
  const v = c.view || {}, open = c.checks.filter((k) => k.status === '대기'), last = c.checks.filter((k) => k.verdict).slice(-1)[0], asked = c.kind === '클로드 부탁', direct = ['boss', 'client'].includes(c.source) || v.from === 'naver' || asked;
  // asked: Claude가 구글챗에서 직원에게 부탁한 일(대표님 지시도, 승인을 기다리는 제안도 아니다) · naver: 네이버 설정 기록에서 저절로 올라온 것(누가 바꿨는지 모른다)
  let stage = 'ask', dec = '', dect = '', out = '';
  if (c.rejected_at) dec = '반려';
  else if (c.reverted_at && c.closed_at) { stage = 'end'; out = '되돌림'; }
  else if (c.closed_at) { stage = 'end'; out = last ? last.verdict : ''; }
  else if (c.approval === '보류' && !(c.hold_until && c.hold_until <= today)) { dec = '보류'; dect = c.hold_until ? mdw(c.hold_until) : c.hold_reason || ''; }
  else if (c.approval !== '승인') stage = 'ask';
  else if (c.status === '완료') { stage = open.length ? 'watch' : 'end'; if (!open.length && last) out = last.verdict; }
  else if (c.status === '보류') stage = 'stop';
  else if (!c.worker) stage = 'noone';
  else stage = 'work';
  /* 그림에 보이는 "왜 한 줄"(y): 끝낸 일은 확인해 보니 어땠는지(없으면 한 일), 그 밖은 까닭. 시키거나 제안한 일은 이름 뒤에 덧붙인 말 */
  const w0 = String((v.easy && v.easy.w) || v.one || c.why || '').trim(), said = String(c.asked_text || '').trim(), name = String(c.title || '').trim();
  const more = first(said.startsWith(name) ? said.slice(name.length) : said);
  const y = (['watch', 'end'].includes(stage) && !dec && first((last && last.result) || c.result)) || (PLAIN.test(w0) ? more : (WROTE.test(w0) && more) || first(w0));
  return { id: c.id, raw: c, brand: c.brand, s: direct ? '' : `${c.brand}|${c.strategy || ''}`, t: v.short || c.title, full: c.title, ez: (v.easy && v.easy.t) || c.title, w: (v.easy && v.easy.w) || v.one || firstLine(c.why), y, k: c.kind || '', who: c.worker || '담당 없음', hold: c.worker || '담당 없음', stage, dec, dect, out, due: c.due || '',
    by: c.source === 'boss' || c.source === 'staff' || c.source === 'client' ? c.source : '', src: v.from === 'naver' ? 'naver' : asked ? 'ask' : ['boss', 'staff', 'client', 'move'].includes(c.source) ? c.source : 'claude',
    from: v.from === 'sheet' ? 'sheet' : '', wait: !!v.ad && stage === 'work' && !c.apply && c.worker === 'Claude',   // from 구글 시트에서 온 일, wait 광고 값을 바꾸라고 시키신 일인데 아직 승인 카드가 안 올라옴(값 확인 중)
    lose: v.lose || 0, lt: v.lt || v.one || '', look: !!v.look, chk: open.filter((k) => k.on).map((k) => ({ n: k.days <= 1 ? 'day' : k.days < 25 ? 'week' : 'month', d: k.on, t: k.what })),
    next: open.filter((k) => k.on).map((k) => k.on).sort()[0] || '', mid: last ? last.verdict : '', news: last && last.at ? iso(new Date(last.at)) : '', bad: !c.reverted_at && !!last && last.verdict === '나빠짐',
    apv: c.approved_at && !v.lane ? iso(new Date(c.approved_at)) : '', ord: ['boss', 'move'].includes(c.source), own: v.from === 'naver' ? 'naver' : asked ? 'ask' : v.lane || '',   // apv 승인하거나 시키신 날(기록에 있는 시각), ord 승인이 아니라 시키신 일
    memo: (c.log || []).filter((l) => l.what === '상태' && l.memo && l.who === c.worker).map((l) => l.memo).pop() || '' };   // 맡은 사람이 적어 둔 말(늦는 까닭을 알 수 있는 것은 이것뿐이다)
}
/* 나빠진 결과를 되돌리라고 시킬 때 붙이는 이름. 서버의 flow_add가 이어짐(parent)을 받지 않아서, 이 이름으로 "이미 시킴"을 알아본다 */
export const redoName = (c) => `${c.t} 되돌리기`.slice(0, 80);
/* 값을 바꾸라고 시키신 일(parent)과 그 값을 확인해 올린 승인 카드는 한 줄기다. 승인 카드 하나만 남기고, 누가 시켰는지와 시키신 말을 물려준다
   나빠진 결과를 되돌리라고 시키신 일은 원래 일에 잇는다(redo): 원래 일은 "되돌리라고 시킴"이 되고 맨 위에서 내려간다. 서버가 이어짐을 주면 그것으로, 아니면 같은 광고주의 이름으로 찾는다 */
export function join(A) {
  const m = new Map(A.map((c) => [c.id, c])), later = (a, b) => !a || a.id < b.id;
  A.forEach((c) => { const p = c.raw.parent && m.get(c.raw.parent); if (!p) return; if (c.raw.source === 'boss') { if (later(p.redo, c)) p.redo = c; } else if (later(p.kid, c)) p.kid = c; });
  const said = A.filter((c) => c.src === 'boss' && c.dec !== '반려');
  A.forEach((c) => { if ((c.bad || c.own === 'did') && !c.redo) c.redo = said.filter((o) => o.brand === c.brand && o.id > c.id && o.full === redoName(c)).pop() || null; if (c.redo) c.bad = false; });
  A.forEach((p) => { const c = p.kid; if (c) Object.assign(c, { up: p, src: p.src, from: p.from, ask: p.raw.asked_text || p.full, due: c.due || p.due }); });
  return A.filter((c) => !c.kid);
}
export function strategies(cards, S) {
  const m = new Map(); cards.forEach((c) => { if (c.s && !m.has(c.s)) { const n = c.raw.strategy || '', o = S.find((x) => x.brand === c.brand && x.name === n); m.set(c.s, { id: c.s, brand: c.brand, name: n || '할 일', why: o ? o.why : '' }); } }); return [...m.values()];
}

/* 한 할 일의 상태. lv: 0 대표님 차례(승인 대기, 담당 없음, 멈춤), 1 진행중, 2 지켜보는 중, 3 보류와 반려, 4 완료 */
function at(c) {
  if (c.stage === 'stop') return { k: 'ask', lv: 0, b: '멈춤', s: '멈춤' };
  if (c.stage === 'noone') return { k: 'ask', lv: 0, b: '담당 없음', s: '담당 없음' };
  if (c.stage === 'end') return { k: c.out === '좋아짐' ? 'good' : c.out === '되돌림' || c.out === '나빠짐' ? 'no' : 'end', lv: 4, b: '완료', s: c.out };
  if (c.dec === '보류') return { k: 'hold', lv: 3, b: '보류', s: c.dect };
  if (c.dec === '반려') return { k: 'off', lv: 3, b: '반려', s: '' };
  if (c.stage === 'watch') return { k: 'watch', lv: 2, b: '지켜보는 중', s: c.next ? md(c.next) : '' };
  return c.stage === 'work' ? { k: 'work', lv: 1, b: '진행중', s: c.hold } : { k: 'ask', lv: 0, b: '승인 대기', s: '' };
}
/* 급한 정도(제안): 매출이 새는 것 > 멈춘 것 > 담당 없는 것 > 날짜 지난 것 > 오늘까지. 카드에 근거가 있는 값만 쓴다. 걸린 돈과 기한이 둘 다 있으면 둘 다 말한다 */
function urg(c, now) {
  const a = at(c), x = c.raw || {};
  if (c.stage === 'stop') return { p: 5e5, red: true, t: '멈췄어요' };
  if (c.stage === 'work' && x.apply && x.apply.stuck) return { p: 6e5, red: true, t: '아직 안 바뀜' };
  if (c.stage === 'noone') return { p: 2e4, red: false, t: '담당 없음' };
  if (a.lv > 1 || (!c.due && !c.lose)) return null;
  const d = !c.due ? -1 : gap(now.slice(0, 10), c.due), lose = a.lv ? 0 : c.lose || 0;
  if (!lose && d < 0) return null;
  const when = d > 0 ? `${d}일 ${a.lv ? '늦음' : '지남'}` : d === 0 ? '오늘까지' : '';
  return { p: lose ? 1e6 + lose : d > 0 ? 1e4 + d : 1, red: !!lose || d > 0, t: lose ? `하루 −${lose}만 원` : when, t2: lose ? when || (c.due ? `${md(c.due)}까지` : '') : '' };   // t2: 걸린 돈이 있는 일의 기한
}
/* 대표님 차례이면서 급한 것: 정하실 것, 담당 없는 것, 멈춘 것, 승인했는데 광고가 안 바뀐 것 */
const hot = (r) => !!r.u && (r.a.lv === 0 || !!(r.c.raw && r.c.raw.apply && r.c.raw.apply.stuck));
/* 직원이 보는 화면에서 "내 차례"인 일: 승인되어 나에게 온 일 가운데 아직 안 끝낸 것(시작 전, 하는 중, 내가 멈춰 둔 것). 누를 수 있는 것은 이것뿐이다
   광고에 바로 바뀌는 일과 Claude가 맡은 일은 뺀다. me는 직원 번호 */
/* 직원이 읽는 말로: 대표님이 "되돌리라고 시키기"로 만든 일의 까닭은 대표 화면이 "…되돌리라고 시키신 일"이라고 적어 둔다. 직원에게는 누가 시켰는지를 앞에 밝힌다 */
const told = (t) => (t && /되돌리라고 시키신 일/.test(t) && !/대표님이 되돌리라고 시키신 일/.test(t) ? t.replace('되돌리라고 시키신 일', '대표님이 되돌리라고 시키신 일') : t);
export const mineOf = (c, me) => !!me && !c.dec && ['work', 'stop'].includes(c.stage) && c.raw.owner_id === me && !c.raw.apply && c.raw.worker !== 'Claude';
/* 급한 순서. 같은 급이면 최근 7일 매출이 더 많이 빠진 광고주가 먼저(drop: 광고주 → 늘고 준 금액)
   me(직원 번호)가 있으면 직원이 보는 화면이다: 번호는 대표님이 정할 것이 아니라 "오늘 꼭 할 내 일"(늦었거나 오늘까지인 내 일)에 붙고, 할 일마다 내 차례인지(me)를 적어 둔다 */
export function rank(cards, now, drop = () => 0, me = '') {
  const a = cards.map((c) => ({ c, a: at(c), u: urg(c, now) })).sort((x, y) => (y.u ? y.u.p : 0) - (x.u ? x.u.p : 0) || x.a.lv - y.a.lv || (x.c.due || '9').localeCompare(y.c.due || '9') || drop(x.c.brand) - drop(y.c.brand) || x.c.id - y.c.id);
  let n = 0; a.forEach((x, i) => { x.i = i; x.n = x.u && !x.c.dec && hot(x) ? ++n : 0; });   // 번호는 대표님이 정할 급한 것에만
  if (me) { n = 0; a.forEach((x) => { const c = x.c, ask = !c.dec && band(c) === 'ask'; c.w = told(c.w); c.y = told(c.y); x.me = mineOf(c, me); x.n = x.me && c.stage === 'work' && x.u ? ++n : 0; x.mw = ask && c.raw.owner_id === me; x.ma = ask && c.raw.asked_by === me; x.md = !c.dec && ['watch', 'end'].includes(c.stage) && c.raw.owner_id === me && c.raw.worker !== 'Claude'; }); }   // mw 승인되면 나에게 올 일, ma 내가 올려 승인을 기다리는 일, md 내가 끝낸 일
  return a;
}
/* 그림의 어느 띠에 놓이는지 */
export const BANDS = [['ask', '정하실 것'], ['work', '진행 중'], ['watch', '지켜보는 중'], ['end', '결과']];
export const band = (c) => (c.dec || c.stage === 'ask' || c.stage === 'noone' ? 'ask' : c.stage === 'stop' ? 'work' : c.stage);

/* 대표가 지금 볼 순서: 정할 수 있는 급한 것(번호 붙은 것) → 갓 나온 나쁜 결과(이틀 동안) → 나머지 정하실 것 → 늦어지는 직원 일 */
export function queue(R, today) {
  const L = R.filter((r) => !r.c.dec), news = (r) => !r.u && r.c.bad && r.c.news && gap(today, r.c.news) <= 2;
  return [...L.filter(hot), ...L.filter(news), ...L.filter((r) => !r.u && r.a.lv === 0), ...L.filter((r) => r.u && !hot(r))];
}
/* 직원이 지금 할 순서: 번호 붙은 것(늦었거나 오늘까지인 내 일, 많이 늦은 것부터) → 시작 안 한 내 일 → 하고 있는 내 일 → 내가 멈춰 둔 일(다시 시작할 수 있다). 같은 묶음 안에서는 기한이 빠른 것부터 */
export function queueMine(R) {
  const L = R.filter((r) => r.me), by = (a, b) => (a.c.due || '9').localeCompare(b.c.due || '9') || a.c.id - b.c.id, on = (r) => r.c.raw.status === '진행중', work = (r) => !r.n && r.c.stage === 'work';
  return [...L.filter((r) => r.n), ...L.filter((r) => work(r) && !on(r)).sort(by), ...L.filter((r) => work(r) && on(r)).sort(by), ...L.filter((r) => r.c.stage === 'stop').sort(by)];
}
/* 직원마다 맡은 일과 늦은 일. 승인돼서 아직 안 끝난 일만 센다 */
export function people(R, today) {
  const m = new Map();
  R.forEach((r) => { if (r.c.dec || !['work', 'stop'].includes(r.c.stage)) return; const k = r.c.who, o = m.get(k) || { n: k, cnt: 0, late: 0 }; o.cnt++; if (r.c.due && r.c.due < today) o.late++; m.set(k, o); });
  return [...m.values()].sort((a, b) => b.late - a.late || b.cnt - a.cnt || a.n.localeCompare(b.n, 'ko'));
}

/* 어제오늘 나온 결과("새" 표시가 붙는 것) */
export const isNew = (r, today) => r.a.lv >= 2 && !r.c.dec && !!r.c.news && gap(today, r.c.news) <= 1;
const doing = (r) => !r.c.dec && ['work', 'stop'].includes(r.c.stage);   // 승인돼서 아직 안 끝난 일(직원마다 세는 것과 같은 기준)
/* 모아 보기에 드는 일인지. p = { k 무엇으로, v 값 }. 단추에 적힌 말과 범위가 같아야 한다: "늦은 일"은 늦은 일만, "맡은 일"은 그 사람이 하고 있는 일만(대표님이 정할 것은 섞지 않는다) */
export function match(p, r, today) {
  const c = r.c, v = p.v || '';
  if (p.k === 'band') return !c.dec && band(c) === v;
  if (p.k === 'hot') return !!r.n;
  if (p.k === 'who') return doing(r) && c.who === v;
  if (p.k === 'late') return doing(r) && !!c.due && c.due < today && (!v || c.who === v);
  if (p.k === 'src') return !c.dec && c.src === v;
  if (p.k === 'ask') return !c.dec && band(c) === 'ask' && c.src === v;   // 누가 올린 일 가운데 정하실 것에 있는 것만(직원 제안)
  if (p.k === 'from') return !c.dec && c.from === v;
  if (p.k === 'own') return !c.dec && !!c.own && !['naver', 'ask'].includes(c.own) && iso(new Date(c.raw.made_at)) === today;   // 직원이 승인 없이 바로 한 일 가운데 오늘 것(quick.js)
  if (p.k === 'set') return !c.dec && !!c.apv && gap(today, c.apv) <= 1;
  if (p.k === 'new') return isNew(r, today);
  if (p.k === 'tell') return !c.dec && c.tell === '준비' && ['watch', 'end'].includes(c.stage) && (r.md === undefined || r.md);   // 끝났는데 광고주에게 아직 안 알린 일(tell.js). 직원 화면에서는 내가 끝낸 일만
  if (p.k === 'dec') return c.dec === v;
  /* 직원이 보는 화면에서만 쓰는 것: 내 차례인 일 · 그 가운데 멈춰 둔 것 · 내가 끝낸 일 · 승인되면 나에게 올 일 · 내가 올려 승인을 기다리는 일(rank가 적어 둔 것) */
  if (p.k === 'my') return !!r.me;
  if (p.k === 'mystop') return !!r.me && c.stage === 'stop';
  if (p.k === 'mydone') return !!r.md;
  if (p.k === 'wait') return !!r.mw;
  if (p.k === 'asked') return !!r.ma;
  return false;
}
/* 어제오늘 승인하거나 시키신 일이 어디까지 갔는지. 기록에 있는 시각(approved_at)으로만 센다. 없으면 null. sv: 직원이 읽는 말로(승인하신 것은 대표님이다) */
export function sets(R, today, sv = false) {
  const L = R.filter((r) => match({ k: 'set' }, r, today)); if (!L.length) return null;
  const st = ({ c }) => (c.stage === 'stop' ? '멈춤' : c.stage === 'noone' ? '담당 없음' : c.wait ? '값 확인 중' : c.stage === 'work' ? (c.raw.status === '진행중' || c.raw.apply ? '하는 중' : '시작 전') : c.out === '되돌림' ? '되돌림' : '끝남');
  const n = {}, y = L.some((r) => r.c.apv < today), t = L.some((r) => r.c.apv === today), ord = L.filter((r) => r.c.ord).length; L.forEach((r) => { const k = st(r); n[k] = (n[k] || 0) + 1; });
  return { n: L.length, when: y && t ? '어제오늘' : y ? '어제' : '오늘', what: sv ? (!ord ? '승인된 일' : ord === L.length ? '대표님이 시키신 일' : '승인되거나 대표님이 시키신 일') : !ord ? '승인하신 일' : ord === L.length ? '시키신 일' : '승인하고 시키신 일', parts: ['끝남', '하는 중', '값 확인 중', '시작 전', '멈춤', '담당 없음', '되돌림'].filter((k) => n[k]).map((k) => [k, n[k]]) };
}

export const un = (s) => String(s || '').replace(/&(amp|lt|gt|quot);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"' }[k]));
/* 까닭을 찾았는지: Claude가 쓴 글이 있거나, 숫자로 나눈 계산에 금액이 붙은 까닭이 하나라도 있을 때. 아니면 화면은 "아직 까닭을 못 찾았어요"라고 쓴다 */
export const found = (o) => !!o.why && (!o.why.auto || o.why.sus.some((x) => x[2]));
/* 이 광고주에 지금 시킬 만한 일. Claude가 권하는 일(관제 화면 글에 있는 것 그대로: 첫 줄은 할 일, 둘째 줄은 까닭)이 먼저고, 비즈머니가 없어 광고가 꺼진 곳은 충전 확인. 없으면 null
   "일 시키기"가 이 글을 채운 채 열린다(고칠 수 있고, 등록을 누르기 전에는 아무것도 보내지 않는다) */
export const OFFSAY = '비즈머니가 없어 광고가 꺼져 있어요';
export const sug = (o) => (o.act ? { t: un(o.act), w: un(o.actWhy) } : o.off ? { t: '비즈머니 충전 확인하기', w: `${OFFSAY}.` } : null);
/* 그 이름으로 이미 시키신 일(아직 안 끝난 것). 서버가 첫 줄을 80자까지 이름으로 삼으므로 이름으로 알아본다. 두 번 시키지 않게 쓴다 */
export const going = (r) => !r.c.dec && ['work', 'stop', 'noone'].includes(r.c.stage);   // 승인됐거나 시키셔서 아직 안 끝난 일
const head1 = (t) => String(t || '').trim().split('\n')[0].trim().slice(0, 80);   // 첫 줄(서버가 이름으로 삼는 것)
export const asked = (o, t, me = '') => o.r.filter((r) => ((r.c.src === 'boss' && going(r)) || (!!me && r.c.raw.asked_by === me && !r.c.dec && band(r.c) === 'ask')) && head1(r.c.full) === head1(t)).pop() || null;   // 직원(me)에게는 내가 올려 승인을 기다리는 일도: 같은 것을 두 번 올리지 않게
/* 광고주마다 한 줄(C)과 급한 순서로 세운 할 일(R). W 관제 화면이 계산한 광고주(이름이 이미 HTML로 바뀌어 있어 되돌린다), extra 이름만 아는 곳
   kind: data 매출 자료 있음, none 자료 없음, new 새로 맡음, co 광고주가 아닌 회사 일, all 모든 광고주에게 해당하는 일("전체"). d 최근 7일 매출이 앞 7일보다 늘고 준 금액
   직원이 보는 화면(me 직원 번호, mine 담당 브랜드): out 담당이 아닌 곳(나에게 온 일이나 내가 올린 일 때문에만 나무에 선다. 매출 자료는 받지 않았으므로 "자료 없음"이 아니다) */
export function clients(W, extra, cards, now, me = '', mine = null) {
  const m = new Map(), put = (n, o) => { if (!m.has(n)) m.set(n, { n, own: '', kind: 'none', r: [], ...o }); return m.get(n); };
  W.forEach((b) => {
    const n = un(b.name); if (!b.day) return put(n, { last: b.l && b.l !== '없음' ? b.l : '' });
    const y = b.day[13], w = b.day[6], s = b.s || {};
    /* 왜: 관제 화면 글(Claude가 읽고 쓴 것, 없으면 숫자로만 나눈 계산)의 한 줄과 짚은 까닭(확인, 추정 표시 그대로), 가장 크게 움직인 광고 자리. 글은 이미 HTML로 바뀌어 있다 */
    const dir = b.d < 0 ? -1 : 1, G = (b.G || []).map((g) => ({ t: g.t, n: g.n, a: g.r0, b: g.r1, d: g.r1 - g.r0 })).filter((g) => g.d * dir >= 5e4).sort((x, z) => (z.d - x.d) * dir).slice(0, 2);
    put(n, { kind: 'data', own: un(b.own), goal: b.goal || null, a: b.a.r, p: b.p.r, d: b.d, days: b.n, cut: b.cut || 0, off: !!b.off, roas: b.a.k ? b.roas : null, y: y ? y.r : null, w: w ? w.r : null, bars: b.day.map((x) => (x ? x.r : null)), say: s.say || '', act: !s.auto && s.act ? s.act.d || '' : '', actWhy: !s.auto && s.act ? s.act.why || '' : '',
      why: { auto: !!s.auto, sus: (s.sus || []).filter((x) => x && x[1]).slice(0, 3).map((x) => [x[0] || '', x[1], x[2] || '']), ev: s.ev || '', G } });
  });
  (extra || []).forEach((e) => { const o = put(e.brand, {}); if (o.kind === 'data') return; if (e.state === '자료 없음') o.seen = e.seen_on || ''; else { o.kind = 'new'; o.starts = e.starts_on || ''; } });
  const R = rank(cards, now, (n) => (m.has(n) && m.get(n).d) || 0, me);
  R.forEach((r) => put(r.c.brand, r.c.brand === '공통' ? { kind: 'co' } : r.c.brand === '전체' ? { kind: 'all' } : {}).r.push(r));
  if (mine) m.forEach((o) => { if (o.kind === 'none' && !mine.includes(o.n)) o.kind = 'out'; });
  return { C: [...m.values()], R };
}
/* 전체 매출. day 자료의 마지막 날. y 그날, w 지난주 같은 요일(둘 다 자료가 있는 곳끼리 견준다), r7 최근 7일과 p7 앞 7일 */
export function total(W, day, today) {
  const L = W.filter((b) => b.day); if (!L.length || !day) return null;
  const s = (a, i, k) => a.reduce((t, b) => t + (b.day[i] ? b.day[i][k] : 0), 0), on = L.filter((b) => b.day[13]), both = on.filter((b) => b.day[6]);
  return { day, old: gap(today, day) - 1, n: L.length, miss: L.length - on.length, y: s(on, 13, 'r'), cost: s(on, 13, 'k'), diff: both.length ? s(both, 13, 'r') - s(both, 6, 'r') : null,
    bars: Array.from({ length: 14 }, (_, i) => s(L, i, 'r')), r7: L.reduce((t, b) => t + b.a.r, 0), p7: L.reduce((t, b) => t + b.p.r, 0), read: L.filter((b) => b.s && !b.s.auto).length };   // read: Claude가 읽고 까닭을 적은 곳 수
}
