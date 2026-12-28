// ============================================
// 시험판의 가짜 서버. 브라우저 안에서만 돈다(아무 데도 보내지 않는다)
//   진짜 서버 규칙(sql/7_승인흐름.sql)을 흉내 낸다: 승인, 나중에 다시, 하지 않기, 되돌리기, 담당, 등록(이름과 까닭을 따로 받을 수 있다. 이어짐은 받지 않는다), 입찰가 표의 지문 확인
//   tick() 하루를 넘긴다: 직원이 일을 끝내고, 확인할 날이 되면 결과가 들어오고, 매출 자료가 하루 늘어난다
//   line() 구글 시트에 한 줄을 적은 것처럼: 몇 초 뒤 새 일이 들어온다(S.lines에 준비해 둔 줄을 차례로). 값을 바꾸라는 줄은 조금 뒤 승인 카드가 따라 올라온다
//   pulse() 무엇이든 바뀌면 달라지는 짧은 글자, sheet() 시트 상태와 광고주 이름을 못 찾은 줄(진짜 서버의 flow_pulse, flow_sheet 흉내)
//   상태 S = { now, cards, brands, people, strategies, shop, none, inbox, late, sheet, lines } 는 data.js가 만든다. S.me가 직원 번호면 그 직원이 보는 화면
//   직원이 보는 화면은 진짜 서버(직원에게는 담당 브랜드만)를 흉내 낸다:
//     list()  mine = 담당 브랜드, people = 나만, 새 광고주와 방향은 담당 것만, 할 일은 담당 브랜드의 일 전부 + 다른 브랜드라도 승인되어 나에게 온 일 + 내가 올린 일
//     wall()  담당 브랜드의 매출만, "scope":"mine". 합쳐서 낸 숫자(작년, 시간대)는 비워 보낸다(시험판에는 그 조각이 없다). 담당인데 매출 자료가 없는 곳은 none에
//     status() 승인된 내 일만 시작, 완료(한 일을 적어야 함), 보류(까닭을 적어야 함), 시작 전으로 · flow_add 내 제안과 광고주 요청만, 담당 브랜드나 공통만, 맡는 사람은 나이거나 비움
//     승인, 미루기, 하지 않기, 되돌리기, 맡기기, 시트 상태는 대표님만. S.staffOff이면 직원에게 아직 열지 않은 것처럼 답한다
//     tick() 하루를 넘길 때 내 일은 저절로 끝나지 않는다(보는 사람이 직접 한다). 그 대신 그사이 대표님이 승인하신 것처럼, 승인을 기다리던 내 일 두 건이 승인된다
//   담당 브랜드: 광고주 표(shop)의 담당 이름이 나인 곳 + 새 광고주(brands)의 담당이 나인 곳 + S.assign[직원 번호]에 적은 곳(매출 자료가 없는 담당 브랜드를 보려고)
//   지어낸 숫자끼리 어긋나지 않게: Claude 글(notes)의 금액과 날수는 적어 두지 않고, 화면에 보이는 광고 자리 숫자에서 뽑아 채운다(fill)
// ============================================
import { dwon } from '../src/flow/model.js';
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, add = (s, n) => { const d = new Date(`${s}T00:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const bad = (m) => { throw new Error(m); }, copy = (x) => JSON.parse(JSON.stringify(x));
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/* 하루 매출 흉내: 요일마다 다르고, 광고주마다 조금씩 늘거나 준다. 같은 날은 언제 불러도 같은 값 */
const WKF = [0.8, 1.08, 1.1, 1.05, 1, 0.95, 0.72], noise = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const dayNo = (s) => Math.round(new Date(`${s}T00:00:00`).getTime() / 864e5);
export function sales(b, i, day, base) {
  const d = dayNo(day), w = new Date(`${day}T00:00:00`).getDay(); let m = Math.max(0.15, 1 + (b.trend || 0) * ((d - dayNo(base)) / 7)), sub = 0;
  (b.mods || []).forEach((x) => { if (day >= x.from && (!x.to || day <= x.to)) { m *= x.mul == null ? 1 : x.mul; sub += x.sub || 0; } });   // mul: 그날 매출에 곱한다. sub: 그날 매출에서 그 금액(만 원)을 뺀다
  const z = b.flat ? 0 : b.calm ? 0.03 : 0.24, r = Math.max(0, Math.round((b.base * 1e4 * WKF[w] * m * (1 - z / 2 + z * noise(i + 1, d))) / 100) * 100 - sub * 1e4), k = Math.round((r / (b.roas / 100)) * (0.93 + 0.14 * noise(i + 7, d)) / 10) * 10;
  const c = Math.round(k / (b.cpc || 420)), v = Math.max(r ? 1 : 0, Math.round(r / (b.aov || 38000)));
  return [c * 38, c, k, v, r];
}
/* 광고 자리마다 앞 7일과 최근 7일(지어낸 것). 광고주의 매출을 몫대로 나누고, 늘고 준 금액은 첫 자리가 70%, 둘째가 30%를 가져간다(w로 바꿀 수 있다: 한 자리에서만 일이 난 곳은 [1, 0])
   매출은 만 원으로 맞춘다: 화면에 보이는 앞뒤 금액의 차가 광고주의 7일 금액, 글의 금액과 1만 원도 어긋나지 않게
   why: 무엇이 달라졌는지. imp 덜 나감(노출과 클릭이 같이 줆), ctr 덜 누름, cvr 누르고 덜 삼. 화면은 이 숫자를 나눠 "어디서 왜"를 계산한다(src/wall/auto.js) */
function spots(b, all) {
  if (!b.spots) return [];
  const sum = (a, k) => a.reduce((t, x) => t + (x ? x[k] : 0), 0), P = [0, 1, 2, 3, 4].map((k) => sum(all.slice(14, 21), k)), A4 = sum(all.slice(21), 4), d = A4 - P[4];
  const W = b.spots.w || [0.7, 0.3], man = (x) => Math.round(x / 1e4) * 1e4;
  return b.spots.a.map(([t, n, sh], j) => { const r0 = man(P[4] * sh), r1 = Math.max(0, r0 + man(d * (W[j] || 0))), q = r0 ? r1 / r0 : 1, w = b.spots.why, i0 = P[0] * sh, c0 = P[1] * sh, k0 = P[2] * sh, v0 = Math.max(1, P[3] * sh);
    return { t, n, s: 'log', a: [i0, w === 'imp' ? i0 * q : i0, c0, w === 'cvr' ? c0 : c0 * q, k0, w === 'cvr' ? k0 : k0 * q, v0, v0 * q, r0, r1].map(Math.round) }; });
}
/* Claude 글의 빈칸을 채운다: {g0} {g1} 그 광고 자리의 7일 매출이 늘고 준 금액(화면의 "가장 많이 준 자리"와 같은 숫자), {n} 그 일이 며칠째인지
   자리 숫자가 없으면(자료가 끊긴 날) 금액을 비운다. 고치는 일이 끝나 매출이 돌아온 곳의 글은 뺀다(진짜라면 다음 날 새 글이 온다) */
function fill(S, brands) {
  const out = {}, today = iso(S.now);
  Object.entries(S.notes || {}).forEach(([n, note]) => {
    const b = S.shop.find((x) => x.name === n), w = brands.find((x) => x.name === n), m = b && (b.mods || [])[0]; if (!b || !w || (m && (b.mods || []).every((x) => x.to))) return;
    const g = (j) => (w.g[j] ? dwon(w.g[j].a[9] - w.g[j].a[8]) : ''), days = m ? Math.max(1, dayNo(today) - dayNo(m.from)) : 0;
    out[n] = JSON.parse(JSON.stringify(note).replace(/\{g(\d)\}/g, (_, j) => g(+j)).replace(/\{n\}/g, String(days)));
  });
  return out;
}
/* 관제 화면 자료 모양(wall_today). day까지 14일과 4주 */
export function wallOf(S) {
  const day = S.late ? add(iso(S.now), -1 - S.late) : add(iso(S.now), -1), base = S.base;
  const brands = S.shop.map((b, i) => {
    const all = Array.from({ length: 28 }, (_, j) => (b.from && add(day, j - 27) < b.from ? null : b.cut && j > 27 - b.cut ? null : sales(b, i, add(day, j - 27), base)));
    const wk = [0, 1, 2, 3].map((w) => [0, 1, 2, 3, 4].map((k) => all.slice(w * 7, w * 7 + 7).reduce((t, x) => t + (x ? x[k] : 0), 0)));
    return { name: b.name, own: b.own || undefined, goal: b.goal || undefined, day: all.slice(14), wk, ly: null, g: b.cut ? [] : spots(b, all), k: [] };
  });
  const at = new Date(`${add(day, 1)}T06:40:00`).toISOString();   // 매출 자료는 그 날의 다음 날 새벽에 들어온다
  return { at, data: { v: 1, day, brands, none: S.none, fresh: { kw: day } }, live: { at: S.now.toISOString(), off: S.off || [] }, notes: fill(S, brands), notes_at: at };
}

export function makeServer(S) {
  const today = () => iso(S.now), me = S.me || 'boss', adm = !S.me, myName = adm ? '대표' : (S.people.find((p) => p.id === S.me) || {}).name || (S.names || {})[S.me] || '직원', card = (id) => S.cards.find((c) => c.id === +id) || bad('없는 일이에요');
  const worker = (c) => (c.apply || c.doer === 'Claude' ? 'Claude' : c.owner_id ? c.owner_name : null);
  /* 직원이 보는 화면: 담당 브랜드, 그 직원에게 보이는 일, 대표님만 할 수 있는 것 막기 */
  const mine = () => [...new Set([...S.shop.filter((b) => b.own && b.own === myName).map((b) => b.name), ...S.brands.filter((n) => n.owner_id === me).map((n) => n.brand), ...((S.assign || {})[me] || [])])].filter((n) => n && n !== '전체' && n !== '공통').sort((a, b) => a.localeCompare(b, 'ko'));
  const sees = (c, b) => b.includes(c.brand) || c.asked_by === me || (c.owner_id === me && c.approval === '승인' && !c.rejected_at);
  const boss = () => { if (!adm) bad('대표님만 할 수 있어요'); }, open = () => { if (!adm && S.staffOff) bad('아직 대표님만 쓰는 화면이에요'); };
  function scope(j, b) {
    const w = j.data, live = j.live || {}; if (!w) return { ...j, scope: 'mine', notes: {}, live: { ...live, off: [] } };
    const has = w.brands.map((x) => x.name), last = (n) => ((w.none || []).find((x) => x[0] === n) || [])[1] || null;
    return { ...j, scope: 'mine', data: { ...w, brands: w.brands.filter((x) => b.includes(x.name)), none: b.filter((n) => !has.includes(n)).map((n) => [n, last(n)]), last: { n: 0, d: [] }, hr: [], hc: [], hn: 0 },
      notes: Object.fromEntries(Object.entries(j.notes || {}).filter(([k]) => b.includes(k))), live: { ...live, off: (live.off || []).filter((x) => b.includes(x.brand)) } };
  }
  const note = (c, what, nw, memo) => c.log.push({ at: S.now.toISOString(), who: myName, what, new: nw || null, memo: memo || null });
  const take = (id) => { const c = card(id); if (c.closed_at && !c.rejected_at) bad('이미 끝난 일이에요'); return c; };
  const staff = (id) => S.people.find((p) => p.id === id) || bad('없는 직원이에요');
  let seq = Math.max(0, ...S.cards.map((c) => c.id), ...(S.inbox || []).map((x) => x.card.id || 0)), kid = 1000;
  /* 새 일의 번호: 지금 있는 일의 가장 큰 번호 다음. 같은 자료(S)를 대표님 서버와 직원 서버가 함께 볼 때(시험)도 번호가 겹치지 않는다 */
  const fresh = (o) => ({ id: (seq = Math.max(seq, ...S.cards.map((c) => c.id)) + 1), due: null, log: [], why: '', asof: add(today(), -1), back: '해당 없음', doer: null, kind: '지시', view: {}, apply: null, brand: '공통', title: '', change: '', checks: [], result: null, revert: null, source: null, status: '대기', made_at: S.now.toISOString(), approval: '대기', asked_by: null, owner_id: null, strategy: null, closed_at: null, status_at: null, applied_at: null, asked_text: null, hold_until: null, owner_name: '', approved_at: null, hold_reason: null, rejected_at: null, reverted_at: null, status_reason: null, parent: null, ...o });
  /* 끝난 일에 확인할 날을 잡는다 */
  const plan = (c) => c.checks.forEach((k) => { if (k.status === '대기' && !k.on) k.on = add(today(), k.days); });
  /* 광고 적용: 승인하고 조금 뒤에 끝난다(진짜는 네이버가 답할 때까지 몇 초) */
  function settle() {
    S.cards.forEach((c) => {
      if (c.apply && c._at && Date.now() >= c._at) { c._at = 0; c.apply.rows.forEach((r) => { r.status = 'applied'; }); c.apply.open = 0; c.apply.applied = c.apply.rows.length; c.status = '완료'; c.status_at = c.applied_at = S.now.toISOString(); c.result = c.apply.rows.slice(0, 3).map((r) => `${r.name} ${r.from} → ${r.to}`).join(', '); plan(c); }
      if (c.revert && c._rv && Date.now() >= c._rv) { c._rv = 0; c.reverted_at = c.closed_at = S.now.toISOString(); c.result = `되돌림: ${c.revert.rows.slice(0, 3).map((r) => `${r.name} ${r.from} → ${r.to}`).join(', ')}`; c.checks = c.checks.filter((k) => k.status !== '대기'); }
    });
    S.cards.forEach((k) => { const c = k.parent && S.cards.find((x) => x.id === k.parent); if (!c || c.closed_at) return;   // 값을 확인해 올린 승인 카드가 끝나면 시키신 일도 끝난 것으로
      if (k.status === '완료') { c.status = '완료'; c.status_at = c.closed_at = S.now.toISOString(); c.result = k.result; } else if (k.rejected_at) { c.approval = '보류'; c.approved_at = null; c.hold_reason = k.hold_reason; c.rejected_at = c.closed_at = S.now.toISOString(); } });
    (S.due || []).filter((x) => Date.now() >= x.at).forEach((x) => { S.due.splice(S.due.indexOf(x), 1); x.run(); });   // 시트에 적은 줄이 들어올 때가 됨
  }
  /* 시트에 한 줄 적기: 몇 초 뒤에 들어온다. 남은 줄이 없으면 false. k는 기다리는 시간을 줄이는 배수(시험용) */
  function line(k = 1) {
    const f = (S.lines || []).shift(); if (!f) return false;
    S.due = S.due || []; S.due.push({ at: Date.now() + 2500 * k, run: () => f({ S, fresh, later: (ms, run) => S.due.push({ at: Date.now() + ms * k, run }) }) }); return true;
  }
  const shown = (c) => { const o = copy(c); Object.keys(o).forEach((k) => { if (k[0] === '_') delete o[k]; }); o.worker = worker(c); return o; };
  const F = {
    flow_approve({ p_id, p_print, p_checks, p_owner }) {
      boss(); const c = take(p_id); if (c.rejected_at) bad('반려하신 일이에요. 먼저 되돌려 주세요'); if (c.approval === '승인') bad('이미 승인하셨어요');
      if (p_owner) { if (c.apply) bad('광고에 바로 적용되는 카드라 담당을 정하지 않아요'); const u = staff(p_owner); c.owner_id = u.id; c.owner_name = u.name; }
      if (p_checks) c.checks = p_checks.map((k) => ({ id: ++kid, days: k.days, on: null, what: k.what, rule: k.rule, status: '대기', verdict: null, result: null, numbers: null, at: null }));
      if (c.apply) {
        if (!c.checks.some((k) => k.status === '대기')) bad('확인할 날이 정해지지 않은 카드예요');
        if (!c.apply.ok) bad('카드를 만든 뒤 광고 값이 바뀌었어요. 새 카드로 다시 올릴게요');
        if (!p_print || p_print !== c.apply.print) bad('보신 표의 지문이 달라요. 바뀔 값을 다시 봐 주세요');
        c.status = '진행중'; c.status_at = S.now.toISOString(); c._at = Date.now() + 1500; c.apply.open = c.apply.rows.length;
      }
      c.approval = '승인'; c.approved_at = S.now.toISOString(); c.hold_reason = c.hold_until = null; note(c, '승인', '승인');
      return { id: c.id, worker: worker(c), apply: !!c.apply, message: null };
    },
    flow_hold({ p_id, p_reason, p_until }) {
      boss(); const c = take(p_id); if (!p_reason) bad('보류 이유를 골라 주세요'); if (c.rejected_at) bad('반려하신 일이에요. 먼저 되돌려 주세요'); if (['진행중', '완료'].includes(c.status)) bad('이미 시작한 일이에요'); if (p_until && p_until <= today()) bad('내일부터 고를 수 있어요');
      c.approval = '보류'; c.approved_at = null; c.hold_reason = p_reason; c.hold_until = p_until || null; note(c, '승인', '보류', p_reason); return { id: c.id };
    },
    flow_reject({ p_id, p_reason }) {
      boss(); const c = take(p_id); if (!p_reason) bad('반려 이유를 골라 주세요'); if (['진행중', '완료'].includes(c.status)) bad('이미 시작한 일이에요');
      c.approval = '보류'; c.approved_at = null; c.hold_reason = p_reason; c.hold_until = null; c.rejected_at = c.closed_at = S.now.toISOString(); note(c, '승인', '반려', p_reason); return { id: c.id };
    },
    flow_undo({ p_id }) {
      boss(); const c = take(p_id); if (c.apply && c.approval === '승인') bad('이미 광고로 보냈어요. 되돌리기를 눌러 주세요'); if (['진행중', '완료'].includes(c.status)) bad('담당 직원이 이미 시작했어요. 먼저 이야기해 주세요'); if (c.approval === '대기') bad('아직 정하지 않으신 일이에요');
      c.approval = '대기'; c.approved_at = c.hold_reason = c.hold_until = c.rejected_at = c.closed_at = null; note(c, '승인', '대기'); return { id: c.id };
    },
    flow_assign({ p_id, p_owner }) {
      boss(); const c = take(p_id), u = staff(p_owner); if (c.apply) bad('광고에 바로 적용되는 카드라 담당을 정하지 않아요'); if (c.status === '완료') bad('이미 끝난 일이에요');
      const o = worker(c); c.owner_id = u.id; c.owner_name = u.name; c.doer = null; c.status = '대기'; c.status_reason = null; c._left = 1; note(c, '담당', u.name, o ? `${o} → ${u.name}` : null); return { id: c.id, worker: u.name };
    },
    flow_add({ p }) {
      const k = p.source, b = (p.brand || '').trim(), t = (p.text || '').trim(), o = p.owner ? staff(p.owner) : null;
      if (!['boss', 'staff', 'client', 'move'].includes(k)) bad('무엇을 등록하는지 골라 주세요'); if (['boss', 'move'].includes(k) && !adm) bad('대표님만 등록할 수 있어요'); if (!b || b.length > 40) bad('브랜드를 골라 주세요');
      if (!adm && b !== '공통' && !mine().includes(b)) bad('담당 브랜드만 올릴 수 있어요'); if (!adm && o && o.id !== me) bad('다른 직원에게 맡기는 것은 대표님이 정하세요'); if (k !== 'move' && (t.length < 2 || t.length > 1000)) bad('무엇을 할지 적어 주세요'); if (p.due && p.due < today()) bad('마감은 오늘부터 고를 수 있어요');
      if (k === 'move') {
        if (S.brands.some((x) => x.brand === b) || S.shop.some((x) => x.name === b) || S.none.some((x) => x[0] === b)) bad('이미 등록한 광고주예요');
        const s = p.starts || today(); S.brands.push({ memo: null, brand: b, state: '이관', made_at: S.now.toISOString(), made_by: me, seen_on: null, owner_id: o ? o.id : null, starts_on: s });
        [[0, 0, '자료', '광고 자료 연결하기', '성과를 보려면 먼저 자료가 들어와야 해요', '광고 계정을 수집 목록에 넣고 첫 자료가 들어오는지 확인'], [1, 0, '자료', '이관 전 설정 남기기', '바꾸기 전 상태가 있어야 되돌릴 수 있어요', '캠페인, 그룹, 입찰가, 가중치를 바꾸기 전에 저장'], [2, 0, '점검', '품절, 가격, 후기 확인하기', '광고를 올리기 전에 상품이 팔릴 준비가 됐는지 봐야 해요', '많이 팔리는 상품 5개의 품절, 할인가, 후기 수를 적기'], [3, 1, '조사', '첫 매출 기획 올리기', '이관 첫 주에 무엇부터 할지 정해요', '지난 성과에서 매출이 새는 곳과 키울 상품을 찾아 할 일로 올리기']]
          .forEach(([d, mine, kind, title, why, change]) => S.cards.push(fresh({ brand: b, title, why, change, due: add(s, d), owner_id: mine || !o ? null : o.id, owner_name: mine ? 'Claude' : o ? o.name : '', doer: mine ? 'Claude' : null, kind, strategy: '이관 첫 점검', source: 'move', asked_by: me, approval: '승인', approved_at: S.now.toISOString(), _left: 2 })));
        return { brand: b, n: 4 };
      }
      const c = fresh({ brand: b, title: ((p.title || '').trim() || t.split('\n')[0]).slice(0, 80), why: (p.why || '').trim().slice(0, 500) || { boss: '대표님이 시키신 일', staff: '직원이 제안한 일', client: '광고주가 요청한 일' }[k], change: t, due: p.due || null, owner_id: o ? o.id : null, owner_name: o ? o.name : '', kind: k === 'client' ? '요청' : '지시', source: k, asked_by: me, asked_text: t, approval: k === 'boss' ? '승인' : '대기', approved_at: k === 'boss' ? S.now.toISOString() : null, _left: 2 });
      c.log.push({ at: S.now.toISOString(), who: myName, what: '등록', new: k, memo: null }); S.cards.push(c); return { id: c.id };
    },
    flow_revert_view({ p_id }) {
      boss(); const c = card(p_id); if (!c.applied_at) bad('광고에 적용된 카드가 아니에요'); if (c.reverted_at) bad('이미 되돌린 카드예요');
      if (!c.revert) c.revert = { id: `rv${c.id}`, print: `rv-${c.id}`, ok: true, status: 'proposed', rows: c.apply.rows.map((r) => ({ ...r, from: r.to, to: r.from, why: '되돌리기', status: 'waiting', note: null })), n: c.apply.rows.length, applied: 0, open: 0, stuck: false };
      return copy(c.revert);
    },
    flow_revert({ p_id, p_print }) { boss(); const c = card(p_id); if (!c.revert) bad('되돌릴 내용을 먼저 봐 주세요'); if (p_print !== c.revert.print) bad('보신 표의 지문이 달라요'); c._rv = Date.now() + 1500; note(c, '되돌리기', '승인'); return { id: c.id, message: null }; },
    flow_resume() { boss(); const a = S.cards.filter((c) => c.apply && c.apply.stuck); if (!a.length) return '남은 것이 없어요'; a.forEach((c) => { c.apply.stuck = false; c._at = Date.now() + 1500; }); return '다시 보냈어요. 결과를 기다리는 중이에요'; },
  };
  /* 하루 넘기기 */
  function tick() {
    S.now = new Date(S.now.getTime() + 864e5); const day = today(), t = S.now.toISOString();
    if (!adm) S.cards.filter((c) => !c.closed_at && !c.rejected_at && c.approval === '대기' && c.owner_id === me && !c.apply).slice(0, 2).forEach((c) => { c.approval = '승인'; c.approved_at = t; c.log.push({ at: t, who: '대표', what: '승인', new: '승인', memo: null }); });
    S.cards.forEach((c) => {
      if (c.closed_at || c.approval !== '승인') return;
      if (c.status !== '완료' && c.status !== '보류' && !c.apply && worker(c) && c.owner_id !== me) {            // 직원이 하루에 한 걸음: 시작 → 끝. 밀린 일(_left가 큰 것)은 그대로 밀려 있다
        c._left = (c._left == null ? 1 : c._left) - 1;
        if (c._left <= 0) { c.status = '완료'; c.status_at = t; c.result = c._done || '끝냈어요'; c.log.push({ at: t, who: worker(c), what: '완료', new: '완료', memo: c.result }); plan(c); if (!c.checks.some((k) => k.status === '대기')) c.closed_at = t; }
        else if (c._left < 50) { c.status = '진행중'; c.status_at = t; }
      }
      if (c.status === '완료') {                                                             // 확인할 날이 되면 Claude가 결과를 적는다
        c.checks.forEach((k) => { if (k.status !== '대기' || !k.on || k.on > day) return; const r = (c._res || []).shift() || { verdict: '그대로', result: '바꾸기 전과 비슷해요', before: null, after: null };
          k.status = '확인함'; k.verdict = r.verdict; k.result = r.result; k.at = t; k.numbers = r.before ? { days: Math.min(k.days, 7), before: r.before, after: r.after } : null; c.log.push({ at: t, who: 'Claude', what: '확인', new: r.verdict, memo: r.result }); });
        if (!c.checks.some((k) => k.status === '대기')) c.closed_at = c.closed_at || t;
      }
    });
    (S.inbox || []).filter((x) => x.on === day).forEach((x) => S.cards.push(fresh({ ...x.card, made_at: t, asof: add(day, -1) })));   // 아침마다 Claude가 새로 올리는 일
    S.shop.forEach((b) => { if (b.fix && S.cards.some((c) => c.id === b.fix && c.status === '완료')) (b.mods || []).forEach((m) => { if (!m.to) m.to = add(day, -1); }); });   // 고치는 일이 끝나면 매출이 돌아온다
    if (S.late) S.late = 0;                                                                  // 늦던 새벽 자료도 다음 날에는 들어온다
  }
  return {
    S, tick, today, line,
    api: {
      async pulse() { if (!adm && S.staffOff) bad('대표님만 볼 수 있어요'); settle(); return hash(JSON.stringify([S.now, S.cards, S.sheet, adm ? 0 : mine()])); },
      async sheet() { if (!adm) bad('대표님만 볼 수 있어요'); return copy(S.sheet || { on: false }); },
      async list() { open(); settle(); const b = adm ? null : mine();
        return { at: S.now.toISOString(), me, on: true, name: myName, admin: adm, mine: b, people: copy(S.people.filter((p) => adm || p.id === me)), brands: copy(S.brands.filter((n) => adm || b.includes(n.brand))), strategies: copy((S.strategies || []).filter((s) => adm || b.includes(s.brand))), cards: S.cards.filter((c) => adm || sees(c, b)).filter((c) => !c.closed_at || dayNo(iso(new Date(c.closed_at))) > dayNo(today()) - 14).map(shown).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.id - b.id) }; },
      async wall() { const w = S.wallRaw ? copy(S.wallRaw) : wallOf(S); return adm ? w : scope(w, mine()); },
      async call(name, a) { await new Promise((r) => setTimeout(r, 120)); if (!F[name]) bad('없는 기능이에요'); settle(); return F[name](a || {}); },
      /* 진짜 서버의 card_status: 승인된 내 일만, 아직 닫히지 않은 것만. 완료는 한 일을, 보류는 까닭을 적어야 한다 */
      async status(id, s, memo) {
        await new Promise((r) => setTimeout(r, 120)); const m = String(memo || '').trim().slice(0, 500) || null;
        if (!['대기', '진행중', '완료', '보류'].includes(s)) bad('진행중, 완료, 보류 중에서 골라 주세요'); if (s === '보류' && !m) bad('보류 이유를 골라 주세요'); if (s === '완료' && !m) bad('바꾼 값과 시각을 적어 주세요');
        const c = S.cards.find((x) => x.id === +id && x.approval === '승인' && !x.closed_at && x.owner_id === me) || bad('승인된 내 일만 바꿀 수 있어요'), o = c.status;
        c.status = s; c.status_at = S.now.toISOString(); c.status_reason = s === '보류' ? m : null; if (s === '완료') { c.result = m; plan(c); if (!c.checks.some((k) => k.status === '대기')) c.closed_at = c.status_at; }
        c.log.push({ at: c.status_at, who: myName, what: '상태', old: o, new: s, memo: m }); return shown(c);
      },
    },
  };
}
