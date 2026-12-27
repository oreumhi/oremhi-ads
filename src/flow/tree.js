// ============================================
// 승인하기 화면의 그림. 글자(HTML)만 만들고 누르기는 board.js가 받는다
//   hero 맨 위 세 가지(어제 매출, 가장 급한 한 가지, 정하실 것)와 그 아래 작은 소식 줄 · tree 나무 · rest 할 일이 없는 광고주
//   나무: 매출 키우기 → 광고주(한 번씩) → 정하실 것 → 진행 중 → 지켜보는 중 → 결과
//         세로 줄이 광고주, 가로 띠가 단계다. 왼쪽 위 광고주일수록 먼저 볼 곳이다(급한 것, 갓 나빠진 결과, 나머지 정하실 것, 갓 좋아진 결과 차례)
//         할 일이 있는 광고주는 모두 나무에 선다. 한 줄에 다 못 서면 아래 줄로 이어지고, 왼쪽 줄기가 뿌리에서 줄마다 가지를 낸다(한 그루)
//         할 일마다 무엇을(굵게), 왜(한 문장, 흐리게), 지금 어떤지(색)가 같은 자리에 있다
//         "전체"(모든 광고주에게 해당하는 일)는 맨 앞 줄기, 시트에 적었는데 광고주 이름을 못 찾은 줄은 "광고주 이름 확인" 줄기
//   선과 높이는 CSS가 그린다(board.css). 여기서는 한 줄에 몇 곳을 세울지와 폭만 정한다. 화면의 크기를 재지 않는다
// ============================================
import { esc, md, mdw, wk, gap, won, dwon, way, gainOf, first, BANDS, band } from './model.js';

export const SRC = { boss: ['지시', '시키신 일'], staff: ['직원', '직원 제안'], client: ['광고주', '광고주 요청'], move: ['', '새 광고주'], claude: ['', 'Claude 제안'] };
const CAP = 6, CAPP = 8;                                                   // 한 칸에 먼저 보이는 할 일 수(휴대폰은 광고주마다). 한 광고주에 너무 많을 때만 접는다
const SHEET = '<svg class="sg" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 1.5h9v9h-9zM1.5 4.6h9M1.5 7.7h9M4.6 1.5v9"/></svg>';   // 구글 시트에서 온 일
const part = (n) => { const s = won(n), i = s.search(/만? ?원$/); return `${s.slice(0, i)}<small>${s.slice(i)}</small>`; };   // 숫자는 크게, 단위는 작게
const bi = (c) => BANDS.findIndex((b) => b[0] === band(c));
const ko = (a, b) => a.localeCompare(b, 'ko');

/* 골라 보기에 맞는 할 일인지 */
const hit = (p, r) => !p || (p.k === 'who' ? r.c.who === p.v : p.k === 'src' ? r.c.src === p.v : p.k === 'from' ? r.c.from === p.v : band(r.c) === p.v);
const pressed = (P, k, v) => !!(P.pick && P.pick.k === k && P.pick.v === v);

