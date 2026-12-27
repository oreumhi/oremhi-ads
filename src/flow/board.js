// ============================================
// 승인하기 화면. 목표 → 전략 → 할 일 그림에서 누르면 그 자리에서 승인, 보류, 반려
//   api: list() 할 일 전부, call(이름, 값) 서버 함수, status(번호, 상태, 메모) 직원 표시, wall() 관제 화면 자료
//   누가 무엇을 할 수 있는지는 서버가 정한다. 여기서 버튼을 감추는 것은 편의일 뿐이다.
//   광고 값은 주디앤 입찰가 카드를 대표가 승인할 때만 바뀐다. 그때도 서버가 보신 표와 지금 값을 다시 맞춰 본다.
// ============================================
import { buildWall } from '../wall/scenes.js';
import { tree, at, rank, esc } from './tree.js';

const WK = '일월화수목금토', MK = { day: '매일', week: '며칠 뒤', month: '한 달' };
const dt = (s) => new Date(`${s}T00:00:00`), mdw = (s) => { const d = dt(s); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const hm = (s) => { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const REJ = ['근거가 약해요', '브랜드 방향과 안 맞아요', '전에 해 봤어요', '광고주가 원하지 않아요'], HOLD = ['지금은 때가 아니에요', '금액이 커요', '광고주에게 먼저 물어요'], STAY = ['품절이에요', '광고주 답을 기다려요', '방법을 모르겠어요', '권한이 없어요'];
const GR = [['red', '급함'], ['amb', '살펴볼 곳'], ['new', '새로 연결'], ['ok', '이상 없음'], ['none', '자료 없음']], SRC = { boss: '시키신 일', staff: '직원 제안', client: '광고주 요청', move: '새 광고주' };
const VIEW = { boss: ['시키신 일', ['시킴', '진행중', '효과 확인', '완료'], 'boss'], staff: ['직원 제안', ['제안', '승인', '진행중', '완료'], 'staff'], client: ['광고주 요청', ['요청', '승인', '진행중', '완료'], 'client'] };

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
  return { id: c.id, raw: c, brand: c.brand, s: direct ? '' : `${c.brand}|${c.strategy || ''}`, t: v.short || c.title, full: c.title, k: c.kind || '', who: c.worker || '담당 없음', hold: c.worker || '담당 없음', stage, dec, dect, out, due: c.due || '', by: c.source === 'boss' || c.source === 'staff' || c.source === 'client' ? c.source : '',
    lose: v.lose || 0, lt: v.lt || v.one || '', look: !!v.look, chk: open.filter((k) => k.on).map((k) => ({ n: k.days <= 1 ? 'day' : k.days < 25 ? 'week' : 'month', d: k.on, t: k.what })) };
}
export function strategies(cards, S) {
  const m = new Map(); cards.forEach((c) => { if (c.s && !m.has(c.s)) { const n = c.raw.strategy || '', o = S.find((x) => x.brand === c.brand && x.name === n); m.set(c.s, { id: c.s, brand: c.brand, name: n || '할 일', why: o ? o.why : '' }); } }); return [...m.values()];
}

export function startBoard(host, api, opt = {}) {
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  let D = null, W = [], err = '', tab = 'main', view = 'all', fold = '', sel = 0, bsel = '', open = false, toast = null, busy = false, msg = '', ask = '', edit = null, owner = '', rv = null, gone = false, poll = 0, reg = 'boss', f = {}, wait = null;
  host.classList.add('fb');
  const today = () => iso(new Date()), now = () => `${today()}T12:00`;
  const typing = () => { const a = document.activeElement; return a && host.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };

  async function load(quiet) {
    try { D = await api.list(); err = ''; } catch (e) { err = e; }
    if (!gone && (!quiet || !(typing() || sel || bsel))) render();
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
  const more = (c) => { const v = c.view || {}, x = [['왜', c.why], ['바꿀 것', c.change], ['어디서', v.where], ['되돌리는 기준', c.back]].filter((y) => y[1]);
    return `<details><summary>근거 자세히</summary><div class="more">${x.map(([k, t]) => `<p><b>${k}</b>${esc(t)}</p>`).join('')}${(v.more || []).map((y) => `<p><b>${esc(y[0])}</b>${y[1] ? `${esc(y[1])}\n` : ''}${y[2] ? `${esc(y[2])} → ` : ''}${esc(y[3] || '')}</p>`).join('')}${c.log.length ? `<p><b>기록</b>${c.log.slice(-6).map((l) => `${hm(l.at)} ${esc(l.who)}, ${esc(l.what === '등록' || l.what === l.new ? l.what : [l.what, l.new].filter(Boolean).join(' '))}${l.memo ? `: ${esc(l.memo)}` : ''}`).join('\n')}</p>` : ''}${c.asof ? `<p class="bk2">숫자는 ${mdw(c.asof)}까지의 자료예요.</p>` : ''}</div></details>`; };
  const kn = (d) => (d <= 1 ? 'day' : d < 25 ? 'week' : 'month');
  function checks(c, can) {
    const k = c.checks; if (!k.length) return can && c.kind !== '확인' && c.kind !== '지시' ? `<div class="ck"><h4>지켜볼 날이 아직 없어요</h4><p class="dimp">끝난 뒤 언제 무엇을 볼지 정하면 그날 맨 위로 올라와요.</p>${can ? '<button type="button" class="lnk" data-ck="1">3일, 7일, 한 달로 정하기</button>' : ''}</div>` : '';
    return `<div class="ck"><h4>${can ? '지켜볼 기준' : '다시 볼 날'} ${can ? `<button type="button" class="lnk" data-ed="1">${edit ? '그대로 둘게요' : '고치기'}</button>` : ''}</h4>${k.map((x, i) => `<div class="cr"><i class="m ${kn(x.days)}"></i><b>${x.on ? mdw(x.on) : x.days <= 1 ? '다음 날' : `${x.days}일 뒤`}</b>${edit ? `<textarea rows="2" aria-label="${x.days}일 뒤 기준" data-i="${i}">${esc(edit[i])}</textarea>` : `<span>${esc(x.what)}: ${esc(x.rule)}${x.verdict ? `<br><b style="width:auto">${esc(x.verdict)}</b> ${esc(x.result || '')}` : ''}</span>`}</div>`).join('')}</div>`;
  }
  const chips = (a, k) => a.map((x) => `<button type="button" class="chip" data-${k}="${esc(x)}">${esc(x)}</button>`).join('');
  function panel(r, side) {
    const { c } = r, x = c.raw, v = x.view || {}, a = r.a, adm = D.admin, late = a.lv < 2 && c.due && c.due < today(), can = adm && (c.stage === 'ask' && !c.dec), ap = x.apply, sg = strategies([c], D.strategies || [])[0];
    const state = c.dec ? `${c.dec}${x.hold_reason ? `: ${x.hold_reason}` : ''}${x.hold_until ? `, ${mdw(x.hold_until)}까지` : ''}` : c.stage === 'stop' ? `멈춤: ${x.status_reason || ''}` : c.stage === 'noone' ? '승인하셨는데 맡을 사람이 없어요' : c.stage === 'work' ? (ap ? (ap.stuck ? '승인한 지 5분이 넘었는데 아직 적용되지 않았어요' : '네이버에 적용하는 중이에요') : x.status === '진행중' ? `${c.who} 님이 하는 중` : `${c.who}${c.who === 'Claude' ? '가' : ' 님이'} 시작하기 전`) : x.result || '';
    let foot = '';
    if (rv) foot = `<h4 style="margin:0">바꾸기 전 값으로 되돌려요</h4>${rows(rv)}<footer><button type="button" class="bt ok" data-rv2="1">이대로 되돌리기</button><button type="button" class="bt" data-rvx="1">그만두기</button></footer>`;
    else if (ask) foot = `<footer><span class="why2">${ask === '보류' ? chips(['내일까지', '3일 뒤까지', ...HOLD], 'why') : chips(REJ, 'why')}</span><button type="button" class="bt" data-askx="1">그만두기</button></footer>`;
    else if (can) foot = `${!ap && !x.worker ? `<div><h4 style="margin:0 0 6px;font-size:15px">누가 맡을까요</h4><div class="own">${(D.people || []).map((p) => `<button type="button" aria-pressed="${owner === p.id}" data-own="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}<footer><button type="button" class="bt ok" data-ok="1" ${ap && !ap.ok ? 'disabled' : ''}>${ap ? '승인하고 바로 적용' : '승인'}</button><button type="button" class="bt" data-ask="보류">보류</button><button type="button" class="bt" data-ask="반려">반려</button></footer>`;
    else if (adm && (c.dec || (c.stage === 'work' && !ap && x.status === '대기'))) foot = '<footer><button type="button" class="bt" data-undo="1">승인 대기로 되돌리기</button></footer>';
    else if (adm && c.stage === 'noone') foot = `<div class="own">${(D.people || []).map((p) => `<button type="button" data-as="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`;
    else if (adm && ap && ap.stuck) foot = '<footer><button type="button" class="bt ok" data-resume="1">이어서 적용</button></footer>';
    else if (adm && x.applied_at && !x.reverted_at) foot = '<footer><button type="button" class="bt" data-rv="1">되돌리기</button></footer>';
    return `<div class="dimb" data-close="1"></div><div class="pn ${side}" role="dialog" aria-label="${esc(c.full)}" data-id="${c.id}"><header><span class="br">${esc(c.brand)}</span>${x.source && SRC[x.source] ? `<span>${SRC[x.source]}</span>` : ''}${c.due ? `<span class="${late ? 'no' : ''}">${mdw(c.due)}까지${late ? ', 지남' : ''}</span>` : ''}<span class="${x.worker ? '' : 'no'}">${ap ? 'Claude가 적용' : x.worker ? `${esc(c.who)}${c.who === 'Claude' ? '' : ' 님'}` : '담당 없음'}</span><button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>
    <h3 tabindex="-1">${esc(c.full)}</h3>${x.asked_text && x.source === 'boss' ? `<p class="qt">"${esc(x.asked_text)}"</p>` : ''}${v.note ? `<p class="nt">${esc(v.note)}</p>` : ''}
    ${v.big ? `<div class="wh"><div class="big">${esc(v.big)}</div><small>${esc(v.bigk || '')}</small></div>` : ''}${v.one ? `<p class="wy">${esc(v.one)}</p>` : sg && sg.why ? `<p class="wy">${esc(sg.why)}</p>` : ''}${ap ? '' : v.to ? `<p class="to">${v.now ? `${esc(v.now)} → ` : ''}${esc(v.to)}</p>` : !v.big ? `<p class="to">${esc(x.change)}</p>` : ''}
    ${ap ? rows(ap) + (can ? (ap.ok ? `<p class="good">${ap.live_at ? `${hm(ap.live_at)}에 읽은 광고 값과 같아요. ` : ''}누르시면 네이버의 지금 값을 한 번 더 보고, 다르면 바꾸지 않고 멈춰요.</p>` : '<p class="bad">카드를 만든 뒤 광고 값이 바뀌었어요. 지금 값으로 다시 확인해서 새 카드로 올릴게요.</p>') : '') : ''}
    ${bars(v)}${can ? '' : `<p class="${c.stage === 'stop' || c.stage === 'noone' || (ap && ap.stuck) ? 'bad' : 'good'}">${esc(state || a.b)}</p>`}${checks(x, can)}${more(x)}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}${busy ? '<p class="dimp" role="status">저장하는 중이에요</p>' : foot}</div>`;
  }
  function bpanel(b) {
    return `<div class="dimb" data-close="1"></div><div class="pn rt" role="dialog" aria-label="${esc(b.n)}"><header><span class="br">${GR.find((g) => g[0] === b.g)[1]}</span><span>${b.own ? `담당 ${esc(b.own)}` : '담당 없음'}</span><button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header><h3 tabindex="-1">${esc(b.n)}</h3><div class="wh"><p class="wy">${b.say || esc(b.short)}</p>${b.act ? `<p class="to">${b.act}</p>` : ''}</div>${b.r.length ? `<footer><button type="button" class="bt ok" data-fold="${esc(b.n)}">할 일 ${b.r.length}건 보기</button></footer>` : b.g === 'red' ? '<p class="dimp">급한데 아직 할 일이 없어요. 다음 회차에 근거를 찾아 올릴게요.</p>' : ''}</div>`;
  }

  /* ── 화면 ── */
  function people(R) {
    const m = new Map(); R.forEach((r) => { const x = r.c.raw; if (x.approval === '승인' && !x.closed_at && x.status !== '완료') { const k = x.worker || '담당 없음', o = m.get(k) || { n: 0, l: 0, s: 0 }; o.n++; if (r.c.due && r.c.due < today()) o.l++; if (x.status === '보류') o.s++; m.set(k, o); } });
    return m.size ? `<div class="pp" aria-label="사람마다 남은 일">${[...m].sort((a, b) => b[1].l - a[1].l || b[1].n - a[1].n).map(([k, o]) => `<div><b class="${k === '담당 없음' ? 'no' : ''}">${esc(k)}</b><span>남은 일 ${o.n}건${o.l ? `, <span class="no">${o.l}건 늦음</span>` : ''}${o.s ? `, ${o.s}건 막힘` : ''}</span></div>`).join('')}</div>` : '';
  }
  function board(B) {
    const tile = (b) => `<button type="button" class="tb t-${b.g}${bsel === b.n ? ' on' : ''}" data-b="${esc(b.n)}"><b>${esc(b.n)}</b><small>${b.short}</small>${b.r.length ? `<span class="ds">${b.r.slice(0, 6).map((r) => `<i class="d-${r.a.k}${r.u ? (r.u.red ? ' r' : ' o') : ''}"></i>`).join('')}</span>` : b.g === 'red' ? '<em>할 일 없음</em>' : ''}</button>`;
    return `<section class="bd"><h2>전체 광고주 ${B.length}곳</h2>${GR.map(([g, t]) => { const a = B.filter((b) => b.g === g); if (!a.length) return ''; const fo = g === 'ok' || g === 'none', fd = fo && !open;
      return `<div class="bg g-${g}"><h3><i></i>${t} <b>${a.length}</b>${fo ? `<button type="button" class="lnk" data-bo="1">${open ? '접기' : '펼치기'}</button>` : ''}</h3>${fd ? `<p class="nm2">${a.map((b) => esc(b.n) + (g === 'none' ? `(${b.short})` : '')).join(', ')}</p>` : `<div class="tbs">${a.map(tile).join('')}</div>`}</div>`; }).join('')}<p class="nm2 mt"></p><button type="button" class="bt" data-go="move">새 광고주 등록</button></section>`;
  }
  const inView = (k, c) => c.raw.source === k;
  function track(k, R) {
    const [t, st, g] = VIEW[k], a = R.filter((r) => inView(k, r.c));
    return `<section class="tk"><div class="th"><h2>${t} ${a.length}건</h2><button type="button" class="bt" data-go="${g}">${t} 등록</button></div>${a.map((r) => { const { c } = r, i = r.a.lv === 4 ? 3 : k === 'boss' ? (c.stage === 'watch' ? 2 : 1) : c.stage === 'ask' ? 1 : 2;
      return `<button type="button" class="tkr" data-open="${c.id}"><span class="tw"><small>${esc([hm(c.raw.made_at), c.brand].join(', '))}</small><b>${esc(c.t)}</b><small>${esc(c.raw.worker ? `${c.who}에게` : '담당 없음')}${c.due && r.a.lv < 4 ? `, ${mdw(c.due)}까지` : ''}</small></span><span class="tp4">${st.map((x, j) => `<i class="${j < i ? 'p' : j === i ? `c c-${r.u ? 'late' : r.a.k}` : ''}">${(r.a.lv === 3 || c.stage === 'stop' || c.stage === 'noone') && j === i ? r.a.b : x}</i>`).join('')}</span></button>`; }).join('') || '<p class="nm2">아직 없어요. 등록하면 여기에 한 줄씩 쌓여요.</p>'}</section>`;
  }
  function main() {
    const C = cards(), S = strategies(C, D.strategies || []), W0 = host.clientWidth || 340, ph = W0 <= 820, R = rank(C, now()), U = R.filter((r) => r.u), look = C.filter((c) => c.look && c.stage === 'ask' && !c.dec && c.raw.worker), n = (lv) => R.filter((r) => r.a.lv === lv).length, first = U[0] || R.find((r) => !r.a.lv), tc = first && first.c, B = brands(C, R), nb = (g) => B.filter((b) => b.g === g).length;
    host.classList.toggle('ph', ph); const H = Math.max(360, window.innerHeight - (ph ? 260 : 230));
    const tag = (k, t, v) => (v ? `<span class="k-${k}"><i></i>${t} <b>${v}</b></span>` : ''), lg = `${tag('ask', '진형 님 차례', n(0))}${tag('work', '진행중', n(1))}${tag('watch', '관찰', n(2))}${tag('good', '완료', n(4))}${tag('hold', '보류', R.filter((r) => r.a.k === 'hold').length)}${tag('off', '반려', R.filter((r) => r.a.k === 'off').length)}`;
    const act = toast ? `<span class="ts" role="status">${esc(toast.t)}${toast.ids ? `<button type="button" class="lnk" data-undos="${toast.ids.join()}">되돌리기</button>` : ''}</span>` : look.length > 1 ? `<button type="button" class="bt go" data-bulk="1">스토어만 보는 확인 ${look.length}건 한 번에 승인</button>` : '';
    if (fold && !R.some((r) => (fold === '바로' ? !r.c.s : r.c.brand === fold && r.c.s))) fold = '';
    const vb = [['all', '전체', R.length], ...Object.entries(VIEW).map(([k, v]) => [k, v[0], R.filter((r) => inView(k, r.c)).length])];
    return [R, B, `<button type="button" class="tp${U.length ? '' : ' ok'}" ${tc ? `data-open="${tc.id}"` : 'disabled'}><b class="c1">${U.length ? `급한 것 ${U.length}건` : tc ? '급한 것 없음' : '모두 정하셨어요'}</b>${tc ? `<span class="c2"><b>${U.length ? '가장 급한 것' : '다음'}: ${esc(tc.brand)}, ${esc(tc.t)}</b> <span>${esc(U.length ? (!first.a.lv && tc.lose && tc.lt) || first.u.t : tc.due ? `${mdw(tc.due)}까지` : '')}</span></span>` : ''}${ph ? '' : '<em>번호는 급한 순서: 매출이 새는 것, 멈춘 것, 날짜 지난 것, 오늘까지</em>'}</button>
    <div class="vs"><div class="vb" role="group" aria-label="골라 보기">${vb.map(([k, t, v]) => `<button type="button" aria-pressed="${view === k}" data-vw="${k}">${ph ? t.replace('광고주 ', '') : t} <b>${v}</b></button>`).join('')}</div>${ph ? '' : `<div class="lg">${W0 < 1000 ? '' : lg}</div>${act}`}</div>
    <button type="button" class="bar" data-board="1" aria-label="전체 광고주 ${B.length}곳 보기">${GR.map(([g, t]) => (nb(g) ? `<span class="s-${g}" style="flex:${Math.max(nb(g), B.length * (ph ? 0.2 : 0.12))}">${ph ? { red: '급함', amb: '살핌', new: '새로', ok: '정상', none: '없음' }[g] : t} <b>${nb(g)}</b></span>` : '')).join('')}</button>
    ${ph && act ? `<div class="ac">${act}</div>` : ''}${view === 'all' ? tree({ now: now(), W: W0, H, R, strats: S, open: sel, next: toast && tc ? tc.id : 0, fold, add: true }) : track(view, R)}${ph ? `<div class="lg lp">${lg}</div>` : ''}${people(R)}${board(B)}`];
  }
  /* 직원: 승인된 내 일과 내가 올린 것 */
  function mine() {
    const C = cards(), R = rank(C, now()), a = R.filter((r) => r.c.raw.owner_id === D.me && !['end'].includes(r.c.stage)), up = R.filter((r) => r.c.raw.owner_id !== D.me);
    return `<div class="my">${a.map((r) => { const { c } = r, x = c.raw, v = x.view || {}, on = sel === c.id, fin = x.status === '완료'; return `<article data-id="${c.id}"><header><span class="br">${esc(c.brand)}</span>${c.due ? `<span class="${r.u && r.u.red ? 'no' : ''}">${mdw(c.due)}까지${c.due < today() && !fin ? ', 지남' : ''}</span>` : ''}<span>${esc(fin ? '끝냄, 효과 보는 중' : x.status === '대기' ? '시작 전' : x.status)}</span></header><h3>${esc(c.full)}</h3>${v.one ? `<p class="wy">${esc(v.one)}</p>` : ''}<p class="to">${esc(v.to || x.change)}</p>${x.status_reason && x.status === '보류' ? `<p class="bad">${esc(x.status_reason)}</p>` : ''}${checks(x, false)}${more(x)}
      ${on && ask === '완료' ? `<textarea class="ip" rows="2" data-m="1" maxlength="500" aria-label="결과" placeholder="무엇을 얼마로 바꿨는지, 몇 시에 했는지">${esc(f.memo || '')}</textarea>` : ''}${on && ask === '보류' ? `<div class="why2">${chips(STAY, 'stay')}</div>` : ''}${on && msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}
      ${fin ? '' : `<footer>${on && ask ? `${ask === '완료' ? '<button type="button" class="bt ok" data-st="완료">완료로 저장</button>' : ''}<button type="button" class="bt" data-askx="1">그만두기</button>` : `${x.status !== '진행중' ? '<button type="button" class="bt ok" data-st="진행중">시작</button>' : '<button type="button" class="bt ok" data-sa="완료">완료</button>'}${x.status !== '보류' ? '<button type="button" class="bt" data-sa="보류">보류</button>' : ''}`}</footer>`}</article>`; }).join('') || '<p class="nm2">지금 맡은 일이 없어요.</p>'}</div>
    ${up.length ? `<h2 style="margin-top:26px">내가 올린 것</h2>${up.map((r) => `<div class="tkr"><span class="tw"><small>${esc(r.c.brand)}</small><b>${esc(r.c.t)}</b></span><span>${esc(r.a.b)}${r.c.raw.hold_reason ? `: ${esc(r.c.raw.hold_reason)}` : ''}</span></div>`).join('')}` : ''}`;
  }
  /* 등록 */
  function form() {
    const kinds = D.admin ? ['boss', 'client', 'staff', 'move'] : ['client', 'staff']; if (!kinds.includes(reg)) reg = kinds[0];
    const N = { boss: '시키실 일', client: '광고주 요청', staff: '직원 제안', move: '새 광고주' }, bs = [...new Set([...W.map((b) => b.name), ...(D.brands || []).map((b) => b.brand), ...D.cards.map((c) => c.brand)])].filter((b) => b !== '공통').sort((a, b) => a.localeCompare(b, 'ko')), ok = reg === 'move' ? f.name : f.text && (f.brand || reg === 'boss');
    const pick = (k, a) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${(f[k] || '') === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
    return `<div class="seg wrap rgs">${kinds.map((k) => `<button type="button" aria-pressed="${reg === k}" data-rg="${k}">${N[k]}</button>`).join('')}</div><div class="regi form">${reg === 'move' ? `<div class="fl2"><b>광고주 이름</b><input class="ip" data-r="name" maxlength="40" value="${esc(f.name || '')}" placeholder="스토어 이름"></div><div class="fl2"><b>시작하는 날</b><input class="ip" type="date" data-r="starts" value="${esc(f.starts || today())}"></div>` : `<div class="fl2"><b>브랜드</b><select data-r="brand"><option value="">${reg === 'boss' ? '공통' : '고르기'}</option>${bs.map((b) => `<option ${f.brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div><div class="fl2"><b>${reg === 'staff' ? '무엇을, 왜' : reg === 'client' ? '요청받은 내용' : '무엇을'}</b><textarea rows="3" data-r="text" maxlength="1000" placeholder="첫 줄이 할 일의 이름이 돼요">${esc(f.text || '')}</textarea></div><div class="fl2"><b>언제까지</b>${pick('due', [[plus(0), '오늘'], [plus(1), '내일'], [plus(3), mdw(plus(3))], [plus(7), mdw(plus(7))], ['', '정하지 않음']])}</div>`}
    ${D.admin ? `<div class="fl2"><b>누가</b>${pick('owner', [...(D.people || []).map((p) => [p.id, p.name]), ['', '나중에 정하기']])}</div>` : ''}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="fl2"><button type="button" class="bt ok" data-add="1" ${ok && !busy ? '' : 'disabled'}>등록</button> <span class="dimp">${{ boss: '바로 담당에게 가고 "시키신 일"에 쌓여요', client: '진형 님 승인 칸으로 올라가요', staff: '진형 님 승인 칸으로 올라가요', move: '이관 첫 할 일 4건이 생겨요. 비밀번호나 키는 넣지 마세요' }[reg]}</span></div></div>`;
  }
  function render() {
    if (gone) return;
    if (!D) { host.innerHTML = err ? `<div class="regi"><b>${err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</b><p class="dimp">${esc(err.message)}</p><button type="button" class="bt" data-re="1">다시 열기</button></div>` : '<p class="dimp">할 일을 불러오는 중이에요</p>'; return; }
    const y = window.scrollY, pt = $('.pn') ? $('.pn').scrollTop : 0, dt0 = $('.pn details') && $('.pn details').open; let R = [], B = [], h;
    if (tab === 'reg') { host.classList.toggle('ph', host.clientWidth <= 820); h = form(); } else if (D.admin) [R, B, h] = main(); else { host.classList.toggle('ph', host.clientWidth <= 820); h = mine(); }
    host.innerHTML = `<div class="top"><button type="button" aria-pressed="${tab === 'main'}" data-tab="main">${D.admin ? '승인하기' : '내 할 일'}</button><button type="button" aria-pressed="${tab === 'reg'}" data-tab="reg">등록하기</button><em>${hm(D.at)}에 읽음</em></div>${D.on ? '' : '<p class="pre">미리보기예요. 보실 수는 있고, 버튼은 정식으로 열리면 눌러져요.</p>'}${err ? `<p class="bad">새 내용을 읽지 못했어요. ${esc(err.message)}</p>` : ''}${toast && !(D.admin && tab === 'main') ? `<p class="good" role="status">${esc(toast.t)}</p>` : ''}${h}`;
    if (D.admin && tab === 'main') {
      const r = sel && R.find((x) => x.c.id === sel), b = bsel && B.find((x) => x.n === bsel), box = document.createElement('div'), el = r && $(`.nd[data-open="${sel}"]`);
      if (r) box.innerHTML = panel(r, el && parseFloat(el.style.left) > host.clientWidth / 2 ? 'lf' : 'rt'); else if (b) box.innerHTML = bpanel(b);
      if (r || b) { host.style.setProperty('--l', `${host.getBoundingClientRect().left}px`); host.append(box); const p = $('.pn'), d = $('.pn details'); if (d && dt0) d.open = true; if (p) p.scrollTop = pt; }
    }
    if (window.scrollY !== y) window.scrollTo(0, y);
  }

  /* ── 누르기 ── */
  const clear = () => { ask = ''; msg = ''; edit = null; owner = ''; rv = null; };
  const shut = () => { const i = sel, n = bsel; sel = 0; bsel = ''; clear(); render(); const b = i ? $(`[data-open="${i}"]`) : $$('.tb').find((x) => x.dataset.b === n); if (b) b.focus({ preventScroll: true }); };
  async function run(fn, done) {
    if (busy) return; busy = true; msg = ''; render();
    try { const r = await fn(); busy = false; if (done) await done(r); } catch (e) { busy = false; msg = e.message; await load(true); render(); }
  }
  async function done(t, ids) { sel = 0; clear(); toast = { t, ids }; await load(); const b = $('.nd.nx'); if (b) b.focus({ preventScroll: true }); }
  /* 광고에 보낸 뒤에는 결과가 카드에 적힐 때까지 3초마다 다시 읽는다 */
  function follow(id, until, t) {
    toast = { t }; clearTimeout(wait); let n = 0;
    const go = async () => { if (gone) return; await load(true); const c = D && D.cards.find((x) => x.id === id); if (c && until(c)) { toast = { t: `${c.brand}: ${c.result && c.status !== '보류' ? c.result : c.status_reason || c.result || '끝났어요'}` }; return render(); } if (++n < 20) { wait = setTimeout(go, opt.wait || 3000); } else { toast = { t: '아직 결과가 안 왔어요. 카드를 눌러 확인해 주세요' }; render(); } render(); };
    wait = setTimeout(go, opt.wait || 3000);
  }
  const find = () => D.cards.find((c) => c.id === sel);
  async function click(e) {
    const o = e.target.closest('[data-open],[data-close],button'); if (!o || !host.contains(o)) return; const d = o.dataset;
    if (e.target.classList.contains('dimb') || d.close) return shut();
    if (d.re) return load();
    if (d.tab) { tab = d.tab; sel = 0; bsel = ''; clear(); toast = null; return render(); }
    if (d.go) { tab = 'reg'; reg = d.go; f = {}; msg = ''; sel = 0; bsel = ''; render(); return window.scrollTo(0, 0); }
    if (d.open) { const i = +d.open; if (sel === i) return shut(); sel = i; bsel = ''; clear(); toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }
    if (d.vw) { view = d.vw; fold = ''; toast = null; return render(); }
    if (d.board) { const b = $('.bd'); return b.scrollIntoView && b.scrollIntoView({ behavior: 'smooth' }); }
    if (d.bo) { open = !open; return render(); }
    if (d.b) { bsel = d.b; sel = 0; clear(); render(); return $('.pn h3').focus({ preventScroll: true }); }
    if ('fold' in d) { fold = d.fold; bsel = ''; view = 'all'; toast = null; render(); return window.scrollTo(0, 0); }
    if (d.ask) { ask = d.ask; msg = ''; return render(); }
    if (d.askx) { ask = ''; msg = ''; return render(); }
    if (d.own) { owner = owner === d.own ? '' : d.own; return render(); }
    if (d.ed) { edit = edit ? null : find().checks.map((k) => k.rule); return render(); }
    if (d.rg) { reg = d.rg; msg = ''; return render(); }
    if (d.f) { f[d.f] = d.v; return render(); }
    if (d.rvx) { rv = null; return render(); }
    if (d.ck) { const c = find(); c.checks = [[3, '3일치 매출과 광고비'], [7, '7일치 매출과 광고비'], [30, '한 달 매출']].map(([days, what]) => ({ days, what, rule: '바꾸기 전보다 나아졌는지, 목표 로아스를 지키는지' })); edit = c.checks.map((k) => k.rule); return render(); }
    if (d.ok) {
      const c = find(), ck = edit ? c.checks.map((k, i) => ({ days: k.days, what: k.what, rule: edit[i].trim() || k.rule })) : null, i = sel;
      return run(() => api.call('flow_approve', { p_id: i, p_print: c.apply ? c.apply.print : null, p_checks: ck, p_owner: owner || null }), async (r) => { if (r.apply) { await done('네이버에 보냈어요. 결과를 기다리는 중이에요'); follow(i, (x) => x.status !== '진행중', '네이버에 보냈어요. 결과를 기다리는 중이에요'); render(); } else await done(r.worker ? `승인했어요. ${r.worker}${r.worker === 'Claude' ? '가' : ' 님이'} 맡아요` : '승인했어요. 담당을 정해 주세요', [i]); });
    }
    if (d.why) { const i = sel, w = d.why, u = w === '내일까지' ? plus(1) : w === '3일 뒤까지' ? plus(3) : null; return run(() => (ask === '보류' ? api.call('flow_hold', { p_id: i, p_reason: w, p_until: u }) : api.call('flow_reject', { p_id: i, p_reason: w })), () => done(ask === '반려' ? '반려했어요' : '보류했어요', [i])); }
    if (d.undo) { const i = sel; return run(() => api.call('flow_undo', { p_id: i }), () => done('승인 대기로 돌렸어요')); }
    if (d.undos) return run(async () => { for (const i of d.undos.split(',')) await api.call('flow_undo', { p_id: +i }); }, () => done('되돌렸어요'));
    if (d.as) { const i = sel; return run(() => api.call('flow_assign', { p_id: i, p_owner: d.as }), (r) => done(`${r.worker} 님에게 맡겼어요`)); }
    if (d.bulk) { const a = cards().filter((c) => c.look && c.stage === 'ask' && !c.dec && c.raw.worker).map((c) => c.id); return run(async () => { for (const i of a) await api.call('flow_approve', { p_id: i }); }, () => done(`확인 ${a.length}건을 승인했어요`, a)); }
    if (d.resume) { const i = sel; return run(() => api.call('flow_resume', {}), async (t) => { await done(t); follow(i, (x) => x.status !== '진행중', t); }); }
    if (d.rv) return run(() => api.call('flow_revert_view', { p_id: sel }), (r) => { rv = r; render(); });
    if (d.rv2) { const i = sel, p = rv.print; return run(() => api.call('flow_revert', { p_id: i, p_print: p }), async () => { await done('되돌리는 중이에요'); follow(i, (x) => x.reverted_at, '되돌리는 중이에요'); render(); }); }
    if (d.sa) { sel = +o.closest('article').dataset.id; ask = d.sa; msg = ''; f.memo = ''; return render(); }
    if (d.st || d.stay) { const i = +o.closest('article').dataset.id, s = d.stay ? '보류' : d.st, m = d.stay || (s === '완료' ? (f.memo || '').trim() : null); sel = i; if (s === '완료' && !m) { msg = '바꾼 값과 시각을 적어 주세요'; return render(); } return run(() => api.status(i, s, m), () => done(s === '완료' ? '저장했어요. 잘 됐는지는 정한 날에 다시 봐요' : '저장했어요')); }
    if (d.add) { const p = reg === 'move' ? { source: 'move', brand: f.name, starts: f.starts || today(), owner: f.owner || '' } : { source: reg, brand: f.brand || '공통', text: f.text, due: f.due || '', owner: f.owner || '' }, k = reg; return run(() => api.call('flow_add', { p }), async () => { f = {}; tab = 'main'; view = k === 'move' ? 'all' : D.admin ? k : 'all'; fold = k === 'move' ? p.brand.trim() : ''; await done('등록했어요'); }); }
  }
  const input = (e) => { const t = e.target, d = t.dataset; if (d.i) edit[+d.i] = t.value; if (d.m) f.memo = t.value; if (d.r) { f[d.r] = t.value; const b = $('[data-add]'); if (b) b.disabled = !(reg === 'move' ? (f.name || '').trim() : (f.text || '').trim().length > 1 && (f.brand || reg === 'boss')); } };
  const key = (e) => { if (e.key === 'Escape' && (sel || bsel) && D && D.admin) shut(); };
  let rs = 0, ow = 0; const size = () => { clearTimeout(rs); rs = setTimeout(() => { if (host.clientWidth !== ow && !typing()) { ow = host.clientWidth; render(); } }, 120); };
  host.addEventListener('click', click); host.addEventListener('input', input); document.addEventListener('keydown', key); window.addEventListener('resize', size);
  render(); (async () => { await Promise.all([loadWall(), load()]); ow = host.clientWidth; render(); })();
  poll = setInterval(() => { if (!document.hidden) load(true); }, opt.every || 60000);
  return { stop() { gone = true; clearInterval(poll); clearTimeout(wait); clearTimeout(rs); host.removeEventListener('click', click); host.removeEventListener('input', input); document.removeEventListener('keydown', key); window.removeEventListener('resize', size); host.classList.remove('fb', 'ph'); host.innerHTML = ''; }, load };
}
