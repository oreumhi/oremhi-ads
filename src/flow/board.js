// ============================================
// 승인하기 화면. 그림은 tree.js, 자료 모양은 model.js, 여기는 누르기와 서버 부르기
//   첫 화면(대표): 맨 위 세 가지(어제 매출, 가장 급한 한 가지, 정하실 것)와 작은 소식 줄 → 나무(할 일이 있는 광고주 전부, 여러 줄) → 할 일이 없는 광고주
//   할 일이나 광고주를 누르면 누른 것 옆에 말풍선이 뜬다. 승인, 안 함, 담당, 되돌리기는 거기서 한다. 쉬운 말로 쓸 것
//   api: list() 할 일 전부, call(이름, 값) 서버 함수, status(번호, 상태, 메모) 직원 표시, wall() 관제 화면 자료,
//        pulse() 달라졌는지만 알려 주는 짧은 글자, sheet() 구글 시트 상태(둘은 대표 화면만 부르고, 없어도 화면은 돈다)
//   opt: now() 지금 시각(시험판이 날짜를 넘길 때 씀), pulse 달라졌는지 묻는 간격(5초), every 통째로 다시 읽는 간격(60초), wait 광고 적용을 기다리는 간격,
//        bottom 화면 아래에 가려진 높이(시험판의 도구 막대), toast 알림이 떠 있는 시간, fresh "방금" 표시가 붙어 있는 시간, open(주소) 시트를 여는 법
//   누가 무엇을 할 수 있는지는 서버가 정한다. 여기서 버튼을 감추는 것은 편의일 뿐이다.
//   광고 값은 입찰가 카드를 대표가 승인할 때만 바뀐다. 바뀔 값의 표를 화면에 띄운 뒤에만 승인을 보내고,
//   그때도 서버가 보신 표와 지금 값을 다시 맞춰 본다.
// ============================================
import { buildWall } from '../wall/scenes.js';
import { esc, iso, mdw, won, dwon, way, gainOf, adapt, join, alive, strategies, rank, queue, people, clients, total, BANDS, band } from './model.js';
import { hero, tree, rest, sub, SRC } from './tree.js';

export { adapt, strategies };   // 관제 화면에 붙는 진행도(wallflow.js)가 쓴다