/* 할 일의 둘째 줄: 왜 하는지 한 문장. 끝낸 일은 확인해 보니 어땠는지, 값을 바꾸라고 시키신 일은 지금 값과 바꿀 값 */
export function why(c) {
  const x = c.raw, a = x.apply;
  if (c.wait) return '지금 값과 바꿀 값을 올려 승인받을게요';
  if (c.up && band(c) === 'ask') return a && a.rows && a.rows.length ? `${a.rows[0].name} ${a.rows[0].from} → ${a.rows[0].to}${a.rows.length > 1 ? ` 외 ${a.rows.length - 1}개` : ''}` : first(x.change) || c.y;
  return c.y;
}
/* 할 일의 셋째 줄: 걸린 돈이나 날짜, 누가. 조각마다 따로 줄이 바뀐다 */
export function sub(r, own) {
  const { c, u } = r, x = c.raw, g = gainOf(x), v = c.stage === 'end' ? c.out : c.mid, money = g && (v === '좋아짐' || v === '나빠짐') ? `하루 ${dwon(g.d)}` : v && v !== '아직 모름' ? v : '';
  if (c.dec) return [c.dec === '보류' ? '나중에 다시' : '안 하기로 함', c.dec === '보류' && x.hold_until ? md(x.hold_until) : ''];
  if (c.stage === 'stop') return [`멈춤${x.status_reason ? `: ${x.status_reason}` : ''}`];
  if (c.stage === 'noone') return ['담당 없음'];
  if (c.stage === 'ask') return [u ? u.t : c.due ? `${md(c.due)}까지` : '', x.apply ? '바로 적용' : x.worker && c.who !== own ? c.who : ''];
  if (c.wait) return ['값 확인 중', 'Claude', u ? u.t : ''];
  if (c.stage === 'work') return x.apply ? [u ? u.t : '광고를 바꾸는 중'] : [c.who, u ? u.t : c.due ? `${md(c.due)}까지` : ''];
  if (c.stage === 'watch') return [money, c.next ? `${md(c.next)} 확인` : ''];
  return [c.out === '되돌림' ? '원래대로 되돌림' : money || '끝남'];
}
function node(P, r, own) {
  const { c, a, u } = r, g = gainOf(c.raw), s = sub(r, own).filter(Boolean), y = why(c), k = c.stage === 'stop' ? 'stop' : c.stage === 'noone' ? 'noone' : a.k, mark = SRC[c.src][0], sheet = P.glyph && c.from === 'sheet', v = c.stage === 'end' ? c.out : c.mid;
  const fr = a.lv >= 2 && !c.dec && !!c.news && gap(P.today, c.news) <= 1, now = P.born.includes(c.id);   // 어제오늘 나온 결과, 방금 들어온 일
  const cl = [`n-${k}`, mark || sheet || now ? 'mk1' : '', c.wait ? 'wt' : '', u && a.lv === 0 ? `big${u.red ? ' red' : ''}` : '', u && a.lv === 1 && u.red ? 'late' : '', c.bad ? 'bad' : '', g && a.lv > 1 && (v === '좋아짐' || v === '나빠짐') ? way(g.d) : '',
    hit(P.pick, r) ? '' : 'dim', P.open === c.id ? 'on' : '', P.top === c.id ? 'nx' : '', P.flash.includes(c.id) ? 'fl' : ''].filter(Boolean).join(' ');
  return `<button type="button" class="nd ${cl}" data-open="${c.id}"${c.up ? ` data-from="${c.up.id}"` : ''} data-band="${band(c)}" title="${esc(`${c.ez}\n${c.w}`)}" aria-label="${esc(`${r.n ? `급한 것 ${r.n}번, ` : fr ? '새 결과, ' : ''}${c.brand}, ${c.t}, ${BANDS[bi(c)][1]}${s.length ? `, ${s.join(', ')}` : ''}${sheet ? ', 시트에서 온 일' : ''}`)}">${r.n ? `<i class="no2">${r.n}</i>` : fr ? '<i class="nw1">새</i>' : ''}${now ? '<i class="jn">방금</i>' : ''}${mark || sheet ? `<i class="og o-${c.src}">${mark}${sheet ? SHEET : ''}</i>` : ''}<b>${esc(c.t)}</b>${y ? `<span class="y">${esc(y)}</span>` : ''}${s.length ? `<small>${s.map((x) => `<span>${esc(x)}</span>`).join('')}</small>` : ''}</button>`;
}
/* 시트에 적으셨는데 광고주 이름을 못 찾은 줄. 고치는 곳은 시트라서, 누르면 시트가 새 탭에서 열린다 */
const lost = (P, x) => `<button type="button" class="nd n-chk mk1"${P.sheet.ok ? ' data-sheet="1"' : ' disabled'} title="${esc(x.note || '')}" aria-label="${esc(`광고주 이름 확인, ${x.text}, 시트에서 고치기`)}"><i class="og o-claude">${SHEET}</i><b>${esc(x.text)}</b><span class="y">${esc(`적으신 이름 '${x.brand}'${x.note ? ` · ${first(x.note)}` : ''}`)}</span>${P.sheet.ok ? '<small><span>시트에서 고치기 ↗</span></small>' : ''}</button>`;
/* 광고주 한 곳: 이름, 최근 7일 매출이 앞 7일보다 늘고 준 금액, 담당 */
const delta = (o) => (o.kind === 'data' ? (o.cut ? `<small class="na">최근 ${o.cut}일 자료 없음</small>` : `<small class="${way(o.d)}">${dwon(o.d)}</small>`) : o.kind === 'new' ? `<small class="nw0">${o.starts ? `${md(o.starts)} 시작` : '새로 맡음'}</small>` : o.kind === 'co' ? '<small>회사 일</small>' : o.kind === 'all' ? '<small>모든 광고주</small>' : '<small class="na">매출 자료 없음</small>');
const head = (P, o, x = '') => (o.kind === 'chk' ? `<button type="button" class="hd k-chk"${P.sheet.ok ? ' data-sheet="1"' : ' disabled'}><b>광고주 이름 확인</b><span><small>시트에서 고치면 들어와요</small></span>${x}</button>`
  : `<button type="button" class="hd k-${o.kind}${P.pick && !o.r.some((r) => hit(P.pick, r)) ? ' dim' : ''}" data-b="${esc(o.n)}"><b>${esc(o.n)}</b><span>${delta(o)}${o.kind === 'data' ? `<em>${o.own ? `담당 ${esc(o.own)}` : '담당 없음'}</em>` : ''}</span>${x}</button>`);
