// ============================================
// 승인하기 화면의 그림. 글자(HTML)만 만들고 누르기는 board.js가 받는다
//   hero 맨 위 세 가지(어제 매출, 가장 급한 한 가지, 정하실 것)와 그 아래 작은 소식 줄 · lensBar 모아 보는 동안 위에 붙는 줄 · tree 나무(머리 왼쪽에 모아 보기 고르는 칸과 광고주 찾기) · rest 할 일이 없는 광고주
//   arrange 광고주 줄의 차례와, 모아 볼 때 남길 일을 정한다(그림을 만들기 전에 한 번 부른다)
//   나무: 매출 키우기 → 광고주(한 번씩) → 정하실 것 → 진행 중 → 지켜보는 중 → 결과
//         세로 줄이 광고주, 가로 띠가 단계다. 왼쪽 위 광고주일수록 먼저 볼 곳이다(급한 것, 갓 나빠진 결과, 나머지 정하실 것, 갓 좋아진 결과 차례)
//         할 일이 있는 광고주는 모두 나무에 선다. 한 줄에 다 못 서면 아래 줄로 이어지고, 왼쪽 줄기가 뿌리에서 줄마다 가지를 낸다(한 그루)
//         할 일마다 무엇을(굵게), 왜(한 문장, 흐리게), 지금 어떤지(색)가 같은 자리에 있다
//         "전체"(모든 광고주에게 해당하는 일)는 맨 앞 줄기, 시트에 적었는데 광고주 이름을 못 찾은 줄은 "광고주 이름 확인" 줄기
//   모아 보기: 건수가 적힌 단추(직원, 늦은 일, 띠, 누가 올린 일, 오늘 꼭, 직원 제안, 어제 승인하신 일, 새 확인, 할 일 없이 줄어든 곳, 시트 이름 확인, 방금 들어온 일)를 누르면
//         흐리게 하지 않고 그 일만 남겨 나무를 다시 그린다. 단추에 적힌 말과 모이는 범위가 같다(model.js의 match)
//         모아 보는 동안에는 일이 있는 띠와 광고주만 그리고, 전체를 센 숫자(직원마다, 오늘 꼭, 미룬 것, 표시의 뜻)는 뺀다
//   선과 높이는 CSS가 그린다(board.css). 여기서는 한 줄에 몇 곳을 세울지와 폭만 정한다. 화면의 크기를 재지 않는다
//   직원이 보는 화면(P.sv = 직원 번호): 같은 나무를 담당 브랜드의 자료로만 그린다. 대표에게 하는 말은 직원이 읽어 맞는 말로 바꾼다
//         정하실 것 → 승인 기다림 · 지금 가장 급한 것 → 내가 지금 할 일(승인되어 나에게 온 일) · 일 시키기 → 제안하기 · 번호와 "오늘 꼭"은 늦었거나 오늘까지인 내 일
//         또렷한 테두리와 "내 일"은 내가 누를 수 있는 일(.me)이다. 다른 사람(직원, Claude)의 일은 이름이 적혀 있고 볼 수만 있다
//         대표 화면이 만드는 글자는 한 글자도 달라지지 않는다(갈라지는 곳은 모두 P.sv로만 갈린다)
// ============================================
import { esc, md, mdw, wk, gap, ago, won, dwon, way, wonPair, gainOf, verdict, toneOf, rose, first, found, match, isNew, sug, asked, going, OFFSAY, BANDS, band } from './model.js';
import { lanes, tri, folks, letter } from './lanes.js';   // 세 갈래(대표 화면에만: P.lanes)

export const SRC = { boss: ['지시', '시키신 일'], staff: ['직원', '직원 제안'], client: ['광고주', '광고주 요청'], move: ['', '새 광고주 첫 할 일'], ask: ['클로드 부탁', '클로드가 부탁한 일'], naver: ['네이버', '네이버에서 바꾼 값'], claude: ['', 'Claude 제안'] };
/* 직원이 읽는 말: "시키신 일"은 대표님이 시키신 일이고, 첫 띠는 대표님이 정하실 차례라 직원에게는 승인을 기다리는 일이다 */
const SRC_S = { ...SRC, boss: ['지시', '대표님 지시'] }, BANDS_S = BANDS.map(([k, t]) => [k, k === 'ask' ? '승인 기다림' : t]);
export const OWNSAY = (sv) => (sv ? '바로 시작한 일' : '직원이 바로 한 일');   // 승인을 거치지 않은 일(quick.js)은 제안이 아니다
export const srcOf = (P) => (P && P.sv ? SRC_S : SRC), bandsOf = (P) => (P && P.sv ? BANDS_S : BANDS);
/* 붓으로 한 번 그은 밑줄(직접 그린 것). 오른쪽으로 조금 올라가며 가늘어지고 끝이 갈라진다. 뿌리의 "매출 키우기" 아래에, 매출이 늘었을 때만 보인다 */
const BRUSH = '<svg class="bru" viewBox="0 0 120 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2.4 7.3C1.2 6.3 1.9 4.9 4.6 4.7c9.800-.7 21.300-.5 33.600-1.100 13.100-.6 26.200-1.400 39.800-1.700 9.600-.2 18.700-.8 27.900-1 1.900 0 3.400.2 3.900.6-1.800.9-5.300 1.300-9.600 1.800-10.900 1.200-22.400 1.900-34.300 2.700-13.200.9-26.800 1.800-40.300 2.300-8.900.3-17.300.4-21.300-.1-.9-.1-1.500-.4-1.900-.9z"/><path d="M96.800 4.600c3.900-.5 7.800-1.200 11.300-1.300-2.900 1.100-6.900 1.900-11.100 2.300zM112.700 1.800c1.600-.3 3.300-.5 4.500-.4-1.100.6-2.800 1-4.600 1.100zM118.200.800c.5-.1 1.100-.1 1.400 0-.3.300-.9.400-1.400.4zM86.500 6.300c2.300-.3 4.700-.5 6.600-.5-1.800.6-4.200 1-6.500 1.100z"/></svg>';
const CAP = 6, CAPP = 8;                                                   // 한 칸에 먼저 보이는 할 일 수(휴대폰은 광고주마다). 한 광고주에 너무 많을 때만 접는다
const SHEET = '<svg class="sg" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 1.5h9v9h-9zM1.5 4.6h9M1.5 7.7h9M4.6 1.5v9"/></svg>';   // 구글 시트에서 온 일
const part = (n) => { const s = won(n), i = s.search(/만? ?원$/); return `${s.slice(0, i)}<small>${s.slice(i)}</small>`; };   // 숫자는 크게, 단위는 작게
const bi = (c) => BANDS.findIndex((b) => b[0] === band(c));
const ko = (a, b) => a.localeCompare(b, 'ko');
const nim = (n) => (n === 'Claude' ? n : `${n} 님`);

/* 모아 보기 단추: 눌려 있는지와, 누르면 무엇을 모으는지 */
const on = (P, k, v = '') => !!P.pick && P.pick.k === k && (P.pick.v || '') === v;
const pick = (P, k, v = '') => `data-pick="${k}${v ? `:${esc(v)}` : ''}" aria-pressed="${on(P, k, v)}"`;
/* 모아 보는 것의 이름. 누른 단추에 적힌 말과 같게 쓴다 */
export function lensName(P, p = P.pick) {
  const v = p.v || '', sv = !!P.sv, me = sv && v === P.myName, B = bandsOf(P), S = srcOf(P);
  return { band: () => (B.find((b) => b[0] === v) || ['', ''])[1], hot: () => (sv ? '오늘 꼭 할 일' : '오늘 꼭 정하실 것'), who: () => (me ? '내가 맡은 일' : `${v === 'Claude' ? 'Claude가' : `${v} 님이`} 맡은 일`), late: () => (me ? '늦은 내 일' : v ? `${nim(v)}의 늦은 일` : '늦은 일'),
    src: () => (S[v] || ['', ''])[1], ask: () => `${(S[v] || ['', ''])[1]} 가운데 ${B[0][1]}`, from: () => '시트에서 온 일', own: () => '오늘 직원이 바로 한 일', set: () => (P.set ? `${P.set.when} ${P.set.what}` : sv ? '승인된 일' : '승인하신 일'), new: () => '어제오늘 확인한 일', tell: () => (sv ? '광고주에게 알릴 일' : '광고주에게 아직 안 알린 일'), dec: () => (v === '보류' ? (sv ? '미뤄진 것' : '미룬 것') : '안 하기로 한 것'), idle: () => '할 일 없이 줄어든 곳',
    born: () => '방금 들어온 일', chk: () => '시트 이름 확인', my: () => '내 할 일', mystop: () => '멈춰 둔 내 일', mydone: () => '내가 끝낸 일', wait: () => '승인되면 내가 할 일', asked: () => '내가 올려 승인을 기다리는 일' }[p.k]();
}

/* 할 일의 둘째 줄: 왜 하는지 한 문장. 끝낸 일은 확인해 보니 어땠는지, 값을 바꾸라고 시키신 일은 지금 값과 바꿀 값 */
export function why(c) {
  const x = c.raw, a = x.apply;
  if (c.wait) return '지금 값과 바꿀 값을 올려 승인받을게요';
  if (c.up && band(c) === 'ask') return a && a.rows && a.rows.length ? `${a.rows[0].name} ${a.rows[0].from} → ${a.rows[0].to}${a.rows.length > 1 ? ` 외 ${a.rows.length - 1}개` : ''}` : first(x.change) || c.y;
  return c.y;
}
/* 앞 → 뒤 숫자 짝. 회사 사이트의 "157% → 457%" 문법 그대로: 앞은 회색, 화살표는 흰색, 뒤는 오른 것만 초록
   tone: up 뒤가 초록 · dn 뒤가 빨강(나빠진 결과) · fl 뒤가 옅은 빨강(줄어든 금액) · eq 둘 다 회색. lead는 앞에 붙는 작은 말(하루) */
