// ============================================
// 의견, 직원 제안, Claude의 대신 답, 브랜드별로 배운 것. 그리기와 누르기는 여기, 나무와 말풍선은 board.js
//   서버에 이 기능이 없으면(flow_talks가 없음) on()이 거짓이고, 화면은 예전 그대로 돈다
//   한 칸이면 된다: 말풍선 아래의 글 칸 하나. 승인, 미루기, 하지 않기를 누르면 적은 말이 함께 가고, 말만 보낼 수도 있다
//   누가 무엇을 볼 수 있는지는 서버가 정한다. "Claude만 보기"로 하신 말은 서버가 직원에게 아예 주지 않는다
// ============================================
import { esc, mdw, polite } from './model.js';

const TOPIC = { 운영: '운영법', 관리: '관리법', 위기: '위기 대처법' };
const ACT = { 승인: '승인하며', 보류: '미루며', 반려: '안 하기로 하며', '대신 답': '대신 답함', 올림: '그때와 달라진 점', 뒤집기: 'Claude의 답을 거두며', '다시 올림': '다시 올리며' };
const PAST = { 반려: '안 하기로 하셨어요', '하는 중': '지금 하고 있는 일이에요', 끝: '하고 끝낸 일이에요', 미룸: '미뤄 두셨어요', 기다림: '이미 올라와서 기다리는 중이에요', 되돌림: '했다가 되돌린 일이에요' };
const dec = (v) => (PAST[v] || v), nl = (t) => esc(t).replace(/\n/g, '<br>');

