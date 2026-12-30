// ============================================
// 승인하기 화면. 그림은 tree.js, 자료 모양은 model.js, 여기는 누르기와 서버 부르기
//   첫 화면(대표): 맨 위 세 가지(어제 매출, 가장 급한 한 가지, 정하실 것)와 작은 소식 줄 → 나무(할 일이 있는 광고주 전부, 여러 줄) → 할 일이 없는 광고주
//   직원(서버가 admin이 아니라고 답한 사람)도 같은 나무 화면이다. 서버가 담당 브랜드의 자료만 주고, 화면은 받은 것으로만 그린다(다른 브랜드는 이름도 모른다)
//     직원이 누르는 것은 승인되어 나에게 온 일의 시작, 완료(무엇을 했는지 적기), 보류(까닭 고르거나 적기), 다시 시작과 제안, 광고주 요청 올리기뿐이다
//     승인, 미루기, 안 함, 되돌리기, 맡기기, 값 적용은 단추가 없고(서버도 막는다), 구글 시트는 읽지도 링크를 보이지도 않는다. 말은 직원이 읽어 맞는 말로(tree.js)
//   할 일이나 광고주, 뿌리(매출 키우기)를 누르면 누른 것 옆에 말풍선이 뜬다. 승인, 미루기, 담당, 되돌리기는 거기서 한다. 쉬운 말로 쓸 것
//   건수가 적힌 단추를 누르면 그 일만 모아 나무를 다시 그린다(모아 보기). 켜져 있는 동안 화면 위에 무엇을 보는 중인지 붙어 있다
//   api: list() 할 일 전부, call(이름, 값) 서버 함수, status(번호, 상태, 메모) 직원 표시, wall() 관제 화면 자료,
//        pulse() 달라졌는지만 알려 주는 짧은 글자, sheet() 구글 시트 상태(둘은 대표 화면만 부르고, 없어도 화면은 돈다)
//   opt: now() 지금 시각(시험판이 날짜를 넘길 때 씀), pulse 달라졌는지 묻는 간격(5초), every 통째로 다시 읽는 간격(60초), wait 광고 적용을 기다리는 간격,
//        top, bottom 화면 위와 아래에 가려진 높이(시험판의 틀과 도구 막대. 숫자나 함수), toast 알림이 떠 있는 시간(되돌리기가 붙으면 undo, 15초), guard 맨 위에서 승인한 뒤 잠깐 막는 시간(0.8초),
//        fresh 방금 들어온 일의 표시가 붙어 있는 시간(30분. 날이 바뀌면 지운다), open(주소) 시트를 여는 법,
//        lanes 세 갈래 그림(대표 화면에만). false로 주면 예전 화면 그대로다(lanes.js)
//        hold 누른 자리에 새 단추가 떴을 때 그 단추가 잠깐 눌리지 않는 시간(0.45초. 두 번 눌러 엉뚱한 것이 정해지지 않게)
//        shut(오류) 할 일을 못 읽었을 때 먼저 묻는다. true를 돌려주면 이 화면은 그 자리에서 멈춘다(직원에게 아직 열리지 않았을 때 예전 화면으로 바꾸려고. Flow.jsx)
//   누가 무엇을 할 수 있는지는 서버가 정한다. 여기서 버튼을 감추는 것은 편의일 뿐이다.
//   광고 값은 입찰가 카드를 대표가 승인할 때만 바뀐다. 바뀔 값의 표를 화면에 띄운 뒤에만 승인을 보내고,
//   그때도 서버가 보신 표와 지금 값을 다시 맞춰 본다. 매출 자료가 어제 것이 아닌 날에는 그 말을 하고 한 번 더 묻는다.
// ============================================
import { buildWall } from '../wall/scenes.js';
import { esc, iso, mdw, gap, ago, won, dwon, way, wonPair, gainOf, toneOf, adapt, join, alive, strategies, rank, queue, queueMine, people, clients, total, sets, found, sug, asked, going, redoName, OFFSAY, BANDS, band, mineOf } from './model.js';
import { hero, tree, rest, sub, pair, arrange, lensBar, jumpSel, finder, names, SRC, srcOf, bandsOf } from './tree.js';

import { talks } from './talk.js';
import { fire, big, chain } from './lanes.js';
import { startTell } from './tell.js';
import { startQuick } from './quick.js';
import { startBrief } from './brief.js';
import { vals, valBox, valRest, valMemo } from './vals.js';

export { adapt, strategies };   // 관제 화면에 붙는 진행도(wallflow.js)가 쓴다