export const pair = (b, a, tone, lead = '') => `<span class="gp ${tone}">${lead ? `<i>${lead}</i> ` : ''}<s>${b}</s> <em>→</em> <b>${a}</b></span>`;
/* 글자의 색: no 급하거나 늦거나 나빠짐(빨강), warn 오늘까지와 문제 있음(주황), up 좋아짐(초록). 색만으로 말하지 않게 글이 함께 있다 */
const tint = (t) => (/^하루 −|지남$|늦음$|^멈춤|^멈췄|아직 안 바뀜|^나빠짐$/.test(t) ? 'no' : /^오늘까지$|^담당 없음$/.test(t) ? 'warn' : t === '좋아짐' ? 'up' : '');
/* 할 일의 셋째 줄: 걸린 돈과 날짜(둘 다 있으면 둘 다), 누가. 조각마다 { t 글, k 색, g 숫자 짝 [앞, 뒤, tone] }. 조각마다 따로 줄이 바뀐다
   확인한 결과는 돈으로: 앞뒤 하루 매출이 있으면 "하루 54만 → 66만 원"(짝), 없으면 판정만. 판정과 숫자가 엇갈리면(좋아졌다는데 매출은 안 늘었음) 판정을 글로 쓰고 짝은 회색 */
function bits(r, own, P) {
  const { c, u } = r, x = c.raw, g = gainOf(x), v = verdict(c), tone = toneOf(c), sv = P ? P.sv : '', B = (t, k) => ({ t: t || '', k: k === undefined ? tint(t || '') : k });
  const res = () => { if (!v || v === '아직 모름') return []; if (!g || v === '그대로') return [B(v)]; const [b, a] = wonPair(g.b.sales, g.a.sales); return [...(tone === 'eq' ? [B(v)] : []), { t: `하루 ${b} → ${a}`, k: '', g: [b, a, tone] }]; };
  if (c.dec) return [B(c.dec === '보류' ? '나중에 다시' : '안 하기로 함'), B(c.dec === '보류' && x.hold_until ? md(x.hold_until) : '')];
  /* 직원이 보는 화면: 내 차례인 일은 "내 일"과 시작했는지, 승인을 기다리는 일은 승인되면 누가 하는지(나면 "승인되면 내 일") */
  if (c.stage === 'stop') return [...(r.me ? [B('내 일', 'me')] : []), B(`멈춤${x.status_reason ? `: ${x.status_reason}` : ''}`)];
  if (c.stage === 'noone') return [B('담당 없음')];
  if (c.stage === 'ask') return [B(u ? u.t : c.due ? `${md(c.due)}까지` : ''), B(u ? u.t2 : ''), sv ? B(x.apply ? '승인되면 바로 바뀜' : x.owner_id === sv ? '승인되면 내 일' : x.worker ? c.who : '', '') : B(x.apply ? '승인하면 바로 바뀜' : x.worker && c.who !== own ? c.who : '', '')];
  if (c.wait) return [B('값 확인 중', ''), B('Claude', ''), B(u ? u.t : '')];
  if (c.stage === 'work') return x.apply ? [B(u ? u.t : '광고를 바꾸는 중')] : r.me ? [B('내 일', 'me'), B(x.status === '진행중' ? '하는 중' : '시작 전', ''), B(u ? u.t : c.due ? `${md(c.due)}까지` : '')] : [B(c.who, ''), B(u ? u.t : c.due ? `${md(c.due)}까지` : '')];
  if (c.redo) return [...res(), B(sv ? `되돌리라는 지시 · ${c.redo.who}` : `되돌리라고 시킴 · ${c.redo.who}`, '')];   // 이미 시키셨으면 그렇게 보인다(같은 일을 두 번 시키지 않게)
  if (c.stage === 'watch') return [...res(), B(c.next ? `${md(c.next)} 확인` : '')];
  if (c.out === '되돌림') return [B('원래대로 되돌림', '')];
  const e = res(); return e.length ? e : [B('끝남')];
}
export const sub = (r, own, P) => bits(r, own, P).map((x) => x.t);
function node(P, r, own) {
  const { c, a, u } = r, S = bits(r, own, P).filter((x) => x.t), s = S.map((x) => x.t), y = why(c), k = c.stage === 'stop' ? 'stop' : c.stage === 'noone' ? 'noone' : a.k, mark = SRC[c.src][0], sheet = P.glyph && c.from === 'sheet', tone = toneOf(c);
  const fr = isNew(r, P.today), now = P.fresh.get(c.id), hot = !!r.n;   // 어제오늘 확인한 일, 방금 들어온 일(들어온 지 얼마나 됐는지), 오늘 꼭 정하실 것(번호가 붙은 일)
  /* 빨강으로 칠하는 것은 화면에 하나: 맨 위 칸에 올라와 있는 급한 일(rf). 나머지 번호 붙은 일은 보통 바탕에 왼쪽 막대(ur)와 번호.
     막대는 한 가지 색(주황)이다. 차례는 번호가 말하고, 까닭(하루 얼마, 며칠 지남, 담당 없음, 오늘까지)은 글과 글의 색이 말한다(번호와 색이 다른 차례를 말하지 않게) */
  const cl = [`n-${k}`, mark || sheet || now ? 'mk1' : '', c.wait ? 'wt' : '', hot ? `ur${u.red ? ' red' : ''}` : '', hot && u.red && P.top === c.id ? 'rf' : '', !hot && u && a.lv === 1 && u.red ? 'late' : '', c.bad ? 'bad' : '', rose(r) ? 'rs' : '', tone === 'up' || tone === 'dn' ? tone : '',
    P.open === c.id ? 'on' : '', P.top === c.id ? 'nx' : '', P.flash.includes(c.id) ? 'fl' : '', r.me ? 'me' : ''].filter(Boolean).join(' ');   // me: 직원이 보는 화면에서 내가 누를 수 있는 일
  return `<button type="button" class="nd ${cl}" data-open="${c.id}"${c.up ? ` data-from="${c.up.id}"` : ''} data-band="${band(c)}" title="${esc(`${c.ez}\n${c.w}`)}" aria-label="${esc(`${r.n ? `${P.sv ? '오늘 꼭 할 일' : '오늘 꼭 정하실 것'} ${r.n}번, ` : fr ? '새 확인, ' : ''}${c.brand}, ${c.t}, ${bandsOf(P)[bi(c)][1]}${s.length ? `, ${s.join(', ')}` : ''}${sheet ? ', 시트에서 온 일' : ''}`)}">${r.n ? `<i class="no2">${r.n}</i>` : fr ? '<i class="nw1">새</i>' : ''}${now ? `<i class="jn">${now}</i>` : ''}${mark || sheet ? `<i class="og o-${c.src}">${mark}${sheet ? SHEET : ''}</i>` : ''}<b>${esc(c.t)}</b>${y ? `<span class="y">${esc(y)}</span>` : ''}${S.length ? `<small>${S.map((x) => (x.g ? pair(esc(x.g[0]), esc(x.g[1]), x.g[2], '하루') : `<span${x.k ? ` class="${x.k}"` : ''}>${esc(x.t)}</span>`)).join('')}</small>` : ''}</button>`;
}
/* 시트에 적으셨는데 광고주 이름을 못 찾은 줄. 고치는 곳은 시트라서, 누르면 시트가 새 탭에서 열린다 */
const lost = (P, x) => `<button type="button" class="nd n-chk mk1${P.flashRow.includes(x.row) ? ' fl' : ''}" data-row="${esc(x.row || '')}"${P.sheet.ok ? ' data-sheet="1"' : ' disabled'} title="${esc(x.note || '')}" aria-label="${esc(`광고주 이름 확인, ${x.text}, 시트에서 고치기`)}">${P.freshRow.get(x.row) ? `<i class="jn">${P.freshRow.get(x.row)}</i>` : ''}<i class="og o-claude">${SHEET}</i><b>${esc(x.text)}</b><span class="y">${esc(`적으신 이름 '${x.brand}'${x.note ? ` · ${first(x.note)}` : ''}`)}</span>${P.sheet.ok ? '<small><span>시트에서 고치기 ↗</span></small>' : ''}</button>`;
/* 광고주 한 곳: 이름, 최근 7일 매출이 앞 7일보다 늘고 준 금액("7일"을 붙여 설명 없이 읽히게), 담당 */
const delta = (o) => (o.off ? '<small class="off">광고 꺼짐</small>' : '') + (o.kind === 'data' ? (o.cut ? `<small class="na">최근 ${o.cut}일 자료 없음</small>` : `<small class="${way(o.d)}">${o.days}일 ${dwon(o.d)}</small>`) : o.kind === 'new' ? `<small class="nw0">${o.starts ? `${md(o.starts)} 시작` : '새로 맡음'}</small>` : o.kind === 'co' ? '<small>회사 일</small>' : o.kind === 'all' ? '<small>모든 광고주</small>' : o.kind === 'out' ? '<small class="na">내 담당 아님</small>' : '<small class="na">매출 자료 없음</small>');
const head = (P, o, x = '') => (o.kind === 'chk' ? `<button type="button" class="hd k-chk"${P.sheet.ok ? ' data-sheet="1"' : ' disabled'}><b>광고주 이름 확인</b><span><small>시트에서 고치면 들어와요</small></span>${x}</button>`
  : `<button type="button" class="hd k-${o.kind}${risen(o) ? ' gr' : ''}" data-b="${esc(o.n)}"${risen(o) ? ` aria-label="${esc(`${o.n}, 좋아진 결과가 있어요`)}"` : ''}><b>${esc(o.n)}</b><span>${delta(o)}${o.kind === 'data' ? `<em>${o.own ? `담당 ${esc(o.own)}` : '담당 없음'}</em>` : ''}</span>${x}</button>`);