/* c: { api, hm, D() 할 일 자료, run(보내기, 끝나면, 번호), done(알림, 번호들, 되돌리기), render(), open(번호), shut(), typing() } */
export function talks(c) {
  const { api, hm } = c, say = {}, hush = {}; let K = null, dead = !api.talks, panel = '', lb = '전체', list = null, lerr = '', fix = null, fixT = '', teach = '', topic = '운영', all = {}, sim = null, simT = 0, simN = 0, simK = '', still = {};
  const adm = () => !!(c.D() && c.D().admin), me = () => (c.D() || {}).me, on = () => !!K, of = (i) => (K && K.cards[i]) || null;
  const live = (i) => { const t = of(i); return !!(t && t.answer && t.answer.live); };                                // Claude가 대신 답해 닫혀 있는 제안
  const text = (i) => (say[i] || '').trim();
  const name = (k) => (k.role === 'claude' ? 'Claude' : k.role === 'boss' ? (adm() ? '나' : '대표님') : adm() ? `${k.who} 님` : k.who);
  const call = (n, a) => api.call(n, a);

  async function read() {
    if (dead) return;
    try { K = await api.talks(); } catch (e) { if (e.none) { dead = true; K = null; } }                              // 못 읽은 날에는 앞에 읽은 것을 그대로 둔다
  }

  /* ── 조각 ── */
  const words = (w) => w.map((x) => `<q>${nl(x.t)}</q><small>${adm() ? '' : '대표님, '}${mdw(x.on)}${x.hush ? ' · Claude만 보기로 하신 말' : ''}</small>`).join('');
  function pastBox(p, head) {
    return `<div class="tkp"><b>${head}</b><span>${esc(p.title)}</span><small>${p.by && p.by !== 'Claude' ? `${esc(p.by)} 님, ` : ''}${mdw(p.made)}에 올림 · ${mdw(p.on)} ${dec(p.verdict)}</small>${p.words && p.words.length ? words(p.words.slice(0, 3)) : p.verdict === '반려' ? '<small>까닭은 적혀 있지 않아요</small>' : ''}${p.result ? `<small>한 일: ${esc(p.result)}</small>` : ''}${p.check ? `<small>확인한 결과: ${esc(p.check)}</small>` : ''}${p.flip ? '<small>방향이 반대인 제안이에요</small>' : ''}</div>`;
  }
  const bubble = (k) => `<div class="tk ${k.role}"><small><b>${esc(name(k))}</b>${k.act && ACT[k.act] ? ` ${ACT[k.act]}` : ''} · ${hm(k.at)}${k.hush ? '<i>Claude만 보기</i>' : ''}</small><p>${nl(k.t)}</p></div>`;
  /* 카드 한 장의 오간 말과 붙어 있는 지난 제안 */
  function body(x) {
    const t = of(x.id); if (!t) return '';
    const L = t.talk || [], n = L.length - 3, cut = n > 0 && !all[x.id];
    const p = t.past && !live(x.id) ? pastBox(t.past, t.past.verdict === '반려' ? '전에 같은 제안이 있었어요' : '비슷한 일이 있었어요') : '';
    return `${p}${L.length ? `<div class="tks" aria-label="오간 의견">${cut ? `<button type="button" class="lnk" data-tk="all" data-i="${x.id}">앞의 말 ${n}개 보기</button>` : ''}${(cut ? L.slice(-3) : L).map(bubble).join('')}</div>` : ''}`;
  }
  /* 지금 누구 차례인지 한 줄. 정하실 일에만 */
  function turn(x) {
    const t = of(x.id); if (!t || !t.turn || x.approval !== '대기') return '';
    const who = (c.D().people || []).find((p) => p.id === x.asked_by), s = { check: adm() ? 'Claude가 지난 제안과 견주는 중이에요. 지금 정하셔도 돼요' : 'Claude가 지난 제안과 먼저 견주어 보고 있어요', staff: adm() ? `${who ? `${esc(who.name)} 님의` : '직원의'} 답을 기다리는 중이에요. 지금 정하셔도 돼요` : '대표님이 물으셨어요. 답을 적어 주세요', claude: 'Claude가 읽고 답할 차례예요', boss: '' }[t.turn];
    return s ? `<p class="tkw">${s}</p>` : '';
  }
  /* 글 칸 하나. mode: decide 정하는 단추 위에(말만 보내기가 붙는다) · talk 말만 · appeal 직원이 다시 올리기 · judge 대표가 Claude의 답을 볼 때 */
  function box(i, mode, no) {
    if (!K) return '';
    const v = say[i] || '', A = adm(), ph = mode === 'appeal' ? '그때와 무엇이 달라졌는지 적어 주세요' : mode === 'judge' ? '하실 말씀이 있으면 적어 주세요' : A ? (mode === 'decide' ? '의견을 적어 주세요. 안 적으셔도 돼요' : '의견을 적어 주세요') : '하실 말을 적어 주세요. Claude에게 물으려면 "클로드"라고 불러 주세요';
    return `<div class="tkb${v.trim() ? ' on' : ''}" data-i="${i}"><textarea class="ip" rows="${v.length > 60 || v.includes('\n') ? 3 : 1}" maxlength="2000" data-say="${i}" aria-label="의견" placeholder='${ph}'>${esc(v)}</textarea>${no ? '<p class="tkh">까닭을 한 줄 적어 주시면, 같은 제안이 또 왔을 때 Claude가 그 말씀으로 대신 답해요.</p>' : ''}${mode === 'appeal' ? '' : `<div class="tkr2">${A ? `<label><input type="checkbox" data-hush="${i}" ${hush[i] ? 'checked' : ''}> Claude만 보기</label>` : '<span></span>'}${mode === 'judge' ? '' : `<button type="button" class="bt" data-tk="say" data-i="${i}">${mode === 'decide' ? '의견만 보내기' : '보내기'}</button>`}</div>`}</div>`;
  }
  /* 말풍선 아래에 붙는 칸: 정하는 단추가 없는 일 */
  function foot(x) {
    if (!K) return '';
    const i = x.id;
    if (live(i)) return adm() ? `${box(i, 'judge')}<footer><button type="button" class="bt" data-tk="turn" data-i="${i}">제가 다시 정할게요</button>${of(i).answer.ok ? '' : `<button type="button" class="bt ok" data-tk="right" data-i="${i}">잘 답했어요</button>`}</footer>` : `${box(i, 'appeal')}<footer><button type="button" class="bt ok" data-tk="appeal" data-i="${i}">대표님께 다시 올리기</button></footer>`;
    return box(i, 'talk');
  }
  /* Claude가 대신 답한 제안의 상태 글 */
  const state = (x) => (live(x.id) ? (adm() ? (of(x.id).answer.ok ? 'Claude가 대신 답했고, 맞다고 하셨어요' : 'Claude가 대신 답했어요') : 'Claude가 대표님의 지난 답을 전했어요') : '');

  /* ── 맨 위 한 줄: 새 의견, Claude가 대신 답한 것, 배운 것 ── */
  const fresh = () => (K && c.D() ? c.D().cards.filter((x) => (of(x.id) || {}).new).map((x) => x.id) : []);
  function news() {
    if (!K) return '';
    const a = [], n = fresh(), L = K.learned || {}, g = Object.values(L).reduce((s, x) => s + x.guess, 0), k = Object.values(L).reduce((s, x) => s + x.ok, 0), b = (d, t, v, cl = '') => `<button type="button" class="nz${cl}" data-tk="${d}"><i>${t}</i><b>${v}</b></button>`;
    if (n.length) a.push(b('new', '새 의견', `${n.length}건`, ' fr'));
    if (adm() && (K.answered || []).length) a.push(b('answered', 'Claude가 대신 답한 것', `${K.answered.length}건`));
    if (adm() || k) a.push(adm() && g ? b('learned', '배운 것이 맞는지 보기', `${g}개`) : b('learned', adm() ? 'Claude가 배운 것' : '브랜드 운영법', `${k}개`));
    return a.length ? `<p class="h4 tkn"><span class="nzs">${a.join('')}</span></p>` : '';
  }
  const line = (b) => { if (!K || !b || b === '공통') return ''; const x = (K.learned || {})[b] || { ok: 0, guess: 0 }; if (!adm() && !x.ok) return ''; return `<button type="button" class="ln one" data-tk="learned" data-v="${esc(b)}"><b>${adm() ? 'Claude가 배운 것' : '이 브랜드 운영법'}</b><small>${adm() ? (x.guess ? `맞는지 봐 주실 것 ${x.guess}개${x.ok ? ` · 확인하신 것 ${x.ok}개` : ''}` : x.ok ? `확인하신 것 ${x.ok}개` : '아직 없어요. 직접 알려 주실 수 있어요') : `${x.ok}개`}</small></button>`; };
  /* 나무의 할 일에 새 의견 수를 붙인다 */
  function paint(host) { if (!K) return; host.querySelectorAll('.nd[data-open]').forEach((e) => { const t = of(+e.dataset.open); if (t && t.new) { const s = document.createElement('span'); s.className = 'tkd'; s.textContent = `의견 ${t.new}`; e.append(s); } }); }

  /* ── 오른쪽 칸: Claude가 대신 답한 것, 배운 것 ── */
  const X = '<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button>';
  function answered() {
    const L = (K.answered || []).map((i) => c.D().cards.find((x) => x.id === i)).filter(Boolean);
    return `<div class="pn dr" role="dialog" aria-label="Claude가 대신 답한 것"><header><b class="dh">Claude가 대신 답한 것</b>${X}</header><p class="wy">전에 안 하기로 하신 제안이 또 와서, 그때 하신 말씀을 그대로 전했어요. 지금은 다르면 다시 정하실 수 있어요.</p>${L.map((x) => { const a = of(x.id).answer, w = (c.D().people || []).find((p) => p.id === x.asked_by); return `<article class="tka"><small>${esc(x.brand)}${w ? ` · ${esc(w.name)} 님` : ''} · ${hm(a.at)}</small><b>${esc(x.asked_text || x.title)}</b><p>${nl(a.body)}</p>${a.quote ? `<q>${nl(a.quote)}</q>` : ''}<small>지금도 맞다고 본 까닭: ${esc(a.still || '')}</small><footer><button type="button" class="bt" data-tk="turn" data-i="${x.id}">제가 다시 정할게요</button><button type="button" class="bt ok" data-tk="right" data-i="${x.id}">잘 답했어요</button></footer></article>`; }).join('') || '<p class="dimp">모두 보셨어요.</p>'}</div>`;
  }
  function learned() {
    const A = adm(), L = K.learned || {}, bs = ['전체', ...Object.keys(L).filter((b) => b !== '전체').sort((a, b) => (L[b].guess > 0) - (L[a].guess > 0) || a.localeCompare(b, 'ko'))]; if (!bs.includes(lb)) bs.push(lb);
    const mine = (list || []).filter((x) => x.brand === lb), g = mine.filter((x) => x.state === '추정');
    /* 직원에게는 존댓말로. 대표님이 직접 적거나 고치신 글은 적으신 그대로 */
    const own = (x) => (x.src || []).some((s) => /^진형 님이 (고치심|직접)/.test(s.origin || '')), P = (x, s) => (A || own(x) ? s : polite(s));
    const row = (x) => { const ed = fix === x.id; return `<div class="tkl${x.state === '추정' ? ' g' : ''}">${ed ? `<textarea class="ip" rows="3" maxlength="500" data-fix="1" aria-label="고쳐 쓰기">${esc(fixT)}</textarea>` : `<p>${esc(P(x, x.body))}</p>`}${x.cond && !ed ? `<small>${esc(P(x, x.cond))}</small>` : ''}${x.was && !ed ? `<small>전에는: ${esc(P(x, x.was))}</small>` : ''}${x.old && !ed ? '<small class="no">다시 보기로 한 날이 지났어요. 지금도 맞나요?</small>' : ''}
      ${!ed && x.src.length ? `<details><summary>${x.src.some((s) => s.quote) ? '하신 말씀 보기' : '어디서 배웠는지 보기'}</summary>${x.src.map((s) => `${s.quote ? `<q>${nl(s.quote)}</q>` : ''}<small>${s.on ? mdw(s.on) : ''}${s.origin ? ` ${esc(s.origin)}` : ''}</small>`).join('')}</details>` : ''}
      ${!A ? '' : ed ? `<div class="tkr3"><button type="button" class="bt ok" data-tk="fixok" data-i="${x.id}">고친 대로 두기</button><button type="button" class="lnk" data-tk="fixno">그만두기</button></div>` : `<div class="tkr3">${x.state === '추정' || x.old ? `<button type="button" class="bt ok" data-tk="yes" data-i="${x.id}">맞아요</button>` : '<span class="tkc">확인하심</span>'}<button type="button" class="lnk" data-tk="fix" data-i="${x.id}">고치기</button><button type="button" class="lnk" data-tk="cut" data-i="${x.id}">빼기</button>${x.state === '확인' ? `<button type="button" class="lnk" data-tk="${x.private ? 'show' : 'hide'}" data-i="${x.id}">${x.private ? '직원에게도 보이기' : '직원에게 숨기기'}</button>` : ''}</div>`}</div>`; };
    const groups = Object.entries(TOPIC).map(([k, t]) => { const y = mine.filter((x) => x.topic === k); return y.length ? `<h4>${t}</h4>${y.map(row).join('')}` : ''; }).join('');
    return `<div class="pn dr" role="dialog" aria-label="배운 것"><header><b class="dh">${A ? 'Claude가 배운 것' : '브랜드 운영법'}</b>${X}</header><p class="wy">${A ? '"맞아요"를 누르신 것만 직원에게 보여요. 확인 전인 것은 Claude가 참고만 해요.' : '대표님이 맞다고 확인하신 것이에요.'}</p><div class="tkbs">${bs.map((b) => `<button type="button" aria-pressed="${b === lb}" data-tk="brand" data-v="${esc(b)}">${b === '전체' ? '모든 브랜드' : esc(b)}${A && L[b] && L[b].guess ? ` <i>${L[b].guess}</i>` : ''}</button>`).join('')}</div>
    ${lerr ? `<p class="bad" role="alert">${esc(lerr)}</p>` : !list ? '<p class="dimp">읽는 중이에요</p>' : `${A && g.length > 2 ? `<button type="button" class="bt" data-tk="yesall">여기 있는 ${g.length}개 모두 맞아요</button>` : ''}${groups || '<p class="dimp">아직 배운 것이 없어요.</p>'}`}
    ${A ? `<div class="tkt"><h4>직접 알려 주기</h4><textarea class="ip" rows="2" maxlength="500" data-teach="1" placeholder="예: 품절이 나면 광고부터 끄고 업체에 입고일을 물어요">${esc(teach)}</textarea><div class="own">${Object.entries(TOPIC).map(([k, t]) => `<button type="button" aria-pressed="${topic === k}" data-tk="topic" data-v="${k}">${t}</button>`).join('')}</div><button type="button" class="bt ok" data-tk="teach">${lb === '전체' ? '모든 브랜드에' : `${esc(lb)}에`} 알려 주기</button></div>` : ''}</div>`;
  }
  const draw = () => (!K ? '' : panel === 'answered' ? answered() : panel === 'learned' ? learned() : '');
  async function lread() { lerr = ''; try { list = await call('flow_learned', { p_brand: null }); } catch (e) { lerr = e.message; } }
  const lset = (i, w, t = null, note) => c.run(() => call('flow_learned_set', { p_id: i, p_what: w, p_text: t }), async () => { fix = null; await lread(); await c.load(); if (note) c.toast(note); }, -2);

  /* ── 직원 제안: 쓰는 동안 비슷한 지난 제안을 찾아 바로 보인다 ── */
  function simHtml(was = '') {
    const p = sim && sim.past[0], r = (sim && sim.rules) || []; if (!p && !r.length) return '';
    const strong = p && p.score >= 0.6;
    return `${p ? pastBox(p, strong ? '전에 같은 제안이 있었어요' : '비슷한 제안이 있었어요') : ''}${r.length ? `<div class="tkp"><b>대표님이 정해 두신 것</b>${r.map((x) => `<span>${esc(x.body)}</span>`).join('')}</div>` : ''}${strong ? `<div class="btns"><button type="button" class="bt" data-tk="skip" data-i="${p.id}">알겠어요, 안 올릴게요</button></div><div class="fl2"><b>그때와 달라진 점이 있나요</b><input class="ip" maxlength="1000" data-r="changed" value="${esc(was)}" placeholder="예: 가격이 내렸어요. 재고가 들어왔어요"></div>` : ''}`;
  }
  const same = () => { const p = sim && sim.past[0]; return !!(p && p.score >= 0.6 && ['반려', '하는 중', '기다림', '미룸'].includes(p.verdict)); };
  function look(f, host) {                                                                                             // 광고주를 고르고 여섯 글자 넘게 적으면 찾는다. 화면을 다시 그리지 않고 그 칸만 바꾼다
    clearTimeout(simT); if (!K || adm() || f.kind !== 'staff') return; const b = f.brand, t = (f.text || '').trim(), k = `${b}|${t}`, put = () => { const e = host.querySelector('[data-sim]'); if (e) { e.innerHTML = simHtml(); const z = e.querySelector('[data-r="changed"]'); if (z) z.value = f.changed || ''; } const s = host.querySelector('[data-say]:not(textarea)'); if (s && f.kind === 'staff') s.textContent = said(f); };
    if (!b || t.length < 6) { sim = null; simK = ''; return put(); } if (k === simK) return put();
    simT = setTimeout(async () => { const n = ++simN; try { const r = await call('flow_similar', { p_brand: b, p_text: t }); if (n === simN) { sim = r; simK = k; put(); } } catch { /* 못 찾아도 제안은 올릴 수 있다 */ } }, c.wait === undefined ? 500 : c.wait);
  }
  const said = (f) => (same() && !(f.changed || '').trim() ? 'Claude가 먼저 보고 대표님의 지난 답을 전해 드려요' : same() ? '달라진 점과 함께 대표님께 올라가요' : '대표님이 정하실 것으로 올라가요');

  /* 화면 문제: 제안 창구의 한 갈래. 적으면 Claude가 읽고, 고치면 그 아래에 답이 붙는다 */
  const issues = () => { const L = (K && K.issues) || []; return L.length ? `<div class="tkis"><b>전에 적은 것</b>${L.map((x) => `<div class="tkp"><span>${nl(x.t)}</span><small>${hm(x.at)} · ${x.done ? '고쳤어요' : x.reply ? '보고 있어요' : '아직 읽기 전이에요'}</small>${x.reply ? `<small class="r">${nl(x.reply)}</small>` : ''}</div>`).join('')}</div>` : ''; };
  const issue = (t, s) => call('flow_issue', { p_text: t, p_screen: s });

  /* 승인, 미루기, 하지 않기. 서버가 새 기능을 모르면 예전 함수로 */
  function decide(what, a) {
    const i = a.p_id, t = a.said ? text(i) : '';   // 말풍선에서 눌렀을 때만 적은 말이 함께 간다(맨 위 칸에서 누르면 쓰다 만 말은 보내지 않는다)
    if (!K) return what === '승인' ? call('flow_approve', { p_id: i, p_print: a.p_print, p_checks: a.p_checks, p_owner: a.p_owner }) : what === '보류' ? call('flow_hold', { p_id: i, p_reason: a.p_reason, p_until: a.p_until }) : call('flow_reject', { p_id: i, p_reason: a.p_reason });
    return call('flow_decide', { p_id: i, p_what: what, p_note: t || null, p_hush: t ? !!hush[i] : null, p_until: a.p_until || null, p_print: a.p_print || null, p_checks: a.p_checks || null, p_owner: a.p_owner || null }).then((r) => { if (t) drop(i); return r; });
  }
  const drop = (i) => { delete say[i]; delete hush[i]; };

  /* ── 누르기. 내 것이면 참 ── */
  function click(d) {
    const k = d.tk, i = +d.i; if (!k) return false;
    const go = (p) => { c.fresh(); panel = p; };
    if (k === 'all') { all[i] = 1; c.render(); }
    else if (k === 'new') { const n = fresh()[0]; if (n) c.open(n); }
    else if (k === 'answered') { go('answered'); c.render(); }
    else if (k === 'learned') { lb = d.v || (((K.learned || {}).전체 || {}).guess || !adm() ? '전체' : (Object.entries(K.learned || {}).find(([, x]) => x.guess) || ['전체'])[0]); go('learned'); list = null; c.render(); lread().then(c.render); }
    else if (k === 'brand') { lb = d.v; fix = null; c.render(); }
    else if (k === 'topic') { topic = d.v; c.render(); }
    else if (k === 'say') { const t = text(i); if (!t) return true; const h = !!hush[i]; c.run(() => call('flow_say', { p_id: i, p_text: t, p_hush: h }), async () => { drop(i); await c.load(); const x = c.D().cards.find((y) => y.id === i), u = (of(i) || {}).turn; c.toast(h ? 'Claude만 볼 수 있게 남겼어요' : /클로드|claude/i.test(t) || u === 'claude' ? '보냈어요. Claude가 읽고 답해요' : adm() ? (x && x.asked_by ? '보냈어요. 제안한 직원에게 보여요' : '보냈어요. 담당 직원에게 보여요') : '보냈어요. 대표님께 보여요'); }, i); }
    else if (k === 'right' || k === 'turn') { const yes = k === 'right', t = panel ? '' : text(i), h = !!t && !!hush[i]; c.run(() => call('flow_answer', { p_id: i, p_ok: yes, p_note: t || null, p_hush: h }), async () => { if (t) drop(i); if (yes) { if (panel) { await c.load(); c.toast('알겠어요'); } else await c.done('알겠어요', [i], false); } else { panel = ''; await c.load(); c.open(i); c.toast('Claude의 답을 거뒀어요. 여기서 다시 정해 주세요'); } }, panel ? -2 : i); }
    else if (k === 'appeal') { const t = text(i); if (t.length < 2) { c.say('그때와 무엇이 달라졌는지 적어 주세요', i); return true; } c.run(() => call('flow_appeal', { p_id: i, p_text: t }), async () => { drop(i); await c.done('대표님께 다시 올렸어요', [i], false); }, i); }
    else if (k === 'skip') { const f = c.form(); c.run(() => call('flow_same_ok', { p_past: i, p_text: f.text || '' }), async () => { sim = null; simK = ''; c.form(true); await c.done('알겠어요. 올리지 않았어요', null, false); }, -1); }
    else if (k === 'yes') lset(i, '맞아요');
    else if (k === 'cut') lset(i, '빼기', null, '뺐어요. 다시 배우지 않아요');
    else if (k === 'show') lset(i, '보이기', null, '이제 직원에게도 보여요');
    else if (k === 'hide') lset(i, '숨기기', null, '직원에게는 안 보여요');
    else if (k === 'fix') { const x = list.find((y) => y.id === i); fix = i; fixT = x.body; c.render(); }
    else if (k === 'fixno') { fix = null; c.render(); }
    else if (k === 'fixok') lset(i, '고치기', fixT);
    else if (k === 'yesall') { const g = list.filter((x) => x.brand === lb && x.state === '추정').map((x) => x.id); c.run(async () => { for (const x of g) await call('flow_learned_set', { p_id: x, p_what: '맞아요', p_text: null }); }, async () => { await lread(); await c.load(); c.toast(`${g.length}개를 확인하셨어요`); }, -2); }
    else if (k === 'teach') { const t = teach.trim(); if (t.length < 4) return true; c.run(() => call('flow_teach', { p_brand: lb, p_text: t, p_topic: topic }), async () => { teach = ''; await lread(); await c.load(); c.toast('배웠어요'); }, -2); }
    return true;
  }
  function input(t, f, host) {
    const d = t.dataset;
    if (d.say && t.tagName === 'TEXTAREA') { say[d.say] = t.value; const b = t.closest('.tkb'); if (b) b.classList.toggle('on', !!t.value.trim()); if (t.scrollHeight > t.clientHeight + 4) { t.style.height = `${Math.min(t.scrollHeight + 2, 190)}px`; c.place(); } return true; }
    if (d.hush) { hush[d.hush] = t.checked; return true; }
    if (d.fix) { fixT = t.value; return true; } if (d.teach) { teach = t.value; return true; }
    if (d.r && ['brand', 'text', 'changed'].includes(d.r)) setTimeout(() => look(f(), host), 0);                       // 제안 글 칸은 board.js가 받아 두고, 여기서는 찾기만 한다
    return false;
  }
  /* 말풍선을 열면 읽은 것으로 */
  function seen(i) { const t = of(i); if (!t || !t.new) return; delete t.new; call('flow_seen', { p_id: i, p_upto: Math.max(...(t.talk || []).map((k) => k.id)) }).catch(() => {}); }
  /* 제안 올리기(직원) */
  const propose = (f) => call('flow_propose', { p: { brand: f.brand, text: f.text, due: f.due || '', owner: f.owner || '', changed: same() ? f.changed || '' : '' } })   /* 화면에 보이는 때만 */.then((r) => { sim = null; simK = ''; return r; });
  /* 다른 사람의 답을 기다리는 일은 "가장 급한 것"에 먼저 올리지 않는다(정하실 것에는 그대로 있다) */
  const waiting = (i) => { const t = of(i); return !!t && ['check', 'staff', 'claude'].includes(t.turn); };
  return { on, read, body, turn, box, foot, state, live, news, line, paint, draw, decide, click, input, seen, propose, issue, issues, waiting, said, drop, simHtml, open: () => !!panel, close: () => { panel = ''; fix = null; }, look, stop: () => clearTimeout(simT) };
}