const who = (P) => P.who.map((p) => `<button type="button" class="pp${p.late ? ' late' : ''}" aria-pressed="${pressed(P, 'who', p.n)}" data-pick="who:${esc(p.n)}"><span>${esc(p.n)}</span><b>${p.cnt}건</b>${p.late ? `<em>늦음 ${p.late}</em>` : ''}</button>`).join('');
const fold = (o, more, open) => `<div class="nw"><button type="button" class="mo" data-wide="${esc(o.n)}">${open ? '접기' : `＋ ${more}건 더`}</button></div>`;
const offBtn = (P) => (P.offN ? `<button type="button" class="lnk" data-off="1">${P.off ? '미룬 것 숨기기' : `미룬 것 ${P.offN}건 보기`}</button>` : '');

/* ── 맨 위 세 가지 ── */
/* 그 아래 작은 줄: 한 사람에게 밀린 일, 새로 나온 좋은 결과, 방금 들어온 일. 오른쪽 끝에 시트를 여는 단추(끊겼으면 그 말도). 아무것도 없으면 줄도 없다 */
function news(P) {
  const a = [], late = P.who.filter((p) => p.n !== 'Claude' && (p.late || p.cnt >= 5)), p = late[0], nw = P.R.filter((r) => P.born.includes(r.c.id));
  const up = P.R.filter((r) => !r.c.dec && !!r.c.news && gap(P.today, r.c.news) <= 1 && (r.c.stage === 'end' ? r.c.out : r.c.mid) === '좋아짐').map((r) => ({ r, g: gainOf(r.c.raw) })).sort((x, y) => (y.g ? y.g.d : 0) - (x.g ? x.g.d : 0));
  if (p) a.push(`<button type="button" class="nz${p.late ? ' no' : ''}" aria-pressed="${pressed(P, 'who', p.n)}" data-pick="who:${esc(p.n)}"><i>${p.late ? '늦은 일' : '쌓인 일'}</i><b>${esc(p.n)}</b> 님 ${p.late ? `${p.late}건${p.cnt > p.late ? ` · 맡은 일 ${p.cnt}건` : ''}` : `맡은 일 ${p.cnt}건`}${late.length > 1 ? ` 외 ${late.length - 1}명` : ''}</button>`);
  if (up.length) a.push(`<button type="button" class="nz ok" data-open="${up[0].r.c.id}"><i>좋아진 결과</i><b>${esc(up[0].r.c.brand)}</b> ${up[0].g ? `하루 ${dwon(up[0].g.d)}` : esc(up[0].r.c.t)}${up.length > 1 ? ` 외 ${up.length - 1}건` : ''}</button>`);
  if (nw.length) a.push(`<button type="button" class="nz fr" data-see="${nw[0].c.id}"><i>방금 들어옴</i><b>${esc(nw[0].c.brand)}</b> ${esc(nw[0].c.t)}${nw.length > 1 ? ` 외 ${nw.length - 1}건` : ''}</button>`);
  const sh = P.sheet ? `${P.sheet.late ? `<span class="nz warn"><i>시트 연결 끊김</i>${P.sheet.seenAt ? `${P.sheet.seenAt} 뒤로 소식이 없어요` : '소식이 없어요'}</span>` : ''}${P.sheet.ok ? '<button type="button" class="sh" data-sheet="1" title="작업 지시 시트를 새 탭에서 열어요">작업 지시 시트 ↗</button>' : ''}` : '';
  return a.length || sh ? `<p class="h4">${a.join('')}${sh ? `<span class="shw">${sh}</span>` : ''}</p>` : '';
}
export function hero(P) {
  const { T, Q } = P, r = Q[P.qi], n = P.R.filter((x) => !x.c.dec && band(x.c) === 'ask').length;
  let one, two;
  if (!T) one = '<span class="k">어제 매출</span><b class="v q">모름</b><p class="s">매출 자료를 읽지 못했어요</p>';
  else {
    const old = T.old > 0, m = Math.max(...T.bars, 1), roas = T.cost ? Math.round((T.y / T.cost) * 100).toLocaleString('ko-KR') : null;
    one = `<span class="k"><i class="sw y"></i>${old ? '마지막 자료' : '어제 매출'} <i>${mdw(T.day)}</i></span><div class="row"><b class="v">${part(T.y)}</b><span class="sp" role="img" aria-label="최근 14일 하루 매출. 밝은 막대가 ${mdw(T.day)}, 테두리 막대가 그 전주 같은 요일">${T.bars.map((x, i) => `<i class="${i === 13 ? 'y' : i === 6 ? 'w' : ''}" style="height:${Math.max(6, (x / m) * 100).toFixed(0)}%"></i>`).join('')}</span></div>`
      + (T.diff == null ? '' : `<p class="d ${way(T.diff)}"><i class="sw w"></i>${old ? '그 전주' : '지난주'} ${wk(T.day)}요일보다 <b>${dwon(T.diff)}</b></p>`)
      + `<p class="s">광고비 ${won(T.cost)}${roas ? ` · ROAS ${roas}%` : ''}</p>`
      + (old ? '<p class="s warn">어제 자료가 아직 안 들어왔어요</p>' : T.miss ? `<p class="s warn">${T.n}곳 중 ${T.miss}곳은 어제 자료가 없어요</p>` : '');
  }
  if (r) {
    const { c } = r, g = gainOf(c.raw), k = r.n ? '지금 가장 급한 것' : c.bad ? '결과가 나빠졌어요' : r.u ? '늦어지는 일' : '정하실 것';
    const txt = c.bad && g ? `하루 매출이 ${won(g.b.sales)}에서 ${won(g.a.sales)}이 됐어요 (${g.days}일 평균).` : c.w;
    two = `<div class="kr"><span class="k${(r.u && r.u.red) || c.bad ? ' hot' : ''}">${P.qi ? `그다음 <i>${P.qi + 1}번째</i>` : k}</span>${Q.length > 1 ? `<button type="button" class="lnk" data-next="1">${P.qi === Q.length - 1 ? '처음 것으로 ›' : '다음 것 보기 ›'}</button>` : ''}</div><div class="row"><button type="button" class="t" data-open="${c.id}"><span class="h"><i class="br">${esc(c.brand)}</i>${r.u ? `<i class="tg${r.u.red ? ' no' : ''}">${esc(r.u.t)}</i>` : c.bad && g ? `<i class="tg no">하루 ${dwon(g.d)}</i>` : ''}${SRC[c.src][0] ? `<i class="mk m-${c.src}">${SRC[c.src][1]}${P.glyph && c.from === 'sheet' ? SHEET : ''}</i>` : ''}</span><strong>${esc(c.ez)}</strong>${txt ? `<span class="w">${esc(txt)}</span>` : ''}</button><div class="ac">${P.qact}</div></div>`;
  } else {
    const D = P.C.filter((o) => o.kind === 'data' && !o.cut), dn = D.filter((o) => o.d <= -1e5).sort((a, b) => a.d - b.d)[0], up = D.filter((o) => o.d >= 1e5).sort((a, b) => b.d - a.d)[0], nx = P.R.filter((x) => x.c.stage === 'watch' && x.c.next).sort((a, b) => a.c.next.localeCompare(b.c.next))[0];
    const doing = dn ? dn.r.filter((x) => !x.c.dec && ['work', 'stop', 'noone'].includes(x.c.stage)).length : 0;
    two = `<span class="k">지금 정하실 것이 없어요</span><div class="calm">${dn ? `<p><b class="dn">가장 많이 준 곳</b><button type="button" class="lk" data-b="${esc(dn.n)}">${esc(dn.n)}</button>, 최근 7일 매출 ${dwon(dn.d)} · ${doing ? `진행 중인 일 ${doing}건` : '하고 있는 일이 없어요'}</p>` : ''}${up ? `<p><b class="up">잘되고 있는 곳</b>${esc(up.n)}, 최근 7일 매출 ${dwon(up.d)}</p>` : ''}${nx ? `<p><b>다음 확인</b>${mdw(nx.c.next)} ${esc(nx.c.brand)}, ${esc(nx.c.t)}</p>` : ''}${!dn && !up && !nx ? '<p>새로 올라오면 가장 급한 것부터 여기에 보여요.</p>' : ''}</div>`;
  }
  return `<section class="hero" aria-label="오늘 먼저 볼 것"><div class="h1">${one}</div><div class="h2"${r ? ` data-id="${r.c.id}"` : ''}>${two}</div><div class="h3"><span class="k">정하실 것</span><button type="button" class="v${n ? '' : ' zero'}" aria-pressed="${pressed(P, 'band', 'ask')}" data-pick="band:ask" aria-label="정하실 것 ${n}건, 그림에서 보기">${n}<small>건</small></button><button type="button" class="bt" data-go="boss">일 시키기</button></div>${news(P)}</section>`;
}