/* 좋아진 결과가 있는 광고주: 그 할 일에서 광고주 머리까지 줄기를 초록으로 긋는다(결과가 화면 밖에 있어도 위에서 "이 가지는 올랐다"가 보인다)
   path(차례로 선 할 일들) → 좋아진 마지막 할 일의 자리. 그 위는 모두 초록 줄기다. 없으면 -1 */
/* 급한 빨강 일이 걸린 광고주에는 긋지 않는다: 광고가 멈춘 곳 밑에 초록 가지가 달리면 뜻이 서로 어긋난다(좋아진 할 일의 숫자 짝은 그대로 초록) */
const risen = (o) => !!o.v && o.v.some(rose) && !o.v.some((r) => r.u && r.u.red && band(r.c) === 'ask');
const upto = (a) => a.reduce((t, r, i) => (rose(r) ? i : t), -1);
/* 직원마다 맡은 일과 늦은 일. 이름은 그 사람이 하고 있는 일만, "늦음"은 그 사람의 늦은 일만 모은다 */
const mine = (P, p) => !!P.sv && p.n === P.myName;   // 직원이 보는 화면에서 그 줄이 나인지: 내 이름 대신 "내 일"이라고 쓴다
const who = (P) => P.who.map((p) => `<span class="pp${p.late ? ' late' : ''}"><button type="button" ${pick(P, 'who', p.n)}>${P.lanes ? `<i class="av">${esc(letter(p.n, P.folk))}</i>` : ''}<span>${mine(P, p) ? '내 일' : esc(p.n)}</span> <b>${p.cnt}건</b></button>${p.late ? `<button type="button" class="lt" ${pick(P, 'late', p.n)}>늦음 ${p.late}</button>` : ''}</span>`).join('');
const fold = (o, more, open, g = '') => `<div class="nw${g}"><button type="button" class="mo" data-wide="${esc(o.n)}">${open ? '접기' : `＋ ${more}건 더`}</button></div>`;
/* 미룬 것과 안 하기로 한 것은 따로 센다. 누르면 그것만 모아 보인다(거기서 다시 정할 수 있다) */
const decs = (P) => [['보류', P.sv ? '미뤄진 것' : '미룬 것'], ['반려', '안 하기로 한 것']].map(([v, t]) => { const n = P.R.filter((r) => r.c.dec === v).length; return n ? `<button type="button" class="lnk" ${pick(P, 'dec', v)}>${t} ${n}</button>` : ''; }).join('');
const hotN = (P) => P.R.filter((r) => r.n).length;
const born = (P, r) => !r.c.dec && P.fresh.has(r.c.id);   // 방금 들어온 일(미루거나 안 하기로 한 것은 빼고)
const bornN = (P) => P.R.filter((r) => born(P, r)).length + P.freshRow.size;

/* ── 맨 위 세 가지 ── */
/* 모아 보기 고르는 칸: 모을 수 있는 것 전부와 건수. 나무 머리 왼쪽(띠 이름 위)에 있어 나무 위에서 닿는다. 나무 아래에는 누가 올린 일인지 표시의 뜻과 함께 있다 */
function lensSel(P) {
  const R = P.R.filter((r) => !r.c.dec), cur = P.pick ? `${P.pick.k}${P.pick.v ? `:${P.pick.v}` : ''}` : '', n = (p) => P.R.filter((r) => match(p, r, P.today)).length, sv = P.sv;
  const o = (k, v, t, c, u = '건') => (c ? `<option value="${esc(`${k}${v ? `:${v}` : ''}`)}"${cur === `${k}${v ? `:${v}` : ''}` ? ' selected' : ''}>${esc(t)} ${c}${u}</option>` : '');
  const g = (t, a) => (a.join('') ? `<optgroup label="${t}">${a.join('')}</optgroup>` : '');
  const h = `<select class="lsl" data-lens="1" aria-label="모아 보기"><option value="">${P.pick ? '전체 보기' : '모아 보기'}</option>${g('단계', [o('hot', '', sv ? '오늘 꼭 할 일' : '오늘 꼭 정하실 것', hotN(P)), ...bandsOf(P).map(([k, t]) => o('band', k, t, n({ k: 'band', v: k })))])}${sv ? g('내 일', [o('my', '', '내 할 일', n({ k: 'my' })), ...P.who.filter((p) => mine(P, p)).map((p) => o('late', p.n, '늦은 내 일', p.late)), o('mystop', '', '멈춰 둔 내 일', n({ k: 'mystop' })), o('mydone', '', '내가 끝낸 일', n({ k: 'mydone' })), o('wait', '', '승인되면 내가 할 일', n({ k: 'wait' })), o('asked', '', '내가 올려 승인을 기다리는 일', n({ k: 'asked' }))]) : ''}${g('누가 올린 일인지', [...['boss', 'ask', 'staff', 'client', 'naver', 'claude', 'move'].map((k) => o('src', k, srcOf(P)[k][1], R.filter((r) => r.c.src === k).length)), sv ? '' : o('ask', 'staff', `${SRC.staff[1]} 가운데 정하실 것`, n({ k: 'ask', v: 'staff' })), P.glyph ? o('from', 'sheet', '시트에서 온 일', R.filter((r) => r.c.from === 'sheet').length) : ''])}${g('누가 맡았는지', P.who.filter((p) => !mine(P, p)).flatMap((p) => [o('who', p.n, `${nim(p.n)}`, p.cnt), o('late', p.n, `${nim(p.n)}의 늦은 일`, p.late)]))}${g('그 밖', [P.set ? o('set', '', `${P.set.when} ${P.set.what}`, P.set.n) : '', o('new', '', '어제오늘 확인한 일', n({ k: 'new' })), o('idle', 'dn', '할 일 없이 줄어든 곳', P.dn.length, '곳'), o('born', '', '방금 들어온 일', bornN(P)), P.sheet ? o('chk', '', '시트 이름 확인', P.sheet.check.length, '줄') : '',
    o('dec', '보류', sv ? '미뤄진 것' : '미룬 것', n({ k: 'dec', v: '보류' })), o('dec', '반려', '안 하기로 한 것', n({ k: 'dec', v: '반려' }))])}</select>`;
  /* 직원이 보는 화면에 모아 볼 것이 하나도 없으면(담당 브랜드도 일도 아직 없는 직원) 고를 것이 없는 빈 칸을 두지 않는다. 대표 화면은 그대로다 */
  return sv && !P.pick && !/<option value="[^"]/.test(h) ? '' : h;
}
/* 그 아래 작은 줄: 정하실 직원 제안과, 이미 굴러가고 있는 일의 뒷소식. 모두 건수이고, 누르면 그 일만 모아 보인다
   직원 제안(정하실 것에 있는 것만) · 늦은 일(사람마다) · 어제오늘 승인하거나 시키신 일이 어디까지 갔는지 · 어제오늘 확인한 일 · 할 일 없이 매출이 준 곳 · 시트에서 이름을 못 알아본 줄 · 방금 들어온 일. 오른쪽 끝에 시트
   "새 확인"은 지켜보는 중의 중간 확인까지 센다. 그래서 결과 띠의 건수와 다를 수 있고, 이름도 "결과"가 아니다 */