const hm = (s) => { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const STAY = ['품절이에요', '광고주 답을 기다려요', '방법을 모르겠어요', '권한이 없어요'], NOT = '하지 않기로 하심', LATER = '나중에 다시', DROP = '시킨 일을 거두심';
const pct = (n) => `${Math.round(n).toLocaleString('ko-KR')}%`, nim = (w) => (w === 'Claude' ? 'Claude가' : `${esc(w)} 님이`), nim0 = (w) => (w === 'Claude' ? w : `${esc(w)} 님`);   // 둘은 HTML에 바로 넣는 글(이름을 바꿔 넣는다). 알림 글은 띄울 때 한 번에 바꾸므로 이름을 그대로 쓴다
const flat = (t) => String(t || '').replace(/[\s.,·:"'“”‘’]/g, '');   // 같은 말인지 견줄 때: 띄어쓰기와 문장부호는 빼고
/* 미리 정한 기준(잘 안 되면 어떻게 할지). 되돌릴 값이 없는 일과, 되돌리기 단추를 누르라는 말뿐인 입찰가 카드는 기준이 없는 것으로 본다 */
const crit = (x) => { const t = String(x.back || '').trim(); return t && !/^(해당 )?없음\.?$/.test(t) && !/되돌릴 값이 없|되돌리기를 누르면/.test(t) ? t : ''; };
/* 알림에 쓰는 짧은 이름: 카드의 짧은 이름, 없으면 쉬운 이름, 그것도 없으면 제목의 첫 토막. 그래도 길면 낱말에서 끊는다(알림 한 줄이 화면을 가로지르지 않게. 다 읽으려면 "보기") */
const nick = (c) => { const v = c.view || {}, t = String(v.short || (v.easy && v.easy.t) || c.title || '').trim().split(/\n|(?<=[.?!])\s|\s*\(/)[0].trim(); if (t.length <= 28) return t; const a = t.slice(0, 28), i = a.lastIndexOf(' '); return `${(i > 12 ? a.slice(0, i) : a).replace(/[,·:]$/, '')}…`; };
let SEQ = 0;   // 화면마다 다른 번호(광고주 찾기 목록의 id)
/* 글꼴: 회사 사이트와 같은 Pretendard(한글)와 Montserrat(숫자). 둘 다 SIL 오픈 폰트 라이선스이고, 파일은 저장소에 두지 않고 공개된 곳에서 읽는다
   화면을 그리는 것을 기다리게 하지 않는다. 못 읽으면 index.html이 이미 불러 둔 Noto Sans KR로 보인다 */
const FONTS = ['https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css', 'https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&display=swap'];
function fonts() {
  const h = typeof document !== 'undefined' && document.head; if (!h || h.querySelector('link[data-fbf]')) return;
  const add = (rel, href) => { const l = document.createElement('link'); l.rel = rel; l.href = href; l.referrerPolicy = 'no-referrer'; l.dataset.fbf = '1'; if (rel === 'preconnect') l.crossOrigin = 'anonymous'; h.append(l); };
  add('preconnect', 'https://cdn.jsdelivr.net'); FONTS.forEach((u) => add('stylesheet', u));
}

export function startBoard(host, api, opt = {}) {
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  let D = null, WALL = null, V = null, T = null, err = '', tab = 'main', sel = 0, bsel = '', toast = null, busy = 0, msg = '', ask = '', no = 0, pk = 0, re = 0, at0 = 0, edit = null, rv = null, gone = false, poll = 0, reg = 'boss', f = {}, wait = null;
  let pick = null, lensY = null, qi = 0, flash = [], flashRow = [], btop = false, root = false, sure = 0, guard = 0;   // 모아 보기와 그 전의 스크롤 자리, 맨 위 "가장 급한 것"의 자리, 방금 움직인 할 일, 말풍선을 맨 위 칸에서 열었는지, 뿌리 말풍선, 자료가 늦은 날의 한 번 더 묻기, 연달아 눌림 막기
  let tip = '', soft = 0, softT = 0;   // 경고(자료가 늦은 날, 시트 끊김)를 누르면 뜨는 말풍선, 누른 자리에 새로 뜬 단추가 잠깐 눌리지 않는 때까지
  let lock = false, touched = 0, lastY = 0, dkOn = false;   // 보낸 것의 뒷정리가 끝날 때까지 다른 것을 보내지 않기, 마지막으로 누르거나 친 때, 스크롤 방향(구석 단추)
  const wide = {}, seen = new Map();                  // 할 일이 많아 접힌 칸을 펼친 광고주, 화면에 띄운 입찰가 표의 지문
  const order = []; let orderDay = '';                // 광고주 줄의 차례. 하루 동안은 제 자리를 지킨다(tree.js의 arrange)
  let shown = null, hide = 0;                         // 화면에 띄운 알림과 그것을 거두는 시계
  let SH = null, shOK = !!api.sheet, pm = api.pulse ? 'on' : 'off', sig = null, okAt = null, skew = 0, reading = false, stale = false, fade = 0;   // 시트 상태, 달라졌는지 묻기(on 5초마다 · down 답이 없어 쉬는 중 · off 그 함수가 없음), 마지막으로 읽은 때
  let rseq = 0, rdone = 0;      // 할 일을 읽은 차례: 늦게 도착한 옛 답이 그 뒤에 읽은 새 답을 덮지 않게
  let got = null, was = null;   // 직원이 보는 화면: 지난번에 읽었을 때 승인되어 나에게 와 있던 일, 그때 할 일마다의 승인 상태와 맡은 사람(달라진 것을 알림으로 알려 주려고)
  let known = null, knownRow = null; const born = new Map(), bornRow = new Map(), NEW = opt.fresh || 18e5, nid = `fbn${++SEQ}`;   // 처음 읽은 뒤에 새로 들어온 할 일(과 이름을 못 알아본 시트 줄)과 들어온 때, 날. NEW 동안 표시가 붙는다
  const edge = (v) => (typeof v === 'function' ? v() : v || 0), btm = () => edge(opt.bottom), cut = () => edge(opt.top);
  host.classList.add('fb'); fonts();
  let rise = 0;   // 처음 그릴 때 한 번만 붙였다 떼는 표시(.in): 막대가 자라고 선이 내려온다(board.css). 다시 그릴 때는 움직이지 않는다
  const clock = opt.now || (() => new Date()), today = () => iso(clock()), plus = (n) => { const d = clock(); d.setDate(d.getDate() + n); return iso(d); };
  /* 글을 쓰거나 고르는 중인지. 말풍선, 등록하기, 직원 화면의 칸은 초점이 있는 동안 내내. 나무 위의 고르는 칸과 찾기 칸은 마지막으로 만진 지 8초까지만:
     고르다 만 칸에 초점이 남았다고 화면이 언제까지나 멈춰 있으면 새 일도 알림도 뜨지 않는다 */
  const typing = () => { const a = document.activeElement; return !!a && host.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && (!!a.closest('.pn, .my, .regi') || Date.now() - touched < 8000); };

  /* 글을 쓰는 중이거나 말풍선이 열려 있으면 화면을 갈아엎지 않는다. 닫을 때 반영된다 */
  const held = () => !!(typing() || sel || bsel || root || tip || K.open() || BR.isOpen() || no || pk || re || sure || tab === 'reg');
  /* 누른 자리에 다른 물음의 단추가 뜰 때(미루기 · 안 함 → 하지 않기, 맡기기 → 사람 이름, 승인 → 그래도 승인): 잠깐 흐리게 두고 누르지 못하게 한다. 같은 자리를 두 번 눌러 더 센 것이 정해지지 않게 */
  const HOLD = opt.hold === undefined ? 450 : opt.hold;
  const pause = () => { if (!HOLD) return; soft = Date.now() + HOLD; clearTimeout(softT); softT = setTimeout(() => { if (!gone) $$('.sf').forEach((e) => e.classList.remove('sf')); }, HOLD + 20); };
  const sf = () => (Date.now() < soft ? ' sf' : '');
  /* 할 일 전부를 읽는다(대표는 시트 상태도). 읽지 못해도 화면은 남고, 마지막으로 읽은 때(okAt)는 그대로다 */
  async function read(quiet) {
    let fresh = [], rows = [], came = [], told = null, prev = null;   // came 승인되어 나에게 새로 온 일, told 내가 올린 일 가운데 방금 정해진 것, prev 지난번에 읽었을 때의 상태(직원이 보는 화면)
    const my = ++rseq;
    try {
      const d0 = await api.list(); if (my < rdone) return;   // 이 답보다 나중에 물은 것이 먼저 도착했다: 옛 답은 버린다
      rdone = my; D = d0; err = ''; okAt = clock(); skew = okAt - new Date(D.at);
      const ids = D.cards.filter(alive).map((c) => c.id); if (known) fresh = ids.filter((i) => !known.has(i)); known = new Set([...(known || []), ...ids]);
      /* 직원이 보는 화면: 승인되어 나에게 온 일(방금 승인됐거나, 대표님이 시키셨거나, 나에게 맡겨진 일)과 내가 올린 일이 어떻게 정해졌는지. 처음 읽을 때 있던 것은 알리지 않는다 */
      if (!D.admin) { const L = D.cards.filter(alive), mine = new Set(L.filter((c) => c.approval === '승인' && c.owner_id === D.me && !c.rejected_at).map((c) => c.id)), now = new Map(L.map((c) => [c.id, { a: c.rejected_at ? '반려' : c.approval, o: c.owner_id || '' }]));
        if (got) { came = [...mine].filter((i) => !got.has(i)); told = L.find((c) => c.asked_by === D.me && !mine.has(c.id) && was.has(c.id) && was.get(c.id).a !== now.get(c.id).a && now.get(c.id).a !== '대기') || null; }
        prev = was; got = mine; was = now; }
    } catch (e) { if (my < rdone) return; err = e; if (opt.shut && opt.shut(e)) { gone = true; return; } }
    if (!err) await K.read();
    if (!err && D.admin && opt.brief !== false) BR.read().then((ch) => { if (ch && !gone && !held()) render(); });
    if (!err) TL.read().then((ch) => { if (ch && !gone && !typing()) render(); });
    if (!err) ticks().then((ch) => { if (ch && !gone && !typing()) render(); });   // 기다리지 않는다: 할 일이 먼저 보인다
    if (!err && D.admin && shOK) { try { SH = await api.sheet(); const a = SH && SH.on ? (SH.check || []).map((x) => x.row) : []; if (knownRow) rows = a.filter((x) => !knownRow.has(x)); knownRow = new Set([...(knownRow || []), ...a]); } catch (e) { if (e.none) { shOK = false; SH = null; } } }
    if (fresh.length || rows.length || came.length || told) {   // 새로 들어온 일은 잠깐 눈에 띄게: 빛나고, "방금" 표시가 붙고, 조용히 읽은 것이면 알림도 뜬다. 광고주 이름을 못 알아본 시트 줄도 같다
      const up = new Set(D.cards.filter((y) => y.parent && y.source !== 'boss' && alive(y)).map((y) => y.parent)), vis = fresh.filter((i) => !up.has(i) && !came.includes(i));   // 승인 카드가 올라온 지시는 따로 세지 않는다. 나에게 온 일은 따로 알린다
      const m = { t: Date.now(), d: today() }, card = (i) => D.cards.find((y) => y.id === i), c = card(vis[0]), x = SH && (SH.check || []).find((y) => y.row === rows[0]);
      [...fresh, ...came].forEach((i) => born.set(i, m)); rows.forEach((i) => bornRow.set(i, m)); flash = [...new Set([...flash, ...fresh, ...came])]; flashRow = rows;
      /* 알림: 되돌리기가 붙은 알림과 광고 적용을 기다리는 알림은 덮지 않는다. 이름을 못 알아본 줄은 건수에 묻지 않고 따로 밝힌다
         글은 짧게: 한 건이면 광고주와 짧은 이름, 여러 건이면 몇 건인지만(같은 광고주면 그 이름까지). 여러 건의 "보기"는 방금 들어온 일만 모아 보인다
         값을 바꾸라고 시키신 일의 값 확인이 끝나 승인 카드가 올라온 것은 새 일이 아니다. 같은 일이 이름을 바꿔 두 번 뜨지 않게 그렇게 말한다
         직원에게는 승인되어 나에게 온 일이 먼저다("승인됐어요"). 그다음은 내가 올린 일이 어떻게 정해졌는지, 그다음이 담당 브랜드에 새로 올라온 일 */
      if (quiet && !lock && (!toast || (!toast.undo && !toast.keep))) {   // 내가 누른 것이 가는 중(lock)이면 띄우지 않는다: 그 일의 알림은 끝난 뒤에 따로 뜬다
        const one = (c0) => `${c0.brand}, ${nick(c0)}`, same = (L) => (L.every((y) => y && y.brand === L[0].brand) ? `: ${L[0].brand}` : ''), kid = c && c.parent && D.cards.some((y) => y.id === c.parent);
        const a = !c ? '' : vis.length > 1 ? `새 일 ${vis.length}건이 들어왔어요${same(vis.map(card))}` : `${kid ? (D.admin ? '값 확인이 끝났어요. 승인해 주세요' : '값 확인이 끝났어요. 승인을 기다려요') : '새 일이 들어왔어요'}: ${one(c)}`, see = vis.length > 1 ? { born: true } : c ? { see: c.id } : {};
        if (came.length) { const k = card(came[0]), o0 = prev && prev.get(k.id), why = !o0 ? (['boss', 'move'].includes(k.source) ? '대표님이 시키셨어요' : k.kind === '클로드 부탁' ? '클로드가 부탁드렸어요' : '승인됐어요') : o0.a === '승인' ? '새로 맡았어요' : '승인됐어요';
          toast = came.length > 1 ? { t: `내가 할 일 ${came.length}건이 새로 왔어요${same(came.map(card))}`, born: true } : { t: `${why}: ${one(k)}`, see: k.id }; }
        else if (told) { const a1 = told.rejected_at ? '반려' : told.approval; toast = { t: `${a1 === '승인' ? `내가 올린 일이 승인됐어요${told.worker ? `. ${told.worker === 'Claude' ? 'Claude가' : `${told.worker} 님이`} 해요` : ''}` : a1 === '반려' ? '내가 올린 일은 하지 않기로 정해졌어요' : '내가 올린 일이 미뤄졌어요'}: ${one(told)}`, see: a1 === '승인' ? told.id : 0 }; }
        else if (c || x) toast = c && x ? { t: `${a} · 광고주 이름을 못 알아본 시트 줄도 ${rows.length}줄 있어요`, ...see, row: x.row } : c ? { t: a, ...see } : { t: `시트에 적으신 줄의 광고주 이름을 못 알아봤어요: '${x.brand}'${rows.length > 1 ? ` 외 ${rows.length - 1}줄` : ''}`, row: x.row }; }
      clearTimeout(fade); fade = setTimeout(() => { if (!gone && !held()) render(); }, NEW + 300);
    }
    if (gone) return; if (quiet && held()) stale = true; else render();
  }
  /* 내가 눌러서 읽을 때는 "달라졌는지" 글자도 새로 받아 둔다: 내 일 때문에 몇 초 뒤 또 읽지 않게 */
  async function load(quiet) {
    if (pm === 'on' && D) { try { sig = await api.pulse(); } catch (e) { pm = e.none ? 'off' : 'down'; } }
    await read(quiet);
  }
  async function loadWall() { try { const p = await api.wall(); WALL = p && p.data ? Object.assign(buildWall(p), { at: p.at || '' }) : null; } catch { WALL = null; } }   // at 매출 자료가 들어온 때

  /* 의견, 직원 제안, 배운 것: 그리기와 누르기는 talk.js */
  const K = talks({ api, hm, D: () => D, run, load: () => load(true), done, render: () => render(), open: (i) => { K.close(); open(i); K.seen(i); }, place: () => place(true), wait: opt.simWait,
    toast: (t) => { toast = { t }; render(); }, say: (t, i) => { msg = t; at0 = i; render(); }, form: (wipe) => { if (wipe) f = {}; return { ...f, kind: reg }; }, sel: () => sel, fresh: () => { sel = 0; bsel = ''; root = false; tab = 'main'; clear(); toast = null; } });

  /* 광고주에게 알릴 글(tell.js): 서버에 그 기능이 없으면 아무것도 나오지 않는다 */
  const TL = startTell({ api, render: () => { if (!gone) render(); }, when: (t) => { const n = new Date(t); return iso(n) === today() ? hm(n) : `${mdw(iso(n))} ${hm(n)}`; }, me: () => (D && !D.admin ? D.me : '') });

  /* 서버가 직원에게 바로 하는 일을 열어 줬는지(lanes). 닫혀 있으면 아래 어느 것도 나오지 않는다 */
  const laned = () => !!D && !D.admin && D.lanes === true;
  const QK = startQuick({ api, host, stay: async (t, ids) => { toast = null; flash = ids || []; await load(true); msg = t; render(); }, F: () => f, D: () => D, run, done, propose: (q) => (K.on() ? K.propose(q) : api.call('flow_add', { p: { source: 'staff', ...q } })) });

  /* ── 누르면 열리는 칸에 들어가는 조각 ── */
  const rows = (a) => `<div class="ap">${a.rows.map((r) => `<div><small>${esc(r.name)}, ${esc(r.item)}</small><b><i>${esc(r.from)}</i> → <em>${esc(r.to)}</em></b><small>${esc(r.scope)}${r.why ? `. ${esc(r.why)}` : ''}</small>${r.status !== 'waiting' && r.note ? `<span class="x">${esc(r.note)}</span>` : ''}</div>`).join('')}</div>`;
  /* 네이버에서만 바뀐 값: 그룹마다 묶고, 시각 순서대로 소재명, 앞 값 → 뒤 값 */
  const nav = (a) => { const G = new Map(); a.forEach((y) => { const k = y.p || y.g || ''; if (!G.has(k)) G.set(k, []); G.get(k).push(y); });
    return [...G].map(([k, L]) => `<h4>${esc(k)}</h4><div class="ap nv">${L.map((y) => `<div><small>${esc([y.i || (y.s ? `${y.s} 전체` : ''), y.w].filter(Boolean).join(', '))}<time>${esc(y.t || '')}</time></small><b>${y.a ? `<i>${esc(y.a)}</i> → ` : ''}<em>${esc(y.z || '')}</em></b></div>`).join('')}</div>`).join(''); };
  const bars = (g, name, tips) => (g && g.length > 2 ? `<div><div class="bk2">${esc(name || '')}</div><div class="bars" role="img" aria-label="${esc(name || '')}">${g.map((x, i) => `<i style="--h:${Math.max(3, ((x || 0) / Math.max(...g, 0.001)) * 100).toFixed(0)}%"${tips ? ` data-t="${esc(tips[i])}"` : ''}></i>`).join('')}</div></div>` : '');
  /* 매출 자료가 어제 것이 아닌 날(새벽 자료가 안 들어왔거나 못 읽음). 광고가 바로 바뀌는 카드는 이 말을 하고 한 번 더 묻는다 */
  const late0 = () => !T || T.old > 0, lateSay = () => (T ? `매출 자료가 ${mdw(T.day)}까지예요. 어제 것은 아직 안 들어왔어요.` : '매출 자료를 읽지 못했어요.');
  /* 직원이 보는 화면의 자세히 보기에만 더 있는 근거(예전 "오늘의 작업"에 있던 것을 빠뜨리지 않으려고): 한 줄 요약, 지금 → 바꿀 것, 두 기간을 견준 막대, 상품 그림
     그림은 https 주소만 넣고, 못 읽은 그림은 감춘다(아래 pic). 글은 모두 카드에 적힌 그대로다 */
  const proof = (v, said) => { const A = [v.a, v.b].filter((y) => Array.isArray(y) && y.length > 2), m = Math.max(0.0001, ...A.map((y) => +y[1] || 0)), P = (v.img || []).filter((y) => Array.isArray(y) && /^https:\/\//.test(y[1] || ''));
    return `${v.one && !said.includes(flat(v.one)) ? `<p><b>요약</b>${esc(v.one)}</p>` : ''}${v.to ? `<p><b>지금과 바꿀 것</b>${v.now ? `${esc(v.now)} → ` : ''}${esc(v.to)}</p>` : ''}${A.length === 2 ? `<div class="cmp" role="img" aria-label="${esc(A.map((y) => `${y[0]} ${y[2]}`).join(', '))}">${A.map((y, j) => `<div><small>${esc(y[0])}</small><b>${esc(y[2])}</b><i class="${j ? 'p' : ''}" style="--w:${Math.max(2, ((+y[1] || 0) / m) * 100).toFixed(0)}%"></i></div>`).join('')}</div>` : ''}${P.length ? `<div class="pics">${P.slice(0, 8).map((y) => `<img src="${esc(y[1])}" alt="${esc(y[0] || '')}" title="${esc(y[0] || '')}" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div>` : ''}`; };
  /* 자세히 보기: 위에 이미 보인 말(top)은 되풀이하지 않는다. 더할 말이 없으면 칸을 뺀다 */
  const more = (c, can, top = '') => { const v = c.view || {}, st = (D.strategies || []).find((s) => s.brand === c.brand && s.name === c.strategy), said = flat(top);
    const nv = v.from === 'naver', x = [['방향', st ? `${st.name}. ${st.why}` : ''], ['왜', v.why || c.why], ['할 일', nv ? '' : c.change], ['한 일', c.status === '완료' ? c.result : ''], ['어디서', v.where], ['잘 안 되면', c.back]].filter((y) => y[1] && y[1] !== '해당 없음' && !/되돌릴 값이 없/.test(y[1]) && !(flat(y[1]).length > 3 && said.includes(flat(y[1]))));
    const body = `${v.big ? `<div class="wh"><div class="big">${esc(v.big)}</div><small>${esc(v.bigk || '')}</small></div>` : ''}${D.admin ? '' : proof(v, said)}${bars(v.g, v.gname)}${x.map(([k, t]) => `<p><b>${k}</b>${esc(t)}</p>`).join('')}${checks(c, can)}${(v.more || []).map((y) => `<p><b>${esc(y[0])}</b>${y[1] ? `${esc(y[1])}\n` : ''}${y[2] ? `${esc(y[2])} → ` : ''}${esc(y[3] || '')}</p>`).join('')}${c.log.some((l) => l.what !== '의견') ? `<p><b>기록</b>${c.log.filter((l) => l.what !== '의견').slice(-6).map((l) => `${hm(l.at)} ${esc(l.who)}, ${esc(l.what === '등록' || l.what === l.new ? l.what : [l.what, l.new].filter(Boolean).join(' '))}${l.memo ? `: ${esc(l.memo)}` : ''}`).join('\n')}</p>` : ''}`;
    /* 카드는 올릴 때 본 자료가 근거다. 맨 위 매출의 날짜와 다르면 까닭을 적는다. 사람이 시키거나 제안한 일은 숫자가 근거가 아니라서 적지 않는다 */
    const asof = c.asof && !nv && !['boss', 'staff', 'client', 'move'].includes(c.source) ? `<p class="bk2">${T && c.asof !== T.day ? `이 일의 숫자는 올릴 때 본 ${mdw(c.asof)}까지의 자료예요. 맨 위 매출은 ${mdw(T.day)}까지라 날짜가 달라요.` : `숫자는 ${mdw(c.asof)}까지의 자료예요.`}</p>` : '';
    const no = D.admin ? '' : `<p class="bk2">할 일 번호 ${+c.id}</p>`;   // 직원: 예전 화면의 머리에 있던 번호(대표님께 어느 일인지 말할 때 쓴다)
    return body || no ? `<details><summary>자세히 보기</summary><div class="more">${body}${asof}${no}</div></details>` : ''; };
  const kn = (d) => (d <= 1 ? 'day' : d < 25 ? 'week' : 'month');
  function checks(c, can) {
    const k = c.checks; if (!k.length) return can && c.kind !== '확인' && c.kind !== '지시' ? '<div class="ck"><h4>끝난 뒤 언제 확인할까요</h4><button type="button" class="lnk" data-ck="1">3일, 7일, 한 달로 정하기</button></div>' : '';
    return `<div class="ck"><h4>끝난 뒤 확인하는 날 ${can ? `<button type="button" class="lnk" data-ed="1">${edit ? '그대로 둘게요' : '고치기'}</button>` : ''}</h4>${k.map((x, i) => `<div class="cr"><i class="m ${kn(x.days)}"></i><b>${x.on ? mdw(x.on) : x.days <= 1 ? '다음 날' : `${+x.days}일 뒤`}</b>${edit ? `<textarea rows="2" aria-label="${+x.days}일 뒤 기준" data-i="${i}">${esc(edit[i])}</textarea>` : `<span>${esc(x.what)}: ${esc(x.rule)}${x.verdict ? `<br><b style="width:auto">${esc(x.verdict)}</b> ${esc(x.result || '')}` : ''}</span>`}</div>`).join('')}</div>`;
  }
  const chips = (a, k) => a.map((x) => `<button type="button" class="chip" data-${k}="${esc(x)}">${esc(x)}</button>`).join('');
  const mark = (c) => (SRC[c.src][0] && !(c.own && c.src === 'staff') ? `<span class="mk m-${c.src}">${srcOf(V)[c.src][c.src === 'ask' ? 0 : 1]}</span>` : '') + (c.from === 'sheet' && D.admin && !(SH && SH.on === false) ? '<span class="mk m-sheet">구글 시트</span>' : '');
  const when = (r) => { const { c, u } = r, d = today(); return u && c.lose && !r.a.lv ? [`하루 ${c.lose}만 원 비는 중${u.t2 ? ` · ${u.t2}` : ''}`, 1] : !c.due ? ['', 0] : c.due < d ? [`${mdw(c.due)}까지였어요`, 1] : c.due === d ? ['오늘까지', 1] : [`${mdw(c.due)}까지`, 0]; };
  /* 누르면 누가 무엇을 하는지 한 줄 */
  const after = (c) => { const x = c.raw; return x.apply ? '승인하시면 네이버 광고에 바로 바뀌어요' : !x.worker ? '맡을 사람을 정해 주세요' : x.owner_id === D.me && x.worker !== 'Claude' ? '승인하시면 직접 하실 일로 넘어가요' : `승인하시면 ${nim(x.worker)} 해요`; };
  const mineB = (c) => D.admin && mineOf(c, D.me);                                       // 대표님이 직접 하시는 일: 시작, 완료, 보류를 여기서 누르신다
  const cancel = '<button type="button" class="lnk" data-x="1">취소</button>';
  const staff = (k, t, not) => `<div class="own${sf()}" aria-label="맡을 사람">${(D.people || []).filter((p) => p.id !== not).map((p) => `<button type="button" data-${k}="${esc(p.id)}">${p.boss ? '내가 할게요' : esc(p.name)}</button>`).join('')}${t}</div>`;
  /* 승인과 미루기. 맨 위 칸과 말풍선이 같은 버튼을 쓴다. 입찰가 카드는 표가 보이는 말풍선(table)에서만 승인 버튼이 나온다 */
  function acts(c, table) {
    const x = c.raw, i = c.id, ap = x.apply;
    if (busy === i) return '<p class="dimp" role="status">저장하는 중이에요</p>';
    const er = msg && at0 === i ? `<p class="bad" role="alert">${esc(msg)}</p>` : '';
    if (c.stage === 'noone') return `${er}${staff('as', '')}`;
    if (pk === i) return `${er}<p class="q">누가 할까요?</p>${staff('ow', cancel)}`;
    if (no === i) return `${er}${table ? K.box(i, 'decide', true) : ''}<div class="btns${sf()}"><button type="button" class="bt" data-never="1">하지 않기</button><button type="button" class="bt" data-later="1">미루기 <small>3일 뒤 다시</small></button>${cancel}</div>`;   // 누른 자리(오른쪽)에는 덜 센 쪽
    if (sure === i) return `${er}<p class="q warn" role="alert">${lateSay()} 그래도 지금 바꿀까요?</p><div class="btns${sf()}"><button type="button" class="bt" data-x="1">그만두기</button><button type="button" class="bt ok" data-ok="1">그래도 승인</button></div>`;   // 승인을 누른 자리(왼쪽)에는 그만두기
    return `${er}${ap && !ap.ok ? '<p class="bad">그새 광고 값이 바뀌었어요. 지금 값으로 새로 올릴게요.</p>' : ''}${table ? K.box(i, 'decide') : ''}<div class="btns">${ap && !table ? `<button type="button" class="bt ok" data-open="${i}">바꿀 값 보기</button>` : `<button type="button" class="bt ok" data-ok="1" ${ap && !ap.ok ? 'disabled' : ''}>승인</button>`}<button type="button" class="bt" data-no="1">미루기 · 안 함</button></div>`;
  }
  /* 직원이 읽는 말로: 정하고 승인하신 것은 대표님이다. 승인을 기다리는 일은 승인되면 누가 하는지까지 */
  const stateS = (c) => { const x = c.raw, ap = x.apply; return c.dec === '반려' ? '하지 않기로 정해졌어요' : c.dec ? `미뤄졌어요${x.hold_until ? `: ${mdw(x.hold_until)}에 다시 올라와요` : ''}` : c.stage === 'ask' ? `승인을 기다리는 중이에요. ${ap ? '승인되면 네이버 광고에 바로 바뀌어요' : x.owner_id === D.me ? '승인되면 내가 해요' : x.worker ? `승인되면 ${x.worker === 'Claude' ? 'Claude가' : `${x.worker} 님이`} 해요` : '맡을 사람은 승인할 때 정해져요'}`
    : c.stage === 'stop' ? `멈췄어요: ${x.status_reason || ''}` : c.stage === 'noone' ? '아직 맡은 사람이 없어요' : c.wait ? '지금 값을 확인하는 중이에요. 바꿀 값과 함께 승인 기다림에 올라와요' : c.stage === 'work' ? (ap ? (ap.stuck ? '승인된 지 5분이 넘었는데 아직 안 바뀌었어요' : '네이버 광고를 바꾸는 중이에요') : x.status === '진행중' ? '하는 중' : '시작 전') : seen1(c); };
  const state = (c) => { if (K.live(c.id)) return K.state(c.raw); if (!D.admin) return stateS(c); const x = c.raw, ap = x.apply; return c.dec === '반려' ? '하지 않기로 하셨어요' : c.dec ? `미뤘어요${x.hold_until ? `: ${mdw(x.hold_until)}에 다시 올라와요` : ''}` : c.stage === 'stop' ? `멈췄어요: ${x.status_reason || ''}` : c.stage === 'noone' ? '아직 맡은 사람이 없어요' : c.wait ? '지금 값을 확인하는 중이에요. 바꿀 값과 함께 정하실 것에 올릴게요' : c.stage === 'work' ? (ap ? (ap.stuck ? '승인하신 지 5분이 넘었는데 아직 안 바뀌었어요' : '네이버 광고를 바꾸는 중이에요') : x.status === '진행중' ? '하는 중' : '시작 전') : seen1(c); };
  /* 끝낸 일: 확인해 보니 어땠는지. 아직 확인 전이면 언제 보는지 */
  const seen1 = (c) => { const x = c.raw, k = x.checks.filter((y) => y.verdict).slice(-1)[0]; return c.out === '되돌림' ? x.result || '원래 값으로 되돌렸어요' : k ? `${k.verdict}${k.result ? `: ${k.result}` : ''}` : c.stage === 'watch' ? `끝냈어요${c.next ? `. ${mdw(c.next)}에 효과를 확인해요` : ''}` : x.result || '끝났어요'; };
  /* 지시에 Claude의 의견(대표 화면에만). 서버가 열어 주기 전에는 아무것도 나오지 않고 일 시키기는 바로 간다 */
  const BR = startBrief({ api, host, run, done, D: () => D, render: () => render(), busy: (i) => (i === -1 ? !!busy || lock : !!busy || lock || typing() || tab === 'reg' || !!sel || !!bsel || root || !!tip || K.open()), boss: () => ((D && D.people || []).find((p) => p.boss) || {}).name || '진형', note: (t, i) => { toast = { t, br: i }; }, every: opt.briefEvery });

  /* 바꿀 값이 적힌 일: 값이 맨 위에, 까닭은 그 아래에 늘 펼쳐서(vals.js). 광고에 바로 바뀌는 카드(apply)는 제 표가 있다
     TK: 줄마다 바꿨다는 표시(서버 flow_ticks). 그 함수가 없으면 이 창에서만 기억한다 */
  const VC = new Map(), TK = new Map(); let tkOff = false;
  const valsOf = (x) => { if (!x || x.apply || (x.view || {}).from === 'naver' || !/\d\s*(원|%|점|시)?\s*(→|->|⇒)/.test(x.change || '')) return null; const k = `${x.title}\n${x.change}`; if (!VC.has(k)) VC.set(k, vals(x.change, x.title)); return VC.get(k); };
  const doneOf = (x) => (x.status === '완료' ? valsOf(x).rows.map((_, i) => i) : TK.get(x.id) || []), quick1 = (x) => { const v = valsOf(x); return v && v.sure ? v : null; };
  async function ticks() { if (tkOff || !D || !D.cards.some((x) => x.status === '진행중' && valsOf(x))) return false; const was = JSON.stringify([...TK]);
    try { const t = await api.call('flow_ticks', {}); TK.clear(); Object.entries(t || {}).forEach(([k, a]) => TK.set(+k, a)); return was !== JSON.stringify([...TK]); } catch (e) { if (/미리보기|없는 기능/.test((e && e.message) || '')) tkOff = true; return false; } }

  /* 얼마나 좋아졌는지: 확인할 때 저장한 숫자(하루 평균)만 쓴다. 없으면 아무 말도 하지 않는다 */
  function gain(c) {
    const g = gainOf(c.raw); if (!g) return '';
    const t = toneOf(c) || 'eq', [b, a] = wonPair(g.b.sales, g.a.sales);   // 색은 판정과 숫자가 같은 쪽일 때만: 그대로인 결과는 둘 다 회색
    return `<div class="gn ${t}"><small>하루 매출</small>${pair(esc(b), esc(a), t)}<small>${g.a.roas != null && g.b.roas != null ? `ROAS ${pct(g.b.roas)} → ${pct(g.a.roas)}, ` : ''}${+g.days}일 평균</small></div>`;
  }
  /* 나빠진 결과를 되돌리라고 시키는 단추: 등록하기가 광고주, 이름, 담당을 채운 채 열린다 */
  const redoBtn = (c, cl = '') => `<button type="button" class="bt${cl}" data-go="boss" data-bn="${esc(c.brand)}" data-of="${c.id}">되돌리라고 시키기</button>`;
  /* 맨 위 "가장 급한 것" 칸의 버튼. 나빠진 결과는 약속한 기준과 다음 행동(되돌리기)이 바로 나오고, 정할 수 없는 것(멈춤, 늦음)은 자세히 보기로 */
  function qact(r) {
    const { c } = r, x = c.raw;
    if (c.stage === 'ask') return `<p class="af">${no === c.id ? '이번에는 어떻게 할까요?' : after(c)}</p>${acts(c)}`;
    if (c.stage === 'noone') return `<p class="af">맡을 사람을 정해 주세요</p>${acts(c)}`;
    if (c.bad && c.stage !== 'stop') return `<p class="no">${crit(x) ? `약속한 기준: ${esc(crit(x))}` : '다음에 무엇을 할지 정해 주세요'}</p><div class="btns">${x.applied_at ? `<button type="button" class="bt ok" data-rvgo="${c.id}">되돌릴 값 보기</button>` : redoBtn(c, ' ok')}<button type="button" class="bt" data-open="${c.id}">자세히</button></div>`;
    return `<p class="${c.stage === 'stop' || (r.u && r.u.red) ? 'no' : 'af'}">${c.stage === 'work' && !x.apply ? `${nim0(c.who)}: ` : ''}${esc(state(c))}</p><div class="btns one"><button type="button" class="bt" data-open="${c.id}">자세히 보기</button></div>`;
  }

  /* ── 직원: 내 차례인 일에서 누르는 것 ──
     시작 전이면 시작과 보류, 하는 중이면 완료와 보류, 멈춰 뒀으면 다시 시작. 맨 위 칸과 말풍선이 같은 단추를 쓴다
     완료는 무엇을 했는지 적어야 하고(500자) 보류는 까닭을 고르거나 적어야 한다(200자). 적는 칸은 말풍선에만 있다: 맨 위 칸에서 완료나 보류를 누르면 그 일의 말풍선이 칸을 편 채 열린다(휴대폰에서는 아래에서 올라오는 판) */
  function mineActs(r, pan) {
    const { c } = r, x = c.raw, i = c.id;
    if (busy === i) return '<p class="dimp" role="status">저장하는 중이에요</p>';
    const er = msg && at0 === i ? `<p class="bad" role="alert">${esc(msg)}</p>` : '', memo = esc(f.memo || '');
    if (pan && sel === i && ask === '완료') return `${er}<p class="q">무엇을 했는지 적어 주세요. ${D.admin ? '나중에 결과를 볼 때 그대로 보여요' : '대표님 화면에 그대로 보여요'}</p><textarea class="ip" rows="3" data-m="1" maxlength="500" aria-label="결과" placeholder="무엇을 얼마로 바꿨는지, 몇 시에 했는지">${memo}</textarea><div class="btns"><button type="button" class="bt ok" data-st="완료">완료로 저장</button><button type="button" class="bt" data-askx="1">그만두기</button></div>`;
    if (pan && sel === i && ask === '보류') return `${er}<p class="q">왜 멈추나요? 고르거나 적어 주세요</p><div class="why2">${STAY.map((y) => `<button type="button" class="chip" aria-pressed="${(f.memo || '') === y}" data-why="${esc(y)}">${esc(y)}</button>`).join('')}</div><input class="ip" data-m="1" maxlength="200" aria-label="보류하는 이유" placeholder="보류하는 이유" value="${memo}"><div class="btns"><button type="button" class="bt ok" data-st="보류">보류로 저장</button><button type="button" class="bt" data-askx="1">그만두기</button></div>`;
    if (c.stage === 'stop') return `${er}<div class="btns one"><button type="button" class="bt ok" data-st="진행중">다시 시작</button></div>`;
    if (quick1(x)) return pan ? `${er}<div class="btns v3"><button type="button" class="bt ok" data-vka="1">다 바꿨어요</button><button type="button" class="bt" data-sa="완료">다르게 했어요</button><button type="button" class="bt" data-sa="보류">보류</button></div>`
      : `${er}<div class="btns"><button type="button" class="bt ok" data-open="${i}">바꿀 값 보기</button><button type="button" class="bt" data-sa="보류">보류</button></div>`;
    return `${er}<div class="btns">${x.status === '진행중' ? '<button type="button" class="bt ok" data-sa="완료">완료</button>' : '<button type="button" class="bt ok" data-st="진행중">시작</button>'}<button type="button" class="bt" data-sa="보류">보류</button></div>`;
  }
  /* 직원이 보는 맨 위 가운데 칸의 단추: 지금 어떤지 한 줄(시작 전인지, 언제까지인지, 며칠 늦었는지)과 위의 단추 */
  function qactMine(r) {
    const { c } = r, x = c.raw, d = today(), late = c.due && c.due < d ? gap(d, c.due) : 0;
    const t = c.stage === 'stop' ? `멈춰 뒀어요${x.status_reason ? `: ${x.status_reason}` : ''}` : `${x.status === '진행중' ? '하는 중' : '시작 전'}${late ? ` · ${late}일 늦음` : c.due ? ` · ${c.due === d ? '오늘까지' : `${mdw(c.due)}까지`}` : ''}`;
    return `<p class="${c.stage === 'stop' || late ? 'no' : 'af'}">${esc(t)}</p>${mineActs(r, false)}`;
  }

  /* ── 말풍선: 할 일 한 건 ── */
  /* 시키신 일이 어디까지 갔는지 짧게: 누가, 어떤 상태 */
  const brief = (c) => (!D.admin && !c.dec && band(c) === 'ask' ? '승인 기다림' : c.stage === 'noone' ? '담당 없음' : `${nim0(c.who)} · ${c.stage === 'stop' ? '멈춤' : c.wait ? '값 확인 중' : c.raw.status === '진행중' || c.raw.apply ? '하는 중' : '시작 전'}`);
  /* 아래에 붙어 있는 칸(.pf): 승인, 미루기, 맡기기 같은 단추. 자세히 보기를 펴거나 안에서 스크롤해도 밀려나지 않는다. 단추가 없어도 칸은 둔다(말풍선의 아래 여백이다) */
  const pf = (h) => `<div class="pf">${h || ''}</div>`;
  function panel(r) {
    const { c } = r, x = c.raw, i = c.id, adm = D.admin, ap = x.apply, can = adm && c.stage === 'ask' && !c.dec, inline = can || (adm && c.stage === 'noone'), [wt, late] = when(r), v = c.stage === 'end' ? c.out : c.mid, doing = ['work', 'stop'].includes(c.stage) && !ap && !c.dec;
    if (can && ap) seen.set(i, ap.print);                                      // 이 표를 띄웠다는 표시. 승인은 이 지문으로만 보낸다
    /* 그대로이거나 나빠진 결과: 미리 정한 기준과 다음 행동이 바로 보인다. "새 일 시키기"는 그 기준을 채운 채 열린다 */
    const next = ['watch', 'end'].includes(c.stage) && !c.dec && (v === '나빠짐' || v === '그대로'), rule = next || c.bad ? crit(x) : '';
    let pre = '', foot = '';
    if (busy && !inline) foot = '<p class="dimp" role="status">저장하는 중이에요</p>';
    else if (rv) { pre = `<h4>바꾸기 전 값으로 되돌려요</h4>${rows(rv)}`; foot = '<footer><button type="button" class="bt ok" data-rv2="1">이대로 되돌리기</button><button type="button" class="bt" data-rvx="1">그만두기</button></footer>'; }
    else if (inline) { pre = can && ap && late0() && sure !== i ? `<p class="warn2">${lateSay()}</p>` : ''; foot = `<p class="af">${no === i ? '이번에는 어떻게 할까요?' : after(c)}</p>${acts(c, true)}`; if (no !== i) pre += K.turn(x); }
    else if (re === i) foot = `<p class="q">누구에게 맡길까요?</p>${staff('as', cancel, x.owner_id)}`;
    else if (adm) {
      const b = [];
      if (c.dec && !K.live(i)) b.push('<button type="button" class="bt" data-undo="1">다시 정하기</button>');
      else if (ap && ap.stuck) b.push('<button type="button" class="bt ok" data-resume="1">이어서 바꾸기</button>');
      else if (x.applied_at && !x.reverted_at) b.push(`<button type="button" class="bt${c.bad ? ' ok' : ''}" data-rv="1">원래 값으로 되돌리기</button>`);
      else if (doing) { if (c.stage === 'work' && x.status === '대기') b.push(c.src === 'boss' ? '<button type="button" class="bt" data-drop="1">시킨 일 거두기</button>' : c.src === 'ask' ? '<button type="button" class="bt" data-undo="1">클로드 부탁 거두기</button>' : '<button type="button" class="bt" data-undo="1">승인 취소하기</button>'); b.push('<button type="button" class="bt" data-re="1">다른 사람에게 맡기기</button>'); }
      if (c.bad && !ap && !c.dec) b.push(redoBtn(c, ' ok'));
      if (c.own === 'did' && c.stage === 'watch' && !c.bad && !c.redo) b.push(redoBtn(c));   // 직원이 바로 바꾼 값: 결과를 기다리지 않고도 되돌리라고 하실 수 있다
      if (next && !c.redo) b.push(`<button type="button" class="bt" data-go="boss" data-bn="${esc(c.brand)}" data-nx="${i}">새 일 시키기</button>`);
      foot = (mineB(c) ? mineActs(r, true) : '') + (re || rv || (ask && sel === i) ? '' : K.foot(x)) + (b.length && !(ask && sel === i) ? `<footer>${b.join('')}</footer>` : '');
    }
    else if (!adm) { pre += K.turn(x); foot = (r.me ? mineActs(r, true) : '') + (ask && sel === i ? '' : K.foot(x)); }   // 직원: 내 차례인 일에만 단추가 있다. 다른 사람의 일과 승인을 기다리는 일은 보기만 한다
    /* 늦는 까닭: 맡은 사람이 적어 둔 말이 있으면 그 말을, 없으면 없다고 쓴다 */
    const lateN = doing && c.due && c.due < today() ? gap(today(), c.due) : 0, st = esc(state(c));
    const bad = c.stage === 'stop' || c.stage === 'noone' || (ap && ap.stuck) || c.bad || lateN > 0 || (!c.dec && v === '나빠짐' && ['watch', 'end'].includes(c.stage)), good = !bad && !c.dec && v === '좋아짐' && ['watch', 'end'].includes(c.stage);
    const memo = doing && x.worker && x.worker !== 'Claude' ? (c.memo && !flat(st).includes(flat(c.memo)) ? `${r.me ? '내가' : nim(x.worker)} 적은 말: "${esc(c.memo)}"` : lateN && c.stage !== 'stop' && !r.me ? '늦는 까닭은 적어 둔 것이 없어요' : '') : '';
    const redo = c.redo ? (adm ? `<p class="st"><b>되돌리라고 시키셨어요</b> ${brief(c.redo)} <button type="button" class="lnk" data-open="${c.redo.id}">시킨 일 보기</button></p>` : `<p class="st"><b>대표님이 되돌리라고 시키셨어요</b> ${brief(c.redo)} <button type="button" class="lnk" data-open="${c.redo.id}">그 일 보기</button></p>`) : '';
    /* 직원 제안: 누가 제안했는지(자료에 그 직원이 있을 때만. 까닭 줄에 이미 이름이 있으면 되풀이하지 않는다) */
    const by = x.source === 'staff' ? ((D.people || []).find((p) => p.id === x.asked_by) || {}).name || '' : '';
    const vv = valsOf(x), mine = r.me || mineB(c), wyv = c.w && !(x.source === 'boss' && /^대표님이 시키신 일$/.test(c.w)) ? `<p class="wy">${esc(c.w)}</p>` : '';
    const top = vv ? `<h3 tabindex="-1">${esc(c.ez)}</h3>${valBox(vv, { done: doneOf(x), can: !!(mine && doing && c.stage === 'work' && vv.sure && !busy), show: vv.sure && !can && !c.dec && c.stage !== 'ask' })}<h4 class="vh">이유와 나머지</h4>${wyv}${valRest(vv)}` : `<h3 tabindex="-1">${esc(c.ez)}</h3>${c.ask ? `<p class="qt"><small>${adm ? '시키신 말' : '대표님이 시키신 말'}</small>"${esc(c.ask)}"</p>` : x.asked_text && c.by && c.own !== 'did' && flat(x.asked_text) !== flat(c.ez) ? `<p class="qt">"${esc(x.asked_text)}"</p>` : ''}${c.w && !(x.asked_text && c.own !== 'did' && flat(x.asked_text).includes(flat(c.w))) ? `<p class="wy">${esc(c.w)}</p>` : ''}`;
    /* 바뀔 값의 표. 되돌린 뒤에는 되돌린 방향(바꾼 값 → 원래 값)으로 보인다 */
    const tbl = c.own === 'naver' && Array.isArray((x.view || {}).naver) ? nav(x.view.naver) : !ap ? '' : x.reverted_at && x.revert && x.revert.rows && x.revert.rows.length ? `<h4>원래 값으로 되돌렸어요</h4>${rows(x.revert)}` : rows(ap) + (can && ap.ok && ap.live_at ? `<p class="dimp">${hm(ap.live_at)}에 읽은 값이에요. 누르시면 한 번 더 확인하고, 다르면 바꾸지 않아요.</p>` : '');
    return `<div class="pn" role="dialog" aria-label="${esc(c.ez)}" data-id="${i}"><header><span class="br">${esc(c.brand)}</span>${mark(c)}${!adm && x.asked_by === D.me && ['staff', 'client'].includes(x.source) ? `<span>${c.own ? '내가 바로 한 일' : '내가 올린 일'}</span>` : by && !String(c.w).includes(by) ? `<span>${esc(by)} 님이 ${c.own ? '바로 한 일' : '제안'}</span>` : ''}${wt && r.a.lv < 2 ? `<span class="${late ? 'no' : ''}">${esc(wt)}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>${V.lanes ? big(chain(V, c)) : ''}
    ${top}${tbl}
    ${can ? '' : `<p class="${bad ? 'bad' : good ? 'good' : 'st'}">${x.worker && doing ? `${r.me ? '내 일' : nim0(c.who)}: ` : ''}${st}${lateN ? ` · ${lateN}일 늦음` : ''}${memo ? `<small>${memo}</small>` : ''}</p>${gain(c)}`}${c.dec ? '' : TL.box(c)}${redo}${rule ? `<p class="nxt"><b>약속한 기준</b>${esc(rule)}</p>` : ''}${more(x, can, `${c.ez} ${c.w} ${vv ? x.change : ''} ${x.asked_text || ''} ${c.ask || ''} ${rule} ${can ? '' : state(c)}`)}${K.body(x)}${pre}${pf(`${msg && !inline ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}${foot}`)}</div>`;
  }
  /* 왜: 관제 화면 글에 이미 있는 한 줄과 짚은 까닭(확인, 추정 표시 그대로), 가장 크게 움직인 광고 자리. 지어내지 않는다
     줄었는데 까닭을 못 찾았으면 그 말만 쓴다(자리는 숫자라 그대로 보인다). 광고가 꺼진 곳은 위의 빨간 줄이 먼저라, 못 찾았다는 말을 겹쳐 쓰지 않는다 */
  const spot = (g) => { const [b, a] = wonPair(g.a, g.b); return pair(esc(b), esc(a), g.d >= 5e3 ? 'up' : g.d <= -5e3 ? 'fl' : 'eq'); };
  function wbox(o) {
    const w = o.why, ok = found(o); if (o.kind !== 'data' || !w || o.cut || (o.off && !ok)) return '';
    const dn = o.d <= -1e5, up = o.d >= 1e5, TG = { 확인: 'ok', 추정: 'g', 아님: 'n0', 모름: 'q' };
    if (dn && !ok) return `<div class="wb"><h4>왜 줄었는지</h4><p class="sy">아직 까닭을 못 찾았어요.</p>${w.G.length ? `<p class="sp2"><b>가장 많이 준 자리</b>${w.G.map((g) => `<span>${g.t} · ${g.n} ${spot(g)}</span>`).join('')}</p>` : ''}</div>`;
    return `<div class="wb"><h4>${dn ? '왜 줄었는지' : up ? '왜 늘었는지' : '지금 어떤지'}${w.auto ? '<small>숫자로만 나눈 계산이에요</small>' : ''}</h4><p class="sy">${o.say}</p>${w.sus.length ? `<ul>${w.sus.map(([t, s, a]) => `<li>${t ? `<i class="t-${TG[t] || 'q'}">${t}</i>` : ''}<span>${s}</span>${a ? `<b>${a}</b>` : ''}</li>`).join('')}</ul>` : ''}${w.G.length ? `<p class="sp2"><b>${o.d < 0 ? '가장 많이 준 자리' : '가장 많이 는 자리'}</b>${w.G.map((g) => `<span>${g.t} · ${g.n} ${spot(g)}</span>`).join('')}</p>` : ''}${w.ev ? `<p class="sp2"><b>있던 일</b><span>${w.ev}</span></p>` : ''}</div>`;
  }
  /* ── 말풍선: 광고주 한 곳. 돈은 관제 화면 자료에 있는 것만, 없으면 모름 ──
     지금 시킬 만한 일(Claude가 권하는 일, 꺼진 곳은 충전 확인)이 있으면 "일 시키기"가 그 글을 채운 채 열린다. 이미 시키셨으면 누가 하고 있는지를 보이고 빈 칸으로 열린다 */
  function bpanel(o) {
    const day = T && !T.old ? '어제' : T ? mdw(T.day) : '', n = (k, v, s, c = '') => `<div><small>${k}</small><b>${v}</b><em class="${c}">${s}</em></div>`;
    const nums = o.kind !== 'data' ? '' : `<div class="nums">${n(day, o.y == null ? '모름' : won(o.y), o.y == null ? '자료가 없어요' : o.w == null ? '지난주 자료 없음' : `${T && T.old ? '그 전주' : '지난주'} 같은 요일 ${won(o.w)}`)}${n(`최근 ${o.days}일 매출`, won(o.a), `앞 ${o.days}일보다 ${dwon(o.d)}`, way(o.d))}${n(`ROAS, ${o.days}일`, o.roas == null ? '모름' : pct(o.roas), o.goal ? `목표 ${pct(o.goal)}${o.roas != null && o.roas < o.goal ? ' 아래' : ''}` : '목표 모름', o.goal && o.roas != null && o.roas < o.goal ? 'dn' : '')}</div>`;
    const tag = o.kind === 'data' ? `<span class="br ${way(o.d)}">최근 ${o.days}일 ${dwon(o.d)}</span>` : o.kind === 'new' ? '<span class="br new">새로 맡음</span>' : o.kind === 'co' || o.kind === 'all' || o.kind === 'off' ? '' : o.kind === 'out' ? '<span class="br">내 담당 아님</span>' : '<span class="br">매출 자료 없음</span>';
    const none = o.kind === 'out' ? '<p class="wy">내 담당 브랜드가 아니에요. 나에게 온 일과 내가 올린 일만 보여요.</p>' : o.kind === 'none' ? `<p class="wy">광고 자료가 아직 연결되지 않아 매출을 몰라요.${o.last ? ` 마지막 자료는 ${esc(o.last)}이에요.` : o.seen ? ` 일일보고에는 ${mdw(o.seen)}에 마지막으로 나왔어요.` : ''}</p>` : o.kind === 'new' ? `<p class="wy">새로 맡은 곳이에요.${o.starts ? ` ${mdw(o.starts)}에 시작해요.` : ''}</p>` : o.kind === 'all' ? '<p class="wy">모든 광고주에게 해당하는 일이에요.</p>' : '';
    const adm = D.admin, s = sug(o), had = s && asked(o, s.t, V.sv), tips = o.kind === 'data' && T ? o.bars.map((x, i) => `${mdw(ago(T.day, 13 - i))} ${x == null ? '자료 없음' : won(x)}`) : null;
    const rec = o.act ? `<p class="nxt"><b>Claude가 권하는 일</b>${o.act}${had ? (adm ? `<small>이미 시키셨어요 · ${brief(had.c)} <button type="button" class="lnk" data-open="${had.c.id}">시킨 일 보기</button></small>` : `<small>${had.c.src === 'boss' ? '대표님이 이미 시키셨어요' : '이미 올렸어요'} · ${brief(had.c)} <button type="button" class="lnk" data-open="${had.c.id}">그 일 보기</button></small>`) : ''}</p>` : '';
    /* 직원: 시키는 것이 아니라 제안한다. 담당이 아닌 곳과 "전체"에는 올릴 수 없어 단추가 없다(서버도 막는다) */
    const go = adm ? `<footer><button type="button" class="bt${(s && !had) || !o.r.some((r) => !r.c.dec) ? ' ok' : ''}" data-go="boss" data-bn="${esc(o.n === '공통' ? '' : o.n)}"${s && !had ? ' data-sug="1"' : ''}>일 시키기</button></footer>`
      : o.kind === 'out' || o.kind === 'all' || V.shut ? '' : `<footer><button type="button" class="bt${s && !had ? ' ok' : ''}" data-go="staff" data-bn="${esc(o.n)}"${s && !had ? ' data-sug="1"' : ''}>제안하기</button></footer>`;
    return `<div class="pn" role="dialog" aria-label="${esc(o.n)}"><header>${tag}${o.own ? `<span>담당 ${esc(o.own)}</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header><h3 tabindex="-1">${esc(o.n)}</h3>${o.off ? `<p class="bad">${OFFSAY}. 충전하면 다시 나가요.</p>` : ''}${o.cut ? `<p class="bad">최근 ${o.cut}일 자료가 안 들어왔어요.</p>` : ''}${nums}${none}${wbox(o)}${o.kind === 'data' ? bars(o.bars, `하루 매출, 최근 14일 · 가장 많은 날 ${won(Math.max(...o.bars.map((x) => x || 0)))}`, tips) : ''}
    ${o.r.map((r) => `<button type="button" class="ln" data-open="${r.c.id}"><b>${esc(r.c.ez)}</b><small class="${r.c.bad || (r.u && r.u.red) ? 'no' : ''}">${esc(r.c.dec ? state(r.c) : [bandsOf(V).find((b) => b[0] === band(r.c))[1], ...sub(r, o.own, V).filter(Boolean)].join(' · '))}</small></button>`).join('')}${rec}${o.kind === 'out' ? '' : K.line(o.n)}${pf(go)}</div>`;
  }
  /* ── 말풍선: 뿌리(매출 키우기). 어디서 늘고 줄었는지 큰 차례로 몇 곳. 이름을 누르면 그 광고주 말풍선 ── */
  function gpanel() {
    const L = V.C.filter((o) => o.kind === 'data' && !o.cut), dn = L.filter((o) => o.d <= -1e5).sort((a, b) => a.d - b.d).slice(0, 3), up = L.filter((o) => o.d >= 1e5).sort((a, b) => b.d - a.d).slice(0, 3);
    const row = (o) => `<button type="button" class="ln one" data-b="${esc(o.n)}"><b>${esc(o.n)} <em class="${way(o.d)}">${dwon(o.d)}</em></b><small>${o.off ? '광고 꺼짐 · ' : ''}${o.v0.length ? `할 일 ${o.v0.length}건` : '하고 있는 일이 없어요'}${o.own ? ` · 담당 ${esc(o.own)}` : ''}</small></button>`;
    return `<div class="pn" role="dialog" aria-label="매출 키우기"><header><span class="br">매출 키우기</span>${T ? `<span>${T.old > 0 ? `${mdw(T.day)}까지` : '최근'} 7일</span>` : ''}<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header><h3 tabindex="-1">어디서 늘고 줄었는지</h3>${T ? `<p class="wy">${D.admin ? '' : '담당 '}${T.n}곳의 7일 매출 ${won(T.r7)} · 앞 7일보다 <b class="${way(T.r7 - T.p7)}">${dwon(T.r7 - T.p7)}</b></p>` : `<p class="wy">${V.none || '매출 자료를 읽지 못했어요'}.</p>`}${dn.length ? `<h4>많이 준 곳</h4>${dn.map(row).join('')}` : ''}${up.length ? `<h4>많이 는 곳</h4>${up.map(row).join('')}` : ''}${T && !dn.length && !up.length ? '<p class="dimp">10만 원 넘게 늘거나 준 곳이 없어요.</p>' : ''}${pf('')}</div>`;
  }

  /* ── 말풍선: 경고 둘(어제 매출 자료가 아직 없어요, 시트 연결 끊김). 무엇이 안 들어왔고 지금 무엇을 보고 있는지 두 줄로. 화면이 아는 것만 쓴다(언제 들어올지는 지어내지 않는다) ── */
  function tpanel() {
    const x = '<button type="button" class="cx" data-close="1" aria-label="닫기">✕</button>';
    if (tip === 'data' && T && T.old > 0) { const miss = ago(T.day, -1), yd = ago(today(), 1), at = WALL && WALL.at ? hm(WALL.at) : '';
      return `<div class="pn tp1" role="dialog" aria-label="매출 자료"><header><span class="br">매출 자료</span>${x}</header><h3 tabindex="-1">${T.old > 1 ? `${mdw(miss)}부터 ${mdw(yd)}까지 ${T.old}일치 매출 자료가 안 들어왔어요` : `어제 ${mdw(yd)} 매출 자료가 아직 안 들어왔어요`}</h3><p class="wy">지금 보이는 매출 숫자는 <b>${mdw(T.day)}</b>까지예요${at ? ` (${at}에 들어온 자료)` : ''}. 맨 위 숫자와 막대, 광고주마다의 7일 금액이 모두 그날까지예요.</p>${pf('')}</div>`; }
    if (tip === 'sheet' && SH && SH.on && SH.seen) { const n = V ? V.R.filter((r) => !r.c.dec && r.c.from === 'sheet').length : 0;
      return `<div class="pn tp1" role="dialog" aria-label="작업 지시 시트"><header><span class="br">작업 지시 시트</span>${x}</header><h3 tabindex="-1">시트 소식이 ${hm(SH.seen)} 뒤로 안 들어왔어요</h3><p class="wy">지금 보이는 시트 지시${n ? ` ${n}건` : ''}는 <b>${hm(SH.seen)}</b>까지 들어온 것이에요. 그 뒤에 시트에 적으신 줄은 아직 화면에 없을 수 있어요.</p>${pf('')}</div>`; }
    return '';
  }

  /* ── 화면: 맨 위 세 가지, 나무, 할 일이 없는 광고주. 대표와 직원이 같은 화면을 쓴다 ──
     직원(me = 직원 번호): 서버가 담당 브랜드의 자료만 준다. 맨 위 가운데 칸은 내 차례인 일의 순서(queueMine)이고, 시트 표시는 없다 */
  function view() {
    const day = today(), W = WALL ? WALL.brands : [], me = D.admin ? '' : D.me || 'me', own = me && Array.isArray(D.mine) ? D.mine : null;
    const { C, R } = clients(W, D.brands, join(D.cards.filter(alive).map((c) => TL.mark(adapt(c, day)))), `${day}T12:00`, me, own), Q = me ? queueMine(R) : queue(R, day).filter((r) => !(r.c.stage === 'ask' && K.waiting(r.c.id)));   // 다른 사람의 답을 기다리는 일은 맨 위에 올리지 않는다
    /* 시트: 꺼져 있으면 표시를 모두 숨긴다. 5분 넘게 소식이 없으면 끊긴 것(서버가 알려 주고, 그 뒤로 흐른 시간은 여기서 센다). 주소는 구글 문서 주소일 때만 연다 */
    const now = Date.now(), sheet = SH && SH.on ? { check: SH.check || [], ok: /^https:\/\/docs\.google\.com\//.test(SH.url || ''), late: !!SH.late || (!!SH.seen && clock() - skew - new Date(SH.seen) > 5.5 * 6e4), seenAt: SH.seen ? hm(SH.seen) : '' } : null;
    /* 방금 들어온 일: 30분 동안, 그리고 그날에만 표시한다. 표시의 글은 들어온 지 얼마나 됐는지(방금, 12분 전) */
    const lab = (x) => { const m = Math.floor((now - x.t) / 6e4); return m < 2 ? '방금' : `${m}분 전`; };
    [born, bornRow].forEach((m) => m.forEach((x, k) => { if (now - x.t >= NEW || x.d !== day) m.delete(k); }));
    const fresh = new Map([...born].map(([k, x]) => [k, lab(x)])), freshRow = new Map(sheet ? [...bornRow].filter(([k]) => sheet.check.some((y) => y.row === k)).map(([k, x]) => [k, lab(x)]) : []);
    if (qi >= Q.length) qi = 0;
    if (orderDay !== day) { order.length = 0; orderDay = day; }
    T = WALL ? total(W, iso(WALL.day), day) : null;
    /* 직원에게 매출 숫자가 없을 때 그 까닭(읽지 못한 것과 다르다): 담당 브랜드가 없거나, 담당 브랜드에 매출 자료가 아직 없다 */
    const zero = !!me && !!own && !own.length, none = !me || !WALL || T ? '' : zero ? '아직 담당 브랜드가 없어요' : '담당 브랜드의 매출 자료가 아직 없어요';
    const mk = () => arrange({ W: host.clientWidth || 340, today: day, R, C, T, Q, qi, who: people(R, day), set: sets(R, day, !!me), pick, open: sel, top: Q[qi] ? Q[qi].c.id : 0, wide, order, flash, flashRow, guard: Date.now() < guard, qact: Q[qi] ? (me ? qactMine(Q[qi]) : qact(Q[qi])) : '', wallAt: WALL && WALL.at ? hm(WALL.at) : '', sheet, glyph: !me && !(SH && SH.on === false), fresh, freshRow, nid, tip, sv: me, myName: me ? D.name || '' : '', none, zero });
    let P = mk(); if (pick && ['born', 'chk'].includes(pick.k) && !P.stems.length) { pick = null; lensY = null; P = mk(); }   // 시간이 지나 비게 된 모아 보기는 저절로 꺼진다
    Object.assign(P, { lanes: (!me && opt.lanes !== false) || laned(), shut: !!me && D.write === false, folk: D.people || [], rule: crit });   // 세 갈래: 대표 화면과, 서버가 열어 준 직원(laned)에게만
    P.offs = WALL && WALL.off ? WALL.off.map((x) => x.brand) : [];   // 광고가 꺼진 곳(이름은 이미 HTML로 바뀌어 있다). 금액은 보여 주지 않는다
    /* 꺼진 곳 띠: 이름을 누르면 그 광고주 말풍선. 이미 시키셨거나 하고 있는 일이 있으면 누가 하는 중인지 */
    const out = P.offs.length ? `<p class="bad offs"><b>비즈머니가 없어 광고가 꺼진 곳</b>${P.offs.map((n) => { const o = C.find((y) => esc(y.n) === n), a = o ? o.r.filter(going) : [], s = o && sug(o), had = s && asked(o, s.t, me);
      return `<span><button type="button" class="lk" data-b="${n}">${n}</button>${had ? `<small>${me ? (had.c.src === 'boss' ? '대표님이 시키셨어요' : '올렸어요') : '시키셨어요'} · ${brief(had.c)}</small>` : a.length ? `<small>진행 중 ${a.length}건 · ${[...new Set(a.map((r) => (r.c.stage === 'noone' ? '담당 없음' : nim0(r.c.who))))].slice(0, 2).join(', ')}</small>` : ''}</span>`; }).join('')}</p>` : '';
    const ph = P.W <= 820;
    return { ...P, html: `${me ? '' : BR.strip()}${hero(P)}${P.lanes ? fire(P) : ''}${K.news()}${P.lanes ? '' : out}${lensBar(P)}${tree(P)}${rest(P)}<p class="asof">할 일은 <b>${hm(okAt || D.at)}</b>에 확인했어요${T ? ` · 매출 자료는 ${mdw(T.day)}까지` : ''}${sheet && sheet.seenAt ? ` · 시트 소식은 ${sheet.seenAt}까지` : ''}</p><div class="dk">${P.many ? (ph ? jumpSel(P, '광고주 찾기') : finder(P)) : ''}<button type="button" class="up" data-top="1" aria-label="맨 위로">↑ 맨 위로</button></div>${P.many && !ph ? names(P) : ''}` };
  }
  /* 등록할 때 맡을 사람: 고르셨으면 그 사람, 아니면 그 광고주의 담당(있을 때) */
  const owner0 = (b) => { const o = V && b && V.C.find((x) => x.n === b), p = o && o.own && (D.people || []).find((x) => x.name === o.own); return p ? p.id : ''; };
  const owner = () => (f.owner !== undefined ? f.owner : D.admin ? owner0(f.brand) : D.me || '');   // 직원이 올릴 때: 따로 고르지 않으면 내가 한다(다른 사람에게 맡기는 것은 대표님이 정한다)
  /* 등록: 시키실 일, 광고주 요청, 직원 제안, 새 광고주. 등록 단추 옆에 누르면 어떻게 되는지를 그대로 쓴다(누구에게 가는지, 기한이 없으면 어떤지) */
  function form() {
    const adm = D.admin, kinds = adm ? ['boss', 'client', 'staff', 'move'] : laned() ? ['did', 'client', 'staff', 'bug'] : K.on() ? ['staff', 'client', 'bug'] : ['staff', 'client']; if (!kinds.includes(reg)) reg = kinds[0];
    /* 직원: 올릴 수 있는 것은 내 제안과 광고주 요청 두 가지, 광고주는 담당 브랜드만(내 제안은 광고주와 상관없는 "공통"도). 서버도 같은 것만 받는다 */
    const N = adm ? { boss: '시키실 일', client: '광고주 요청', staff: '직원 제안', move: '새 광고주' } : laned() ? { did: '값 바꾸기', client: '광고주 부탁', staff: '제안하기', bug: '화면 문제' } : { staff: '내 제안', client: '광고주 요청', bug: '화면 문제' }, W = WALL ? WALL.brands : [], all = [...new Set([...(V ? V.C.map((o) => o.n) : W.map((b) => b.name)), ...(D.brands || []).map((b) => b.brand), ...D.cards.map((c) => c.brand), f.brand])].filter((b) => b && b !== '공통').sort((a, b) => a.localeCompare(b, 'ko')), bs = !adm && Array.isArray(D.mine) ? D.mine.slice().sort((a, b) => a.localeCompare(b, 'ko')) : all, ok = reg === 'move' ? f.name : reg === 'bug' ? f.text : f.text && (f.brand || reg === 'boss');
    if (reg === 'did') return `<div class="seg wrap rgs${laned() ? ' r4' : ''}">${kinds.map((k) => `<button type="button" aria-pressed="${reg === k}" data-rg="${k}">${N[k]}</button>`).join('')}</div><div class="regi form qk">${bs.length ? `${QK.form(bs)}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="fl2 go" data-qfoot="1">${QK.foot()}</div>` : '<p class="dimp">담당 브랜드가 정해지면 적을 수 있어요</p>'}</div>`;
    const now = laned() && reg === 'client'; if (now && f.due === undefined) f.due = plus(0);   // 광고주 부탁은 승인을 기다리지 않고 바로 시작한다
    const pk1 = (k, a, cur) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${cur === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
    const ow = owner(), who = (D.people || []).find((p) => p.id === ow), due = f.due || '', br = adm && reg === 'boss' && BR.on() && !f.of;   // br: Claude에게 먼저 보일 수 있다. 결과가 나빠 되돌리라고 시키시는 것은 무엇을 할지 이미 정해져 있어 바로 간다
    const say = reg === 'bug' ? 'Claude가 읽고, 고치면 여기에 답을 적어요' : !adm ? (reg === 'client' && !bs.length ? '담당 브랜드가 정해지면 올릴 수 있어요' : now ? `바로 내 할 일에 들어가요. 대표님 화면에도 보여요${due ? `. ${mdw(due)}까지예요` : ''}` : `승인 기다림에 올라가요. ${ow ? '승인되면 내가 해요' : '맡을 사람은 대표님이 정해요'}${due ? `. ${mdw(due)}까지예요` : ''}`) : reg === 'move' ? '첫 할 일 4건이 생겨요. 비밀번호는 넣지 마세요' : br ? 'Claude가 먼저 읽고 지시서로 만들어 드려요. 보내시기 전에는 직원에게 안 보여요' : reg !== 'boss' ? `정하실 것으로 올라가요${D.admin && who ? `. 승인하시면 ${esc(who.name)} 님이 해요` : ''}` : `${who ? `바로 ${esc(who.name)} 님에게 가요` : '맡을 사람 없이 올라가요. 맨 위에서 담당을 정하시면 시작돼요'}. ${due ? `${mdw(due)}까지예요` : '기한이 없어서 늦어져도 표시가 안 나요'}`;
    return `<div class="seg wrap rgs${laned() ? ' r4' : ''}">${kinds.map((k) => `<button type="button" aria-pressed="${reg === k}" data-rg="${k}">${N[k]}</button>`).join('')}</div><div class="regi form">${reg === 'bug' ? `<div class="fl2"><b>무엇이 불편하거나 틀렸나요</b><textarea rows="3" data-r="text" maxlength="1000" placeholder="예: 완료를 눌렀는데 그대로예요">${esc(f.text || '')}</textarea></div>` : reg === 'move' ? `<div class="fl2"><b>광고주 이름</b><input class="ip" data-r="name" maxlength="40" value="${esc(f.name || '')}" placeholder="스토어 이름"></div><div class="fl2"><b>시작하는 날</b><input class="ip" type="date" data-r="starts" value="${esc(f.starts || today())}"></div>` : `<div class="fl2"><b>광고주</b><select data-r="brand"><option value="">${reg === 'boss' ? '공통' : '고르기'}</option>${bs.map((b) => `<option ${f.brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}${!adm && reg === 'staff' ? `<option value="공통" ${f.brand === '공통' ? 'selected' : ''}>공통 (광고주와 상관없는 일)</option>` : ''}</select></div><div class="fl2"><b>${reg === 'staff' ? '무엇을, 왜' : reg === 'client' ? '요청받은 내용' : '무엇을'}</b><textarea rows="3" data-r="text" maxlength="1000" placeholder="${br ? '짧게 적으셔도 돼요. 예: 하향 조정하세요' : '첫 줄이 할 일의 이름이 돼요'}">${esc(f.text || '')}</textarea></div><div class="fl2"><b>언제까지</b>${pk1('due', [[plus(0), '오늘'], [plus(1), '내일'], [plus(3), mdw(plus(3))], [plus(7), mdw(plus(7))], ['', '정하지 않음']], due)}</div><div data-sim="1">${reg === 'staff' ? K.simHtml(f.changed || '') : ''}</div>`}
    ${D.admin ? `<div class="fl2"><b>누가</b>${pk1('owner', [...(D.people || []).map((p) => [p.id, p.boss ? '내가 할게요' : p.name]), ['', '나중에 정하기']], ow)}</div>` : reg === 'bug' || now ? '' : `<div class="fl2"><b>누가</b>${pk1('owner', [['me', '내가 할게요'], ['-', '대표님이 정해요']], ow ? 'me' : '-')}</div>`}${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="fl2 go">${br ? BR.foot(ok, busy) : `<button type="button" class="bt ok" data-add="1" ${ok && !busy ? '' : 'disabled'}>${reg === 'bug' ? '보내기' : adm ? '등록' : now ? '바로 시작' : '올리기'}</button>`} <span class="dimp" data-say="1">${say}</span></div>${reg === 'bug' ? K.issues() : ''}</div>`;
  }

  /* ── 그리기 ── */
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const spots = () => new Map($$('.nd[data-open]').map((e) => [e.dataset.open, e.getBoundingClientRect()]));
  const top0 = () => (parseFloat((window.getComputedStyle ? window.getComputedStyle(host).getPropertyValue('--top') : '') || '0') || 0) + cut();   // 화면 위에 가려진 높이: 붙어 있는 막대(휴대폰의 메뉴 막대)와 opt.top
  /* 화면 왼쪽에 가려진 폭: 붙어 있는 메뉴(PC 200px). 이 화면이 놓인 자리가 메뉴 바로 옆에서 시작하므로 그 자리의 왼쪽 끝이 메뉴의 오른쪽 끝이다. 메뉴가 접힌 휴대폰에서는 0 */
  const left0 = () => { const p = host.parentElement, r = p && p.getBoundingClientRect(); return r && r.width ? Math.max(0, Math.round(r.left)) : 0; };
  const wide0 = () => (document.documentElement && document.documentElement.clientWidth) || window.innerWidth;   // 세로 스크롤 막대를 뺀 화면 폭
  /* 가려진 높이와 폭을 CSS에 알린다(--cut 위, --btm 아래, --lft 왼쪽). 알림, 말풍선, 붙어 다니는 줄이 보이는 곳 안에 머문다 */
  const edges = () => { [['--btm', btm()], ['--cut', cut()], ['--lft', left0()]].forEach(([k, v]) => { if (host.style.getPropertyValue(k) !== `${v}px`) host.style.setProperty(k, `${v}px`); }); };
  /* 화면 밖에 있는 것은 가운데로 데려온다 */
  const bring = (e) => { if (e && e.scrollIntoView) { const r = e.getBoundingClientRect(); if (r.top < 110 + top0() || r.bottom > window.innerHeight - btm() - 20) e.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); } return e; };   // 위쪽은 붙어 다니는 광고주 머리만큼 더 띄운다
  /* 접힌 칸("＋ 몇 건 더")에 든 할 일이면 그 광고주의 칸을 펼친다: 방금 넣었거나 알림의 "보기"로 보러 가는 일이 숨어 있지 않게 */
  const unfold = (i) => { if ($(`.nd[data-open="${i}"]`)) return; const r = V && V.R.find((x) => x.c.id === i); if (r && !wide[r.c.brand] && V.stems.some((o) => o.n === r.c.brand)) { wide[r.c.brand] = true; render(); } };
  const reveal = (i) => { unfold(i); return bring($(`.nd[data-open="${i}"]`)); };
  const glow = (e) => { if (e) { e.classList.remove('fl'); e.getBoundingClientRect(); e.classList.add('fl'); } };
  /* 자리가 바뀐 동그라미는 옛 자리에서 새 자리로 미끄러지고, 새로 생긴 것은 살짝 커지며 나타난다 */
  function glide(old) {
    if (!old.size || still()) return;
    $$('.nd[data-open]').forEach((e) => {
      const a = old.get(e.dataset.open) || old.get(e.dataset.from), b = e.getBoundingClientRect(); if (!e.animate || !b.width) return;   // 값 확인을 마친 지시는 시키신 일이 있던 자리에서 올라온다
      if (!a || !a.width) return e.animate([{ opacity: 0, transform: 'scale(.88)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
      const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 3) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  /* 말풍선을 누른 것 옆에 둔다. 양옆 가운데 다른 것(할 일, 광고주 머리, 뿌리)을 덜 가리는 쪽으로, 자리가 없으면 아래에. 자리를 모르면 CSS가 정한 자리. 왼쪽 메뉴 뒤로는 들어가지 않는다(lo)
     keep: 자세히 보기를 펴고 접을 때. 옆으로 옮기지 않고, 화면 밖으로 나가는 만큼만 위로 올린다(단추가 눈앞에서 달아나지 않게) */
  function place(keep) {
    const p = $('.pn'); if (!p || p.classList.contains('dr') || host.classList.contains('ph')) return;
    const w = p.offsetWidth, h = p.offsetHeight, vw = wide0(), lo = left0() + 10, vh = window.innerHeight - btm(), fit = (y) => Math.round(Math.max(10 + top0(), Math.min(y, vh - h - 10)));
    if (keep === true && p.style.left) { p.style.top = `${fit(parseFloat(p.style.top) || 0)}px`; return; }
    const r0 = sel && V && V.R.find((x) => x.c.id === sel), all = (n) => $$('[data-b]').filter((x) => x.dataset.b === n && !p.contains(x)), mi = (n) => all(n).find((x) => x.classList.contains('lk') === btop) || all(n)[0];
    const top = sel && btop && $('.h2 .t'), a = tip ? (tip === 'data' && $('.h1')) || $(`[data-tip="${tip}"]`) : root ? $('.gl') : sel ? top || $(`.nd[data-open="${sel}"]`) || (r0 && mi(r0.c.brand)) || $('.h2') : mi(bsel), r = a && a.getBoundingClientRect(); if (!r || !r.width) return;
    const y0 = fit(r.top - 14);
    const hits = (x) => $$('.nd, .hw .hd, .nt, .gl').filter((e) => { if (e === a) return false; const b = e.getBoundingClientRect(); return b.width && b.left < x + w && b.right > x && b.top < y0 + h && b.bottom > y0; }).length;
    const R = r.right + 14, L = r.left - 14 - w, okR = R + w <= vw - 10, okL = L >= lo; let x = okR && okL ? (hits(L) < hits(R) ? L : R) : okR ? R : okL ? L : null, y = y0;
    if (x === null || top || root || tip) { x = Math.max(lo, Math.min(vw - w - 10, root ? r.left + r.width / 2 - w / 2 : r.left)); y = fit(r.bottom + 10); }   // 옆에 자리가 없거나 맨 위 칸, 뿌리에서 열었으면 그 아래에
    p.style.left = `${Math.round(x)}px`; p.style.top = `${y}px`; p.style.right = 'auto';
  }
  /* 말풍선 위에서 바퀴를 굴릴 때: 말풍선 안에서 더 내려갈 곳이 없으면 뒤 화면이 따라 움직이지 않게 한다(뒤가 움직이면 말풍선도 자리를 옮긴다) */
  const wheel = (e) => { if (e.ctrlKey || !e.deltaY) return; const p = e.currentTarget;
    for (let n = e.target; n && n.nodeType === 1; n = n === p ? null : n.parentNode) { if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(window.getComputedStyle(n).overflowY) && (e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return; }
    e.preventDefault(); };
  /* 알림 자리(PC): 맨 위 칸의 버튼 바로 아래, 방금 누른 곳 가까이. 맨 위 칸의 글과 "다음 것 보기", 버튼을 가리지 않는다. 맨 위 칸이 화면 밖이면 화면 위쪽. 휴대폰은 CSS가 정한 자리(위 막대 아래) */
  function seat() {
    const t = $('.ts'), h = $('.hero'), a = $('.h2'); if (!t || !h || !a || host.classList.contains('ph')) return;
    const r = h.getBoundingClientRect(), b = a.getBoundingClientRect(), on = r.bottom > 60 + top0() && r.bottom < window.innerHeight - btm() - 120;
    t.style.left = 'auto'; t.style.transform = 'none'; t.style.right = `${Math.max(12, Math.round(document.documentElement.clientWidth - b.right))}px`; t.style.top = `${Math.round(on ? r.bottom + 4 : 14 + top0())}px`;   // 아래로 내려가 있어도 화면 위쪽에 뜬다
  }
  function render() {
    if (gone) return;
    if (!D) { host.innerHTML = err ? `<div class="regi"><b>${err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</b><p class="dimp">${esc(err.message)}</p><button type="button" class="bt" data-re0="1">다시 열기</button></div>` : '<p class="dimp">할 일을 불러오는 중이에요</p>'; return; }
    const y = window.scrollY, pt = $('.pn') ? $('.pn').scrollTop : 0, dt0 = $('.pn details') && $('.pn details').open, old = spots(), ph = (host.clientWidth || 340) <= 820; let h;
    const fa = document.activeElement, fd = fa && host.contains(fa) && fa.dataset.find ? { v: fa.value, dk: !!fa.closest('.dk') } : null;   // 찾기 칸에 치던 글자는 다시 그려도 남긴다
    host.classList.toggle('ph', ph); host.classList.toggle('sv', !D.admin); edges();   // sv: 직원이 보는 화면(또렷한 테두리가 "내 차례"인 일로 옮겨 간다. board.css)
    if (!rise) { host.classList.add('in'); rise = setTimeout(() => host.classList.remove('in'), 1200); }
    V = view(); h = V.html;
    host.innerHTML = `${D.on ? '' : '<p class="pre">미리보기예요. 버튼은 정식으로 열리면 눌러져요.</p>'}${err ? `<p class="bad">새 내용을 읽지 못했어요. ${esc(err.message)}${okAt ? ` 지금 보이는 것은 ${hm(okAt)}에 읽은 것이에요.` : ''}</p>` : ''}${h}${toast ? `<div class="ts${toast.bad ? ' bad' : ''}" role="${toast.bad ? 'alert' : 'status'}"><span>${esc(toast.t)}</span>${toast.undo ? '<button type="button" class="lnk" data-undos="1">되돌리기</button>' : ''}${toast.see ? `<button type="button" class="lnk" data-see="${toast.see}">보기</button>` : ''}${toast.born ? '<button type="button" class="lnk" data-seeborn="1">보기</button>' : ''}${toast.br ? `<button type="button" class="lnk" data-br="${toast.br}">보기</button>` : ''}${toast.row ? `<button type="button" class="lnk" data-seerow="${esc(toast.row)}">${toast.see || toast.born ? '그 줄 보기' : '보기'}</button>` : ''}<button type="button" class="lnk" data-tx="1" aria-label="알림 닫기">✕</button></div>` : ''}`;
    {
      const r = sel && V.R.find((x) => x.c.id === sel), o = bsel && (V.C.find((x) => x.n === bsel) || (V.offs.includes(esc(bsel)) ? { n: bsel, own: '', kind: 'off', off: true, r: [] } : null)), box = document.createElement('div'), dim = '<div class="dimb" data-close="1"></div>';
      if (tab === 'reg') { const body = form(), nm = D.admin ? '등록하기' : laned() ? { did: '값 바꾸기', client: '광고주 부탁', staff: '대표님께 제안하기', bug: '화면 문제' }[reg] : '대표님께 올리기'; box.innerHTML = `${dim}<div class="pn dr" role="dialog" aria-label="${nm}"><header><b class="dh">${nm}</b><button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>${body}</div>`; }
      else if (K.open()) box.innerHTML = dim + K.draw(); else if (BR.isOpen()) box.innerHTML = dim + BR.draw(msg); else if (r) box.innerHTML = (ph ? dim : '') + panel(r); else if (o) box.innerHTML = (ph ? dim : '') + bpanel(o); else if (root) box.innerHTML = (ph ? dim : '') + gpanel();
      else if (tip) { const t = tpanel(); if (t) box.innerHTML = (ph ? dim : '') + t; else tip = ''; }
      if (box.innerHTML) { host.append(box); const p = $('.pn'), d = $('.pn details'); if (d && dt0) d.open = true; p.scrollTop = pt; p.addEventListener('wheel', wheel, { passive: false }); }
      const z = $('.lz'); host.style.setProperty('--lz', `${z ? z.offsetHeight + 6 : 0}px`);   // 모아 보는 동안 위에 붙는 줄의 높이: 광고주 머리와 띠 이름이 그 아래에 붙는다
      /* 맨 위 소식 줄이 두 줄로 넘칠 때(넓은 화면): 좋은 소식(새 확인)부터 둘째 줄로 내린다. 끝 토막 하나만 둘째 줄에 혼자 남지 않게 */
      { const zs = !ph && $('.nzs'), g = zs && zs.querySelector('.nz.gd'), f0 = zs && zs.querySelector('.nz'), l0 = zs && zs.lastElementChild; if (g && f0 !== g && l0.offsetTop > f0.offsetTop && g.offsetTop === f0.offsetTop) zs.classList.add('two'); }
      const e = fd && $(fd.dk ? '.dk [data-find]' : '.lsw [data-find]'); if (e) { e.value = fd.v; e.focus({ preventScroll: true }); }
    }
    K.paint(host);
    if (window.scrollY !== y) window.scrollTo(0, y);
    /* 알림은 띄운 때부터 정한 시간 뒤에 거둔다(되돌리기가 붙으면 더 오래). 그새 다른 알림이 대기 중이어도 화면에 떠 있던 것은 거둔다 */
    if (toast !== shown) { shown = toast; clearTimeout(hide); if (toast && !toast.keep) { const t = toast; hide = setTimeout(() => { if (shown !== t) return; shown = null; if (toast === t) toast = null; const e = $('.ts'); if (e) e.remove(); }, toast.undo ? opt.undo || 15000 : opt.toast || 9000); } }
    place(); seat(); glide(old); flash = []; flashRow = []; stale = false;
  }
  /* 달라진 것이 없을 때는 "언제 확인했는지"만 고쳐 쓴다 */
  const stamp = () => { const e = $('.asof b'); if (e && okAt) e.textContent = hm(okAt); };

  /* ── 누르기 ── */
  const clear = () => { K.close(); BR.close(); ask = ''; msg = ''; edit = null; no = 0; pk = 0; re = 0; at0 = 0; rv = null; sure = 0; soft = 0; tip = ''; };
  const shut = () => { const i = sel, n = bsel, g = root, t = tip; sel = 0; bsel = ''; root = false; tip = ''; tab = 'main'; clear(); seen.clear(); render(); const b = t ? $(`[data-tip="${t}"]`) : g ? $('.gl') : i ? $(`.nd[data-open="${i}"]`) : $$('[data-b]').find((x) => x.dataset.b === n); if (b) b.focus({ preventScroll: true }); };
  /* 서버에 보낸다. 보낸 것의 답이 오고 화면을 다시 읽을 때까지(lock) 다른 것은 보내지 않는다: 단추를 두 번 누르거나 느린 날에도 두 번 가지 않는다
     가는 동안에는 그 자리에 "저장하는 중이에요"가 보이고, 그럴 자리가 없으면(알림의 되돌리기나 등록처럼 말풍선 없이 누른 것, i = -1) 알림으로 띄운다
     실패하면 서버가 말한 까닭을 그 자리에 쓰고, 쓸 자리가 없으면 빨간 알림으로 띄운다 */
  async function run(fn, done, i = sel || -1) {
    if (busy || lock) return; lock = true; busy = i; at0 = i; msg = ''; toast = i === -1 ? { t: '저장하는 중이에요', keep: true } : null; render();
    try { const r = await fn(); busy = 0; if (done) await done(r); }
    catch (e) { busy = 0; toast = null; await load(true); msg = (e && e.message) || '서버가 답하지 않아요. 잠시 뒤 다시 눌러 주세요'; render(); if (!$('p.bad[role="alert"]')) { toast = { t: msg, bad: true }; msg = ''; render(); } }
    finally { lock = false; }
  }
  /* 끝나면 말풍선을 닫고 다시 읽는다. ids는 방금 움직인 할 일: 그림에서 잠깐 빛난다
     undo: true면 알림에 되돌리기가 붙는다(정하실 것으로 되돌림). 되돌리는 법이 다르면 { ids, say, run }으로 준다(다시 맡기기, 거둔 일 다시 시키기). 서버 함수로 되돌릴 수 없는 것은 붙이지 않는다
     맨 위 칸에는 곧바로 다음 일이 올라오므로, 같은 자리의 승인이 연달아 눌리지 않게 잠깐 막는다 */
  async function done(t, ids, undo = true, see = 0) {
    const un = undo === true ? (ids && ids.length ? { ids, say: '되돌렸어요', run: async () => { for (const i of ids) await api.call('flow_undo', { p_id: i }); } } : null) : undo || null;
    sel = 0; bsel = ''; root = false; tab = 'main'; clear(); seen.clear(); toast = { t, undo: un, see }; flash = ids || [];
    const g = opt.guard === undefined ? 800 : opt.guard; guard = Date.now() + g; setTimeout(() => { const a = !gone && $('.h2 .ac'); if (a) a.classList.remove('hold'); }, g + 20);
    await load();
    if (pick && V && !V.stems.length) { pick = null; lensY = null; flash = ids || []; render(); }   // 방금 한 일로 모아 보던 것이 비었으면 전체로 돌아간다(그 일이 어디로 갔는지 보이게)
  }
  /* 광고에 보낸 뒤에는 결과가 카드에 적힐 때까지 3초마다 다시 읽는다 */
  function follow(id, until, t) {
    toast = { t, keep: true }; clearTimeout(wait); let n = 0;
    const go = async () => { if (gone) return; await load(true); const c = D && D.cards.find((x) => x.id === id); if (c && until(c)) { toast = { t: `${c.brand}: ${c.result && c.status !== '보류' ? c.result : c.status_reason || c.result || '끝났어요'}` }; flash = [id]; return render(); } if (++n < 20) { wait = setTimeout(go, opt.wait || 3000); } else { toast = { t: '아직 결과가 안 왔어요. 진행 중에서 확인해 주세요' }; render(); } render(); };
    wait = setTimeout(go, opt.wait || 3000);
  }
  const find = (i = sel) => D.cards.find((c) => c.id === i);
  const open = (i) => { sel = i; bsel = ''; root = false; tab = 'main'; clear(); toast = null; K.seen(i); render(); const h = $('.pn h3'); if (h) h.focus({ preventScroll: true }); };
  /* 모아 보기를 켜고 끈다. 켤 때는 나무 머리가 보이게 데려오고(위로 지나갔으면 올리고, 휴대폰처럼 아래에 가려 있으면 내린다), 끌 때는 보던 자리로 돌아간다 */
  function lens(p) {
    const was = pick; pick = p; sel = 0; bsel = ''; root = false; clear(); toast = null; if (p && !was) lensY = window.scrollY; render();
    const z = $('.lz'), tr = $('.tr, .tp');
    if (p && z && tr) { const r = tr.getBoundingClientRect(), y = Math.max(0, Math.round(r.top + window.scrollY - z.offsetHeight - 12 - top0() - 6)); if ((window.scrollY > y || r.top > window.innerHeight - btm() - 180) && Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y); }   // 줄(.lz)은 위에 붙어 다녀서 제 자리를 나무에서 잰다
    else if (!p && lensY !== null) { window.scrollTo(0, lensY); lensY = null; }
  }
  function approve(i, own, said = false) {
    const c = find(i), ck = edit && sel === i ? c.checks.map((k, j) => ({ days: k.days, what: k.what, rule: edit[j].trim() || k.rule })) : null, sent = '네이버에 보냈어요. 결과를 기다리는 중이에요';
    if (c.apply && !(sel === i && seen.has(i))) return open(i);                // 바뀔 값의 표를 보기 전에는 승인을 보내지 않는다
    if (c.apply && late0() && sure !== i) { sure = i; no = pk = 0; msg = ''; pause(); return render(); }   // 자료가 어제 것이 아닌 날: 그 말을 하고 한 번 더 묻는다
    if (!c.apply && !c.worker && !own) { pk = i; no = 0; msg = ''; pause(); return render(); }
    return run(() => K.decide('승인', { said, p_id: i, p_print: c.apply ? seen.get(i) : null, p_checks: ck, p_owner: own || null }), async (r) => { if (r.apply) { await done(sent, [i], false); follow(i, (x) => x.status !== '진행중', sent); render(); } else await done(`승인했어요. ${r.worker === 'Claude' ? 'Claude가' : D.admin && (D.people || []).some((p) => p.boss && p.name === r.worker) ? '직접' : `${r.worker} 님이`} ${r.worker !== 'Claude' && (D.people || []).some((p) => p.boss && p.name === r.worker) ? '하실 일로 넘겼어요' : '해요'}`, [i]); }, i);
  }
  /* 등록하기를 연다. 광고주를 알면 채우고(담당은 그곳 담당이 미리 골라진다), 무엇을 시킬지 아는 곳에서 왔으면 그 글도 채운다. 고칠 수 있고, 등록을 누르기 전에는 아무것도 보내지 않는다
     of 나빠진 결과에서: 되돌리라는 말과 그 일을 한 사람 · nx 그대로이거나 나빠진 결과에서: 미리 정한 기준과 확인 결과, 그 일을 한 사람
     sug 광고주에서: Claude가 권하는 일과 그 까닭(꺼진 곳은 충전 확인). 이미 시키셨으면 채우지 않는다 */
  function compose(d) {
    const c = (d.of || d.nx) && V && V.R.find((r) => r.c.id === +(d.of || d.nx)), o = d.sug && V && (V.C.find((x) => x.n === d.bn) || (V.offs.includes(esc(d.bn)) ? { off: true, r: [] } : null)), s = o && sug(o);
    tab = 'reg'; reg = d.go; f = d.bn ? { brand: d.bn } : {};
    if (c && d.of) { f.text = c.c.own === 'did' ? `${redoName(c.c)}\n` : redoName(c.c); f.of = c.c.id; }   // 직원이 바로 바꾼 값이면 둘째 줄에 까닭을 적으실 자리를 둔다(다음에 같은 일을 하려 할 때 그 말씀이 먼저 보인다)
    else if (c) { const last = c.c.raw.checks.filter((y) => y.verdict).slice(-1)[0], rule = crit(c.c.raw); if (rule) f.text = `${rule}\n${c.c.t} 결과: ${last ? `${last.verdict}${last.result ? `, ${last.result}` : ''}` : c.c.out}`; }
    else if (s && !asked(o, s.t, V.sv)) f.text = s.w ? `${s.t}\n${s.w}` : s.t;
    if (c && c.c.raw.owner_id) f.owner = c.c.raw.owner_id;
    toast = null; clear(); sel = 0; bsel = ''; root = false; render(); const t = $('.pn [data-r]'); if (t) t.focus({ preventScroll: true }); else window.scrollTo(0, 0);
  }
  function add() {
    if (reg === 'bug') return run(() => K.issue(f.text, `${host.clientWidth}폭`), async () => { f = {}; await done('보냈어요. 고치면 여기에 답을 적어 드려요', null, false); });
    if (laned() && reg === 'client') return QK.client(f, () => { f = {}; tab = 'main'; pick = null; lensY = null; });
    const k = reg, of = f.of && V && V.R.find((r) => r.c.id === f.of), p = k === 'move' ? { source: 'move', brand: f.name, starts: f.starts || today(), owner: owner() || '' } : { source: k, brand: f.brand || '공통', text: f.text, due: f.due || '', owner: owner() || '' };
    if (of && k === 'boss') { const last = of.c.raw.checks.filter((y) => y.verdict).slice(-1)[0]; p.title = redoName(of.c); p.why = of.c.own === 'did' && !of.c.bad ? `되돌리라고 시키신 일: ${of.c.raw.result}, 원래 값으로` : `결과가 나빠져서 되돌리라고 시키신 일${last && last.result ? `: ${last.result}` : ''}`; }   // 이름을 정해 보낸다: 적으신 말을 고쳐도 원래 일에 이어진다
    return run(() => (k === 'staff' && !D.admin && K.on() ? K.propose({ ...f, owner: p.owner }) : api.call('flow_add', { p })), async (r) => {
      f = {}; tab = 'main'; pick = null; lensY = null;                                                   // 방금 넣은 것이 보이게 모아 보기는 끈다
      await done(k === 'move' ? `${p.brand.trim()}: 첫 할 일 4건을 만들었어요` : of && k === 'boss' ? '되돌리라고 시켰어요' : r && r.first ? (r.first === 'claude' ? '올렸어요. Claude가 지난 답과 견주어 먼저 답해 드려요' : '대표님께 올렸어요. 답은 이 일에 바로 보여요') : k === 'boss' ? (p.owner ? '시켰어요. 바로 진행 중에 넣었어요' : '올렸어요. 담당을 정하시면 시작돼요') : D.admin ? '등록했어요. 정하실 것에 올렸어요' : '올렸어요. 승인 기다림에 넣었어요', r && r.id ? [r.id] : null, false, r && r.id ? r.id : 0);
      if (r && r.id) reveal(r.id); else if (k === 'move') bring($$('.hd[data-b]').find((x) => x.dataset.b === p.brand.trim()));   // 화면 밖이면 그 자리로 간다(접힌 칸에 들었으면 펼쳐서)
    });
  }
  async function click(e) {
    const o = e.target.closest('[data-open],[data-close],button');
    if (!o || !host.contains(o)) { if ((sel || bsel || root || tip || K.open() || BR.isOpen()) && host.contains(e.target) && !e.target.closest('.pn')) shut(); return; }
    const d = o.dataset;
    if (d.close) return shut();
    if (K.click(d)) return;
    if (TL.click(d, sel)) return;
    { const b = BR.click(d); if (b === 'open') { const i = +d.br; sel = 0; bsel = ''; root = false; tab = 'main'; clear(); BR.open(i); toast = null; render(); const h = $('.pn h3, .pn .cx'); return h && h.focus({ preventScroll: true }); } if (b) return; }
    if (d.bradd) return BR.add({ brand: f.brand || '공통', text: f.text, due: f.due || '', owner: owner() || '' }, () => { f = {}; tab = 'main'; pick = null; lensY = null; });
    if (d.qk) return QK.send(d.qk, () => { f = {}; tab = 'main'; pick = null; lensY = null; });
    if (d.fire) return QK.take(d.fire);
    if (d.re0) return load();
    if (d.go) return compose(d);
    if (d.seerow !== undefined) { const e2 = $$('.nd.n-chk').find((x) => x.dataset.row === d.seerow) || $('.hd.k-chk'); if (!e2 && pick) { lens(null); return glow(bring($('.hd.k-chk'))); } return glow(bring(e2)); }
    if (d.sheet) { const u = SH && SH.on && SH.url; if (u && /^https:\/\/docs\.google\.com\//.test(u)) (opt.open || ((x) => window.open(x, '_blank', 'noopener')))(u); return; }   // 시트는 새 탭에서. 구글 문서 주소가 아니면 열지 않는다
    if (d.see) { if (!$(`.nd[data-open="${d.see}"]`) && pick) lens(null); return glow(reveal(+d.see)); }
    if (d.seeborn) return lens({ k: 'born', v: '' });   // 여러 건이 들어왔다는 알림의 "보기": 방금 들어온 일만 모아 보인다
    if (d.top) return window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    if (d.root) { if (root) return shut(); sel = 0; bsel = ''; tab = 'main'; clear(); root = true; toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }
    if (d.tip) { if (tip === d.tip) return shut(); sel = 0; bsel = ''; root = false; tab = 'main'; clear(); tip = d.tip; toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }   // 경고를 누르면 무엇이 안 들어왔는지
    if (d.rvgo) { const i = +d.rvgo; btop = true; open(i); return run(() => api.call('flow_revert_view', { p_id: i }), (r) => { rv = r; render(); }, i); }   // 맨 위 칸에서 바로 되돌릴 값 보기
    if (d.open) { const i = +d.open; if (sel === i) return shut(); btop = !!o.closest('.h2'); if (o.closest('.h4')) reveal(i); return open(i); }
    if (d.tx) { toast = null; return render(); }
    if ('pick' in d) { const [k, ...v] = d.pick.split(':'), val = v.join(':'); return lens(!k || (pick && pick.k === k && (pick.v || '') === val) ? null : { k, v: val }); }
    if (d.next) { qi += 1; no = pk = sure = 0; msg = ''; return render(); }
    if (d.wide) { wide[d.wide] = !wide[d.wide]; return render(); }
    if (d.b) { if (bsel === d.b && !o.closest('.pn')) return shut(); bsel = d.b; btop = o.classList.contains('lk'); sel = 0; root = false; tab = 'main'; clear(); toast = null; render(); const h = $('.pn h3'); return h && h.focus({ preventScroll: true }); }
    if (d.askx) { ask = ''; msg = ''; return render(); }
    if (d.ed) { edit = edit ? null : find().checks.map((k) => k.rule); return render(); }
    if (d.rg) { reg = d.rg; msg = ''; if (laned()) QK.reset(); if (!D.admin && reg === 'client' && f.brand === '공통') f.brand = ''; return render(); }   // 광고주 요청은 공통으로 올리지 않는다
    if (d.f) { f[d.f] = d.f === 'owner' && !D.admin ? (d.v === 'me' ? D.me || '' : '') : d.v; return render(); }   // 직원이 올릴 때의 "누가": 내가 하거나, 대표님이 정하거나
    if (d.why !== undefined) { f.memo = d.why; msg = ''; render(); const t = $('.pn input[data-m]'); return t && t.focus({ preventScroll: true }); }   // 보류하는 까닭을 고르면 칸에 채워진다(고쳐 적을 수 있다)
    if (d.rvx) { rv = null; return render(); }
    if (d.ck) { const c = find(); c.checks = [[3, '3일치 매출과 광고비'], [7, '7일치 매출과 광고비'], [30, '한 달 매출']].map(([days, what]) => ({ days, what, rule: '바꾸기 전보다 나아졌는지, 목표 로아스를 지키는지' })); edit = c.checks.map((k) => k.rule); return render(); }
    const cid = +((o.closest('[data-id]') || {}).dataset || {}).id || sel;
    if ((d.ok || d.ow || d.later || d.never || d.as || d.st || d.sa) && o.closest('.h2') && Date.now() < guard) return;   // 맨 위에서 방금 정하신 직후: 새로 올라온 일이 같은 자리에서 연달아 눌리지 않게
    if ((d.ok || d.ow || d.later || d.never || d.as || d.x) && o.closest('.sf') && Date.now() < soft) return;   // 누른 자리에 방금 뜬 단추: 잠깐은 눌리지 않는다
    const said = !!o.closest('.pn');   // 말풍선에서 눌렀을 때만 거기 적은 의견이 함께 간다
    if (d.ok) return approve(cid, null, said);
    if (d.ow) return approve(cid, d.ow, said);
    if (d.no) { no = cid; pk = sure = 0; msg = ''; pause(); return render(); }
    if (d.x) { no = pk = re = sure = 0; msg = ''; return render(); }
    if (d.re) { re = cid; msg = ''; pause(); return render(); }
    if (d.later) return run(() => K.decide('보류', { said, p_id: cid, p_reason: LATER, p_until: plus(3) }), () => done(`미뤘어요. ${mdw(plus(3))}에 다시 올릴게요`, [cid]), cid);
    if (d.never) return run(() => K.decide('반려', { said, p_id: cid, p_reason: NOT }), () => done('하지 않기로 했어요', [cid]), cid);
    if (d.undo) { const i = sel, y = D.cards.find((q) => q.id === i); return run(() => api.call('flow_undo', { p_id: i }), () => done(y && y.kind === '클로드 부탁' ? '클로드가 부탁한 일을 거뒀어요' : '정하실 것으로 돌렸어요', [i], false)); }
    if (d.drop) { const i = sel; return run(async () => { await api.call('flow_undo', { p_id: i }); await api.call('flow_reject', { p_id: i, p_reason: DROP }); },   // 시작 전인 지시: 승인 대기로 돌린 뒤 하지 않기로. 알림에서 되돌리면 다시 시킨다
      () => done('시킨 일을 거뒀어요. "안 하기로 한 것"에서 다시 꺼낼 수 있어요', [i], { ids: [i], say: '다시 시켰어요', run: async () => { await api.call('flow_undo', { p_id: i }); await api.call('flow_approve', { p_id: i, p_print: null, p_checks: null, p_owner: null }); } })); }
    if (d.undos) { const u = toast && toast.undo; return u ? run(u.run, () => done(u.say, u.ids, false)) : undefined; }   // 알림의 되돌리기: 그 알림이 아는 법으로
    /* 맡기기. 맡고 있던 사람이 있었으면 알림에서 되돌릴 수 있다(그 사람에게 다시 맡긴다. 서버가 맡길 때 시작 전으로 돌리므로 하던 표시는 못 살린다) */
    if (d.as) { const c0 = find(cid), prev = c0 && c0.owner_id && c0.owner_id !== d.as && !c0.apply ? { id: c0.owner_id, name: c0.owner_name, on: c0.status !== '대기' } : null;
      return run(() => api.call('flow_assign', { p_id: cid, p_owner: d.as }), (r) => done(d.as === D.me ? '직접 하실 일로 바꿨어요' : `${r.worker} 님에게 맡겼어요`, [cid], prev ? { ids: [cid], say: `다시 ${prev.name} 님에게 맡겼어요${prev.on ? '. 시작 전으로 바뀌었어요' : ''}`, run: () => api.call('flow_assign', { p_id: cid, p_owner: prev.id }) } : false), cid); }
    if (d.resume) return run(() => api.call('flow_resume', {}), async (t) => { await done(t); follow(cid, (x) => x.status !== '진행중', t); }, cid);
    if (d.rv) return run(() => api.call('flow_revert_view', { p_id: sel }), (r) => { rv = r; render(); });
    if (d.rv2) { const i = sel, p = rv.print; return run(() => api.call('flow_revert', { p_id: i, p_print: p }), async () => { await done('되돌리는 중이에요'); follow(i, (x) => x.reverted_at, '되돌리는 중이에요'); render(); }); }
    /* 직원: 내 차례인 일. 완료와 보류는 적는 칸이 있는 말풍선을 열고(맨 위 칸에서 눌렀으면 그 일의 말풍선을), 시작과 다시 시작은 바로 보낸다
       잘못 누른 시작은 알림에서 되돌릴 수 있다(시작 전으로). 완료와 보류에는 되돌리기를 붙이지 않는다: 서버가 곧 대표님께 알리고 확인할 날을 잡아서, 되돌려도 알림이 남는다. 잘못 누른 보류는 "다시 시작"으로 푼다 */
    /* 값 한 줄을 바꿨다는 표시: 첫 표시가 곧 시작이다. 다 바꿨어요: 남은 줄까지 표시하고 끝낸다 */
    if (d.vk !== undefined) { const i = cid, x = find(i), k = +d.vk, a = TK.get(i) || [], b = a.includes(k) ? a.filter((y) => y !== k) : [...a, k].sort((p, q) => p - q); if (!x || busy) return; TK.set(i, b); render(); const f1 = $(`.pn [data-vk="${k}"]`); if (f1) f1.focus({ preventScroll: true });
      const back = () => { TK.set(i, a); }, local = async () => { tkOff = true; if (x.status === '대기') await api.status(i, '진행중', null); };
      try { if (tkOff) { if (x.status === '대기') await local(); } else await api.call('flow_tick', { p_id: i, p_done: b }).catch((e) => { if (/미리보기|없는 기능/.test(e.message || '')) return local(); throw e; }); } catch (e) { back(); msg = e.message; at0 = i; return render(); }
      if (x.status === '대기') await load(true); return undefined; }
    if (d.vka) { const i = cid, v = quick1(find(i)); if (!v) return; return run(() => api.status(i, '완료', valMemo(v)), () => done('저장했어요. 잘 됐는지는 정한 날에 다시 봐요', [i]), i); }
    if (d.sa) { const i = cid; if (sel !== i) { btop = !!o.closest('.h2'); sel = i; bsel = ''; root = false; tab = 'main'; clear(); toast = null; } ask = d.sa; msg = ''; f.memo = ''; render(); const t = $('.pn [data-m]'); return t && t.focus({ preventScroll: true }); }
    if (d.st) { const i = cid, s = d.st, c0 = find(i), m = s === '완료' || s === '보류' ? (f.memo || '').trim() : null, was = c0 ? c0.status : '';
      if (s === '완료' && !m) { msg = '바꾼 값과 시각을 적어 주세요'; at0 = i; return render(); }
      if (s === '보류' && !m) { msg = '보류하는 이유를 고르거나 적어 주세요'; at0 = i; return render(); }
      const back = s === '진행중' && was === '대기' ? { ids: [i], say: '되돌렸어요. 시작 전이에요', run: () => api.status(i, '대기', null) } : false;
      return run(() => api.status(i, s, m), () => done(s === '완료' ? '저장했어요. 잘 됐는지는 정한 날에 다시 봐요' : s === '보류' ? D.admin ? '멈춰 뒀어요' : '멈춰 뒀어요. 대표님 화면에 까닭과 함께 보여요' : was === '보류' ? '다시 시작했어요' : '시작했어요', [i], back), i); }
    if (d.add) return add();
  }
  /* 광고주 이름으로 바로 가기. 할 일이 있는 곳은 그 자리로, 없는 곳은 그 광고주 말풍선으로. 모아 보는 중이었으면 먼저 끈다 */
  const jump = (n) => { if (!n) return; if (pick) { pick = null; lensY = null; render(); } const h = $$('.pc .hd[data-b], .hw .hd[data-b]').find((x) => x.dataset.b === n); $$('[data-jump], [data-find]').forEach((s) => { s.value = ''; s.blur(); }); if (!h) { bsel = n; sel = 0; root = false; btop = false; clear(); toast = null; return render(); } const box = h.closest('.pc') || h; if (box.scrollIntoView) box.scrollIntoView({ block: host.classList.contains('ph') ? 'start' : 'center', behavior: still() ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); };
  /* 광고주 찾기: 목록에서 고르면 바로 가고(브라우저가 글자를 통째로 넣어 준다), 손으로 치는 동안에는 Enter를 기다린다. 치다 만 글자로는 그 글자가 든 첫 광고주로 간다 */
  const brands = () => (V ? [...V.work, ...V.idle].map((o) => o.n) : []);
  const input = (e) => { const t = e.target, d = t.dataset; touched = Date.now(); if (tab === 'reg' && reg === 'did' && d.r) return QK.input(t); if (BR.input(t)) return; if (K.input(t, () => ({ ...f, kind: reg }), host)) return;
    if (d.find) { t.classList.remove('no'); const n = t.value.trim(); if (n && !/^(insert(Text|CompositionText|FromPaste)|delete)/.test(e.inputType || '') && brands().includes(n)) jump(n); return; }
    if (d.jump) return jump(t.value);
    if (d.lens) { const [k, ...v] = t.value.split(':'), kb = keys; if (!kb) t.blur(); lens(k ? { k, v: v.join(':') } : null); const s = kb && $('[data-lens]'); if (s) s.focus({ preventScroll: true }); return; }   // 자판(화살표)으로 고르는 중이면 초점을 그대로 둔다: 차례차례 넘겨 볼 수 있게
    if (d.i) edit[+d.i] = t.value; if (d.m) f.memo = t.value;
    if (d.r) { f[d.r] = t.value; if (d.r === 'brand' && D.admin) { render(); const s = $('[data-r="brand"]'); return s && s.focus({ preventScroll: true }); }   // 광고주를 바꾸면 그곳 담당이 미리 골라진다
      $$('[data-add], [data-bradd]').forEach((b) => { b.disabled = !(reg === 'move' ? (f.name || '').trim() : (f.text || '').trim().length > 1 && (f.brand || reg === 'boss' || reg === 'bug')); }); } };
  let keys = false; const pdown = () => { keys = false; touched = Date.now(); };   // 마지막으로 쓴 것이 자판인지 마우스(손가락)인지, 그리고 그때
  const kdown = (e) => { keys = true; touched = Date.now(); const t = e.target;
    /* 찾기 칸의 Enter: 한 박자 뒤에 본다. 브라우저의 목록에서 고른 것이면 그새 그리로 갔고 칸이 비어 있다. 손으로 친 글자가 남아 있으면 그 글자가 든 첫 광고주로 간다
       (누른 그 자리에서 초점을 옮기면 같은 Enter가 옮겨 간 단추까지 누른다) */
    if (e.key === 'Enter' && !e.isComposing && t.dataset && t.dataset.find) setTimeout(() => { const q = gone || !t.isConnected ? '' : t.value.trim(); if (!q) return; const L = brands(), n = L.find((x) => x === q) || L.find((x) => x.includes(q)); if (n) jump(n); else t.classList.add('no'); }, 0); };
  const key = (e) => { if (e.key !== 'Escape' || !D) return; if (sel || bsel || root || tip || K.open() || BR.isOpen() || tab === 'reg') shut(); else if (pick && !typing()) lens(null); };
  let rs = 0, ow = 0; const size = () => { clearTimeout(rs); rs = setTimeout(() => { if (host.clientWidth !== ow && !typing()) { ow = host.clientWidth; render(); } }, 120); };
  const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null;   // 세로 스크롤 막대가 생겨 폭이 줄 때도 다시 그린다
  /* 스크롤해도 말풍선은 누른 것 옆에. 내려가면 구석에 "맨 위로"와 광고주 찾기. 그 단추가 글을 가리므로 읽으며 내려가는 동안에는 숨기고(치고 있는 중이면 그대로), 위로 올리거나 맨 아래에 닿으면 보인다 */
  const scroll = (e) => { const y = window.scrollY, end = y + window.innerHeight > document.documentElement.scrollHeight - 60;
    if (end || y < lastY - 4) dkOn = true; else if (y > lastY + 4) dkOn = false; lastY = y;
    host.classList.toggle('sc', y > 420 && (dkOn || !!host.querySelector('.dk :focus'))); edges(); seat(); if ((sel || bsel || root || tip) && !(e.target.closest && e.target.closest('.pn'))) place(); };
  const fold = () => place(true);   // 자세히 보기를 펴고 접을 때
  const pic = (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.pics')) t.hidden = true; };   // 직원의 자세히 보기에 든 상품 그림
  host.addEventListener('error', pic, true); host.addEventListener('click', click); host.addEventListener('input', input); host.addEventListener('keydown', kdown, true); host.addEventListener('pointerdown', pdown, true); host.addEventListener('toggle', fold, true); document.addEventListener('keydown', key); window.addEventListener('resize', size); window.addEventListener('scroll', scroll, true); if (watch) watch.observe(host);
  /* ── 거의 바로 뜨게 ──
     5초마다 "달라졌는지"만 묻고(pulse), 글자가 달라졌을 때만 할 일과 시트를 다시 읽는다. 화면이 가려져 있으면 쉬고, 돌아오면 바로 읽는다
     그 함수가 없거나 답이 없으면 예전처럼 every(60초)마다 통째로 읽는다. 직원이 보는 화면도 같다(서버가 직원에게는 내 담당과 내 일이 달라질 때만 글자를 바꾼다) */
  async function beat() {
    if (gone || document.hidden || reading || lock || pm !== 'on' || !D) return;   // 내가 누른 것이 가는 중이면 쉰다: 끝나면 어차피 새로 읽는다
    reading = true;
    try { const s = await api.pulse(), ch = s !== sig; sig = s; okAt = clock(); if (ch || err) await read(true); else if (stale && !held()) render(); else stamp(); } catch (e) { pm = e.none ? 'off' : 'down'; await read(true); }
    reading = false;
  }
  let turn = 0;
  async function slow() {
    if (gone || document.hidden) return;
    if (++turn % 30 === 0) await loadWall();
    if (pm === 'on' && D) { if (turn % 5 === 0) return load(true); if (!held()) render(); return; }   // 묻는 중에도 5번에 한 번은 통째로 읽는다: 시간이 지나야 달라지는 것(광고 적용이 늦어짐, 시트 소식이 끊김)
    if (pm === 'down' && D) { try { sig = await api.pulse(); pm = 'on'; } catch (e) { if (e.none) pm = 'off'; } }
    await read(true);
  }
  const back = () => { if (!document.hidden && D && !reading) load(true); };
  document.addEventListener('visibilitychange', back);
  render(); (async () => { reading = true; await Promise.all([loadWall(), read()]); if (pm === 'on' && D && !gone) { try { sig = await api.pulse(); } catch (e) { pm = e.none ? 'off' : 'down'; } } reading = false; ow = host.clientWidth; render(); })();
  poll = setInterval(slow, opt.every || 60000); const tick = setInterval(beat, opt.pulse || 5000);
  return { stop() { gone = true; QK.stop(); BR.stop(); clearInterval(poll); clearInterval(tick); clearTimeout(wait); clearTimeout(rs); clearTimeout(hide); clearTimeout(fade); clearTimeout(rise); if (watch) watch.disconnect(); host.removeEventListener('error', pic, true); host.removeEventListener('click', click); host.removeEventListener('input', input); host.removeEventListener('keydown', kdown, true); host.removeEventListener('pointerdown', pdown, true); host.removeEventListener('toggle', fold, true); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', back); window.removeEventListener('resize', size); window.removeEventListener('scroll', scroll, true); host.classList.remove('fb', 'ph', 'sc', 'in', 'sv'); clearTimeout(softT); K.stop(); ['--btm', '--cut', '--lz'].forEach((k) => host.style.removeProperty(k)); host.innerHTML = ''; }, load, wall: loadWall };
}