/* 띠 왼쪽. 첫 줄은 이름, 건수(나무 전체), 한 줄 요약. 아래 줄은 이름만: 스크롤해 내려가도 어느 띠인지 보인다 */
function label(P, k, name, a, full) {
  if (!full) return `<span class="bl mini b-${k}">${name}</span>`;
  const n = a.filter((r) => !r.c.dec).length; let s = '';
  if (k === 'ask') { const h = a.filter((r) => r.u && !r.c.dec).length; s = (h ? `<span class="no">급한 것 ${h}건</span>` : '') + offBtn(P); }
  else if (k === 'work') s = who(P);
  else if (k === 'watch') { const d = a.map((r) => r.c.next).filter(Boolean).sort()[0]; s = d ? `<span>다음 확인 ${mdw(d)}</span>` : ''; }
  else { const nw = a.filter((r) => r.c.news && gap(P.today, r.c.news) <= 1).length, up = a.filter((r) => r.c.out === '좋아짐').length, dn = a.filter((r) => r.c.out === '나빠짐' || r.c.out === '되돌림').length; s = nw ? `<span class="ok">새 결과 ${nw}건</span>` : [up ? `<span class="ok">좋아짐 ${up}</span>` : '', dn ? `<span class="no">나빠짐 ${dn}</span>` : ''].join(''); }
  return `<div class="bl b-${k}"><h3>${name} <b>${n}</b></h3>${s}</div>`;
}
/* 누가 올린 일인지: 표시의 뜻이면서 골라 보기 단추 */
function legend(P, L) {
  const sh = P.glyph ? L.filter((r) => r.c.from === 'sheet').length : 0;
  return `<div class="lgd" role="group" aria-label="골라 보기"><span>누가 올린 일인지</span>${['boss', 'staff', 'client', 'claude'].map((k) => { const n = L.filter((r) => r.c.src === k).length; return n ? `<button type="button" aria-pressed="${pressed(P, 'src', k)}" data-pick="src:${k}">${SRC[k][0] ? `<i class="og o-${k}">${SRC[k][0]}</i>` : ''}${SRC[k][1]} <b>${n}</b>${SRC[k][0] ? '' : '<small>표시 없음</small>'}</button>` : ''; }).join('')}${sh ? `<button type="button" aria-pressed="${pressed(P, 'from', 'sheet')}" data-pick="from:sheet"><i class="og o-claude">${SHEET}</i>시트에서 온 일 <b>${sh}</b></button>` : ''}${P.pick ? '<button type="button" class="lnk" data-pick="">모두 보기</button>' : ''}</div>`;
}