function news(P) {
  const a = [], late = P.lanes ? [] : P.who.filter((p) => p.n !== 'Claude' && p.late), piled = P.lanes ? [] : P.who.filter((p) => p.n !== 'Claude' && !p.late && p.cnt >= 5),   // 세 갈래를 켜면 늦은 일은 바로 위 "맡긴 일"과 직원 칸에 있다
     res = P.R.filter((r) => isNew(r, P.today)), S = P.set;
  /* 직원이 보는 화면: 맨 앞은 직원 제안이 아니라 내가 올려 승인을 기다리는 일, 사람 이름 가운데 나는 "내 일" */
  const sv = P.sv, st = sv ? P.R.filter((r) => r.ma).length : P.R.filter((r) => match({ k: 'ask', v: 'staff' }, r, P.today)).length, n1 = bornN(P), man = (p) => (mine(P, p) ? '<b>내 일</b>' : `<b>${esc(p.n)}</b> 님`);
  if (st) a.push(sv ? `<button type="button" class="nz st" ${pick(P, 'asked')} title="내가 올린 일 가운데 아직 승인을 기다리는 것. 누르면 그 일만 모여요"><i>내가 올린 일</i><b>${st}건</b><span>승인 기다림</span></button>` : `<button type="button" class="nz st" ${pick(P, 'ask', 'staff')} title="직원이 제안한 일 가운데 아직 정하지 않으신 것. 누르면 그 일만 모여요"><i>직원 제안</i><b>${st}건</b></button>`);
  if (late.length) a.push(`<span class="nz no"><i>늦은 일</i>${late.map((p) => `<button type="button" ${pick(P, 'late', p.n)}>${man(p)} ${p.late}건</button>`).join('')}</span>`);
  else if (piled.length) a.push(`<span class="nz"><i>쌓인 일</i>${piled.map((p) => `<button type="button" ${pick(P, 'who', p.n)}>${man(p)} ${p.cnt}건</button>`).join('')}</span>`);
  if (P.lanes && !sv) { const own = P.R.filter((r) => match({ k: 'own' }, r, P.today)); if (own.length) a.push(`<button type="button" class="nz" ${pick(P, 'own')} title="직원이 승인 없이 바로 바꾼 값과 광고주 부탁이에요"><i>오늘 직원이 바로 한 일</i><b>${own.length}건</b></button>`); }
  { const n = P.R.filter((r) => match({ k: 'tell' }, r, P.today)).length; if (n) a.push(`<button type="button" class="nz${sv ? ' st' : ''}" ${pick(P, 'tell')} title="${sv ? '끝낸 일 가운데 광고주에게 알릴 글이 준비된 것이에요. 누르면 그 일만 모여요' : '끝난 일 가운데 직원이 아직 광고주에게 알리지 않은 것이에요'}"><i>${sv ? '광고주에게 알릴 글' : '광고주에게 아직 안 알림'}</i><b>${n}건</b></button>`); }
  if (S) a.push(`<button type="button" class="nz" ${pick(P, 'set')}><i>${S.when} ${S.what}</i><b>${S.n}건</b><span>${S.parts.map(([k, n]) => `${k} ${n}`).join(' · ')}</span></button>`);
  if (res.length) { const c = (v) => res.filter((r) => verdict(r.c) === v).length, up = c('좋아짐'), dn = c('나빠짐'), eq = res.length - up - dn;
    /* 좋은 소식도 맨 위에: 어제오늘 좋아진 결과 가운데 하루 매출이 가장 많이 오른 것 하나를 숫자 짝으로. 여러 결과를 더한 합계는 만들지 않는다(기간이 달라 근거가 약하다)
       짝을 넣은 만큼 '그대로 N'은 뺀다(건수에서 좋아짐과 나빠짐을 빼면 그대로다. 글을 늘리지 않는다). 나빠짐은 언제나 적는다
       .brk: 이 줄이 두 줄로 넘칠 때 좋은 소식부터 둘째 줄로 내리는 자리(board.js가 넘치는지 재서 .two를 붙인다) */
    const best = res.filter((r) => toneOf(r.c) === 'up').map((r) => ({ r, g: gainOf(r.c.raw) })).sort((x, y) => y.g.d - x.g.d)[0], bp = best ? wonPair(best.g.b.sales, best.g.a.sales) : null;
    const rest = [eq && !best ? `그대로 ${eq}` : '', dn ? `<em class="dn no">나빠짐 ${dn}</em>` : ''].filter(Boolean).join(' · ');
    a.push(`${best ? '<i class="brk"></i>' : ''}<button type="button" class="nz${best ? ' gd' : ''}" ${pick(P, 'new')} title="지켜보는 중과 결과에서 어제오늘 확인한 일이에요"><i>새 확인</i><b>${res.length}건</b>${up ? `<span><em class="up">좋아짐 ${up}</em></span>` : ''}${best ? `<strong>${esc(best.r.c.brand)} ${pair(esc(bp[0]), esc(bp[1]), 'up', '하루')}</strong>` : ''}${rest ? `<span>${up ? '· ' : ''}${rest}</span>` : ''}</button>`); }
  if (P.dn.length) a.push(`<button type="button" class="nz" ${pick(P, 'idle', 'dn')}><i>할 일 없이 줄어든 곳</i><b>${P.dn.length}곳</b><span>${P.dn[0].days}일 <em class="dn">${dwon(P.dn.reduce((t, o) => t + o.d, 0))}</em></span></button>`);
  if (P.sheet && P.sheet.check.length) a.push(`<button type="button" class="nz warn" ${pick(P, 'chk')}><i>시트 이름 확인</i><b>${P.sheet.check.length}줄</b></button>`);
  if (P.sheet && P.sheet.late) a.push(P.sheet.seenAt ? `<button type="button" class="nz warn" data-tip="sheet" aria-haspopup="dialog" aria-expanded="${P.tip === 'sheet'}"><i>시트 연결 끊김</i><span>${P.sheet.seenAt} 뒤로 소식이 없어요</span></button>` : '<span class="nz warn"><i>시트 연결 끊김</i>소식이 없어요</span>');
  if (n1) a.push(`<button type="button" class="nz fr" ${pick(P, 'born')}><i>방금 들어옴</i><b>${n1}건</b></button>`);   // 방금 들어온 일도 건수로(이름은 알림에 있다)
  /* 휴대폰: 미룬 것과 안 하기로 한 것은 소식 줄의 맨 끝에, 시트 열기와 같은 줄로(PC는 정하실 것 띠 이름 아래) */
  const dd = P.W <= 820 ? [['보류', sv ? '미뤄진 것' : '미룬 것'], ['반려', '안 하기로 한 것']].map(([v, t]) => { const n = P.R.filter((r) => r.c.dec === v).length; return n ? `<button type="button" class="nz" ${pick(P, 'dec', v)}><i>${t}</i><b>${n}건</b></button>` : ''; }).join('') : '';
  const sh = P.sheet && P.sheet.ok ? '<button type="button" class="sh" data-sheet="1" title="작업 지시 시트를 새 탭에서 열어요">작업 지시 시트 ↗</button>' : '';
  return a.length || sh || dd ? `<p class="h4"><span class="nzs">${a.join('')}</span>${dd ? `<span class="nzd">${dd}</span>` : ''}${sh}</p>` : '';
}
/* 직원이 보는 화면의 맨 위 가운데 칸에 내 차례인 일이 없을 때: 승인을 기다리는 일이 몇 건인지(그 가운데 승인되면 내가 할 일), 담당 브랜드 가운데 가장 많이 준 곳과 잘되는 곳, 다음 확인일 */
function calmMine(P) {
  const { sv } = P, ask = P.R.filter((x) => !x.c.dec && band(x.c) === 'ask').length, mw = P.R.filter((x) => x.mw).length;
  const D = P.C.filter((o) => o.kind === 'data' && !o.cut), dn = D.filter((o) => o.d <= -1e5).sort((a, b) => a.d - b.d)[0], up = D.filter((o) => o.d >= 1e5).sort((a, b) => b.d - a.d)[0], nx = P.R.filter((x) => x.c.stage === 'watch' && x.c.next).sort((a, b) => a.c.next.localeCompare(b.c.next))[0];
  const doing = dn ? dn.r.filter(going).length : 0, lk = (o) => `<button type="button" class="lk" data-b="${esc(o.n)}">${esc(o.n)}</button>`;
  const s = dn && dn.act ? sug(dn) : null, rec = s && !P.shut && !asked(dn, s.t, sv) ? `<p class="rec"><small>Claude가 권하는 일</small><span>${esc(s.t)}</span><button type="button" class="bt" data-go="staff" data-bn="${esc(dn.n)}" data-sug="1" aria-label="${esc(`${dn.n}에 ${s.t} 제안하기`)}">제안하기</button></p>` : '';   // 이미 시키셨거나 내가 올렸으면 다시 권하지 않는다
  const w = ask ? `<button type="button" class="lk" data-pick="band:ask">승인 기다리는 일 ${ask}건</button>${mw ? `, 그 가운데 승인되면 내가 할 일 ${mw}건` : ''}` : '승인을 기다리는 일도 없어요';
  return `<span class="k kq"><b>지금 하실 일이 없어요</b><i>${w}</i></span><div class="calm">${dn ? `<p><b class="dn">가장 많이 준 곳</b>${lk(dn)}, 최근 7일 매출 ${dwon(dn.d)} · ${dn.off ? `${OFFSAY} · ` : ''}${doing ? `진행 중인 일 ${doing}건` : '하고 있는 일이 없어요'}</p>${rec}` : ''}${up ? `<p><b class="up">잘되고 있는 곳</b>${lk(up)}, 최근 7일 매출 ${dwon(up.d)}</p>` : ''}${nx ? `<p><b>다음 확인</b>${mdw(nx.c.next)} ${esc(nx.c.brand)}, ${esc(nx.c.t)}</p>` : ''}${!dn && !up && !nx ? '<p>승인된 일이 오면 여기에 먼저 보여요.</p>' : ''}</div>`;
}
export function hero(P) {
  const { T, Q } = P, r = Q[P.qi], sv = P.sv, n = sv ? P.R.filter((x) => x.me).length : P.R.filter((x) => !x.c.dec && band(x.c) === 'ask').length, hot = hotN(P);
  let one, two;
  /* 직원: 매출 숫자가 없는 까닭을 말한다. 담당 브랜드가 아직 없으면 모르는 것이 아니라 없는 것이라 "–" */
  if (!T) one = sv ? `<span class="k">담당 어제 매출</span><b class="v q"${P.zero && P.none ? ' aria-label="없음"' : ''}>${P.zero && P.none ? '–' : '모름'}</b><p class="s">${P.none || '매출 자료를 읽지 못했어요'}</p>` : '<span class="k">어제 매출</span><b class="v q">모름</b><p class="s">매출 자료를 읽지 못했어요</p>';
  else {
    const old = T.old > 0, m = Math.max(...T.bars, 1), roas = T.cost ? Math.round((T.y / T.cost) * 100).toLocaleString('ko-KR') : null;
    const bar = (x, i) => `<i class="${i === 13 ? 'y' : i === 6 ? 'w' : ''}" style="--h:${Math.max(6, (x / m) * 100).toFixed(0)}%" data-t="${mdw(ago(T.day, 13 - i))} ${won(x)}"></i>`;   // 칸 전체가 마우스 자리다(낮은 막대도 짚기 쉽게)
    /* 새벽 자료가 안 들어온 날: 큰 숫자가 어제 것이 아니라는 것이 먼저 읽혀야 한다. 제목 자리에 그 말을 쓰고, 숫자는 흐리게, 막대 끝에 빈 칸을 둔다 */
    one = (old ? `<button type="button" class="k warn" data-tip="data" aria-haspopup="dialog" aria-expanded="${P.tip === 'data'}">${T.old > 1 ? `매출 자료가 ${T.old}일째 안 들어왔어요` : '어제 매출 자료가 아직 없어요'}</button>` : `<span class="k"><i class="sw y"></i>${sv ? `담당 ${T.n}곳 ` : ''}어제 매출 <i>${mdw(T.day)}</i></span>`)
      + `<div class="row"><b class="v${old ? ' old' : ''}">${part(T.y)}</b><span class="sp${old ? ' old' : ''}" role="img" aria-label="최근 14일 하루 매출. 가장 밝은 막대가 ${mdw(T.day)}, 조금 밝은 막대가 그 전주 같은 요일${old ? '. 끝의 빈 칸은 자료가 없는 날' : ''}. 막대에 마우스를 올리면 날짜와 금액이 보여요">${T.bars.map(bar).join('')}${old ? `<i class="gap" data-t="${mdw(ago(T.day, -1))} 자료 없음"></i>` : ''}</span></div>`
      + (old ? `<p class="d ${T.diff == null ? '' : way(T.diff)}"><b class="as">${sv ? `담당 ${T.n}곳 ` : ''}${mdw(T.day)} 매출</b>${T.diff == null ? '' : ` · 그 전주 ${wk(T.day)}요일보다 <b>${dwon(T.diff)}</b>`}</p>` : T.diff == null ? '' : `<p class="d ${way(T.diff)}"><i class="sw w"></i>지난주 ${wk(T.day)}요일보다 <b>${dwon(T.diff)}</b></p>`)
      + `<p class="s">광고비 ${won(T.cost)}${roas ? ` · ROAS ${roas}%` : ''}</p>`
      + (!old && T.miss ? `<p class="s warn">${sv ? '담당 ' : ''}${T.n}곳 중 ${T.miss}곳은 어제 자료가 없어요</p>` : '');
  }
  if (r) {
    /* 직원이 보는 화면: 이 칸에는 내 차례인 일만 온다(model.js의 queueMine). 번호 붙은 것은 늦었거나 오늘까지인 내 일 */
    const { c } = r, g = gainOf(c.raw), k = sv ? (r.n ? '지금 가장 급한 내 일' : c.stage === 'stop' ? '멈춰 둔 내 일' : '내가 지금 할 일') : r.n ? '지금 가장 급한 것' : c.bad ? '결과가 나빠졌어요' : r.u ? '늦어지는 일' : '정하실 것';
    const txt = c.bad && g ? `하루 매출이 ${won(g.b.sales)}에서 ${won(g.a.sales)}이 됐어요 (${g.days}일 평균).` : c.w;
    two = `<div class="kr"><span class="k${(r.u && r.u.red) || c.bad ? ' hot' : ''}">${P.qi ? `그다음 <i>${P.qi + 1}번째</i>` : k}</span>${Q.length > 1 ? `<button type="button" class="lnk" data-next="1">${P.qi === Q.length - 1 ? '처음 것으로 ›' : '다음 것 보기 ›'}</button>` : ''}</div><div class="row"><button type="button" class="t" data-open="${c.id}"><span class="h"><i class="br">${esc(c.brand)}</i>${r.u ? `<i class="tg ${r.u.red ? 'no' : tint(r.u.t)}">${esc(r.u.t)}</i>${r.u.t2 ? `<i class="tg ${tint(r.u.t2)}">${esc(r.u.t2)}</i>` : ''}` : c.bad && g ? `<i class="tg no">하루 ${dwon(g.d)}</i>` : ''}${SRC[c.src][0] ? `<i class="mk m-${c.src}">${c.own && c.src === 'staff' ? OWNSAY(sv) : srcOf(P)[c.src][c.src === 'ask' ? 0 : 1]}${P.glyph && c.from === 'sheet' ? SHEET : ''}</i>` : ''}</span><strong>${esc(c.ez)}</strong>${P.lanes && !c.bad ? tri(c, P.rule(c.raw)) : txt ? `<span class="w">${esc(txt)}</span>` : ''}</button><div class="ac${P.guard ? ' hold' : ''}">${P.qact}</div></div>`;
  } else if (sv) two = calmMine(P);
  else {
    /* 정하실 것이 없는 날: 가장 많이 준 곳과 잘되는 곳(둘 다 눌러서 볼 수 있다), 다음 확인일. "없음"이 무엇을 본 것인지는 사실만 적는다(자료가 들어온 때, 몇 곳인지, 그 가운데 Claude가 글을 쓴 곳) */
    const D = P.C.filter((o) => o.kind === 'data' && !o.cut), dn = D.filter((o) => o.d <= -1e5).sort((a, b) => a.d - b.d)[0], up = D.filter((o) => o.d >= 1e5).sort((a, b) => b.d - a.d)[0], nx = P.R.filter((x) => x.c.stage === 'watch' && x.c.next).sort((a, b) => a.c.next.localeCompare(b.c.next))[0];
    const doing = dn ? dn.r.filter(going).length : 0, lk = (o) => `<button type="button" class="lk" data-b="${esc(o.n)}">${esc(o.n)}</button>`;
    const s = dn && dn.act ? sug(dn) : null, rec = s && !asked(dn, s.t) ? `<p class="rec"><small>Claude가 권하는 일</small><span>${esc(s.t)}</span><button type="button" class="bt" data-go="boss" data-bn="${esc(dn.n)}" data-sug="1" aria-label="${esc(`${dn.n}에 ${s.t} 시키기`)}">시키기</button></p>` : '';   // 이미 시키셨으면 다시 권하지 않는다
    two = `<span class="k kq"><b>지금 정하실 것이 없어요</b>${T ? `<i>${P.wallAt ? `${P.wallAt}에 들어온 ` : ''}매출 자료 ${T.n}곳 가운데 Claude가 까닭을 적은 곳은 ${T.read}곳</i>` : ''}</span><div class="calm">${dn ? `<p><b class="dn">가장 많이 준 곳</b>${lk(dn)}, 최근 7일 매출 ${dwon(dn.d)} · ${dn.off ? `${OFFSAY} · ` : ''}${doing ? `진행 중인 일 ${doing}건` : '하고 있는 일이 없어요'}</p>${rec}` : ''}${up ? `<p><b class="up">잘되고 있는 곳</b>${lk(up)}, 최근 7일 매출 ${dwon(up.d)}</p>` : ''}${nx ? `<p><b>다음 확인</b>${mdw(nx.c.next)} ${esc(nx.c.brand)}, ${esc(nx.c.t)}</p>` : ''}${!dn && !up && !nx ? '<p>새로 올라오면 가장 급한 것부터 여기에 보여요.</p>' : ''}</div>`;
  }
  return `<section class="hero" aria-label="오늘 먼저 볼 것"><div class="h1">${one}</div><div class="h2"${r ? ` data-id="${r.c.id}"` : ''}>${two}</div>${sv ? `<div class="h3"><span class="k">내 할 일</span><button type="button" class="v${n ? '' : ' zero'}" ${pick(P, 'my')} aria-label="내 할 일 ${n}건만 모아 보기">${n}<small>건</small></button>${hot ? `<button type="button" class="hot" ${pick(P, 'hot')} aria-label="오늘 꼭 할 일 ${hot}건만 모아 보기">오늘 꼭 ${hot}건</button>` : ''}${P.shut ? '<p class="gc">새 일, 바꾼 값, 광고주 부탁은 구글챗 <b>작업 알림</b> 방에 적어 주세요</p>' : P.lanes ? '<div class="qb"><button type="button" class="bt ok" data-go="did">값 바꾸기</button><button type="button" class="bt" data-go="client">광고주 부탁</button><button type="button" class="bt" data-go="staff">제안하기</button></div>' : '<button type="button" class="bt" data-go="staff">제안하기</button>'}</div>` : `<div class="h3"><span class="k">정하실 것</span><button type="button" class="v${n ? '' : ' zero'}" ${pick(P, 'band', 'ask')} aria-label="정하실 것 ${n}건만 모아 보기">${n}<small>건</small></button>${hot ? `<button type="button" class="hot" ${pick(P, 'hot')} aria-label="오늘 꼭 정하실 것 ${hot}건만 모아 보기">오늘 꼭 ${hot}건</button>` : ''}<button type="button" class="bt" data-go="boss">일 시키기</button></div>`}${P.lanes ? lanes(P, pick) : ''}${news(P)}</section>`;
}
/* 모아 보는 동안 화면 위에 붙어 있는 줄: 무엇을 몇 건 보는 중인지와 전체 보기 */
export function lensBar(P) {
  if (!P.pick) return '';
  const k = P.pick.k, rows = (P.stems.find((o) => o.kind === 'chk') || { rows: [] }).rows.length;   // 함께 보이는, 이름을 못 알아본 시트 줄
  const n = k === 'chk' ? `${rows}줄` : k === 'idle' ? `${P.stems.length}곳` : k === 'born' ? `${P.L.length + rows}건` : `${P.L.length}건${rows ? `과 이름 확인 ${rows}줄` : ''}`;
  return `<div class="lz" role="status"><span><b>${esc(lensName(P))}</b> ${n}만 보는 중</span><button type="button" class="bt" data-pick="">전체 보기</button></div>`;
}

