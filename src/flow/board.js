// ============================================
// 승인하기 화면. 첫 화면은 세 칸: 정하실 것, 진행 중, 결과. 그 아래 전체 광고주를 색깔로만
//   전략 그림, 근거와 확인할 날, 등록하기는 눌렀을 때만 나온다. 쉬운 말로 쓸 것
//   api: list() 할 일 전부, call(이름, 값) 서버 함수, status(번호, 상태, 메모) 직원 표시, wall() 관제 화면 자료
//   누가 무엇을 할 수 있는지는 서버가 정한다. 여기서 버튼을 감추는 것은 편의일 뿐이다.
//   광고 값은 입찰가 카드를 대표가 승인할 때만 바뀐다. 그때도 서버가 보신 표와 지금 값을 다시 맞춰 본다.
// ============================================
import { buildWall } from '../wall/scenes.js';
import { tree, at, rank, esc } from './tree.js';

const WK = '일월화수목금토', MK = { day: '매일', week: '며칠 뒤', month: '한 달' };
const dt = (s) => new Date(`${s}T00:00:00`), mdw = (s) => { const d = dt(s); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const hm = (s) => { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const STAY = ['품절이에요', '광고주 답을 기다려요', '방법을 모르겠어요', '권한이 없어요'], NOT = '하지 않기로 하심', LATER = '나중에 다시';
const GR = [['red', '급함'], ['amb', '살펴볼 곳'], ['new', '새로 맡음'], ['ok', '이상 없음'], ['none', '자료 없음']], SRC = { boss: '시키신 일', staff: '직원 제안', client: '광고주 요청', move: '새 광고주' };

const firstLine = (t) => { const x = String(t || '').split(/(?<=[요다]\.)\s|\n/)[0]; return x.length > 70 ? `${x.slice(0, 68)}…` : x; };
/* DB 카드 한 장 → 그림에 쓰는 모양 */
export function adapt(c, today) {
  const v = c.view || {}, open = c.checks.filter((k) => k.status === '대기'), last = c.checks.filter((k) => k.verdict).slice(-1)[0], direct = ['boss', 'client'].includes(c.source);
  let stage = 'ask', dec = '', dect = '', out = '';
  if (c.rejected_at) dec = '반려';
  else if (c.reverted_at && c.closed_at) { stage = 'end'; out = '되돌림'; }
  else if (c.closed_at) { stage = 'end'; out = last ? last.verdict : ''; }
  else if (c.approval === '보류' && !(c.hold_until && c.hold_until <= today)) { dec = '보류'; dect = c.hold_until ? mdw(c.hold_until) : c.hold_reason || ''; }
  else if (c.approval !== '승인') stage = 'ask';
  else if (c.status === '완료') { stage = open.length ? 'watch' : 'end'; }
  else if (c.status === '보류') stage = 'stop';
  else if (!c.worker) stage = 'noone';
  else stage = 'work';
  return { id: c.id, raw: c, brand: c.brand, s: direct ? '' : `${c.brand}|${c.strategy || ''}`, t: v.short || c.title, full: c.title, ez: (v.easy && v.easy.t) || c.title, w: (v.easy && v.easy.w) || v.one || firstLine(c.why), k: c.kind || '', who: c.worker || '담당 없음', hold: c.worker || '담당 없음', stage, dec, dect, out, due: c.due || '', by: c.source === 'boss' || c.source === 'staff' || c.source === 'client' ? c.source : '',
    lose: v.lose || 0, lt: v.lt || v.one || '', look: !!v.look, chk: open.filter((k) => k.on).map((k) => ({ n: k.days <= 1 ? 'day' : k.days < 25 ? 'week' : 'month', d: k.on, t: k.what })) };
}
export function strategies(cards, S) {
  const m = new Map(); cards.forEach((c) => { if (c.s && !m.has(c.s)) { const n = c.raw.strategy || '', o = S.find((x) => x.brand === c.brand && x.name === n); m.set(c.s, { id: c.s, brand: c.brand, name: n || '할 일', why: o ? o.why : '' }); } }); return [...m.values()];
}

export function startBoard(host, api, opt = {}) {
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  let D = null, W = [], err = '', tab = 'main', col = 'ask', pic = false, all = {}, fold = '', sel = 0, bsel = '', toast = null, busy = 0, msg = '', ask = '', no = 0, pk = 0, at0 = 0, edit = null, rv = null, gone = false, poll = 0, reg = 'boss', f = {}, wait = null;
  host.classList.add('fb');
  const today = () => iso(new Date()), now = () => `${today()}T12:00`;
  const typing = () => { const a = document.activeElement; return a && host.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };

  async function load(quiet) {
    try { D = await api.list(); err = ''; } catch (e) { err = e; }
    if (!gone && (!quiet || !(typing() || sel || bsel || no || pk))) render();
  }
  async function loadWall() { try { const p = await api.wall(); W = p && p.data ? buildWall(p).brands : []; } catch { W = []; } }

  /* ── 자료 ── */
  const cards = () => D.cards.map((c) => adapt(c, today()));
  function brands(F, R) {
    const extra = D.brands || [], mk = (n, o) => { const r = R.filter((x) => x.c.brand === n); return { n, r, ...o }; }, a = [];
    W.forEach((b) => { const r = R.filter((x) => x.c.brand === b.name), u = r.some((x) => x.u), act = r.some((x) => x.a.lv < 3), x = extra.find((e) => e.brand === b.name);
      const g = b.st === 'none' ? 'none' : u || b.st === 'red' ? 'red' : act || b.st === 'amb' ? 'amb' : 'ok';
      a.push({ n: b.name, r, own: b.own || '', g, short: b.st === 'none' ? (x && x.seen_on ? `보고 ${mdw(x.seen_on)}` : b.l === '없음' ? '들어온 적 없음' : `${b.l} 마지막`) : u && b.st !== 'red' ? `급한 할 일 ${r.filter((z) => z.u).length}건` : b.short, say: b.s && b.s.say ? b.s.say : '', act: b.s && !b.s.auto && b.s.act ? b.s.act.d : '' }); });
    extra.forEach((e) => { if (!a.some((b) => b.n === e.brand)) a.push(mk(e.brand, { own: '', g: e.state === '자료 없음' ? 'none' : 'new', short: e.state === '자료 없음' ? (e.seen_on ? `보고 ${mdw(e.seen_on)}` : '자료 없음') : e.starts_on ? `${mdw(e.starts_on)} 시작` : '새로 맡음', say: e.state === '자료 없음' ? '광고 자료가 아직 연결되지 않았어요.' : '새로 맡은 곳이에요.' })); });
    [...new Set(R.map((x) => x.c.brand))].forEach((n) => { if (n !== '공통' && !a.some((b) => b.n === n)) { const r = R.filter((x) => x.c.brand === n), u = r.some((x) => x.u); a.push({ n, r, own: '', g: u ? 'red' : r.some((x) => x.a.lv < 3) ? 'amb' : 'ok', short: `할 일 ${r.length}건`, say: '' }); } });
    return a;
  }

  /* ── 누르면 열리는 칸 ── */
  const rows = (a) => `<div class="ap">${a.rows.map((r) => `<div><small>${esc(r.name)}, ${esc(r.item)}</small><b><i>${esc(r.from)}</i> → <em>${esc(r.to)}</em></b><small>${esc(r.scope)}${r.why ? `. ${esc(r.why)}` : ''}</small>${r.status !== 'waiting' && r.note ? `<span class="x">${esc(r.note)}</span>` : ''}</div>`).join('')}</div>`;
  const bars = (v) => (v.g && v.g.length > 2 ? `<div><div class="bk2">${esc(v.gname || '')}</div><div class="bars" role="img" aria-label="${esc(v.gname || '')}">${v.g.map((x) => `<i style="height:${Math.max(3, (x / Math.max(...v.g, 0.001)) * 100).toFixed(0)}%"></i>`).join('')}</div></div>` : '');
  const more = (c, can) => { const v = c.view || {}, x = [['왜', v.why || c.why], ['할 일', c.change], ['어디서', v.where], ['되돌리는 때', c.back]].filter((y) => y[1] && y[1] !== '해당 없음');
    return `<details><summary>자세히 보기</summary><div class="more">${v.big ? `<div class="wh"><div class="big">${esc(v.big)}</div><small>${esc(v.bigk || '')}</small></div>` : ''}${bars(v)}${x.map(([k, t]) => `<p><b>${k}</b>${esc(t)}</p>`).join('')}${checks(c, can)}${(v.more || []).map((y) => `<p><b>${esc(y[0])}</b>${y[1] ? `${esc(y[1])}\n` : ''}${y[2] ? `${esc(y[2])} → ` : ''}${esc(y[3] || '')}</p>`).join('')}${c.log.length ? `<p><b>기록</b>${c.log.slice(-6).map((l) => `${hm(l.at)} ${esc(l.who)}, ${esc(l.what === '등록' || l.what === l.new ? l.what : [l.what, l.new].filter(Boolean).join(' '))}${l.memo ? `: ${esc(l.memo)}` : ''}`).join('\n')}</p>` : ''}${c.asof ? `<p class="bk2">숫자는 ${mdw(c.asof)}까지의 자료예요.</p>` : ''}</div></details>`; };
  const kn = (d) => (d <= 1 ? 'day' : d < 25 ? 'week' : 'month');
  function checks(c, can) {
    const k = c.checks; if (!k.length) return can && c.kind !== '확인' && c.kind !== '지시' ? `<div class="ck"><h4>끝난 뒤 언제 확인할까요</h4>${can ? '<button type="button" class="lnk" data-ck="1">3일, 7일, 한 달로 정하기</button>' : ''}</div>` : '';
    return `<div class="ck"><h4>끝난 뒤 확인하는 날 ${can ? `<button type="button" class="lnk" data-ed="1">${edit ? '그대로 둘게요' : '고치기'}</button>` : ''}</h4>${k.map((x, i) => `<div class="cr"><i class="m ${kn(x.days)}"></i><b>${x.on ? mdw(x.on) : x.days <= 1 ? '다음 날' : `${x.days}일 뒤`}</b>${edit ? `<textarea rows="2" aria-label="${x.days}일 뒤 기준" data-i="${i}">${esc(edit[i])}</textarea>` : `<span>${esc(x.what)}: ${esc(x.rule)}${x.verdict ? `<br><b style="width:auto">${esc(x.verdict)}</b> ${esc(x.result || '')}` : ''}</span>`}</div>`).join('')}</div>`;
  }
  const chips = (a, k) => a.map((x) => `<button type="button" class="chip" data-${k}="${esc(x)}">${esc(x)}</button>`).join('');
  const mark = (x) => (x.source && SRC[x.source] ? `<span class="mk m-${x.source}">${SRC[x.source]}</span>` : '');
  const nim = (w) => (w === 'Claude' ? 'Claude가' : `${esc(w)} 님이`);
  const when = (r) => { const { c, u } = r, d = today(); return u && c.lose && !r.a.lv ? [`하루 ${c.lose}만 원 비는 중`, 1] : !c.due ? ['', 0] : c.due < d ? [`${mdw(c.due)}까지였어요`, 1] : c.due === d ? ['오늘까지', 1] : [`${mdw(c.due)}까지`, 0]; };
  /* 누르면 누가 무엇을 하는지 한 줄 */
  const after = (c) => { const x = c.raw; return x.apply ? '승인하시면 네이버 광고에 바로 바뀌어요' : !x.worker ? '맡을 사람을 정해 주세요' : c.stage === 'noone' ? '맡을 사람을 정해 주세요' : `승인하시면 ${nim(x.worker)} 해요`; };
  const staff = (k, t) => `<div class="own" aria-label="맡을 사람">${(D.people || []).map((p) => `<button type="button" data-${k}="${esc(p.id)}">${esc(p.name)}</button>`).join('')}${t}</div>`;
  /* 승인과 안 함. 카드와 자세히 칸이 같은 버튼을 쓴다 */
  function acts(c) {
    const x = c.raw, i = c.id, ap = x.apply, back = '<button type="button" class="lnk" data-x="1">취소</button>';
    if (busy === i) return '<p class="dimp" role="status">저장하는 중이에요</p>';
    const er = msg && at0 === i ? `<p class="bad" role="alert">${esc(msg)}</p>` : '';
    if (c.stage === 'noone') return `${er}${staff('as', '')}`;
    if (pk === i) return `${er}<p class="q">누가 할까요?</p>${staff('ow', back)}`;
    if (no === i) return `${er}<div class="btns two"><button type="button" class="bt" data-later="1">나중에 다시 <small>3일 뒤</small></button><button type="button" class="bt" data-never="1">하지 않기</button>${back}</div>`;
    return `${er}${ap && !ap.ok ? '<p class="bad">그새 광고 값이 바뀌었어요. 지금 값으로 새로 올릴게요.</p>' : ''}<div class="btns"><button type="button" class="bt ok" data-ok="1" ${ap && !ap.ok ? 'disabled' : ''}>승인</button><button type="button" class="bt" data-no="1">안 함</button></div>`;
  }
  const state = (c) => { const x = c.raw, ap = x.apply; return c.dec === '반려' ? '하지 않기로 하셨어요' : c.dec ? `나중에 다시${x.hold_until ? `: ${mdw(x.hold_until)}에 올라와요` : ''}` : c.stage === 'stop' ? `멈췄어요: ${x.status_reason || ''}` : c.stage === 'noone' ? '아직 맡은 사람이 없어요' : c.stage === 'work' ? (ap ? (ap.stuck ? '승인하신 지 5분이 넘었는데 아직 안 바뀌었어요' : '네이버 광고를 바꾸는 중이에요') : x.status === '진행중' ? '하는 중' : '시작 전') : x.result || '끝났어요'; };
  function panel(r) {
    const { c } = r, x = c.raw, adm = D.admin, can = adm && c.stage === 'ask' && !c.dec, ap = x.apply, [wt, late] = when(r);
    let foot = '';
    if (rv) foot = `<h4 style="margin:0">바꾸기 전 값으로 되돌려요</h4>${rows(rv)}<footer><button type="button" class="bt ok" data-rv2="1">이대로 되돌리기</button><button type="button" class="bt" data-rvx="1">그만두기</button></footer>`;
    else if (can || (adm && c.stage === 'noone')) foot = `<p class="af">${after(c)}</p>${acts(c)}`;
    else if (adm && (c.dec || (c.stage === 'work' && !ap && x.status === '대기'))) foot = `<footer><button type="button" class="bt" data-undo="1">${c.dec ? '다시 정하기' : '승인 취소하기'}</button></footer>`;
    else if (adm && ap && ap.stuck) foot = '<footer><button type="button" class="bt ok" data-resume="1">이어서 바꾸기</button></footer>';
    else if (adm && x.applied_at && !x.reverted_at) foot = '<footer><button type="button" class="bt" data-rv="1">원래 값으로 되돌리기</button></footer>';
    return `<div class="dimb" data-close="1"></div><div class="pn" role="dialog" aria-label="${esc(c.ez)}" data-id="${c.id}"><header><span class="br">${esc(c.brand)}</span>${mark(x)}${wt && r.a.lv < 2 ? `<span class="${late ? 'no' : ''}">${wt}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>
    <h3 tabindex="-1">${esc(c.ez)}</h3>${x.asked_text && c.by ? `<p class="qt">"${esc(x.asked_text)}"</p>` : ''}${c.w ? `<p class="wy">${esc(c.w)}</p>` : ''}${ap ? rows(ap) + (can && ap.ok && ap.live_at ? `<p class="dimp">${hm(ap.live_at)}에 읽은 값이에요. 누르시면 한 번 더 확인하고, 다르면 바꾸지 않아요.</p>` : '') : ''}
    ${can ? '' : `<p class="${c.stage === 'stop' || c.stage === 'noone' || (ap && ap.stuck) ? 'bad' : 'good'}">${x.worker && !['ask', 'noone'].includes(c.stage) && !ap ? `${esc(c.who)}${c.who === 'Claude' ? '' : ' 님'}: ` : ''}${esc(state(c))}</p>${gain(x)}`}${more(x, can)}${msg && !(can || c.stage === 'noone') ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}${busy && !(can || c.stage === 'noone') ? '<p class="dimp" role="status">저장하는 중이에요</p>' : foot}</div>`;
  }
  function bpanel(b) {
    return `<div class="dimb" data-close="1"></div><div class="pn" role="dialog" aria-label="${esc(b.n)}"><header><span class="br g-${b.g}">${GR.find((g) => g[0] === b.g)[1]}</span>${b.own ? `<span>담당 ${esc(b.own)}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header><h3 tabindex="-1">${esc(b.n)}</h3><p class="wy">${b.say || esc(b.short)}</p>${b.act ? `<p class="to">${b.act}</p>` : ''}${b.r.map((r) => `<button type="button" class="ln" data-open="${r.c.id}"><b>${esc(r.c.ez)}</b><small>${esc(r.c.stage === 'ask' && !r.c.dec ? '정하실 것' : r.a.b)}</small></button>`).join('')}${!b.r.length && b.g === 'red' ? '<p class="dimp">급한데 아직 할 일이 없어요. 이유를 찾아 올릴게요.</p>' : ''}<footer>${b.r.length ? `<button type="button" class="bt" data-pic="${esc(b.n)}">그림으로 보기</button>` : ''}<button type="button" class="bt" data-go="boss" data-bn="${esc(b.n)}">일 시키기</button></footer></div>`;
  }

  /* ── 화면 ── */
  const won = (n) => (Math.abs(n) >= 1e4 ? `${Math.round(n / 1e4).toLocaleString('ko-KR')}만 원` : `${Math.round(n).toLocaleString('ko-KR')}원`);
  /* 얼마나 좋아졌는지: 확인할 때 저장한 숫자(하루 평균)만 쓴다. 없으면 아무 말도 하지 않는다 */
  function gain(x) {
    const k = x.checks.filter((y) => y.verdict && y.numbers && y.numbers.days > 0 && y.numbers.after && y.numbers.before).slice(-1)[0]; if (!k) return '';
    const a = k.numbers.after, b = k.numbers.before, up = a.sales >= b.sales;
    return `<div class="gn ${up ? 'up' : 'dn'}"><b>하루 매출 ${won(b.sales)} → ${won(a.sales)}</b>${a.roas != null && b.roas != null ? `<small>로아스 ${b.roas.toLocaleString('ko-KR')}% → ${a.roas.toLocaleString('ko-KR')}%, ${k.numbers.days}일 평균</small>` : ''}</div>`;
  }
  const MAX = 5;
  function askCard(r) {
    const { c } = r, x = c.raw, [wt, late] = when(r), ap = x.apply;
    return `<article class="cd${r.u && r.u.red ? ' red' : ''}" data-id="${c.id}"><button type="button" class="tx" data-open="${c.id}"><span class="hd"><i class="br">${esc(c.brand)}</i>${mark(x)}${wt ? `<i class="wt${late ? ' no' : ''}">${wt}</i>` : ''}</span><b>${esc(c.ez)}</b>${ap ? ap.rows.slice(0, 2).map((y) => `<span class="ch">${esc(y.name)} <u>${esc(y.from)} → ${esc(y.to)}</u></span>`).join('') + (ap.rows.length > 2 ? `<span class="ch">그 밖에 ${ap.rows.length - 2}건</span>` : '') : ''}<span class="w">${esc(c.w)}</span><span class="af">${after(c)}</span></button><div class="ac">${acts(c)}</div></article>`;
  }
  const line = (r, t, k = '') => `<button type="button" class="ln ${k}" data-open="${r.c.id}"><b><i>${esc(r.c.brand)}</i> ${esc(r.c.ez)}</b>${t}</button>`;
  function doing(P) {
    const m = new Map(); P.forEach((r) => { const k = r.c.raw.worker || '담당 없음'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    return [...m].map(([k, a]) => { const l = a.filter((r) => r.c.due && r.c.due < today()).length; return `<h3>${esc(k)}${k === 'Claude' ? '' : ' 님'} <small>${a.length}건${l ? `, <em>${l}건 늦음</em>` : ''}</small></h3>${a.map((r) => { const s = r.c.stage === 'stop' || (r.c.raw.apply && r.c.raw.apply.stuck), [wt, late] = when(r); return line(r, `<small class="${s ? 'no' : ''}">${esc(state(r.c))}${!s && wt ? `, <em class="${late ? '' : 'q'}">${wt}</em>` : ''}</small>`, s ? 'st' : ''); }).join('')}`; }).join('');
  }
  function result(r) {
    const { c } = r, x = c.raw, n = x.checks.filter((k) => k.status === '대기' && k.on).sort((a, b) => a.on.localeCompare(b.on))[0], v = x.checks.filter((k) => k.verdict).slice(-1)[0], o = c.out && c.out !== '아직 모름' ? c.out : v && v.verdict !== '아직 모름' ? v.verdict : '';
    return line(r, `${o ? `<span class="vd v-${o === '좋아짐' ? 'up' : o === '나빠짐' || o === '되돌림' ? 'dn' : 'eq'}">${o === '되돌림' ? '원래대로 되돌림' : o}</span>` : ''}${gain(x)}<small>${esc(v && v.result ? v.result : x.result || '끝났어요')}</small>${c.stage === 'watch' && n ? `<small class="nx2">${mdw(n.on)}에 ${v ? '한 번 더 ' : ''}결과를 확인해요</small>` : ''}`);
  }
  function main() {
    const C = cards(), S = strategies(C, D.strategies || []), W0 = host.clientWidth || 340, ph = W0 <= 820, R = rank(C, now()), B = brands(C, R);
    host.classList.toggle('ph', ph);
    if (pic) {
      if (fold && !R.some((r) => (fold === '바로' ? !r.c.s : r.c.brand === fold && r.c.s))) fold = '';
      return [R, B, `<div class="hb"><button type="button" class="bt" data-pic="">‹ 돌아가기</button><span class="dimp">왼쪽 위일수록 급해요. 누르면 자세히 나와요.</span></div>${tree({ now: now(), W: W0, H: Math.max(360, window.innerHeight - 200), R, strats: S, open: sel, next: 0, fold, add: true })}`];
    }
    const Q = R.filter((r) => (r.c.stage === 'ask' && !r.c.dec) || r.c.stage === 'noone'), P = R.filter((r) => ['work', 'stop'].includes(r.c.stage) && !r.c.dec), E = R.filter((r) => ['watch', 'end'].includes(r.c.stage)).sort((a, b) => (b.c.stage === 'end') - (a.c.stage === 'end') || String(b.c.raw.closed_at || b.c.raw.status_at).localeCompare(String(a.c.raw.closed_at || a.c.raw.status_at))), O = R.filter((r) => r.c.dec);
    const cut2 = (k, a, f, n = MAX) => a.slice(0, all[k] ? 99 : n).map(f).join('') + (a.length > n && !all[k] ? `<button type="button" class="mo" data-all="${k}">나머지 ${a.length - n}건 더 보기</button>` : '');
    const T = [['ask', '정하실 것', Q.length], ['do', '진행 중', P.length], ['end', '결과', E.length]], cl = (k, h) => `<section class="cl c-${k}" ${ph && col !== k ? 'hidden' : ''}>${ph ? '' : `<h2>${T.find((t) => t[0] === k)[1]} <b>${T.find((t) => t[0] === k)[2]}</b></h2>`}${h}</section>`;
    const gn = (g) => B.filter((b) => b.g === g);
    return [R, B, `${ph ? `<div class="tabs3" role="group" aria-label="골라 보기">${T.map(([k, t, n]) => `<button type="button" aria-pressed="${col === k}" data-col="${k}"><b>${n}</b>${t}</button>`).join('')}</div>` : ''}<div class="g3">${cl('ask', (Q.length ? cut2('ask', Q, askCard) : '<p class="em">모두 정하셨어요. 새로 올라오면 여기에 보여요.</p>') + (O.length ? `<button type="button" class="mo q" data-all="off">나중으로 미뤘거나 안 하기로 한 것 ${O.length}건</button>${all.off ? O.map((r) => line(r, `<small>${esc(state(r.c))}</small>`)).join('') : ''}` : ''))}
    ${cl('do', P.length ? doing(P) : '<p class="em">승인하신 일이 여기로 와요. 누가 하고 있는지 보여요.</p>')}${cl('end', E.length ? cut2('end', E, result, 6) : '<p class="em">끝난 일이 여기로 와요. 매출이 얼마나 달라졌는지 보여요.</p>')}</div>
    <section class="bd"><h2>전체 광고주 <b>${B.length}</b></h2><p class="lgd">${GR.filter(([g]) => gn(g).length).map(([g, t]) => `<span class="g-${g}"><i></i>${t} ${gn(g).length}</span>`).join('')}</p><div class="tbs">${GR.flatMap(([g]) => gn(g)).map((b) => `<button type="button" class="tb g-${b.g}" data-b="${esc(b.n)}"><i></i>${esc(b.n)}</button>`).join('')}</div>
    <div class="hb"><button type="button" class="bt" data-go="move">새 광고주 넣기</button><button type="button" class="bt" data-pic="all">그림으로 보기</button></div></section>`];
  }
  /* 직원: 승인된 내 일과 내가 올린 것 */
  function mine() {
    const C = cards(), R = rank(C, now()), a = R.filter((r) => r.c.raw.owner_id === D.me && !['end'].includes(r.c.stage)), up = R.filter((r) => r.c.raw.owner_id !== D.me);
    return `<div class="my">${a.map((r) => { const { c } = r, x = c.raw, v = x.view || {}, on = sel === c.id, fin = x.status === '완료'; return `<article data-id="${c.id}"><header><span class="br">${esc(c.brand)}</span>${c.due ? `<span class="${r.u && r.u.red ? 'no' : ''}">${mdw(c.due)}까지${c.due < today() && !fin ? ', 지남' : ''}</span>` : ''}<span>${esc(fin ? '끝냄, 효과 보는 중' : x.status === '대기' ? '시작 전' : x.status)}</span></header><h3>${esc(c.full)}</h3>${v.one ? `<p class="wy">${esc(v.one)}</p>` : ''}<p class="to">${esc(v.to || x.change)}</p>${x.status_reason && x.status === '보류' ? `<p class="bad">${esc(x.status_reason)}</p>` : ''}${more(x)}
      ${on && ask === '완료' ? `<textarea class="ip" rows="2" data-m="1" maxlength="500" aria-label="결과" placeholder="무엇을 얼마로 바꿨는지, 몇 시에 했는지">${esc(f.memo || '')}</textarea>` : ''}${on && ask === '보류' ? `<div class="why2">${chips(STAY, 'stay')}</div>` : ''}${on && msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}
      ${fin ? '' : `<footer>${on && ask ? `${ask === '완료' ? '<button type="button" class="bt ok" data-st="완료">완료로 저장</button>' : ''}<button type="button" class="bt" data-askx="1">그만두기</button>` : `${x.status !== '진행중' ? '<button type="button" class="bt ok" data-st="진행중">시작</button>' : '<button type="button" class="bt ok" data-sa="완료">완료</button>'}${x.status !== '보류' ? '<button type="button" class="bt" data-sa="보류">보류</button>' : ''}`}</footer>`}</article>`; }).join('') || '<p class="nm2">지금 맡은 일이 없어요.</p>'}</div>
    ${up.length ? `<h2 style="margin-top:26px">내가 올린 것</h2>${up.map((r) => `<div class="tkr"><span class="tw"><small>${esc(r.c.brand)}</small><b>${esc(r.c.t)}</b></span><span>${esc(r.a.b)}${r.c.raw.hold_reason ? `: ${esc(r.c.raw.hold_reason)}` : ''}</span></div>`).join('')}` : ''}`;
  }
  /* 등록 */
  function form() {
    const kinds = D.admin ? ['boss', 'client', 'staff', 'move'] : ['client', 'staff']; if (!kinds.includes(reg)) reg = kinds[0];
    const N = { boss: '시키실 일', client: '광고주 요청', staff: '직원 제안', move: '새 광고주' }, bs = [...new Set([...W.map((b) => b.name), ...(D.brands || []).map((b) => b.brand), ...D.cards.map((c) => c.brand)])].filter((b) => b !== '공통').sort((a, b) => a.localeCompare(b, 'ko')), ok = reg === 'move' ? f.name : f.text && (f.brand || reg === 'boss');
    const pick = (k, a) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${(f[k] || '') === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
    return `${D.admin ? '<div class="hb"><button type="button" class="bt" data-tab="main">‹ 돌아가기</button></div>' : ''}<div class="seg wrap rgs">${kinds.map((k) => `<button type="button" aria-pressed="${reg === k}" data-rg="${k}">${N[k]}</button>`).join('')}</div><div class="regi form">${reg === 'move' ? `<div class="fl2"><b>광고주 이름</b><input class="ip" data-r="name" maxlength="40" value="${esc(f.name || '')}" placeholder="스토어 이름"></div><div class="fl2"><b>시작하는 날</b><input class="ip" type="date" data-r="starts" value="${esc(f.starts || today())}"></div>` : `<div class="fl2"><b>브랜드</b><select data-r="brand"><option value="">${reg === 'boss' ? '공통' : '고르기'}</option>${bs.map((b) => `<option ${f.brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div><div class="fl2"><b>${reg === 'staff' ? '무엇을, 왜' : reg === 'client' ? '요청받은 내용' : '무엇을'}</b><textarea rows="3" data-r="text" maxlength="1000" placeholder="첫 줄이 할 일의 이름이 돼요">${esc(f.text || '')}</textarea></div><div class="fl2"><b>언제까지</b>${pick('due', [[plus(0), '오늘'], [plus(1), '내일'], [plus(3), mdw(plus(3))], [plus(7), mdw(plus(7))], ['', '정하지 않음']])}</div>`}
    ${D.admin ? `<div class="fl2"><b>누가</b>${pick('owner', [...(D.people || []).map((p) => [p.id, p.name]), ['', '나중에 정하기']])}</div>` : ''}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="fl2"><button type="button" class="bt ok" data-add="1" ${ok && !busy ? '' : 'disabled'}>등록</button> <span class="dimp">${{ boss: '바로 담당에게 가요', client: '정하실 것으로 올라가요', staff: '정하실 것으로 올라가요', move: '첫 할 일 4건이 생겨요. 비밀번호는 넣지 마세요' }[reg]}</span></div></div>`;
  }
  function render() {
    if (gone) return;
    if (!D) { host.innerHTML = err ? `<div class="regi"><b>${err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</b><p class="dimp">${esc(err.message)}</p><button type="button" class="bt" data-re="1">다시 열기</button></div>` : '<p class="dimp">할 일을 불러오는 중이에요</p>'; return; }
    const y = window.scrollY, pt = $('.pn') ? $('.pn').scrollTop : 0, dt0 = $('.pn details') && $('.pn details').open; let R = [], B = [], h;
    if (tab === 'reg') { host.classList.toggle('ph', host.clientWidth <= 820); h = form(); } else if (D.admin) [R, B, h] = main(); else { host.classList.toggle('ph', host.clientWidth <= 820); h = mine(); }
    const top = D.admin ? (tab === 'main' ? `<div class="top"><h1>오늘 할 일</h1><em>${hm(D.at)}에 읽음</em><button type="button" class="bt" data-go="boss">일 시키기</button></div>` : '') : `<div class="top"><button type="button" aria-pressed="${tab === 'main'}" data-tab="main">내 할 일</button><button type="button" aria-pressed="${tab === 'reg'}" data-tab="reg">등록하기</button><em>${hm(D.at)}에 읽음</em></div>`;
    host.innerHTML = `${top}${D.on ? '' : '<p class="pre">미리보기예요. 버튼은 정식으로 열리면 눌러져요.</p>'}${err ? `<p class="bad">새 내용을 읽지 못했어요. ${esc(err.message)}</p>` : ''}${h}${toast ? `<div class="ts" role="status"><span>${esc(toast.t)}</span>${toast.ids ? `<button type="button" class="lnk" data-undos="${toast.ids.join()}">되돌리기</button>` : ''}<button type="button" class="lnk" data-tx="1" aria-label="알림 닫기">✕</button></div>` : ''}`;
    if (D.admin && tab === 'main') {
      const r = sel && R.find((x) => x.c.id === sel), b = bsel && B.find((x) => x.n === bsel), box = document.createElement('div');
      if (r) box.innerHTML = panel(r); else if (b) box.innerHTML = bpanel(b);
      if (r || b) { host.append(box); const p = $('.pn'), d = $('.pn details'); if (d && dt0) d.open = true; if (p) p.scrollTop = pt; }
    }
    if (window.scrollY !== y) window.scrollTo(0, y);
  }

  /* ── 누르기 ── */
  const clear = () => { ask = ''; msg = ''; edit = null; no = 0; pk = 0; at0 = 0; rv = null; };
  const shut = () => { const i = sel, n = bsel; sel = 0; bsel = ''; clear(); render(); const b = i ? $(`[data-open="${i}"]`) : $$('.tb').find((x) => x.dataset.b === n); if (b) b.focus({ preventScroll: true }); };
  async function run(fn, done, i = sel || 1) {
    if (busy) return; busy = i; at0 = i; msg = ''; toast = null; render();
    try { const r = await fn(); busy = 0; if (done) await done(r); } catch (e) { busy = 0; await load(true); msg = e.message; render(); }
  }
  async function done(t, ids) { sel = 0; clear(); toast = { t, ids }; await load(); }
  /* 광고에 보낸 뒤에는 결과가 카드에 적힐 때까지 3초마다 다시 읽는다 */
  function follow(id, until, t) {
    toast = { t }; clearTimeout(wait); let n = 0;
    const go = async () => { if (gone) return; await load(true); const c = D && D.cards.find((x) => x.id === id); if (c && until(c)) { toast = { t: `${c.brand}: ${c.result && c.status !== '보류' ? c.result : c.status_reason || c.result || '끝났어요'}` }; return render(); } if (++n < 20) { wait = setTimeout(go, opt.wait || 3000); } else { toast = { t: '아직 결과가 안 왔어요. 진행 중에서 확인해 주세요' }; render(); } render(); };
    wait = setTimeout(go, opt.wait || 3000);
  }
  const find = (i = sel) => D.cards.find((c) => c.id === i);
  function approve(i, own) {
    const c = find(i), ck = edit && sel === i ? c.checks.map((k, j) => ({ days: k.days, what: k.what, rule: edit[j].trim() || k.rule })) : null, sent = '네이버에 보냈어요. 결과를 기다리는 중이에요';
    if (!c.apply && !c.worker && !own) { pk = i; no = 0; msg = ''; return render(); }
    return run(() => api.call('flow_approve', { p_id: i, p_print: c.apply ? c.apply.print : null, p_checks: ck, p_owner: own || null }), async (r) => { if (r.apply) { await done(sent); follow(i, (x) => x.status !== '진행중', sent); render(); } else await done(`승인했어요. ${nim(r.worker)} 해요`, [i]); }, i);
  }
  async function click(e) {
    const o = e.target.closest('[data-open],[data-close],button'); if (!o || !host.contains(o)) return; const d = o.dataset;
    if (e.target.classList.contains('dimb') || d.close) return shut();
    if (d.re) return load();
    if (d.tab) { tab = d.tab; sel = 0; bsel = ''; clear(); toast = null; return render(); }
    if (d.go) { tab = 'reg'; reg = d.go; f = d.bn ? { brand: d.bn } : {}; toast = null; clear(); sel = 0; bsel = ''; render(); return window.scrollTo(0, 0); }
    if (d.open) { const i = +d.open; if (sel === i) return shut(); sel = i; bsel = ''; clear(); toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }
    if (d.tx) { toast = null; return render(); }
    if (d.col) { col = d.col; no = pk = 0; msg = ''; return render(); }
    if (d.all) { all[d.all] = !all[d.all]; return render(); }
    if ('pic' in d) { pic = !!d.pic; fold = d.pic === 'all' ? '' : d.pic; sel = 0; bsel = ''; clear(); render(); return window.scrollTo(0, 0); }
    if (d.b) { bsel = d.b; sel = 0; clear(); render(); return $('.pn h3').focus({ preventScroll: true }); }
    if ('fold' in d) { fold = d.fold; bsel = ''; toast = null; render(); return window.scrollTo(0, 0); }
    if (d.askx) { ask = ''; msg = ''; return render(); }
    if (d.ed) { edit = edit ? null : find().checks.map((k) => k.rule); return render(); }
    if (d.rg) { reg = d.rg; msg = ''; return render(); }
    if (d.f) { f[d.f] = d.v; return render(); }
    if (d.rvx) { rv = null; return render(); }
    if (d.ck) { const c = find(); c.checks = [[3, '3일치 매출과 광고비'], [7, '7일치 매출과 광고비'], [30, '한 달 매출']].map(([days, what]) => ({ days, what, rule: '바꾸기 전보다 나아졌는지, 목표 로아스를 지키는지' })); edit = c.checks.map((k) => k.rule); return render(); }
    const cid = +((o.closest('[data-id]') || {}).dataset || {}).id || sel;
    if (d.ok) return approve(cid);
    if (d.ow) return approve(cid, d.ow);
    if (d.no) { no = cid; pk = 0; msg = ''; return render(); }
    if (d.x) { no = pk = 0; msg = ''; return render(); }
    if (d.later) return run(() => api.call('flow_hold', { p_id: cid, p_reason: LATER, p_until: plus(3) }), () => done(`${mdw(plus(3))}에 다시 올릴게요`, [cid]), cid);
    if (d.never) return run(() => api.call('flow_reject', { p_id: cid, p_reason: NOT }), () => done('하지 않기로 했어요', [cid]), cid);
    if (d.undo) { const i = sel; return run(() => api.call('flow_undo', { p_id: i }), () => done('정하실 것으로 돌렸어요')); }
    if (d.undos) return run(async () => { for (const i of d.undos.split(',')) await api.call('flow_undo', { p_id: +i }); }, () => done('되돌렸어요'));
    if (d.as) return run(() => api.call('flow_assign', { p_id: cid, p_owner: d.as }), (r) => done(`${r.worker} 님에게 맡겼어요`), cid);
    if (d.resume) { const i = sel; return run(() => api.call('flow_resume', {}), async (t) => { await done(t); follow(i, (x) => x.status !== '진행중', t); }); }
    if (d.rv) return run(() => api.call('flow_revert_view', { p_id: sel }), (r) => { rv = r; render(); });
    if (d.rv2) { const i = sel, p = rv.print; return run(() => api.call('flow_revert', { p_id: i, p_print: p }), async () => { await done('되돌리는 중이에요'); follow(i, (x) => x.reverted_at, '되돌리는 중이에요'); render(); }); }
    if (d.sa) { sel = +o.closest('article').dataset.id; ask = d.sa; msg = ''; f.memo = ''; return render(); }
    if (d.st || d.stay) { const i = +o.closest('article').dataset.id, s = d.stay ? '보류' : d.st, m = d.stay || (s === '완료' ? (f.memo || '').trim() : null); sel = i; if (s === '완료' && !m) { msg = '바꾼 값과 시각을 적어 주세요'; return render(); } return run(() => api.status(i, s, m), () => done(s === '완료' ? '저장했어요. 잘 됐는지는 정한 날에 다시 봐요' : '저장했어요')); }
    if (d.add) { const p = reg === 'move' ? { source: 'move', brand: f.name, starts: f.starts || today(), owner: f.owner || '' } : { source: reg, brand: f.brand || '공통', text: f.text, due: f.due || '', owner: f.owner || '' }, k = reg; return run(() => api.call('flow_add', { p }), async () => { f = {}; tab = 'main'; pic = false; col = k === 'boss' && p.owner ? 'do' : k === 'move' ? 'do' : 'ask'; await done(k === 'move' ? `${p.brand.trim()}: 첫 할 일 4건을 만들었어요` : '등록했어요'); }); }
  }
  const input = (e) => { const t = e.target, d = t.dataset; if (d.i) edit[+d.i] = t.value; if (d.m) f.memo = t.value; if (d.r) { f[d.r] = t.value; const b = $('[data-add]'); if (b) b.disabled = !(reg === 'move' ? (f.name || '').trim() : (f.text || '').trim().length > 1 && (f.brand || reg === 'boss')); } };
  const key = (e) => { if (e.key === 'Escape' && (sel || bsel) && D && D.admin) shut(); };
  let rs = 0, ow = 0; const size = () => { clearTimeout(rs); rs = setTimeout(() => { if (host.clientWidth !== ow && !typing()) { ow = host.clientWidth; render(); } }, 120); };
  host.addEventListener('click', click); host.addEventListener('input', input); document.addEventListener('keydown', key); window.addEventListener('resize', size);
  render(); (async () => { await Promise.all([loadWall(), load()]); ow = host.clientWidth; render(); })();
  poll = setInterval(() => { if (!document.hidden) load(true); }, opt.every || 60000);
  return { stop() { gone = true; clearInterval(poll); clearTimeout(wait); clearTimeout(rs); host.removeEventListener('click', click); host.removeEventListener('input', input); document.removeEventListener('keydown', key); window.removeEventListener('resize', size); host.classList.remove('fb', 'ph'); host.innerHTML = ''; }, load };
}