/* ── 나무 ── */
export function tree(P) {
  const vis = (r) => P.off || !r.c.dec, L = P.R.filter(vis), fresh = (r) => !!r.c.news && gap(P.today, r.c.news) <= 1;
  /* 왼쪽 위부터: 대표님이 정할 급한 것 → 어제오늘 나빠진 결과 → 나머지 정하실 것 → 어제오늘 좋아진 결과 → 그 밖은 급한 차례(늦은 일부터) */
  const good = (r) => (r.c.stage === 'end' ? r.c.out : r.c.mid) === '좋아짐';
  const key = (r) => (r.n ? 0 : fresh(r) && r.c.bad ? 1e3 : !r.c.dec && band(r.c) === 'ask' ? 2e3 : fresh(r) && good(r) ? 3e3 : 4e3) + r.i, top = (o) => Math.min(...o.r.filter(vis).map(key));
  /* 다만 화면을 연 뒤에는 자리를 바꾸지 않는다: 승인한 일이 제 줄에서 아래로만 내려가야 눈으로 따라갈 수 있다. 새로 생긴 곳은 맨 뒤에 선다 */
  const at = (o) => { const i = P.order.indexOf(o.n); return o.kind === 'all' ? -1 : i < 0 ? 1e6 + top(o) : i; }, work = P.C.filter((o) => o.r.some(vis)).sort((a, b) => at(a) - at(b)), idle = P.C.filter((o) => o.kind !== 'co' && o.kind !== 'all' && !o.r.some(vis));
  P.order.splice(0, P.order.length, ...work.map((o) => o.n));
  const stems = work.slice(); if (P.sheet && P.sheet.check.length) stems.splice(stems[0] && stems[0].kind === 'all' ? 1 : 0, 0, { n: '광고주 이름 확인', kind: 'chk', own: '', r: [], rows: P.sheet.check });
  const goal = `<div class="gl"><p><b>매출 키우기</b><small>정한 ROAS 지키면서</small></p>${P.T ? `<small class="m">최근 7일 ${won(P.T.r7)} · 앞 7일보다 <em class="${way(P.T.r7 - P.T.p7)}">${dwon(P.T.r7 - P.T.p7)}</em></small>` : ''}</div>`;
  const by = (k) => L.filter((r) => band(r.c) === k), add = '<button type="button" class="nd gh" data-go="boss"><b><i>＋</i> 일 시키기</b><small>바로 진행 중으로</small></button>';
  if (P.W <= 820) return phone(P, stems, idle, goal, by, add, L, vis);
  /* 한 줄에 세우는 곳 수: 한 곳이 230px보다 좁아지면 "왜" 한 줄이 잘게 끊긴다. 남는 곳은 아래 줄로 */
  const lane = 26, gut = P.W >= 1080 ? 150 : 124, side = P.W >= 1500 ? 100 : 92, room = P.W - lane - gut - side, per = Math.max(2, Math.floor(room / 230));
  const rows = []; for (let i = 0; i < stems.length; i += per) rows.push(stems.slice(i, i + per)); if (!rows.length) rows.push([]);
  const many = rows.length > 1, n = many ? per : rows[0].length || 2, cw = Math.min(300, room / n), tw = Math.round(lane + gut + cw * n + side), rw = Math.round(Math.min(400, Math.max(290, cw * n * 0.42)));
  /* 뿌리에서 첫 줄 광고주로 퍼지는 선. 가로는 줄 수에 맞춘 눈금(한 줄 = 100)이라 폭이 달라져도 줄 가운데에 닿는다 */
  const real = rows[0].length, fan = Array.from({ length: real }, (_, i) => { const f = real > 1 ? (i / (real - 1) - 0.5) * (rw / cw) * 72 : 0; return `<path d="M${(n * 50 + f).toFixed(1)} 0L${i * 100 + 50} 30"/>`; }).join('');
  /* 아래 줄의 가지: 왼쪽 줄기에서 나와 그 줄 광고주마다 내려간다. 눈금은 px(줄기에서 잰 거리) */
  const x0 = lane - 12, bar = (k, end) => `M${end ? 12 : 0} 9H${(x0 + gut + cw * (k - 0.5)).toFixed(1)}${Array.from({ length: k }, (_, i) => `M${(x0 + gut + cw * (i + 0.5)).toFixed(1)} 9V30`).join('')}`;
  /* 몇 번째 곳을 보는 중이고 아래에 몇 곳이 남았는지 */
  const tag = (ri) => { const a = ri * per + 1, b = Math.min(stems.length, a + per - 1), left = stems.length - b; return `<span class="rg">${ri ? '' : `${P.W >= 1080 ? '할 일이 있는 ' : ''}${stems.length}곳 중 `}${a === b ? a : `${a}~${b}`}번째${left ? ` · 아래에 ${left}곳 더` : ' · 마지막 줄'}</span>`; };
  const HINT = { ask: '모두 정하셨어요. 새로 올라오면 여기에 보여요', work: '승인하시면 여기로 내려와요. 누가 하고 있는지 보여요', watch: '끝낸 일은 여기서 며칠 동안 효과를 지켜봐요', end: '매출이 얼마나 달라졌는지 여기에 나와요' };
  /* 한 줄: 광고주 머리와 네 띠. 그 줄에 할 일이 없는 띠는 낮게 접는다 */
  const grid = (cols, ri) => {
    const full = !ri, deep = cols.map((o) => (o.kind === 'chk' ? 0 : Math.max(...o.r.filter(vis).map((r) => bi(r.c))))); let h = '';
    cols.forEach((o, i) => { h += `<div class="hw rl" style="grid-row:1;grid-column:${i + 2}">${head(P, o)}</div>`; });
    BANDS.forEach(([k, name], b) => {
      const thin = !(full && k === 'work') && !cols.some((o) => (o.kind === 'chk' ? !b : o.r.some((r) => vis(r) && band(r.c) === k)));
      h += `<div class="bn b-${k}${thin ? ' thin' : ''}" style="grid-row:${b + 2};grid-column:1 / -1"></div><div class="blw${thin ? ' thin' : ''}" style="grid-row:${b + 2};grid-column:1">${label(P, k, name, by(k), full)}</div>`;
      if (full && !by(k).length && !deep.some((d) => d >= b)) h += `<div class="hint" style="grid-row:${b + 2};grid-column:2 / ${n + 2}">${HINT[k]}</div>`;   // 나무 어디에도 없는 단계: 무엇이 올 자리인지
      cols.forEach((o, ci) => {
        const last = deep[ci]; if (b > last) return;
        const a = o.kind === 'chk' ? [] : o.r.filter((r) => vis(r) && band(r.c) === k), open = P.wide[o.n] && a.length > CAP, show = P.wide[o.n] ? a : a.slice(0, CAP), more = a.length - show.length;
        const nodes = o.kind === 'chk' ? o.rows.map((x) => `<div class="nw">${lost(P, x)}</div>`).join('') : show.map((r) => `<div class="nw">${node(P, r, o.own)}</div>`).join('');
        h += `<div class="ce${b === last ? ' last' : ''}" style="grid-row:${b + 2};grid-column:${ci + 2}">${nodes}${more || open ? fold(o, more, open) : ''}${b < last ? '<i class="fill"></i>' : ''}</div>`;
      });
    });
    if (full) h += `<i class="dv" style="grid-row:1 / 3;grid-column:-2"></i><div class="ce add" style="grid-row:3;grid-column:-2">${add}</div>`;
    return `<div class="mx" style="grid-template-columns:${gut}px repeat(${n},minmax(0,1fr)) ${side}px">${h}</div>`;
  };
  const body = rows.map((cols, ri) => `<div class="rw${ri < rows.length - 1 ? ' go' : ri ? ' fin' : ''}">${ri ? `<div class="bh"><svg class="bar" viewBox="0 0 ${(x0 + gut + cw * n).toFixed(1)} 30" preserveAspectRatio="none" aria-hidden="true"><path d="${bar(cols.length, ri === rows.length - 1)}"/></svg>${tag(ri)}</div>` : `<svg class="fan" viewBox="0 0 ${n * 100} 30" preserveAspectRatio="none" aria-hidden="true">${fan}</svg>`}${grid(cols, ri)}</div>`).join('');
  const note = [stems.some((o) => o.kind === 'data') ? '광고주 아래 숫자는 최근 7일 매출이 앞 7일보다 늘고 준 금액' : '', idle.length ? `할 일이 없는 광고주 ${idle.length}곳은 아래에 있어요 ↓` : ''].filter(Boolean).join(' · ');
  return `<section class="tr${side < 100 ? ' nar' : ''}" style="--lane:${lane}px;--gut:${gut}px;--side:${side}px;--rw:${rw}px;width:${tw}px" aria-label="업무 나무"><div class="rt">${many ? `<i class="ar"></i>${tag(0)}` : ''}${goal}<i class="dl"></i></div>${body}<div class="ft">${legend(P, L)}${note ? `<span class="dn2">${note}</span>` : ''}</div></section>`;
}
/* 휴대폰: 같은 나무를 세로로. 줄기 하나에 광고주가 달리고, 광고주마다 할 일이 단계 차례로 달린다. 이름으로 바로 가는 칸이 맨 위에 있다 */
function phone(P, stems, idle, goal, by, add, L, vis) {
  const cnt = `<div class="cnt" role="group" aria-label="단계마다 몇 건인지">${BANDS.map(([k, name]) => `<button type="button" class="b-${k}" aria-pressed="${pressed(P, 'band', k)}" data-pick="band:${k}"><b>${by(k).filter((r) => !r.c.dec).length}</b>${name}</button>`).join('')}</div>`;
  const busy = stems.filter((o) => o.kind !== 'chk'), opt = (n) => `<option value="${esc(n)}">${esc(n)}</option>`;
  const jump = busy.length + idle.length > 5 ? `<label class="jp"><span>광고주로 바로 가기</span><select data-jump="1"><option value="">이름 고르기</option><optgroup label="할 일이 있는 곳 ${busy.length}">${busy.map((o) => opt(o.n)).join('')}</optgroup>${idle.length ? `<optgroup label="할 일이 없는 곳 ${idle.length}">${idle.map((o) => o.n).sort(ko).map(opt).join('')}</optgroup>` : ''}</select></label>` : '';
  const rows = stems.map((o, i) => { const od = stems.length > 3 ? `<i class="od">${i + 1}/${stems.length}</i>` : '';
    if (o.kind === 'chk') return `<div class="pc">${head(P, o, od)}<div class="pk">${o.rows.map((x) => `<div class="nw">${lost(P, x)}</div>`).join('')}</div></div>`;
    const a = o.r.filter(vis).sort((x, y) => bi(x.c) - bi(y.c) || x.i - y.i), open = P.wide[o.n] && a.length > CAPP, show = P.wide[o.n] ? a : a.slice(0, CAPP), more = a.length - show.length; let pb = -1;
    return `<div class="pc">${head(P, o, od)}<div class="pk">${show.map((r) => { const b = bi(r.c), cap = b === pb ? '' : `<span class="bk b-${BANDS[b][0]}">${BANDS[b][1]}</span>`; pb = b; return `${cap}<div class="nw">${node(P, r, o.own)}</div>`; }).join('')}${more || open ? fold(o, more, open) : ''}</div></div>`; }).join('');
  return `<section class="tp" aria-label="업무 나무">${cnt}${P.who.length ? `<div class="pps">${who(P)}</div>` : ''}${offBtn(P)}${jump}${goal}${stems.some((o) => o.kind === 'data') ? '<p class="lg1">광고주 옆 숫자는 최근 7일 매출이 앞 7일보다 늘고 준 금액이에요</p>' : ''}<div class="pl">${rows}<div class="pc add">${add}</div></div>${legend(P, L)}</section>`;
}