/* 띠 왼쪽. 첫 줄은 이름과 건수(누르면 그 단계만 모아 보임), 한 줄 요약. 아래 줄은 이름만: 스크롤해 내려가도 어느 띠인지 보인다
   모아 보는 동안에는 그 띠에 남은 건수만 쓴다: 전체를 센 다른 숫자(직원마다, 오늘 꼭, 미룬 것)가 섞이면 무엇을 센 것인지 헷갈린다 */
function label(P, k, name, a, full) {
  if (!full) return `<span class="bl mini b-${k}">${name}</span>`;
  const lens = !!P.pick, mine = lens && P.pick.k === 'band' && P.pick.v === k; let s = '';
  if (k === 'ask' && !lens) { const h = P.sv ? 0 : hotN(P); s = (h ? `<button type="button" class="hot" ${pick(P, 'hot')}>오늘 꼭 ${h}건</button>` : '') + decs(P); }
  else if (k === 'work' && !lens) { const h = P.sv ? hotN(P) : 0; s = (h ? `<button type="button" class="hot" ${pick(P, 'hot')}>오늘 꼭 ${h}건</button>` : '') + who(P); }
  else if (k === 'watch') { const d = a.map((r) => r.c.next).filter(Boolean).sort()[0]; s = d ? `<span>다음 확인 ${mdw(d)}</span>` : ''; }
  else if (k === 'end') { const c = (v) => a.filter((r) => r.c.out === v).length; s = [['좋아짐', 'ok'], ['그대로', ''], ['나빠짐', 'no'], ['되돌림', '']].map(([v, cl]) => (c(v) ? `<span class="${cl}">${v} ${c(v)}</span>` : '')).join(''); }
  const n = `<b${a.length ? '' : ' class="zero"'}>${a.length}</b>`;   // 0건은 흐리게: 없는 것이 눈을 끌지 않게
  return `<div class="bl b-${k}"><h3>${lens && !mine ? `<span>${name} ${n}</span>` : `<button type="button" ${pick(P, 'band', k)}>${name} ${n}</button>`}</h3>${s}</div>`;
}
/* 누가 올린 일인지: 표시의 뜻이면서 모아 보기 단추. 이름을 못 알아본 시트 줄은 따로 밝힌다 */
function legend(P) {
  if (P.pick && !['src', 'from'].includes(P.pick.k)) return '';   // 다른 것을 모아 보는 동안에는 뺀다: 전체를 센 건수가 지금 보이는 일의 건수로 읽힌다
  const L = P.R.filter((r) => !r.c.dec), sh = P.glyph ? L.filter((r) => r.c.from === 'sheet').length : 0, chk = P.sheet ? P.sheet.check.length : 0;
  const b = `${['boss', 'ask', 'staff', 'client', 'naver', 'claude'].map((k) => { const n = L.filter((r) => r.c.src === k).length; return n ? `<button type="button" ${pick(P, 'src', k)}>${SRC[k][0] ? `<i class="og o-${k}">${SRC[k][0]}</i>` : ''}${srcOf(P)[k][1]} <b>${n}</b>${SRC[k][0] ? '' : '<small>표시 없음</small>'}</button>` : ''; }).join('')}${sh || chk ? `<button type="button" ${pick(P, 'from', 'sheet')}><i class="og o-claude">${SHEET}</i>시트에서 온 일 <b>${sh}</b>${chk ? `<small>이름 확인 ${chk}줄 따로</small>` : ''}</button>` : ''}`;
  if (P.sv && !b) return '';   /* 직원이 보는 화면에 일이 하나도 없으면 제목만 남기지 않는다 */
  return `<div class="lgd" role="group" aria-label="누가 올린 일인지 모아 보기"><span>누가 올린 일인지</span>${b}</div>`;
}