const hm = (s) => { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const STAY = ['품절이에요', '광고주 답을 기다려요', '방법을 모르겠어요', '권한이 없어요'], NOT = '하지 않기로 하심', LATER = '나중에 다시';
const pct = (n) => `${Math.round(n).toLocaleString('ko-KR')}%`, nim = (w) => (w === 'Claude' ? 'Claude가' : `${esc(w)} 님이`);

export function startBoard(host, api, opt = {}) {
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  let D = null, WALL = null, V = null, err = '', tab = 'main', sel = 0, bsel = '', toast = null, busy = 0, msg = '', ask = '', no = 0, pk = 0, re = 0, at0 = 0, edit = null, rv = null, gone = false, poll = 0, reg = 'boss', f = {}, wait = null;
  let pick = null, qi = 0, off = false, flash = [], btop = false;   // 골라 보기, 맨 위 "가장 급한 것"의 자리, 미룬 것 보기, 방금 움직인 할 일, 말풍선을 맨 위 칸에서 열었는지
  const wide = {}, seen = new Map();                  // 할 일이 많아 접힌 칸을 펼친 광고주, 화면에 띄운 입찰가 표의 지문
  const order = []; let orderDay = '';                // 광고주 줄의 차례. 하루 동안은 바꾸지 않는다
  let shown = null, hide = 0;                         // 화면에 띄운 알림과 그것을 거두는 시계
  let SH = null, shOK = !!api.sheet, pm = api.pulse ? 'on' : 'off', sig = null, okAt = null, skew = 0, reading = false, stale = false, fade = 0;   // 시트 상태, 달라졌는지 묻기(on 5초마다 · down 답이 없어 쉬는 중 · off 그 함수가 없음), 마지막으로 읽은 때
  let known = null; const born = new Map(), NEW = opt.fresh || 90000;   // 처음 읽은 뒤에 새로 들어온 할 일과 들어온 때. NEW 동안 "방금" 표시
  host.classList.add('fb'); if (opt.bottom) host.style.setProperty('--btm', `${opt.bottom}px`);
  const clock = opt.now || (() => new Date()), today = () => iso(clock()), plus = (n) => { const d = clock(); d.setDate(d.getDate() + n); return iso(d); };
  const typing = () => { const a = document.activeElement; return a && host.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };

  /* 글을 쓰는 중이거나 말풍선이 열려 있으면 화면을 갈아엎지 않는다. 닫을 때 반영된다 */
  const held = () => !!(typing() || sel || bsel || no || pk || re || tab === 'reg');
  /* 할 일 전부를 읽는다(대표는 시트 상태도). 읽지 못해도 화면은 남고, 마지막으로 읽은 때(okAt)는 그대로다 */
  async function read(quiet) {
    let fresh = [];
    try {
      D = await api.list(); err = ''; okAt = clock(); skew = okAt - new Date(D.at);
      const ids = D.cards.filter(alive).map((c) => c.id); if (known) fresh = ids.filter((i) => !known.has(i)); known = new Set([...(known || []), ...ids]);
    } catch (e) { err = e; }
    if (!err && D.admin && shOK) { try { SH = await api.sheet(); } catch (e) { if (e.none) { shOK = false; SH = null; } } }
    if (fresh.length) {   // 새로 들어온 일은 잠깐 눈에 띄게: 빛나고, "방금" 표시가 붙고, 조용히 읽은 것이면 알림도 뜬다
      const t = Date.now(), c = D.cards.find((x) => x.id === fresh[0]); fresh.forEach((i) => born.set(i, t)); flash = [...new Set([...flash, ...fresh])];
      if (quiet && !toast) toast = { t: `새 일이 들어왔어요: ${c.brand}, ${(c.view && c.view.short) || c.title}${fresh.length > 1 ? ` 외 ${fresh.length - 1}건` : ''}`, see: c.id };
      clearTimeout(fade); fade = setTimeout(() => { if (!gone && !held()) render(); }, NEW + 300);
    }
    if (gone) return; if (quiet && held()) stale = true; else render();
  }
  /* 내가 눌러서 읽을 때는 "달라졌는지" 글자도 새로 받아 둔다: 내 일 때문에 몇 초 뒤 또 읽지 않게 */
  async function load(quiet) {
    if (pm === 'on' && D && D.admin) { try { sig = await api.pulse(); } catch (e) { pm = e.none ? 'off' : 'down'; } }
    await read(quiet);
  }
  async function loadWall() { try { const p = await api.wall(); WALL = p && p.data ? buildWall(p) : null; } catch { WALL = null; } }

  /* ── 누르면 열리는 칸에 들어가는 조각 ── */
  const rows = (a) => `<div class="ap">${a.rows.map((r) => `<div><small>${esc(r.name)}, ${esc(r.item)}</small><b><i>${esc(r.from)}</i> → <em>${esc(r.to)}</em></b><small>${esc(r.scope)}${r.why ? `. ${esc(r.why)}` : ''}</small>${r.status !== 'waiting' && r.note ? `<span class="x">${esc(r.note)}</span>` : ''}</div>`).join('')}</div>`;
  const bars = (g, name) => (g && g.length > 2 ? `<div><div class="bk2">${esc(name || '')}</div><div class="bars" role="img" aria-label="${esc(name || '')}">${g.map((x) => `<i style="height:${Math.max(3, ((x || 0) / Math.max(...g, 0.001)) * 100).toFixed(0)}%"></i>`).join('')}</div></div>` : '');
  const more = (c, can) => { const v = c.view || {}, st = (D.strategies || []).find((s) => s.brand === c.brand && s.name === c.strategy), x = [['방향', st ? `${st.name}. ${st.why}` : ''], ['왜', v.why || c.why], ['할 일', c.change], ['한 일', c.status === '완료' ? c.result : ''], ['어디서', v.where], ['되돌리는 때', c.back]].filter((y) => y[1] && y[1] !== '해당 없음');
    return `<details><summary>자세히 보기</summary><div class="more">${v.big ? `<div class="wh"><div class="big">${esc(v.big)}</div><small>${esc(v.bigk || '')}</small></div>` : ''}${bars(v.g, v.gname)}${x.map(([k, t]) => `<p><b>${k}</b>${esc(t)}</p>`).join('')}${checks(c, can)}${(v.more || []).map((y) => `<p><b>${esc(y[0])}</b>${y[1] ? `${esc(y[1])}\n` : ''}${y[2] ? `${esc(y[2])} → ` : ''}${esc(y[3] || '')}</p>`).join('')}${c.log.length ? `<p><b>기록</b>${c.log.slice(-6).map((l) => `${hm(l.at)} ${esc(l.who)}, ${esc(l.what === '등록' || l.what === l.new ? l.what : [l.what, l.new].filter(Boolean).join(' '))}${l.memo ? `: ${esc(l.memo)}` : ''}`).join('\n')}</p>` : ''}${c.asof ? `<p class="bk2">숫자는 ${mdw(c.asof)}까지의 자료예요.</p>` : ''}</div></details>`; };
  const kn = (d) => (d <= 1 ? 'day' : d < 25 ? 'week' : 'month');
  function checks(c, can) {
    const k = c.checks; if (!k.length) return can && c.kind !== '확인' && c.kind !== '지시' ? '<div class="ck"><h4>끝난 뒤 언제 확인할까요</h4><button type="button" class="lnk" data-ck="1">3일, 7일, 한 달로 정하기</button></div>' : '';
    return `<div class="ck"><h4>끝난 뒤 확인하는 날 ${can ? `<button type="button" class="lnk" data-ed="1">${edit ? '그대로 둘게요' : '고치기'}</button>` : ''}</h4>${k.map((x, i) => `<div class="cr"><i class="m ${kn(x.days)}"></i><b>${x.on ? mdw(x.on) : x.days <= 1 ? '다음 날' : `${x.days}일 뒤`}</b>${edit ? `<textarea rows="2" aria-label="${x.days}일 뒤 기준" data-i="${i}">${esc(edit[i])}</textarea>` : `<span>${esc(x.what)}: ${esc(x.rule)}${x.verdict ? `<br><b style="width:auto">${esc(x.verdict)}</b> ${esc(x.result || '')}` : ''}</span>`}</div>`).join('')}</div>`;
  }
  const chips = (a, k) => a.map((x) => `<button type="button" class="chip" data-${k}="${esc(x)}">${esc(x)}</button>`).join('');
  const mark = (c) => (SRC[c.src][0] ? `<span class="mk m-${c.src}">${SRC[c.src][1]}</span>` : '') + (c.from === 'sheet' && !(SH && SH.on === false) ? '<span class="mk m-sheet">구글 시트</span>' : '');
  const when = (r) => { const { c, u } = r, d = today(); return u && c.lose && !r.a.lv ? [`하루 ${c.lose}만 원 비는 중`, 1] : !c.due ? ['', 0] : c.due < d ? [`${mdw(c.due)}까지였어요`, 1] : c.due === d ? ['오늘까지', 1] : [`${mdw(c.due)}까지`, 0]; };
  /* 누르면 누가 무엇을 하는지 한 줄 */
  const after = (c) => { const x = c.raw; return x.apply ? '승인하시면 네이버 광고에 바로 바뀌어요' : !x.worker ? '맡을 사람을 정해 주세요' : `승인하시면 ${nim(x.worker)} 해요`; };
  const cancel = '<button type="button" class="lnk" data-x="1">취소</button>';
  const staff = (k, t) => `<div class="own" aria-label="맡을 사람">${(D.people || []).map((p) => `<button type="button" data-${k}="${esc(p.id)}">${esc(p.name)}</button>`).join('')}${t}</div>`;
  /* 승인과 안 함. 맨 위 칸과 말풍선이 같은 버튼을 쓴다. 입찰가 카드는 표가 보이는 말풍선(table)에서만 승인 버튼이 나온다 */
  function acts(c, table) {
    const x = c.raw, i = c.id, ap = x.apply;
    if (busy === i) return '<p class="dimp" role="status">저장하는 중이에요</p>';
    const er = msg && at0 === i ? `<p class="bad" role="alert">${esc(msg)}</p>` : '';
    if (c.stage === 'noone') return `${er}${staff('as', '')}`;
    if (pk === i) return `${er}<p class="q">누가 할까요?</p>${staff('ow', cancel)}`;
    if (no === i) return `${er}<div class="btns two"><button type="button" class="bt" data-later="1">나중에 다시 <small>3일 뒤</small></button><button type="button" class="bt" data-never="1">하지 않기</button>${cancel}</div>`;
    return `${er}${ap && !ap.ok ? '<p class="bad">그새 광고 값이 바뀌었어요. 지금 값으로 새로 올릴게요.</p>' : ''}<div class="btns">${ap && !table ? `<button type="button" class="bt ok" data-open="${i}">바꿀 값 보기</button>` : `<button type="button" class="bt ok" data-ok="1" ${ap && !ap.ok ? 'disabled' : ''}>승인</button>`}<button type="button" class="bt" data-no="1">안 함</button></div>`;
  }
  const state = (c) => { const x = c.raw, ap = x.apply; return c.dec === '반려' ? '하지 않기로 하셨어요' : c.dec ? `나중에 다시${x.hold_until ? `: ${mdw(x.hold_until)}에 올라와요` : ''}` : c.stage === 'stop' ? `멈췄어요: ${x.status_reason || ''}` : c.stage === 'noone' ? '아직 맡은 사람이 없어요' : c.wait ? '지금 값을 확인하는 중이에요. 바꿀 값과 함께 정하실 것에 올릴게요' : c.stage === 'work' ? (ap ? (ap.stuck ? '승인하신 지 5분이 넘었는데 아직 안 바뀌었어요' : '네이버 광고를 바꾸는 중이에요') : x.status === '진행중' ? '하는 중' : '시작 전') : seen1(c); };
  /* 끝낸 일: 확인해 보니 어땠는지. 아직 확인 전이면 언제 보는지 */
  const seen1 = (c) => { const x = c.raw, k = x.checks.filter((y) => y.verdict).slice(-1)[0]; return c.out === '되돌림' ? x.result || '원래 값으로 되돌렸어요' : k ? `${k.verdict}${k.result ? `: ${k.result}` : ''}` : c.stage === 'watch' ? `끝냈어요${c.next ? `. ${mdw(c.next)}에 효과를 확인해요` : ''}` : x.result || '끝났어요'; };
  /* 얼마나 좋아졌는지: 확인할 때 저장한 숫자(하루 평균)만 쓴다. 없으면 아무 말도 하지 않는다 */
  function gain(x) {
    const g = gainOf(x); if (!g) return '';
    return `<div class="gn ${g.d >= 0 ? 'up' : 'dn'}"><b>하루 매출 ${won(g.b.sales)} → ${won(g.a.sales)}</b><small>${g.a.roas != null && g.b.roas != null ? `ROAS ${pct(g.b.roas)} → ${pct(g.a.roas)}, ` : ''}${g.days}일 평균</small></div>`;
  }
  /* 맨 위 "가장 급한 것" 칸의 버튼. 정할 수 없는 것(멈춤, 늦음, 나빠진 결과)은 자세히 보기로 */
  function qact(r) {
    const { c } = r;
    if (c.stage === 'ask') return `<p class="af">${no === c.id ? '이번에는 어떻게 할까요?' : after(c)}</p>${acts(c)}`;
    if (c.stage === 'noone') return `<p class="af">맡을 사람을 정해 주세요</p>${acts(c)}`;
    return `<p class="${c.stage === 'stop' || c.bad || (r.u && r.u.red) ? 'no' : 'af'}">${c.stage === 'work' && !c.raw.apply ? `${esc(c.who)}${c.who === 'Claude' ? '' : ' 님'}: ` : ''}${esc(c.bad && c.stage !== 'stop' ? '약속한 기준대로 할지 봐 주세요' : state(c))}</p><div class="btns one"><button type="button" class="bt" data-open="${c.id}">자세히 보기</button></div>`;
  }

  /* ── 말풍선: 할 일 한 건 ── */
  function panel(r) {
    const { c } = r, x = c.raw, i = c.id, adm = D.admin, ap = x.apply, can = adm && c.stage === 'ask' && !c.dec, inline = can || (adm && c.stage === 'noone'), [wt, late] = when(r);
    if (can && ap) seen.set(i, ap.print);                                      // 이 표를 띄웠다는 표시. 승인은 이 지문으로만 보낸다
    let foot = '';
    if (busy && !inline) foot = '<p class="dimp" role="status">저장하는 중이에요</p>';
    else if (rv) foot = `<h4>바꾸기 전 값으로 되돌려요</h4>${rows(rv)}<footer><button type="button" class="bt ok" data-rv2="1">이대로 되돌리기</button><button type="button" class="bt" data-rvx="1">그만두기</button></footer>`;
    else if (inline) foot = `<p class="af">${no === i ? '이번에는 어떻게 할까요?' : after(c)}</p>${acts(c, true)}`;
    else if (re === i) foot = `<p class="q">누구에게 맡길까요?</p>${staff('as', cancel)}`;
    else if (adm) {
      const b = [];
      if (c.dec) b.push('<button type="button" class="bt" data-undo="1">다시 정하기</button>');
      else if (ap && ap.stuck) b.push('<button type="button" class="bt ok" data-resume="1">이어서 바꾸기</button>');
      else if (x.applied_at && !x.reverted_at) b.push('<button type="button" class="bt" data-rv="1">원래 값으로 되돌리기</button>');
      else if (!ap && ['work', 'stop'].includes(c.stage)) { if (c.stage === 'work' && x.status === '대기') b.push('<button type="button" class="bt" data-undo="1">승인 취소하기</button>'); b.push('<button type="button" class="bt" data-re="1">다른 사람에게 맡기기</button>'); }
      if (c.bad && !ap && !c.dec) b.push(`<button type="button" class="bt" data-go="boss" data-bn="${esc(c.brand)}" data-tx="${esc(`${c.t} 되돌리기`)}">되돌리라고 시키기</button>`);
      foot = b.length ? `<footer>${b.join('')}</footer>` : '';
    }
    const bad = c.stage === 'stop' || c.stage === 'noone' || (ap && ap.stuck) || c.bad;
    return `<div class="pn" role="dialog" aria-label="${esc(c.ez)}" data-id="${i}"><header><span class="br">${esc(c.brand)}</span>${mark(c)}${wt && r.a.lv < 2 ? `<span class="${late ? 'no' : ''}">${wt}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>
    <h3 tabindex="-1">${esc(c.ez)}</h3>${c.ask ? `<p class="qt"><small>시키신 말</small>"${esc(c.ask)}"</p>` : x.asked_text && c.by ? `<p class="qt">"${esc(x.asked_text)}"</p>` : ''}${c.w ? `<p class="wy">${esc(c.w)}</p>` : ''}${ap ? rows(ap) + (can && ap.ok && ap.live_at ? `<p class="dimp">${hm(ap.live_at)}에 읽은 값이에요. 누르시면 한 번 더 확인하고, 다르면 바꾸지 않아요.</p>` : '') : ''}
    ${can ? '' : `<p class="${bad ? 'bad' : 'good'}">${x.worker && ['work', 'stop'].includes(c.stage) && !ap ? `${esc(c.who)}${c.who === 'Claude' ? '' : ' 님'}: ` : ''}${esc(state(c))}</p>${gain(x)}`}${c.bad && x.back && x.back !== '해당 없음' ? `<p class="nxt"><b>약속한 기준</b>${esc(x.back)}</p>` : ''}${more(x, can)}${msg && !inline ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}${foot}</div>`;
  }
  /* ── 말풍선: 광고주 한 곳. 돈은 관제 화면 자료에 있는 것만, 없으면 모름 ── */
  function bpanel(o) {
    const T = V.T, day = T && !T.old ? '어제' : T ? mdw(T.day) : '', n = (k, v, s, c = '') => `<div><small>${k}</small><b>${v}</b><em class="${c}">${s}</em></div>`;
    const nums = o.kind !== 'data' ? '' : `<div class="nums">${n(day, o.y == null ? '모름' : won(o.y), o.y == null ? '자료가 없어요' : o.w == null ? '지난주 자료 없음' : `지난주 같은 요일 ${won(o.w)}`)}${n(`최근 ${o.days}일 매출`, won(o.a), `앞 ${o.days}일보다 ${dwon(o.d)}`, way(o.d))}${n(`ROAS, ${o.days}일`, o.roas == null ? '모름' : pct(o.roas), o.goal ? `목표 ${pct(o.goal)}${o.roas != null && o.roas < o.goal ? ' 아래' : ''}` : '목표 모름', o.goal && o.roas != null && o.roas < o.goal ? 'dn' : '')}</div>${bars(o.bars, `하루 매출, 최근 14일 · 가장 많은 날 ${won(Math.max(...o.bars.map((x) => x || 0)))}`)}`;
    const tag = o.kind === 'data' ? `<span class="br ${way(o.d)}">최근 ${o.days}일 ${dwon(o.d)}</span>` : o.kind === 'new' ? '<span class="br new">새로 맡음</span>' : o.kind === 'co' || o.kind === 'all' ? '' : '<span class="br">매출 자료 없음</span>';
    const none = o.kind === 'none' ? `<p class="wy">광고 자료가 아직 연결되지 않아 매출을 몰라요.${o.last ? ` 마지막 자료는 ${esc(o.last)}이에요.` : o.seen ? ` 일일보고에는 ${mdw(o.seen)}에 마지막으로 나왔어요.` : ''}</p>` : o.kind === 'new' ? `<p class="wy">새로 맡은 곳이에요.${o.starts ? ` ${mdw(o.starts)}에 시작해요.` : ''}</p>` : o.kind === 'all' ? '<p class="wy">모든 광고주에게 해당하는 일이에요.</p>' : '';
    return `<div class="pn" role="dialog" aria-label="${esc(o.n)}"><header>${tag}${o.own ? `<span>담당 ${esc(o.own)}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header><h3 tabindex="-1">${esc(o.n)}</h3>${o.off ? '<p class="bad">비즈머니가 없어 광고가 꺼져 있어요. 충전하면 다시 나가요.</p>' : ''}${o.cut ? `<p class="bad">최근 ${o.cut}일 자료가 안 들어왔어요.</p>` : ''}${nums}${none}${o.say ? `<p class="wy">${o.say}</p>` : ''}${o.act ? `<p class="nxt"><b>Claude가 권하는 일</b>${o.act}</p>` : ''}
    ${o.r.map((r) => `<button type="button" class="ln" data-open="${r.c.id}"><b>${esc(r.c.ez)}</b><small class="${r.c.bad || (r.u && r.u.red) ? 'no' : ''}">${esc(r.c.dec ? state(r.c) : [BANDS.find((b) => b[0] === band(r.c))[1], ...sub(r, o.own).filter(Boolean)].join(' · '))}</small></button>`).join('')}<footer><button type="button" class="bt" data-go="boss" data-bn="${esc(o.n === '공통' ? '' : o.n)}">일 시키기</button></footer></div>`;
  }

  /* ── 대표 화면: 맨 위 세 가지, 나무, 할 일이 없는 광고주 ── */
  function view() {
    const day = today(), W = WALL ? WALL.brands : [], { C, R } = clients(W, D.brands, join(D.cards.filter(alive).map((c) => adapt(c, day))), `${day}T12:00`), Q = queue(R, day);
    /* 시트: 꺼져 있으면 표시를 모두 숨긴다. 5분 넘게 소식이 없으면 끊긴 것(서버가 알려 주고, 그 뒤로 흐른 시간은 여기서 센다). 주소는 구글 문서 주소일 때만 연다 */
    const now = Date.now(), sheet = SH && SH.on ? { check: SH.check || [], ok: /^https:\/\/docs\.google\.com\//.test(SH.url || ''), late: !!SH.late || (!!SH.seen && clock() - skew - new Date(SH.seen) > 5.5 * 6e4), seenAt: SH.seen ? hm(SH.seen) : '' } : null;
    if (qi >= Q.length) qi = 0;
    if (orderDay !== day) { order.length = 0; orderDay = day; }
    const P = { W: host.clientWidth || 340, today: day, R, C, T: WALL ? total(W, iso(WALL.day), day) : null, Q, qi, who: people(R, day), pick, open: sel, top: Q[qi] ? Q[qi].c.id : 0, wide, order, off, offN: R.filter((r) => r.c.dec).length, flash, qact: Q[qi] ? qact(Q[qi]) : '', sheet, glyph: !(SH && SH.on === false), born: [...born].filter((x) => now - x[1] < NEW).map((x) => x[0]) };
    const out = WALL && WALL.off && WALL.off.length ? `<p class="bad">비즈머니가 없어 광고가 꺼진 곳: ${WALL.off.map((x) => x.brand).join(', ')}</p>` : '';
    return { ...P, html: `${hero(P)}${out}${tree(P)}${rest(P)}<p class="asof">할 일은 <b>${hm(okAt || D.at)}</b>에 확인했어요${P.T ? ` · 매출 자료는 ${mdw(P.T.day)}까지` : ''}${sheet && sheet.seenAt ? ` · 시트 소식은 ${sheet.seenAt}까지` : ''}</p>` };
  }
  /* 직원: 승인된 내 일과 내가 올린 것 */
  function mine() {
    const R = rank(D.cards.filter(alive).map((c) => adapt(c, today())), `${today()}T12:00`), a = R.filter((r) => r.c.raw.owner_id === D.me && !['end'].includes(r.c.stage)), up = R.filter((r) => r.c.raw.owner_id !== D.me);
    return `<div class="my">${a.map((r) => { const { c } = r, x = c.raw, v = x.view || {}, on = sel === c.id, fin = x.status === '완료'; return `<article data-id="${c.id}"><header><span class="br">${esc(c.brand)}</span>${c.due ? `<span class="${r.u && r.u.red ? 'no' : ''}">${mdw(c.due)}까지${c.due < today() && !fin ? ', 지남' : ''}</span>` : ''}<span>${esc(fin ? '끝냄, 효과 보는 중' : x.status === '대기' ? '시작 전' : x.status)}</span></header><h3>${esc(c.full)}</h3>${v.one ? `<p class="wy">${esc(v.one)}</p>` : ''}<p class="to">${esc(v.to || x.change)}</p>${x.status_reason && x.status === '보류' ? `<p class="bad">${esc(x.status_reason)}</p>` : ''}${more(x)}
      ${on && ask === '완료' ? `<textarea class="ip" rows="2" data-m="1" maxlength="500" aria-label="결과" placeholder="무엇을 얼마로 바꿨는지, 몇 시에 했는지">${esc(f.memo || '')}</textarea>` : ''}${on && ask === '보류' ? `<div class="why2">${chips(STAY, 'stay')}</div>` : ''}${on && msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}
      ${fin ? '' : `<footer>${on && ask ? `${ask === '완료' ? '<button type="button" class="bt ok" data-st="완료">완료로 저장</button>' : ''}<button type="button" class="bt" data-askx="1">그만두기</button>` : `${x.status !== '진행중' ? '<button type="button" class="bt ok" data-st="진행중">시작</button>' : '<button type="button" class="bt ok" data-sa="완료">완료</button>'}${x.status !== '보류' ? '<button type="button" class="bt" data-sa="보류">보류</button>' : ''}`}</footer>`}</article>`; }).join('') || '<p class="nm2">지금 맡은 일이 없어요.</p>'}</div>
    ${up.length ? `<h2 style="margin-top:26px">내가 올린 것</h2>${up.map((r) => `<div class="tkr"><span class="tw"><small>${esc(r.c.brand)}</small><b>${esc(r.c.t)}</b></span><span>${esc(r.a.b)}${r.c.raw.hold_reason ? `: ${esc(r.c.raw.hold_reason)}` : ''}</span></div>`).join('')}` : ''}`;
  }
  /* 등록: 시키실 일, 광고주 요청, 직원 제안, 새 광고주 */
  function form() {
    const kinds = D.admin ? ['boss', 'client', 'staff', 'move'] : ['client', 'staff']; if (!kinds.includes(reg)) reg = kinds[0];
    const N = { boss: '시키실 일', client: '광고주 요청', staff: '직원 제안', move: '새 광고주' }, W = WALL ? WALL.brands : [], bs = [...new Set([...(V ? V.C.map((o) => o.n) : W.map((b) => b.name)), ...(D.brands || []).map((b) => b.brand), ...D.cards.map((c) => c.brand)])].filter((b) => b !== '공통').sort((a, b) => a.localeCompare(b, 'ko')), ok = reg === 'move' ? f.name : f.text && (f.brand || reg === 'boss');
    const pk1 = (k, a) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${(f[k] || '') === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
    return `<div class="seg wrap rgs">${kinds.map((k) => `<button type="button" aria-pressed="${reg === k}" data-rg="${k}">${N[k]}</button>`).join('')}</div><div class="regi form">${reg === 'move' ? `<div class="fl2"><b>광고주 이름</b><input class="ip" data-r="name" maxlength="40" value="${esc(f.name || '')}" placeholder="스토어 이름"></div><div class="fl2"><b>시작하는 날</b><input class="ip" type="date" data-r="starts" value="${esc(f.starts || today())}"></div>` : `<div class="fl2"><b>광고주</b><select data-r="brand"><option value="">${reg === 'boss' ? '공통' : '고르기'}</option>${bs.map((b) => `<option ${f.brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div><div class="fl2"><b>${reg === 'staff' ? '무엇을, 왜' : reg === 'client' ? '요청받은 내용' : '무엇을'}</b><textarea rows="3" data-r="text" maxlength="1000" placeholder="첫 줄이 할 일의 이름이 돼요">${esc(f.text || '')}</textarea></div><div class="fl2"><b>언제까지</b>${pk1('due', [[plus(0), '오늘'], [plus(1), '내일'], [plus(3), mdw(plus(3))], [plus(7), mdw(plus(7))], ['', '정하지 않음']])}</div>`}
    ${D.admin ? `<div class="fl2"><b>누가</b>${pk1('owner', [...(D.people || []).map((p) => [p.id, p.name]), ['', '나중에 정하기']])}</div>` : ''}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="fl2"><button type="button" class="bt ok" data-add="1" ${ok && !busy ? '' : 'disabled'}>등록</button> <span class="dimp">${{ boss: '바로 담당에게 가요', client: '정하실 것으로 올라가요', staff: '정하실 것으로 올라가요', move: '첫 할 일 4건이 생겨요. 비밀번호는 넣지 마세요' }[reg]}</span></div></div>`;
  }

  /* ── 그리기 ── */
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const spots = () => new Map($$('.nd[data-open]').map((e) => [e.dataset.open, e.getBoundingClientRect()]));
  /* 화면 밖에 있는 할 일은 가운데로 데려온다 */
  const reveal = (i) => { const e = $(`.nd[data-open="${i}"]`); if (e && e.scrollIntoView) { const r = e.getBoundingClientRect(); if (r.top < 70 || r.bottom > window.innerHeight - (opt.bottom || 0) - 20) e.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); } return e; };
  /* 자리가 바뀐 동그라미는 옛 자리에서 새 자리로 미끄러지고, 새로 생긴 것은 살짝 커지며 나타난다 */
  function glide(old) {
    if (!old.size || still()) return;
    $$('.nd[data-open]').forEach((e) => {
      const a = old.get(e.dataset.open) || old.get(e.dataset.from), b = e.getBoundingClientRect(); if (!e.animate || !b.width) return;   // 값 확인을 마친 지시는 시키신 일이 있던 자리에서 올라온다
      if (!a || !a.width) return e.animate([{ opacity: 0, transform: 'scale(.88)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
      const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 3) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  /* 말풍선을 누른 동그라미 옆에 둔다. 오른쪽이 좁으면 왼쪽, 자리를 모르면 CSS가 정한 자리 */
  function place() {
    const p = $('.pn'); if (!p || p.classList.contains('dr') || host.classList.contains('ph')) return;
    const r0 = sel && V && V.R.find((x) => x.c.id === sel), all = (n) => $$('[data-b]').filter((x) => x.dataset.b === n && !p.contains(x)), mi = (n) => all(n).find((x) => x.classList.contains('lk') === btop) || all(n)[0];   // 접힌 광고주("그 밖")의 할 일은 그 이름 옆에
    const top = sel && btop && $('.h2 .t'), a = sel ? top || $(`.nd[data-open="${sel}"]`) || (r0 && mi(r0.c.brand)) || $('.h2') : mi(bsel), r = a && a.getBoundingClientRect(); if (!r || !r.width) return;
    const w = p.offsetWidth, h = p.offsetHeight, vw = window.innerWidth, vh = window.innerHeight - (opt.bottom || 0); let x = r.right + 14, y = r.top - 14;
    if (x + w > vw - 10) x = r.left - 14 - w;
    if (x < 10 || top) { x = Math.max(10, Math.min(vw - w - 10, r.left)); y = r.bottom + 10; }   // 옆에 자리가 없거나 맨 위 칸에서 열었으면 그 아래에
    p.style.left = `${Math.round(x)}px`; p.style.top = `${Math.round(Math.max(10, Math.min(y, vh - h - 10)))}px`; p.style.right = 'auto';
  }
  function render() {
    if (gone) return;
    if (!D) { host.innerHTML = err ? `<div class="regi"><b>${err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</b><p class="dimp">${esc(err.message)}</p><button type="button" class="bt" data-re0="1">다시 열기</button></div>` : '<p class="dimp">할 일을 불러오는 중이에요</p>'; return; }
    const y = window.scrollY, pt = $('.pn') ? $('.pn').scrollTop : 0, dt0 = $('.pn details') && $('.pn details').open, old = spots(), ph = (host.clientWidth || 340) <= 820; let h;
    host.classList.toggle('ph', ph);
    if (D.admin) { V = view(); h = V.html; } else h = `<div class="top"><button type="button" aria-pressed="${tab === 'main'}" data-tab="main">내 할 일</button><button type="button" aria-pressed="${tab === 'reg'}" data-tab="reg">등록하기</button><em>${hm(D.at)}에 읽음</em></div>${tab === 'reg' ? form() : mine()}`;
    host.innerHTML = `${D.on ? '' : '<p class="pre">미리보기예요. 버튼은 정식으로 열리면 눌러져요.</p>'}${err ? `<p class="bad">새 내용을 읽지 못했어요. ${esc(err.message)}${okAt ? ` 지금 보이는 것은 ${hm(okAt)}에 읽은 것이에요.` : ''}</p>` : ''}${h}${toast ? `<div class="ts" role="status"><span>${esc(toast.t)}</span>${toast.ids ? `<button type="button" class="lnk" data-undos="${toast.ids.join()}">되돌리기</button>` : ''}${toast.see ? `<button type="button" class="lnk" data-see="${toast.see}">보기</button>` : ''}<button type="button" class="lnk" data-tx="1" aria-label="알림 닫기">✕</button></div>` : ''}`;
    if (D.admin) {
      const r = sel && V.R.find((x) => x.c.id === sel), o = bsel && V.C.find((x) => x.n === bsel), box = document.createElement('div'), dim = '<div class="dimb" data-close="1"></div>';
      if (tab === 'reg') box.innerHTML = `${dim}<div class="pn dr" role="dialog" aria-label="등록하기"><header><span class="br">등록하기</span><button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>${form()}</div>`;
      else if (r) box.innerHTML = (ph ? dim : '') + panel(r); else if (o) box.innerHTML = (ph ? dim : '') + bpanel(o);
      if (box.innerHTML) { host.append(box); const p = $('.pn'), d = $('.pn details'); if (d && dt0) d.open = true; p.scrollTop = pt; }
    }
    if (window.scrollY !== y) window.scrollTo(0, y);
    if (toast !== shown) { shown = toast; clearTimeout(hide); if (toast && !toast.keep) { const t = toast; hide = setTimeout(() => { if (toast !== t) return; toast = shown = null; const e = $('.ts'); if (e) e.remove(); }, opt.toast || 9000); } }
    place(); glide(old); flash = []; stale = false;
  }
  /* 달라진 것이 없을 때는 "언제 확인했는지"만 고쳐 쓴다 */
  const stamp = () => { const e = $('.asof b'); if (e && okAt) e.textContent = hm(okAt); };

  /* ── 누르기 ── */
  const clear = () => { ask = ''; msg = ''; edit = null; no = 0; pk = 0; re = 0; at0 = 0; rv = null; };
  const shut = () => { const i = sel, n = bsel; sel = 0; bsel = ''; if (D && D.admin) tab = 'main'; clear(); seen.clear(); render(); const b = i ? $(`.nd[data-open="${i}"]`) : $$('[data-b]').find((x) => x.dataset.b === n); if (b) b.focus({ preventScroll: true }); };
  async function run(fn, done, i = sel || 1) {
    if (busy) return; busy = i; at0 = i; msg = ''; toast = null; render();
    try { const r = await fn(); busy = 0; if (done) await done(r); } catch (e) { busy = 0; await load(true); msg = e.message; render(); }
  }
  /* 끝나면 말풍선을 닫고 다시 읽는다. ids는 방금 움직인 할 일: 그림에서 잠깐 빛나고, undo면 알림에 되돌리기가 붙는다 */
  async function done(t, ids, undo = true) { sel = 0; bsel = ''; if (D.admin) tab = 'main'; clear(); seen.clear(); toast = { t, ids: undo ? ids : null }; flash = ids || []; await load(); }
  /* 광고에 보낸 뒤에는 결과가 카드에 적힐 때까지 3초마다 다시 읽는다 */
  function follow(id, until, t) {
    toast = { t, keep: true }; clearTimeout(wait); let n = 0;
    const go = async () => { if (gone) return; await load(true); const c = D && D.cards.find((x) => x.id === id); if (c && until(c)) { toast = { t: `${c.brand}: ${c.result && c.status !== '보류' ? c.result : c.status_reason || c.result || '끝났어요'}` }; flash = [id]; return render(); } if (++n < 20) { wait = setTimeout(go, opt.wait || 3000); } else { toast = { t: '아직 결과가 안 왔어요. 진행 중에서 확인해 주세요' }; render(); } render(); };
    wait = setTimeout(go, opt.wait || 3000);
  }
  const find = (i = sel) => D.cards.find((c) => c.id === i);
  const open = (i) => { sel = i; bsel = ''; tab = 'main'; clear(); toast = null; render(); const h = $('.pn h3'); if (h) h.focus({ preventScroll: true }); };
  function approve(i, own) {
    const c = find(i), ck = edit && sel === i ? c.checks.map((k, j) => ({ days: k.days, what: k.what, rule: edit[j].trim() || k.rule })) : null, sent = '네이버에 보냈어요. 결과를 기다리는 중이에요';
    if (c.apply && !(sel === i && seen.has(i))) return open(i);                // 바뀔 값의 표를 보기 전에는 승인을 보내지 않는다
    if (!c.apply && !c.worker && !own) { pk = i; no = 0; msg = ''; return render(); }
    return run(() => api.call('flow_approve', { p_id: i, p_print: c.apply ? seen.get(i) : null, p_checks: ck, p_owner: own || null }), async (r) => { if (r.apply) { await done(sent, [i], false); follow(i, (x) => x.status !== '진행중', sent); render(); } else await done(`승인했어요. ${nim(r.worker)} 해요`, [i]); }, i);
  }
  async function click(e) {
    const o = e.target.closest('[data-open],[data-close],button');
    if (!o || !host.contains(o)) { if ((sel || bsel) && host.contains(e.target) && !e.target.closest('.pn')) shut(); return; }
    const d = o.dataset;
    if (d.close) return shut();
    if (d.re0) return load();
    if (d.tab) { tab = d.tab; sel = 0; bsel = ''; clear(); toast = null; return render(); }
    if (d.go) { tab = 'reg'; reg = d.go; f = d.bn ? { brand: d.bn, text: d.tx || '' } : {}; toast = null; clear(); sel = 0; bsel = ''; render(); const t = $('.pn [data-r]'); if (t) t.focus({ preventScroll: true }); else window.scrollTo(0, 0); return; }
    if (d.sheet) { const u = SH && SH.on && SH.url; if (u && /^https:\/\/docs\.google\.com\//.test(u)) (opt.open || ((x) => window.open(x, '_blank', 'noopener')))(u); return; }   // 시트는 새 탭에서. 구글 문서 주소가 아니면 열지 않는다
    if (d.see) { const e = reveal(+d.see); if (e) { e.classList.remove('fl'); e.getBoundingClientRect(); e.classList.add('fl'); } return; }
    if (d.open) { const i = +d.open; if (sel === i) return shut(); btop = !!o.closest('.h2'); if (o.closest('.h4')) reveal(i); return open(i); }
    if (d.tx) { toast = null; return render(); }
    if ('pick' in d) { const [k, ...v] = d.pick.split(':'); pick = !k || (pick && pick.k === k && pick.v === v.join(':')) ? null : { k, v: v.join(':') }; return render(); }
    if (d.next) { qi += 1; no = pk = 0; msg = ''; return render(); }
    if (d.off) { off = !off; return render(); }
    if (d.wide) { wide[d.wide] = !wide[d.wide]; return render(); }
    if (d.b) { if (bsel === d.b) return shut(); bsel = d.b; btop = o.classList.contains('lk'); sel = 0; tab = 'main'; clear(); toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }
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
    if (d.x) { no = pk = re = 0; msg = ''; return render(); }
    if (d.re) { re = cid; msg = ''; return render(); }
    if (d.later) return run(() => api.call('flow_hold', { p_id: cid, p_reason: LATER, p_until: plus(3) }), () => done(`${mdw(plus(3))}에 다시 올릴게요`, [cid]), cid);
    if (d.never) return run(() => api.call('flow_reject', { p_id: cid, p_reason: NOT }), () => done('하지 않기로 했어요', [cid]), cid);
    if (d.undo) { const i = sel; return run(() => api.call('flow_undo', { p_id: i }), () => done('정하실 것으로 돌렸어요', [i], false)); }
    if (d.undos) { const a = d.undos.split(',').map(Number); return run(async () => { for (const i of a) await api.call('flow_undo', { p_id: i }); }, () => done('되돌렸어요', a, false)); }
    if (d.as) return run(() => api.call('flow_assign', { p_id: cid, p_owner: d.as }), (r) => done(`${r.worker} 님에게 맡겼어요`, [cid], false), cid);
    if (d.resume) return run(() => api.call('flow_resume', {}), async (t) => { await done(t); follow(cid, (x) => x.status !== '진행중', t); }, cid);
    if (d.rv) return run(() => api.call('flow_revert_view', { p_id: sel }), (r) => { rv = r; render(); });
    if (d.rv2) { const i = sel, p = rv.print; return run(() => api.call('flow_revert', { p_id: i, p_print: p }), async () => { await done('되돌리는 중이에요'); follow(i, (x) => x.reverted_at, '되돌리는 중이에요'); render(); }); }
    if (d.sa) { sel = +o.closest('article').dataset.id; ask = d.sa; msg = ''; f.memo = ''; return render(); }
    if (d.st || d.stay) { const i = +o.closest('article').dataset.id, s = d.stay ? '보류' : d.st, m = d.stay || (s === '완료' ? (f.memo || '').trim() : null); sel = i; if (s === '완료' && !m) { msg = '바꾼 값과 시각을 적어 주세요'; return render(); } return run(() => api.status(i, s, m), () => done(s === '완료' ? '저장했어요. 잘 됐는지는 정한 날에 다시 봐요' : '저장했어요')); }
    if (d.add) { const p = reg === 'move' ? { source: 'move', brand: f.name, starts: f.starts || today(), owner: f.owner || '' } : { source: reg, brand: f.brand || '공통', text: f.text, due: f.due || '', owner: f.owner || '' }, k = reg; return run(() => api.call('flow_add', { p }), async (r) => { f = {}; tab = 'main'; await done(k === 'move' ? `${p.brand.trim()}: 첫 할 일 4건을 만들었어요` : k === 'boss' ? '시켰어요. 바로 진행 중에 넣었어요' : '등록했어요. 정하실 것에 올렸어요', r && r.id ? [r.id] : null, false); }); }
  }
  /* 휴대폰: 광고주 이름으로 바로 가기. 할 일이 있는 곳은 그 자리로, 없는 곳은 그 광고주 말풍선으로 */
  const jump = (n) => { const h = $$('.pc .hd[data-b]').find((x) => x.dataset.b === n); if (!n) return; if (!h) { bsel = n; sel = 0; btop = false; clear(); toast = null; return render(); } const box = h.closest('.pc') || h; if (box.scrollIntoView) box.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); $('[data-jump]').value = ''; };
  const input = (e) => { const t = e.target, d = t.dataset; if (d.jump) return jump(t.value); if (d.i) edit[+d.i] = t.value; if (d.m) f.memo = t.value; if (d.r) { f[d.r] = t.value; const b = $('[data-add]'); if (b) b.disabled = !(reg === 'move' ? (f.name || '').trim() : (f.text || '').trim().length > 1 && (f.brand || reg === 'boss')); } };
  const key = (e) => { if (e.key === 'Escape' && (sel || bsel || tab === 'reg') && D && D.admin) shut(); };
  let rs = 0, ow = 0; const size = () => { clearTimeout(rs); rs = setTimeout(() => { if (host.clientWidth !== ow && !typing()) { ow = host.clientWidth; render(); } }, 120); };
  const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null;   // 세로 스크롤 막대가 생겨 폭이 줄 때도 다시 그린다
  const scroll = (e) => { if ((sel || bsel) && !(e.target.closest && e.target.closest('.pn'))) place(); };   // 스크롤해도 말풍선은 누른 것 옆에
  host.addEventListener('click', click); host.addEventListener('input', input); host.addEventListener('toggle', place, true); document.addEventListener('keydown', key); window.addEventListener('resize', size); window.addEventListener('scroll', scroll, true); if (watch) watch.observe(host);
  /* ── 거의 바로 뜨게 ──
     5초마다 "달라졌는지"만 묻고(pulse), 글자가 달라졌을 때만 할 일과 시트를 다시 읽는다. 화면이 가려져 있으면 쉬고, 돌아오면 바로 읽는다
     그 함수가 없거나 답이 없으면 예전처럼 every(60초)마다 통째로 읽는다. 직원 화면은 늘 그렇게 한다 */
  async function beat() {
    if (gone || document.hidden || reading || pm !== 'on' || !D || !D.admin) return;
    reading = true;
    try { const s = await api.pulse(), ch = s !== sig; sig = s; okAt = clock(); if (ch || err) await read(true); else if (stale && !held()) render(); else stamp(); } catch (e) { pm = e.none ? 'off' : 'down'; await read(true); }
    reading = false;
  }
  let turn = 0;
  async function slow() {
    if (gone || document.hidden) return;
    if (++turn % 30 === 0) await loadWall();
    if (pm === 'on' && D && D.admin) { if (turn % 5 === 0) return load(true); if (!held()) render(); return; }   // 묻는 중에도 5번에 한 번은 통째로 읽는다: 시간이 지나야 달라지는 것(광고 적용이 늦어짐, 시트 소식이 끊김)
    if (pm === 'down' && D && D.admin) { try { sig = await api.pulse(); pm = 'on'; } catch (e) { if (e.none) pm = 'off'; } }
    await read(true);
  }
  const back = () => { if (!document.hidden && D && !reading) load(true); };
  document.addEventListener('visibilitychange', back);
  render(); (async () => { reading = true; await Promise.all([loadWall(), read()]); if (pm === 'on' && D && D.admin) { try { sig = await api.pulse(); } catch (e) { pm = e.none ? 'off' : 'down'; } } reading = false; ow = host.clientWidth; render(); })();
  poll = setInterval(slow, opt.every || 60000); const tick = setInterval(beat, opt.pulse || 5000);
  return { stop() { gone = true; clearInterval(poll); clearInterval(tick); clearTimeout(wait); clearTimeout(rs); clearTimeout(hide); clearTimeout(fade); if (watch) watch.disconnect(); host.removeEventListener('click', click); host.removeEventListener('input', input); host.removeEventListener('toggle', place, true); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', back); window.removeEventListener('resize', size); window.removeEventListener('scroll', scroll, true); host.classList.remove('fb', 'ph'); host.style.removeProperty('--btm'); host.innerHTML = ''; }, load, wall: loadWall };
}