/* ── 할 일이 없는 광고주: 이름은 빠짐없이, 작게. 최근 7일 매출이 앞 7일보다 10만 원 넘게 늘고 준 것으로 묶는다 ── */
export function rest(P) {
  const vis = (r) => P.off || !r.c.dec, all = P.C.filter((o) => o.kind !== 'co' && o.kind !== 'all'), a = all.filter((o) => !o.r.some(vis));
  const has = (o) => o.kind === 'data' && !o.cut;
  const G = [['dn', '줄어든 곳', (o) => has(o) && o.d <= -1e5, (x, y) => x.d - y.d], ['eq', '비슷한 곳', (o) => has(o) && Math.abs(o.d) < 1e5, (x, y) => y.a - x.a], ['up', '늘어난 곳', (o) => has(o) && o.d >= 1e5, (x, y) => y.d - x.d],
    ['new', '새로 맡은 곳', (o) => o.kind === 'new', () => 0], ['none', '매출 자료가 없는 곳', (o) => o.kind === 'none' || (o.kind === 'data' && !!o.cut), (x, y) => (y.cut || 0) - (x.cut || 0) || ko(x.n, y.n)]];
  const tip = (o) => (o.kind === 'data' ? (o.cut ? `<small>최근 ${o.cut}일 없음</small>` : `<small>${dwon(o.d)}</small>`) : o.kind === 'new' ? `<small>${o.starts ? `${md(o.starts)} 시작` : '새로 맡음'}</small>` : o.last ? `<small>${esc(o.last)} 마지막</small>` : o.seen ? `<small>${md(o.seen)} 보고</small>` : '');
  return `<section class="bd" aria-label="할 일이 없는 광고주"><header><h2>할 일이 없는 광고주 <b>${a.length}곳</b></h2><span>전체 ${all.length}곳${a.some((o) => o.kind === 'data') ? ' · 숫자는 최근 7일 매출이 앞 7일보다 늘고 준 금액' : ''}</span><button type="button" class="bt" data-go="move">새 광고주 넣기</button></header>
  <div class="tbs">${G.map(([k, name, f, s]) => { const g = a.filter(f).sort(s); return g.length ? `<div class="grp g-${k}"><span class="gt">${name} <b>${g.length}</b></span>${g.map((o) => `<button type="button" class="tb" data-b="${esc(o.n)}"><b>${esc(o.n)}</b>${tip(o)}</button>`).join('')}</div>` : ''; }).join('') || '<p class="dimp">모든 광고주에 할 일이 있어요.</p>'}</div></section>`;
}