/* ── 줄의 차례와 모아 보기 ──
   왼쪽 위부터: 대표님이 정할 급한 것(번호) → 어제오늘 나빠진 결과 → 나머지 정하실 것 → 어제오늘 좋아진 결과 → 그 밖은 급한 차례(늦은 일부터)
   다만 화면을 연 뒤에는 제 자리를 지킨다: 승인한 일이 제 줄에서 아래로만 내려가야 눈으로 따라갈 수 있다
   새로 선 곳은 맨 끝이 아니라 번호 붙은 곳 바로 뒤에 선다(방금 넣은 것이 바로 보이게). 번호 붙은 곳끼리는 늘 번호가 작은 곳이 앞이다 */
export function arrange(P) {
  const fr = (r) => !!r.c.news && gap(P.today, r.c.news) <= 1, good = (r) => (r.c.stage === 'end' ? r.c.out : r.c.mid) === '좋아짐';
  const key = (r) => (r.n ? 0 : r.me ? 1e3 : (fr(r) && r.c.bad ? 1e3 : band(r.c) === 'ask' ? 2e3 : fr(r) && good(r) ? 3e3 : 4e3) + (P.sv ? 1e3 : 0)) + r.i, top = (o) => Math.min(...o.v0.map(key)), num = (o) => Math.min(1e9, ...o.v0.map((r) => r.n || 1e9)), has = (o) => num(o) < 1e9;
  P.C.forEach((o) => { o.v0 = o.r.filter((r) => !r.c.dec); });
  const busy = P.C.filter((o) => o.kind !== 'all' && o.v0.length), was = P.order.map((n) => busy.find((o) => o.n === n)).filter(Boolean), nw = busy.filter((o) => !P.order.includes(o.n)).sort((a, b) => top(a) - top(b));
  let cut = 0; was.forEach((o, j) => { if (has(o)) cut = j + 1; });
  const ord = P.order.length ? [...was.slice(0, cut), ...nw, ...was.slice(cut)] : nw, slot = ord.map((o, j) => (has(o) ? j : -1)).filter((j) => j >= 0), byN = slot.map((j) => ord[j]).sort((a, b) => num(a) - num(b));
  slot.forEach((j, i) => { ord[j] = byN[i]; });
  P.order.splice(0, P.order.length, ...ord.map((o) => o.n));
  P.work = [...P.C.filter((o) => o.kind === 'all' && o.v0.length), ...ord];
  P.idle = P.C.filter((o) => o.kind !== 'co' && o.kind !== 'all' && o.kind !== 'out' && !o.v0.length);   // out: 직원이 보는 화면에서 담당이 아닌 곳(광고주 칸에 넣지 않는다)
  P.dn = P.idle.filter((o) => o.kind === 'data' && !o.cut && o.d <= -1e5).sort((a, b) => a.d - b.d);   // 할 일 없이 줄어든 곳(아래 "줄어든 곳"과 같은 기준)
  P.many = P.work.length + P.idle.length > 12;                                                         // 광고주가 많을 때만 "광고주 찾기"를 둔다
  /* 모아 보기: 그 일만 남긴다. 줄의 차례는 그대로 */
  const p = P.pick, at = (o) => { const i = P.work.indexOf(o); return i < 0 ? 1e6 : i; };
  if (p && (p.k === 'idle' || p.k === 'chk')) { P.C.forEach((o) => { o.v = []; }); P.stems = p.k === 'idle' ? P.dn.slice() : []; }
  else if (p) { const f = p.k === 'born' ? (r) => born(P, r) : (r) => match(p, r, P.today); P.C.forEach((o) => { o.v = o.r.filter(f); }); P.stems = P.C.filter((o) => o.v.length).sort((a, b) => at(a) - at(b) || ko(a.n, b.n)); }
  else { P.C.forEach((o) => { o.v = o.v0; }); P.stems = P.work.slice(); }
  P.L = P.stems.flatMap((o) => o.v);
  /* 시트에 적으셨는데 광고주 이름을 못 찾은 줄: 전체를 볼 때와, 그 줄이 드는 것을 모아 볼 때(시트에서 온 일, 시트 이름 확인, 방금 들어온 일은 방금 들어온 줄만) */
  const rows = !P.sheet ? [] : !p || p.k === 'from' || p.k === 'chk' ? P.sheet.check : p.k === 'born' ? P.sheet.check.filter((x) => P.freshRow.has(x.row)) : [];
  if (rows.length) P.stems.splice(P.stems[0] && P.stems[0].kind === 'all' ? 1 : 0, 0, { n: '광고주 이름 확인', kind: 'chk', own: '', r: [], v: [], rows });
  return P;
}

/* 할 일이 없는데 매출이 준 곳(모아 볼 때): 까닭 한 줄, Claude가 권하는 일(있을 때), 그 자리에서 일 시키기. 까닭을 못 찾았으면 그렇게 쓴다
   비즈머니가 없어 광고가 꺼진 곳은 여기서도 그렇게 말한다. 시킬 만한 일이 있으면 "일 시키기"가 그 글을 채운 채 열린다 */
const lone = (P, o) => `<div class="nw"><p class="nt">${o.off ? `${OFFSAY}.${found(o) ? ` ${o.say}` : ''}` : found(o) ? o.say : '아직 까닭을 못 찾았어요'}${o.act ? `<span><b>Claude가 권하는 일</b>${o.act}</span>` : ''}</p></div>${P.shut ? '' : `<div class="nw"><button type="button" class="nd gh" data-go="${P.sv ? 'staff' : 'boss'}" data-bn="${esc(o.n)}"${sug(o) ? ' data-sug="1"' : ''} aria-label="${esc(P.sv ? `${o.n}에 할 일 제안하기` : `${o.n}에 일 시키기`)}"><b><i>＋</i> ${P.sv ? '제안하기' : '일 시키기'}</b></button></div>`}`;

/* ── 나무 ── */
export function tree(P) {
  const L = P.L, stems = P.stems, lens = P.pick, idle = !!lens && lens.k === 'idle';
  const goal = `<button type="button" class="gl${P.T ? ` ${way(P.T.r7 - P.T.p7)}` : ''}" data-root="1" aria-label="매출 키우기, 어디서 늘고 줄었는지 보기"><span class="g1"><b>매출 키우기${BRUSH}</b><small>정한 ROAS 지키면서</small></span>${P.T ? `<small class="m">${P.T.old > 0 ? `${md(P.T.day)}까지 ` : '최근 '}7일 ${won(P.T.r7)} · 앞 7일보다 <em class="${way(P.T.r7 - P.T.p7)}">${dwon(P.T.r7 - P.T.p7)}</em></small>` : ''}</button>`;
  /* P.shut: 직원의 적는 칸을 서버가 닫아 둠(D.write가 false). 적는 곳은 구글챗 작업 알림 방 하나이고 이 화면은 보고, 시작하고, 끝내는 곳이다 */
  /* 직원이 보는 화면: 시키는 것이 아니라 제안한다. 제안은 승인을 거치므로 뿌리에서 진행 중으로 바로 내려가는 점선이 없고, "＋ 제안하기"는 승인 기다림 띠에 선다 */
  const sv = P.sv, by = (k) => L.filter((r) => band(r.c) === k), add = P.shut ? '' : sv ? '<button type="button" class="nd gh" data-go="staff"><b><i>＋</i> 제안하기</b><small>승인되면 시작</small></button>' : '<button type="button" class="nd gh" data-go="boss"><b><i>＋</i> 일 시키기</b><small>바로 진행 중으로</small></button>';
  const none = lens && !stems.length ? '<p class="nt0">여기에 드는 것이 지금은 없어요. 위의 "전체 보기"를 누르면 나무가 돌아와요.</p>' : '';
  if (P.W <= 820) return phone(P, goal, add, none);
  /* 한 줄에 세우는 곳 수: 한 곳이 230px보다 좁아지면 "왜" 한 줄이 잘게 끊긴다. 남는 곳은 아래 줄로 */
  const lane = 26, gut = P.W >= 1080 ? 150 : 124, side = P.W >= 1500 ? 100 : 92, room = P.W - lane - gut - side, per = Math.max(2, Math.floor(room / 230));
  const rows = []; for (let i = 0; i < stems.length; i += per) rows.push(stems.slice(i, i + per)); if (!rows.length) rows.push([]);
  const many = rows.length > 1, n = many ? per : rows[0].length || 2, cw = Math.min(300, room / n), tw = Math.round(lane + gut + cw * n + side), rw = Math.round(Math.min(400, Math.max(330, cw * n * 0.42)));
  /* 뿌리에서 첫 줄 광고주로 퍼지는 선. 가로는 줄 수에 맞춘 눈금(한 줄 = 100)이라 폭이 달라져도 줄 가운데에 닿는다 */
  const real = rows[0].length, fan = Array.from({ length: real }, (_, i) => { const f = real > 1 ? (i / (real - 1) - 0.5) * (rw / cw) * 72 : 0; return `<path d="M${(n * 50 + f).toFixed(1)} 0L${i * 100 + 50} 30"/>`; }).join('');
  /* 아래 줄의 가지: 왼쪽 줄기에서 나와 그 줄 광고주마다 내려간다. 눈금은 px(줄기에서 잰 거리) */
  const x0 = lane - 12, bar = (k, end) => `M${end ? 12 : 0} 9H${(x0 + gut + cw * (k - 0.5)).toFixed(1)}${Array.from({ length: k }, (_, i) => `M${(x0 + gut + cw * (i + 0.5)).toFixed(1)} 9V30`).join('')}`;
  /* 몇 번째 곳을 보는 중이고 아래에 몇 곳이 남았는지 */
  const tag = (ri) => { const a = ri * per + 1, b = Math.min(stems.length, a + per - 1), left = stems.length - b; return `<span class="rg">${ri ? '' : `${P.W >= 1080 && !lens ? '할 일이 있는 ' : ''}${stems.length}곳 중 `}${a === b ? a : `${a}~${b}`}번째${left ? ` · 아래에 ${left}곳 더` : ' · 마지막 줄'}</span>`; };
  const HINT = sv ? { ask: `승인을 기다리는 일이 없어요${P.shut ? '' : '. 제안하면 여기에 올라가요'}`, work: '승인되면 여기로 내려와요. 누가 하고 있는지 보여요', watch: '끝낸 일은 여기서 며칠 동안 효과를 지켜봐요', end: '매출이 얼마나 달라졌는지 여기에 나와요' }
    : { ask: '모두 정하셨어요. 새로 올라오면 여기에 보여요', work: '승인하시면 여기로 내려와요. 누가 하고 있는지 보여요', watch: '끝낸 일은 여기서 며칠 동안 효과를 지켜봐요', end: '매출이 얼마나 달라졌는지 여기에 나와요' }, host = sv ? 'ask' : 'work';   // host: 오른쪽 끝의 "＋" 단추가 서는 띠(첫 줄에서는 비어 있어도 접지 않는다)
  const cols0 = `grid-template-columns:${gut}px repeat(${n},minmax(0,1fr)) ${side}px`, sel = `<div class="lsw" style="grid-row:1;grid-column:1">${lensSel(P)}${P.many ? finder(P) : ''}</div>`;
  /* 광고주 머리 뒤의 바탕: 머리가 위에 붙어 있는 동안 그 아래로 지나가는 할 일을 가린다 */
  const back = `<i class="hb" style="grid-row:1;grid-column:2 / ${n + 2}"></i>`.repeat(2);   // 붙은 머리 뒤 바탕 두 장: 위 틈을 가리는 것과, 머리와 같이 내려와 아래를 가리는 것
  /* 모아 보는 동안에는 일이 있는 띠만 그린다(빈 띠 "0"이 줄줄이 남지 않게). 이름을 못 알아본 시트 줄은 정하실 것 띠에 선다 */
  const VB = lens ? bandsOf(P).filter(([k]) => by(k).length || (k === 'ask' && stems.some((o) => o.kind === 'chk'))) : bandsOf(P), vi = (c) => VB.findIndex((b) => b[0] === band(c));
  /* 한 줄: 광고주 머리와 띠. 그 줄에 할 일이 없는 띠는 낮게 접는다 */
  const grid = (cols, ri) => {
    const full = !ri, deep = cols.map((o) => (o.kind === 'chk' ? 0 : Math.max(-1, ...o.v.map((r) => vi(r.c))))); let h = (full ? sel : '') + back;
    const top = cols.map((o) => (o.kind === 'chk' || !risen(o) ? -1 : Math.max(-1, ...o.v.filter(rose).map((r) => vi(r.c)))));   // 광고주마다 좋아진 결과가 있는 가장 아래 띠. 거기까지 줄기가 초록이다
    cols.forEach((o, i) => { h += `<div class="hw rl${top[i] >= 0 ? ' gr' : ''}" style="grid-row:1;grid-column:${i + 2}">${head(P, o)}</div>`; });
    VB.forEach(([k, name], b) => {
      const here = cols.some((o) => (o.kind === 'chk' ? !b : o.v.some((r) => band(r.c) === k))), thin = !(full && k === host && !lens) && !here, all = by(k).length;
      h += `<div class="bn b-${k}${thin ? ' thin' : ''}" style="grid-row:${b + 2};grid-column:1 / -1"></div><div class="blw${thin ? ' thin' : ''}" style="grid-row:${b + 2};grid-column:1">${label(P, k, name, by(k), full)}</div>`;
      /* 첫 줄의 빈 띠: 아래 줄에만 있으면 그렇다고 적고(건수만 있고 안 보이는 일이 없게. 누르면 그 단계만 모아 보인다), 나무 어디에도 없으면 무엇이 올 자리인지 적는다 */
      if (full && !here && all) h += lens ? `<div class="hint" style="grid-row:${b + 2};grid-column:2 / ${n + 2}">아래 줄에 ${all}건 있어요 ↓</div>` : `<button type="button" class="hint dw" style="grid-row:${b + 2};grid-column:2 / ${n + 2}" data-pick="band:${k}">아래 줄에 ${all}건 있어요 · 모아 보기</button>`;
      else if (full && !here && !lens && !deep.some((d) => d >= b)) h += `<div class="hint" style="grid-row:${b + 2};grid-column:2 / ${n + 2}">${HINT[k]}</div>`;
      cols.forEach((o, ci) => {
        const last = deep[ci]; if (b > last) return;
        const a = o.kind === 'chk' ? [] : o.v.filter((r) => band(r.c) === k), open = P.wide[o.n] && a.length > CAP, show = P.wide[o.n] ? a : a.slice(0, CAP), more = a.length - show.length;
        /* 초록 줄기: 이 띠보다 아래에 좋아진 결과가 있으면 칸을 통째로 지나가고(gr), 이 띠가 그 띠면 좋아진 마지막 할 일에서 끝난다(ge). 접힌 칸에 들었으면 "더" 단추까지 */
        const g = top[ci] > b ? 1e9 : top[ci] === b ? (upto(show) >= 0 && upto(a) === upto(show) ? upto(show) : show.length) : -1, gc = (j) => (j < g ? ' gr' : j === g ? ' ge' : '');
        const nodes = o.kind === 'chk' ? o.rows.map((x) => `<div class="nw">${lost(P, x)}</div>`).join('') : show.map((r, j) => `<div class="nw${gc(j)}">${node(P, r, o.own)}</div>`).join('');
        h += `<div class="ce${b === last ? ' last' : ''}" style="grid-row:${b + 2};grid-column:${ci + 2}">${nodes}${more || open ? fold(o, more, open, gc(show.length)) : ''}${b < last ? `<i class="fill${top[ci] > b ? ' gr' : ''}"></i>` : ''}</div>`;
      });
    });
    if (full && !lens && add) h += sv ? `<div class="ce add pr" style="grid-row:2;grid-column:-2">${add}</div>` : `<i class="dv" style="grid-row:1 / 3;grid-column:-2"></i><div class="ce add" style="grid-row:3;grid-column:-2">${add}</div>`;
    return `<div class="mx" style="${cols0}">${h}</div>`;
  };
  /* 할 일이 없는 곳만 모아 볼 때의 한 줄: 광고주 머리, 까닭 한 줄, 일 시키기 */
  const lgrid = (cols, ri) => `<div class="mx" style="${cols0}">${ri ? '' : sel}${back}${cols.map((o, i) => `<div class="hw rl" style="grid-row:1;grid-column:${i + 2}">${head(P, o)}</div><div class="ce last" style="grid-row:2;grid-column:${i + 2}">${lone(P, o)}</div>`).join('')}<div class="bn b-idle" style="grid-row:2;grid-column:1 / -1"></div><div class="blw" style="grid-row:2;grid-column:1">${ri ? '<span class="bl mini">하는 일 없음</span>' : `<div class="bl"><h3>하는 일 없음 <b>${stems.length}</b></h3><span class="no">${stems[0].days}일 ${dwon(stems.reduce((t, o) => t + o.d, 0))}</span></div>`}</div></div>`;
  const body = none || rows.map((cols, ri) => `<div class="rw${ri < rows.length - 1 ? ' go' : ri ? ' fin' : ''}">${ri ? `<div class="bh"><svg class="bar" viewBox="0 0 ${(x0 + gut + cw * n).toFixed(1)} 30" preserveAspectRatio="none" aria-hidden="true"><path d="${bar(cols.length, ri === rows.length - 1)}"/></svg>${tag(ri)}</div>` : `<svg class="fan" viewBox="0 0 ${n * 100} 30" preserveAspectRatio="none" aria-hidden="true">${fan}</svg>`}${(idle ? lgrid : grid)(cols, ri)}</div>`).join('');
  const note = !lens && P.idle.length ? `할 일이 없는 광고주 ${P.idle.length}곳은 아래에 있어요 ↓` : '';
  return `<section class="tr${side < 100 ? ' nar' : ''}" style="--lane:${lane}px;--gut:${gut}px;--side:${side}px;--rw:${rw}px;width:${tw}px" aria-label="업무 나무"><div class="rt">${many ? `<i class="ar"></i>${tag(0)}` : ''}${goal}${lens || sv ? '' : '<i class="dl"></i>'}</div>${body}${(lens || (sv && !note)) && !legend(P) ? '' : `<div class="ft">${legend(P)}${note ? `<span class="dn2">${note}</span>` : ''}</div>`}</section>`;
}
/* 광고주 찾기(PC): 이름을 쳐서 찾는다. 브라우저가 목록(names)에서 걸러 보여 주고, 고르거나 Enter를 누르면 그 광고주로 간다
   광고주가 많을 때만 나무 머리의 모아 보기 아래에 있고, 아래로 내려가면 화면 구석에도 있다 */
export const finder = (P) => `<input class="fd" type="search" data-find="1" list="${P.nid}" placeholder="광고주 찾기" aria-label="광고주 이름을 쳐서 찾기" autocomplete="off" spellcheck="false">`;
export const names = (P) => `<datalist id="${P.nid}">${[...P.work, ...P.idle.slice().sort((a, b) => ko(a.n, b.n))].map((o) => `<option value="${esc(o.n)}">${o.v0.length ? `할 일 ${o.v0.length}건` : ''}</option>`).join('')}</datalist>`;
/* 광고주 이름으로 바로 가는 칸(휴대폰: 나무 위에, 아래로 내려가면 화면 구석에) */
export function jumpSel(P, say = '광고주로 바로 가기') {
  const busy = P.work.filter((o) => o.kind !== 'chk'), opt = (n) => `<option value="${esc(n)}">${esc(n)}</option>`;
  return `<select data-jump="1" aria-label="광고주로 바로 가기"><option value="">${say}</option><optgroup label="할 일이 있는 곳 ${busy.length}">${busy.map((o) => opt(o.n)).join('')}</optgroup>${P.idle.length ? `<optgroup label="할 일이 없는 곳 ${P.idle.length}">${P.idle.map((o) => o.n).sort(ko).map(opt).join('')}</optgroup>` : ''}</select>`;
}
/* 휴대폰: 같은 나무를 세로로. 줄기 하나에 광고주가 달리고, 광고주마다 할 일이 단계 차례로 달린다. 모아 보기와 이름으로 바로 가는 칸이 맨 위에 나란히 있다
   모아 보는 동안에는 단계와 직원마다 센 숫자(전체를 센 것)를 빼고 고르는 칸만 남긴다 */
function phone(P, goal, add, none) {
  const stems = P.stems, lens = P.pick, idle = !!lens && lens.k === 'idle';
  const BN = bandsOf(P), cnt = `<div class="cnt" role="group" aria-label="단계마다 몇 건인지">${BN.map(([k, name]) => { const c = P.R.filter((r) => !r.c.dec && band(r.c) === k).length; return `<button type="button" class="b-${k}" ${pick(P, 'band', k)}><b${c ? '' : ' class="zero"'}>${c}</b>${name}</button>`; }).join('')}</div>`;
  const jump = `<div class="jp">${lensSel(P)}${P.work.length + P.idle.length > 5 ? jumpSel(P) : ''}</div>`, d = '';   // 미룬 것과 안 하기로 한 것은 맨 위 소식 줄에 있다(직원 칸 아래에 혼자 남은 줄이 되지 않게)
  const rows = stems.map((o, i) => { const od = stems.length > 3 ? `<i class="od">${i + 1}/${stems.length}</i>` : '';
    if (o.kind === 'chk') return `<div class="pc">${head(P, o, od)}<div class="pk">${o.rows.map((x) => `<div class="nw">${lost(P, x)}</div>`).join('')}</div></div>`;
    if (idle) return `<div class="pc">${head(P, o, od)}<div class="pk">${lone(P, o)}</div></div>`;
    const a = o.v.slice().sort((x, y) => bi(x.c) - bi(y.c) || x.i - y.i), open = P.wide[o.n] && a.length > CAPP, show = P.wide[o.n] ? a : a.slice(0, CAPP), more = a.length - show.length; let pb = -1;
    const g = upto(a) < 0 || !risen(o) ? -1 : upto(a) === upto(show) ? upto(show) : show.length, gc = (j) => (j < g ? ' gr' : j === g ? ' ge' : '');   // 좋아진 결과까지의 줄기는 초록
    return `<div class="pc">${head(P, o, od)}<div class="pk${g >= 0 ? ' gr' : ''}">${show.map((r, j) => { const b = bi(r.c), cap = b === pb ? '' : `<span class="bk b-${BN[b][0]}${j <= g ? ' gr' : ''}">${BN[b][1]}</span>`; pb = b; return `${cap}<div class="nw${gc(j)}">${node(P, r, o.own)}</div>`; }).join('')}${more || open ? fold(o, more, open, gc(show.length)) : ''}</div></div>`; }).join('');
  return `<section class="tp" aria-label="업무 나무">${lens ? '' : `${cnt}${P.lanes ? `<div class="pps l3">${folks(P, pick)}</div>` : P.who.length || d ? `<div class="pps">${who(P)}${d}</div>` : ''}`}${jump}${goal}${none}<div class="pl">${rows}${lens || !add ? '' : `<div class="pc add${P.sv ? ' pr' : ''}">${add}</div>`}</div>${legend(P)}</section>`;
}

/* ── 할 일이 없는 광고주: 이름은 빠짐없이, 작게. 최근 7일 매출이 앞 7일보다 10만 원 넘게 늘고 준 것으로 묶는다. 모아 보는 동안에는 그리지 않는다 ── */
export function rest(P) {
  if (P.pick) return '';
  const all = P.C.filter((o) => o.kind !== 'co' && o.kind !== 'all' && o.kind !== 'out'), a = P.idle, sv = P.sv;   // 직원이 보는 화면: 담당 브랜드만 세고("담당 N곳"), 새 광고주 넣기는 없다
  const has = (o) => o.kind === 'data' && !o.cut;
  /* 담당 브랜드가 아직 없는 직원: "할 일이 없는 광고주 0곳"이 아니라 담당이 아직 없다는 것과 누가 정하는지를 말한다 */
  if (sv && !all.length) return '<section class="bd" aria-label="담당 브랜드"><header><h2>담당 브랜드 <b>0곳</b></h2></header><div class="tbs"><p class="dimp">아직 담당 브랜드가 없어요. 담당 브랜드는 설정에서 대표님이 정해요.</p></div></section>';
  const G = [['dn', '줄어든 곳', (o) => has(o) && o.d <= -1e5, (x, y) => x.d - y.d], ['eq', '비슷한 곳', (o) => has(o) && Math.abs(o.d) < 1e5, (x, y) => y.a - x.a], ['up', '늘어난 곳', (o) => has(o) && o.d >= 1e5, (x, y) => y.d - x.d],
    ['new', '새로 맡은 곳', (o) => o.kind === 'new', () => 0], ['none', '매출 자료가 없는 곳', (o) => o.kind === 'none' || (o.kind === 'data' && !!o.cut), (x, y) => (y.cut || 0) - (x.cut || 0) || ko(x.n, y.n)]];
  const tip = (o) => (o.kind === 'data' ? (o.cut ? `<small>최근 ${o.cut}일 없음</small>` : `<small>${o.off ? '광고 꺼짐 · ' : ''}${dwon(o.d)}</small>`) : o.kind === 'new' ? `<small>${o.starts ? `${md(o.starts)} 시작` : '새로 맡음'}</small>` : o.last ? `<small>${esc(o.last)} 마지막</small>` : o.seen ? `<small>${md(o.seen)} 보고</small>` : '');
  return `<section class="bd" aria-label="할 일이 없는 광고주"><header><h2>할 일이 없는 광고주 <b>${a.length}곳</b></h2><span>${sv ? '담당' : '전체'} ${all.length}곳${a.some((o) => o.kind === 'data') ? ' · 숫자는 7일 매출이 앞 7일보다 늘고 준 금액' : ''}</span>${sv ? '' : '<button type="button" class="bt" data-go="move">새 광고주 넣기</button>'}</header>
  <div class="tbs">${G.map(([k, name, f, s]) => { const g = a.filter(f).sort(s); return g.length ? `<div class="grp g-${k}"><span class="gt">${name} <b>${g.length}</b></span>${g.map((o) => `<button type="button" class="tb" data-b="${esc(o.n)}"><b>${esc(o.n)}</b>${tip(o)}</button>`).join('')}</div>` : ''; }).join('') || '<p class="dimp">모든 광고주에 할 일이 있어요.</p>'}</div></section>`;
}
