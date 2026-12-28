// ============================================
// 시험판 자료. 광고주, 직원, 숫자는 모두 지어낸 것이다(진짜 이름과 숫자를 넣지 말 것)
//   scenario(이름, 오늘) → 가짜 서버(server.js)가 쓰는 상태
//   morning 평소 아침 · stopped 급한 광고가 멈춤 · result 결과가 나온 날 · pile 한 직원에게 일이 밀림 · worse 결과가 나빠짐
//   quiet 아무 일도 없는 날 · many 광고주 60곳 · newbrand 새 광고주가 들어온 날 · nodata 새벽 자료가 안 들어옴(시트 연결도 끊김)
//   sheet 구글 시트에서 지시가 들어오는 날 · staff_ask 직원 제안이 여럿인 날
//   시트 주소는 지어낸 것이다. 시험판은 그 주소를 열지 않는다(main.js)
//   숫자끼리 어긋나지 않게: 할 일에 적은 이야기(품절로 하루 38만 원, 멈춘 자리 하루 81만 원, 사흘째 안 나가는 광고)는 매출에도 그대로 넣는다(mods).
//   Claude 글(notes)의 금액과 날수는 {g0} {n}으로 비워 두고 가짜 서버가 광고 자리 숫자에서 채운다(server.js의 fill)
// ============================================
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
export const SCENES = [['morning', '평소 아침'], ['stopped', '급한 광고가 멈춤'], ['result', '결과가 나온 날'], ['pile', '한 직원에게 일이 밀림'], ['worse', '결과가 나빠짐'], ['quiet', '아무 일도 없는 날'], ['many', '광고주 60곳'], ['newbrand', '새 광고주가 들어온 날'], ['nodata', '새벽 자료가 안 들어옴'], ['sheet', '시트에서 지시가 들어오는 날'], ['staff_ask', '직원 제안이 여럿인 날']];
const KIM = { id: 's1', name: '김담당' }, LEE = { id: 's2', name: '이담당' };
/* 직원이 보는 화면(main.js의 &as=): s1 김담당(담당 13곳과 매출 자료가 없는 한 곳), s2 이담당(담당 8곳), s3 박신입(담당 브랜드가 아직 없는 직원. 대표님 화면의 직원 목록에는 없다) */
const NAMES = { s3: '박신입' }, ASSIGN = { s1: ['꿈결베개'] };
/* 시험판 도구 막대의 "보는 사람" */
export const VIEWERS = [['', '대표님'], ['s1', `직원 ${KIM.name}`], ['s2', `직원 ${LEE.name}`], ['s3', `직원 ${NAMES.s3} (담당 브랜드 없음)`]];

/* 광고주: 이름, 담당, 목표 ROAS(0은 모름), 하루 매출(만 원), ROAS, 한 주에 늘고 주는 비율 */
const SHOP = [
  ['가온식품', KIM, 400, 331, 466, 0], ['나래침구', KIM, 300, 742, 281, -0.11], ['다온주방', LEE, 500, 211, 807, -0.14], ['라온스포츠', LEE, 1000, 589, 1451, 0.0], ['마루가구', LEE, 0, 71, 1144, -0.26], ['바른세제', KIM, 0, 55, 905, -0.24],
  ['새벽양말', KIM, 0, 13, 211, -0.4], ['아람펫', LEE, 500, 12, 175, -0.38], ['자연비누', KIM, 0, 145, 914, 0.12], ['도담유아', KIM, 0, 186, 734, 0.005], ['누리캠핑', KIM, 0, 214, 866, 0.05], ['한결차', LEE, 500, 154, 693, 0.1],
  ['솔빛조명', null, 0, 73, 607, 0], ['미르골프', null, 0, 62, 269, -0.1], ['단비화장품', LEE, 1000, 85, 1330, 0.06], ['보람문구', null, 0, 46, 591, 0.5], ['슬기완구', LEE, 1000, 37, 1030, -0.01], ['여울수산', KIM, 300, 17, 438, 0.03],
  ['채움건강', KIM, 0, 12, 705, 0.08], ['토리간식', LEE, 550, 11, 237, -0.26], ['푸름원예', KIM, 250, 8, 1284, 0.7], ['해솔침대', KIM, 0, 4, 289, -0.6], ['별하쥬얼리', KIM, 0, 1.2, 474, -0.9], ['온유커피', KIM, 200, 0.6, 180, 0.2],
];
/* 광고 자리(지어낸 것): [종류, 이름, 매출에서 차지하는 몫]과 무엇이 달라졌는지(why). 없는 곳은 아래 GEN을 쓰고, NOG는 자리 자료가 없는 곳(까닭을 못 찾는 경우를 보려고)
   w: 늘고 준 금액을 자리마다 얼마씩 나누는지(없으면 첫 자리 70%, 둘째 30%). 한 자리에서만 일이 난 곳은 [1, 0]
   CALM: 할 일에 금액이 적힌 이야기가 있는 곳. 하루 매출의 흔들림을 줄여 그 금액이 한 주 숫자에서도 읽히게 한다.
   "하루 38만 원이 비었어요"처럼 하루 금액을 적은 곳은 mods의 sub(그날 매출에서 그대로 뺌)와 flat(흔들림 없음)으로 넣는다: 이틀이면 한 주 숫자가 꼭 −76만 원 */
const SPOT = {
  나래침구: { why: 'cvr', a: [['쇼핑', '극세사 이불', 0.5], ['파워링크', '겨울이불', 0.3], ['쇼핑', '차렵이불', 0.2]] }, 다온주방: { why: 'imp', a: [['쇼핑', '프라이팬 28cm', 0.55], ['쇼핑', '냄비 세트', 0.3], ['파워링크', '주방용품', 0.15]] },
  가온식품: { why: 'imp', w: [1, 0], a: [['쇼핑', '한과 선물세트', 0.45], ['쇼핑', '견과 선물세트', 0.35], ['파워링크', '설 선물', 0.2]] }, 라온스포츠: { why: 'imp', a: [['쇼핑', '러닝화 모델명', 0.14], ['쇼핑', '러닝화 모음', 0.56], ['파워링크', '겨울 러닝화', 0.3]] },
  마루가구: { why: 'ctr', a: [['쇼핑', '원목 식탁', 0.6], ['파워링크', '식탁 세트', 0.4]] }, 바른세제: { why: 'cvr', a: [['쇼핑', '대용량 세제', 0.65], ['쇼핑', '세제 3개 묶음', 0.35]] },
  새벽양말: { why: 'cvr', a: [['쇼핑', '양말 5켤레 세트', 0.7], ['쇼핑', '수면양말', 0.3]] }, 아람펫: { why: 'cvr', a: [['쇼핑', '강아지 간식', 0.6], ['파워링크', '간식 모음전', 0.4]] },
  솔빛조명: { why: 'imp', w: [1, 0], a: [['쇼핑', '거실 조명', 0.6], ['파워링크', '무드등', 0.4]] }, 도담유아: { why: 'ctr', a: [['쇼핑', '유아 식기', 0.6], ['쇼핑', '턱받이', 0.4]] }, 보람문구: { why: 'imp', a: [['쇼핑', '다이어리', 0.7], ['파워링크', '새해 다이어리', 0.3]] },
};
const GEN = { why: 'imp', a: [['쇼핑', '대표 상품', 0.6], ['파워링크', '이름 검색', 0.4]] }, NOG = ['미르골프', '토리간식', '해솔침대', '별하쥬얼리'], CALM = ['가온식품', '라온스포츠', '솔빛조명'];
const MORE = ['이든가전', '가람낚시', '다솜베이비', '라별뷰티', '모아수납', '소담그릇', '이슬정수', '예솔악기', '은가비향초', '들꽃마루', '초롱등', '큰솔목공', '타래수예', '파랑수영', '한울등산', '고운결헤어', '나봄꽃집', '달보드레과자', '로운안경', '마중물생수', '벼리공구', '산들선풍기', '아침뜰농장', '윤슬수건', '재미난블록', '참고운한복', '키다리신발', '튼튼의자', '포근담요', '한빛종합건강식품유통센터'];
const NONE = [['꿈결베개', null], ['맑은샘', '4/28'], ['봄내음차', '7/12'], ['새솔자전거', '11/28'], ['늘품가방', '4/28'], ['하늘가방', null]];

export function scenario(name, now = new Date()) {
  now = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  const d = (n) => { const x = new Date(now); x.setDate(x.getDate() + n); return iso(x); }, at = (n, h = 10) => { const x = new Date(now); x.setDate(x.getDate() + n); x.setHours(h); return x.toISOString(); };
  let id = 0, kid = 0;
  /* 할 일 한 장. o: brand, t 쉬운 이름, s 짧은 이름, w 왜, 그 밖은 서버 칸 그대로 */
  const card = (o) => { const { brand, t, s, w, who, lose, ...x } = o, u = who === 'Claude' ? null : who || null;
    return { id: ++id, due: d(1), log: [], why: w, asof: d(-1), back: '해당 없음', doer: who === 'Claude' ? 'Claude' : null, kind: '제안', view: { short: s, easy: { t, w }, ...(lose ? { lose } : {}) }, apply: null, brand, title: t, change: t, checks: [], result: null, revert: null, source: 'claude', status: '대기', made_at: at(-1, 23), approval: '대기', asked_by: null, owner_id: u ? u.id : null, strategy: null, closed_at: null, status_at: null, applied_at: null, asked_text: null, hold_until: null, owner_name: who === 'Claude' ? 'Claude' : u ? u.name : '', approved_at: null, hold_reason: null, rejected_at: null, reverted_at: null, status_reason: null, ...x }; };
  const ck = (days, what, rule, done) => ({ id: ++kid, days, on: null, what, rule, status: '대기', verdict: null, result: null, numbers: null, at: null, ...(done || {}) });
  const seen = (on, verdict, result, b, a, days) => ({ on, status: '확인함', verdict, result, at: at(gapTo(on), 8), numbers: b ? { days, before: { sales: b[0] * 1e4, roas: b[1] }, after: { sales: a[0] * 1e4, roas: a[1] } } : null });
  const gapTo = (s) => Math.round((new Date(`${s}T00:00:00`) - new Date(`${d(0)}T00:00:00`)) / 864e5);
  const ok = (n = -1) => ({ approval: '승인', approved_at: at(n) }), doing = (n = -1) => ({ ...ok(n - 1), status: '진행중', status_at: at(n) }), fin = (n, result) => ({ ...ok(n - 2), status: '완료', status_at: at(n), result });
  const bid = (rows) => ({ id: `b${id + 1}`, account: '시험 계정', status: 'proposed', print: `p-${id + 1}`, approved_at: null, expires_at: null, live_at: at(0, 8), ok: true, n: rows.length, applied: 0, open: 0, stuck: false, rows: rows.map(([n, from, to, why]) => ({ name: n, item: '입찰가', from, to, scope: '이 소재만', why, live: from, same: true, status: 'waiting', note: null })) });

  const S = { now, base: d(0), people: [KIM, LEE], names: NAMES, assign: ASSIGN, brands: [], strategies: [], off: [], inbox: [], late: 0, notes: {}, lines: [],
    sheet: { on: true, url: 'https://docs.google.com/spreadsheets/d/sample-only/edit', seen: at(0, 9), late: false, check: [] },
    shop: SHOP.map(([n, own, goal, base, roas, trend]) => ({ name: n, own: own ? own.name : '', goal, base, roas, trend, calm: CALM.includes(n), spots: NOG.includes(n) ? null : SPOT[n] || GEN })), none: NONE.map((x) => [...x]), cards: [] };
  /* Claude가 읽고 쓴 글(지어낸 것). 진짜도 광고주 몇 곳에만 있다. 없는 곳은 화면이 광고 자리 숫자로만 계산하고, 그것도 없으면 "아직 까닭을 못 찾았어요"라고 쓴다
     금액({g0}: 첫 광고 자리의 7일 매출이 늘고 준 금액)과 날수({n})는 가짜 서버가 채운다. 권하는 일의 까닭(act.why)은 "일 시키기"에 채워지는 둘째 줄이다 */
  const note = (say, short, sus, act, ev) => ({ say, short, ev, sus: sus.map(([t, h, a, e, b]) => [t, h, a || '', e || '', b || null, null]), act: { d: act, why: say, how: '까닭을 먼저 확인하고 정해요.', much: '아직 금액은 정하지 않았어요.', exp: '확인한 뒤에 계산해요', next: '확인되면 할 일로 올릴게요.', back: '값을 바꾸지 않으니 되돌릴 것도 없어요.' } });
  S.notes = {
    나래침구: note('극세사 이불을 누르는 사람은 그대로인데 덜 사요. 할인이 끝난 날부터예요.', '극세사 이불을 덜 사요', [['확인', '극세사 이불을 누르고 덜 사요', '{g0}', '100번 누르면 3.1건 사던 것이 1.9건이 됐어요.'], ['추정', '할인이 끝나서일 수 있어요', '', '할인이 끝난 날과 줄기 시작한 날이 같아요.', '업체에 다음 할인 계획을 물어야 알아요.'], ['아님', '품절은 아니에요', '', '옵션 12개가 모두 팔리는 중이에요.']], '극세사 이불 가격과 후기를 경쟁 상품과 견주기', `${md(d(-7))} 할인 끝남`),
    솔빛조명: note('거실 조명 광고가 {n}일째 거의 안 나가요. 누가 껐는지는 몰라요.', '거실 조명 광고가 안 나가요', [['확인', '거실 조명 광고가 거의 멈췄어요', '{g0}', '노출이 하루 2,100번에서 180번이 됐어요.', '일부러 껐는지는 담당자에게 물어야 알아요.'], ['모름', '담당이 없어요', '', '이 광고주를 맡은 사람이 정해져 있지 않아요.']], '거실 조명 광고가 왜 줄었는지 보고 다시 켜기', `${md(d(-3))} 거실 조명 노출 줄어듦`),
    보람문구: note('새해 다이어리를 찾는 사람이 늘었어요. 작년에도 이맘때 늘었어요.', '다이어리 철', [['확인', '다이어리 광고가 더 나갔어요', '{g0}', '노출이 한 주 사이에 크게 늘었어요.'], ['추정', '철에 따른 변화예요', '', '작년 같은 주에도 늘었어요.', '1월 둘째 주부터는 줄 수 있어요.']], '다이어리 재고가 1월 첫 주까지 버티는지 확인하기', ''),
  };
  const shop = (n) => S.shop.find((b) => b.name === n), push = (...a) => { S.cards.push(...a); return a[0]; };
  /* 할 일과 글에 적은 이야기를 매출에도: 한과 세트가 이틀 전부터 품절(하루 38만 원), 거실 조명 광고가 사흘 전부터 거의 안 나감(그 자리가 매출의 60%) */
  Object.assign(shop('가온식품'), { mods: [{ from: d(-2), sub: 38 }], flat: true }); shop('솔빛조명').mods = [{ from: d(-3), mul: 0.4 }];
  S.brands.push({ memo: null, brand: '하늘가방', state: '자료 없음', made_at: at(-3), made_by: 'Claude', seen_on: d(-3), owner_id: null, starts_on: null }, { memo: null, brand: '꿈결베개', state: '자료 없음', made_at: at(-3), made_by: 'Claude', seen_on: d(-11), owner_id: null, starts_on: null });
  S.strategies.push({ brand: '나래침구', name: '이름으로 더 찾게', why: "사람들이 찾는 '겨울이불'이 상품 이름에 없어요." }, { brand: '나래침구', name: '1월 준비', why: '할인이 있는지 알아야 1월 광고비를 정해요. 목표 ROAS는 300%예요.' }, { brand: '가온식품', name: '품절 빈자리 메우기', why: '선물세트가 품절돼 하루 38만 원이 비었어요.' }, { brand: '아람펫', name: '덜 사는 이유 찾기', why: '눌러도 덜 사요. 후기와 품절부터 봐요.' });

  /* ── 정하실 것 ── */
  const A = {
    gift: () => card({ brand: '가온식품', kind: '확인', strategy: '품절 빈자리 메우기', who: KIM, due: d(0), lose: 38, s: '선물세트 품절 확인', t: '광고 늘릴 선물세트 4개, 품절과 후기 확인하기', w: '한과 세트가 품절돼 하루 38만 원이 비었어요. 다른 세트를 늘리기 전에 먼저 봐요.', change: '선물세트 4개의 품절 여부와 최근 후기 20개', back: '문제가 있는 세트는 늘릴 목록에서 빼기' }),
    sale: () => card({ brand: '나래침구', kind: '확인', strategy: '1월 준비', who: KIM, due: d(-1), s: '1월 할인 계획 묻기', t: '업체에 1월 할인 계획 묻기', w: '할인을 하는지에 따라 1월 하루 광고비가 60만 원 달라져요 (추정).', change: '업체에 질문 5개 보내기', back: '답이 없으면 이틀 뒤에 다시 묻기' }),
    name: () => card({ brand: '나래침구', strategy: '이름으로 더 찾게', who: KIM, due: d(0), s: "이름에 '겨울' 넣기", t: "이불 3개 이름에 '겨울' 넣기", w: "'겨울이불'은 한 달에 16,450번 검색되는데, 세 상품 이름에 '겨울'이 없어요.", change: '극세사, 차렵, 구스 이불의 노출용 상품명', back: "사흘 뒤 클릭이 30% 넘게 줄면 옛 이름으로", checks: [ck(3, '세 상품의 클릭수', '클릭이 30% 넘게 더 줄면 옛 이름으로')] }),
    bid: () => card({ brand: '나래침구', kind: '입찰가', who: 'Claude', due: d(1), s: '극세사 입찰가 내리기', t: '극세사 이불 입찰가 내리기', w: '100번 눌러 1건 팔렸어요. 덜 팔리는 자리의 광고비를 줄여요.', change: '소재 2개의 입찰가', back: '사흘 합친 ROAS가 300% 아래면 원래 값으로', apply: bid([['극세사 이불 그레이', '700원', '650원', '100번 눌러 1건'], ['극세사 이불 베이지', '720원', '660원', '100번 눌러 1건']]), checks: [ck(1, '두 소재의 매출과 광고비', '매출이 20% 넘게 줄면 원래 값으로'), ck(3, '3일치 매출과 광고비', 'ROAS 300%를 지키는지'), ck(7, '7일치 매출과 광고비', '바꾸기 전보다 나아졌는지')] }),
    event: () => card({ brand: '다온주방', source: 'staff', kind: '지시', who: LEE, due: d(2), s: '후기 이벤트 열기', t: '프라이팬 후기 이벤트 열기', w: '직원이 제안한 일', asked_text: '프라이팬 후기가 12개뿐이에요. 사진 후기에 적립금을 주는 이벤트를 열면 좋겠습니다.', change: '프라이팬 후기가 12개뿐이에요. 사진 후기에 적립금을 주는 이벤트를 열면 좋겠습니다.' }),
    notice: () => card({ brand: '마루가구', source: 'client', kind: '요청', who: LEE, due: d(1), s: '설 배송 마감 문구', t: '상세페이지에 설 배송 마감일 넣기', w: '광고주가 요청한 일', asked_text: '설 전에 받으려면 1월 20일까지 주문해야 한다는 문구를 넣어 주세요.', change: '설 전에 받으려면 1월 20일까지 주문해야 한다는 문구를 넣어 주세요.' }),
    snack: () => card({ brand: '아람펫', kind: '확인', strategy: '덜 사는 이유 찾기', who: LEE, s: '간식 덜 사는 이유', t: '강아지 간식 품절, 가격, 후기 확인하기', w: '누른 횟수는 비슷한데 일주일 구매가 17건에서 5건이 됐어요.', change: '품절, 판매 가격, 앞쪽 후기 10개를 적기', back: '확인만 하는 일이라 되돌릴 값이 없음' }),
    sock: () => card({ brand: '새벽양말', kind: '확인', who: KIM, s: '세트 가격 비교', t: '양말 세트, 지난주와 지금 가격 비교하기', w: '일주일 구매가 34건에서 9건으로 줄었어요.', change: '지난주 가격과 지금 가격, 할인이 있었는지 적기', back: '확인만 하는 일이라 되돌릴 값이 없음' }),
    soap: () => card({ brand: '바른세제', kind: '확인', who: KIM, s: '대용량 품절 확인', t: '대용량 세제 품절과 배송 안내 확인하기', w: '134번 눌렀는데 1건만 샀어요.', change: '품절, 판매 가격, 배송 안내를 적기', back: '확인만 하는 일이라 되돌릴 값이 없음' }),
  };
  /* ── 진행 중, 지켜보는 중, 결과 ── */
  const B = {
    photo: () => card({ brand: '다온주방', source: 'boss', kind: '지시', who: LEE, due: d(1), ...doing(-1), s: '첫 사진 바꾸기', t: '냄비 세트 상세페이지 첫 사진 바꾸기', w: '대표님이 시키신 일', asked_text: '냄비 세트 상세페이지 첫 사진을 요리하는 사진으로 바꿔 주세요.', change: '냄비 세트 상세페이지 첫 사진을 요리하는 사진으로 바꿔 주세요.', _done: '첫 사진을 요리 사진으로 바꿈, 14:20' }),
    review: () => card({ brand: '가온식품', who: KIM, due: d(-2), ...doing(-3), _left: 99, s: '사진 후기 위로', t: '선물세트 사진 후기를 맨 위로 올리기', w: '사진 후기를 본 손님이 100번 눌러 9건 샀어요. 안 본 손님은 4건이에요.', change: '사진 후기 6개를 후기 맨 위에 고정', checks: [ck(3, '선물세트 구매 건수', '늘지 않으면 원래 순서로')] }),
    bundle: () => card({ brand: '바른세제', who: LEE, due: d(3), ...ok(-1), s: '묶음 상품 만들기', t: '세제 3개 묶음 상품 만들기', w: '주문 셋 중 하나는 세제를 2개 넘게 샀어요.', change: '3개 묶음 상품을 만들고 광고에 넣기', checks: [ck(7, '묶음 상품 매출', '한 주에 10건이 안 되면 내리기')], _left: 2, _done: '3개 묶음 등록, 광고에 넣음', _res: [{ verdict: '좋아짐', result: '묶음이 한 주에 23건 팔렸어요', before: { sales: 540000, roas: 905 }, after: { sales: 660000, roas: 940 } }] }),
    shoe: () => card({ brand: '라온스포츠', who: LEE, due: d(-4), ...fin(-3, "러닝화 3개 이름에 '겨울' 넣음, 15:10"), s: "러닝화 이름에 '겨울'", t: "러닝화 3개 이름에 '겨울' 넣기", w: "'겨울 러닝화'는 한 달에 8,200번 검색돼요.", back: '7일 뒤에도 클릭이 안 늘면 옛 이름으로', checks: [ck(3, '세 상품의 클릭수와 매출', '클릭이 줄면 옛 이름으로', seen(d(0), '좋아짐', '클릭이 하루 212번에서 265번이 됐어요', [52, 1380], [73, 1420], 3)), ck(7, '7일치 매출', '바꾸기 전보다 나아졌는지', { on: d(4) })], _res: [{ verdict: '좋아짐', result: '7일 동안 하루 매출이 24만 원 늘었어요', before: { sales: 520000, roas: 1380 }, after: { sales: 760000, roas: 1440 } }] }),
    sockbid: () => { const c = card({ brand: '새벽양말', kind: '입찰가', who: 'Claude', due: d(-2), ...fin(-2, '양말 5켤레 세트 600원 → 680원'), applied_at: at(-2), s: '세트 입찰가 올리기', t: '양말 5켤레 세트 입찰가 올리기', w: '100번 눌러 12건 사는 소재인데 2쪽에 나가고 있었어요.', back: '사흘 합친 ROAS가 200% 아래면 원래 값으로', checks: [ck(1, '세트 매출과 광고비', '매출이 안 늘면 원래 값으로', seen(d(-1), '그대로', '하루 매출이 6만 원에서 6만 원으로 같아요', [6, 215], [6, 208], 1)), ck(3, '3일치 매출과 광고비', 'ROAS 200%를 지키는지', { on: d(1) }), ck(7, '7일치 매출', '바꾸기 전보다 나아졌는지', { on: d(5) })], _res: [{ verdict: '좋아짐', result: '사흘 동안 하루 매출이 3만 원 늘었어요', before: { sales: 60000, roas: 215 }, after: { sales: 90000, roas: 236 } }, { verdict: '좋아짐', result: '7일 동안 하루 매출이 4만 원 늘었어요', before: { sales: 60000, roas: 215 }, after: { sales: 100000, roas: 241 } }] }); c.apply = { ...bid([['양말 5켤레 세트', '600원', '680원', '100번 눌러 12건']]), id: `b${c.id}`, print: `p-${c.id}`, status: 'applied', applied: 1, rows: [{ name: '양말 5켤레 세트', item: '입찰가', from: '600원', to: '680원', scope: '이 소재만', why: '100번 눌러 12건', live: '680원', same: true, status: 'applied', note: null }] }; return c; },
    model: () => card({ brand: '라온스포츠', who: LEE, due: d(-6), ...fin(-5, '모델명 광고를 다시 켬, 11:05'), closed_at: at(0, 8), s: '모델명 광고 다시 켜기', t: '멈춘 러닝화 모델명 광고 다시 켜기', w: '하루 81만 원을 팔던 자리가 이틀째 한 번도 안 나갔어요.', checks: [ck(3, '모델명 광고 매출', '사흘 합친 ROAS가 1,000% 아래면 끄기', seen(d(0), '좋아짐', '다시 켠 뒤 잘 팔려요', [4, 300], [81, 1390], 3))] }),
    banner: () => card({ brand: '아람펫', who: LEE, due: d(-9), ...fin(-8, '배너 문구 바꿈, 10:40'), closed_at: at(-1, 8), s: '배너 문구 바꾸기', t: '간식 모음전 배너 문구 바꾸기', w: '배너를 눌러 들어온 손님이 100명 중 2명만 샀어요.', checks: [ck(7, '배너로 들어온 손님의 구매', '늘지 않으면 옛 문구로', seen(d(-1), '그대로', '바꾸기 전과 비슷해요', [11, 180], [12, 176], 7))] }),
    held: () => card({ brand: '한결차', who: LEE, approval: '보류', hold_reason: '나중에 다시', hold_until: d(2), s: '설 선물 문구', t: '차 선물세트에 설 선물 문구 넣기', w: '설 3주 전부터 선물 검색이 늘어요 (작년 자료).' }),
  };
  let row = 0;
  const said = (brand, text, o = {}) => { const by = o.by || 'boss', t = text.split('\n')[0];
    return { ...card({ brand, t, w: by === 'boss' ? '대표님이 시키신 일' : o.sheet === false ? '직원이 제안한 일' : `${(o.from || LEE).name}님이 시트에 적은 일`, who: o.ad ? 'Claude' : o.who, due: o.due === undefined ? d(2) : o.due, source: by, kind: o.ad ? '광고값' : '지시', asked_text: text, change: text, asked_by: by === 'staff' ? (o.from || LEE).id : 'boss', ...(by === 'boss' ? ok(0) : {}), ...(o.x || {}) }), view: o.sheet === false ? {} : { from: 'sheet', row: `r${++row}`, ad: !!o.ad } }; };
  const morning = () => push(A.gift(), A.sale(), A.name(), A.bid(), A.event(), A.notice(), A.snack(), A.sock(), A.soap(), B.photo(), B.review(), B.bundle(), B.shoe(), B.sockbid(), B.model(), B.banner(), B.held());
  /* 아침마다 Claude가 새로 올리는 일(하루 넘기기를 눌렀을 때) */
  const inbox = () => { S.inbox = [{ on: d(1), card: card({ brand: '누리캠핑', who: KIM, due: d(2), s: '난로 재고 확인', t: '캠핑 난로 재고와 입고일 확인하기', w: '난로가 한 주에 41건 팔렸는데 재고 표시가 3개예요.', kind: '확인' }) }, { on: d(2), card: card({ brand: '자연비누', who: KIM, due: d(3), s: '선물 포장 옵션', t: '비누 세트에 선물 포장 옵션 넣기', w: '후기 20개 중 6개가 선물로 샀다고 적었어요.' }) }]; };

  if (name === 'quiet') { push(B.photo(), B.bundle(), B.shoe(), B.sockbid(), B.model(), B.banner()); S.cards[0].due = d(2); }
  else if (name === 'worse') {
    push(A.event(), A.snack(), A.sock(), B.photo(), B.bundle(), B.sockbid(), B.model());
    push(card({ brand: '나래침구', who: KIM, due: d(-5), ...fin(-4, "이불 3개 이름에 '겨울' 넣음, 16:00"), strategy: '이름으로 더 찾게', s: "이름에 '겨울' 넣기", t: "이불 3개 이름에 '겨울' 넣기", w: "'겨울이불'은 한 달에 16,450번 검색되는데, 세 상품 이름에 '겨울'이 없어요.", back: "클릭이 30% 넘게 줄면 옛 이름으로", checks: [ck(3, '세 상품의 클릭수와 매출', '클릭이 30% 넘게 더 줄면 옛 이름으로', seen(d(0), '나빠짐', '클릭이 하루 310번에서 198번이 됐어요', [96, 310], [73, 262], 3)), ck(7, '7일치 매출', '바꾸기 전보다 나아졌는지', { on: d(4) })] }));
    const c = push(card({ brand: '다온주방', kind: '입찰가', who: 'Claude', due: d(-6), ...fin(-5, '프라이팬 28cm 900원 → 780원'), applied_at: at(-5), s: '프라이팬 입찰가 내리기', t: '프라이팬 28cm 입찰가 내리기', w: '광고비를 줄여도 팔리는지 보려고 내렸어요.', back: '매출이 20% 넘게 줄면 원래 값으로', checks: [ck(3, '3일치 매출과 광고비', '매출이 20% 넘게 줄면 원래 값으로', seen(d(-1), '나빠짐', '하루 매출이 31만 원에서 19만 원이 됐어요', [31, 820], [19, 640], 3)), ck(7, '7일치 매출', '바꾸기 전보다 나아졌는지', { on: d(2) })] }));
    c.apply = { ...bid([['프라이팬 28cm', '900원', '780원', '광고비 줄이기']]), id: `b${c.id}`, print: `p-${c.id}`, status: 'applied', applied: 1 }; c.apply.rows[0].status = 'applied'; c.apply.rows[0].live = '780원';
    shop('나래침구').mods = [{ from: d(-4), mul: 0.82 }]; shop('다온주방').mods = [{ from: d(-5), mul: 0.8 }];
  } else if (name === 'pile') {
    morning();
    [['나래침구', '겨울 이불 모음전 만들기', '모음전 만들기', -3], ['가온식품', '설 선물세트 상세페이지 고치기', '상세페이지 고치기', -1], ['바른세제', '세제 후기 답글 달기', '후기 답글 달기', -2], ['자연비누', '비누 세트 사진 다시 찍기', '사진 다시 찍기', 0], ['도담유아', '유아 식기 품절 옵션 정리하기', '품절 옵션 정리', 1], ['누리캠핑', '난로 사용 영상 올리기', '사용 영상 올리기', 2]]
      .forEach(([b, t, s, n]) => push(card({ brand: b, source: n % 2 ? 'boss' : 'claude', kind: n % 2 ? '지시' : '제안', who: KIM, due: d(n), ...(n < 0 ? doing(n - 2) : ok(-1)), _left: n < 0 ? 99 : 2, s, t, w: n % 2 ? '대표님이 시키신 일' : '상세페이지에서 나가는 손님이 많아요.' })));
  } else if (name === 'many') {
    morning();
    MORE.forEach((n, i) => S.shop.push({ name: n, own: [KIM.name, LEE.name, ''][i % 3], goal: [0, 300, 500, 0][i % 4], base: [38, 9, 122, 4, 61, 17, 250, 2.5, 33, 76][i % 10], roas: [420, 680, 910, 310, 1250][i % 5], trend: [0.04, -0.12, 0.0, 0.3, -0.33, 0.09, -0.03][i % 7], spots: i % 4 === 3 ? null : { ...GEN, why: ['imp', 'cvr', 'ctr'][i % 3] } }));
    push(card({ brand: '한빛종합건강식품유통센터', who: KIM, due: d(-1), s: '상세페이지 맨 위 배너와 모음전 문구 바꾸기', t: '홍삼 선물세트 상세페이지 맨 위 배너와 모음전 문구를 설 선물에 맞게 바꾸기', w: '이름이 길어도 글이 잘리지 않는지 보려고 넣은 일이에요.' }));
    MORE.slice(0, 9).forEach((n, i) => push(card({ brand: n, kind: i % 2 ? '확인' : '제안', who: i % 2 ? KIM : LEE, due: d(1 + (i % 3)), s: ['품절 확인', '후기 확인', '가격 비교', '이름 바꾸기', '배너 넣기'][i % 5], t: `${['품절과 가격 확인하기', '앞쪽 후기 20개 확인하기', '지난주와 지금 가격 비교하기', "이름에 '겨울' 넣기", '상세페이지 맨 위에 배너 넣기'][i % 5]}`, w: '일주일 구매가 앞 주보다 줄었어요.', ...(i % 4 === 3 ? doing(-1) : {}) })));
  } else {
    morning(); inbox();
    if (name === 'stopped') {
      const c = push(card({ brand: '라온스포츠', kind: '확인', who: LEE, due: d(0), lose: 81, s: '모델명 광고 다시 켜기', t: '멈춘 러닝화 모델명 광고 다시 켜기', w: '하루 81만 원을 팔던 자리가 이틀째 한 번도 안 나갔어요.', change: '모델명 광고 그룹이 왜 꺼졌는지 보고 다시 켜기', back: '사흘 합친 ROAS가 1,000% 아래면 끄기', checks: [ck(3, '모델명 광고 매출', '사흘 합친 ROAS가 1,000% 아래면 끄기')], _done: '모델명 광고를 다시 켬, 11:05', _res: [{ verdict: '좋아짐', result: '다시 켠 뒤 잘 팔려요', before: { sales: 40000, roas: 300 }, after: { sales: 810000, roas: 1390 } }] }));
      S.cards = S.cards.filter((x) => x.title !== c.title || x === c); Object.assign(shop('라온스포츠'), { mods: [{ from: d(-2), sub: 81 }], flat: true, fix: c.id, spots: { ...SPOT.라온스포츠, w: [1, 0] } });   // 하루 81만 원을 팔던 자리가 이틀 전부터 멈춤
      S.off = [{ brand: '미르골프', at: at(0, 7) }];
      S.notes.라온스포츠 = note('러닝화 모델명 광고가 {n}일째 한 번도 안 나갔어요.', '모델명 광고가 멈춤', [['확인', '러닝화 모델명 광고가 멈췄어요', '{g0}', '노출이 하루 1,900번에서 0번이 됐어요. 멈추기 전에는 하루 81만 원을 팔았어요.', '일부러 껐는지는 몰라요.'], ['확인', '다른 광고가 빈자리를 못 메웠어요', '', '러닝화 모음 광고의 매출은 그대로예요.']], '멈춘 모델명 광고를 확인하고 다시 켜기', `${md(d(-2))}부터 모델명 광고 노출 0번`);
    }
    if (name === 'result') {
      const a = S.cards.find((c) => c.view.short === '묶음 상품 만들기'); Object.assign(a, fin(-8, '3개 묶음 등록, 광고에 넣음'), { due: d(-8), closed_at: at(0, 8) }); a.checks = [ck(7, '묶음 상품 매출', '한 주에 10건이 안 되면 내리기', seen(d(0), '좋아짐', '묶음이 한 주에 23건 팔렸어요', [54, 905], [66, 940], 7))];
      const b = S.cards.find((c) => c.view.short === '세트 입찰가 올리기'); b.checks[1] = ck(3, '3일치 매출과 광고비', 'ROAS 200%를 지키는지', seen(d(0), '좋아짐', '사흘 동안 하루 매출이 3만 원 늘었어요', [6, 215], [9, 236], 3)); b.status_at = at(-3); b.applied_at = at(-3); b.checks[0].on = d(-2); b.checks[2].on = d(4);
      S.cards = S.cards.filter((c) => !['가온식품', '마루가구'].includes(c.brand) || c.approval === '승인');
      /* 좋아진 결과를 매출에도(나빠진 날과 같은 방식): 묶음 상품은 7일 동안 하루 12만 원, 양말 세트는 사흘 동안 하루 3만 원, 러닝화 이름은 사흘 동안 하루 21만 원 더.
         그래서 좋아진 세 곳은 광고주 머리의 7일 금액도 늘어난 것으로 나온다(초록 줄기와 숫자가 같은 말을 한다). 한 주 합계는 다른 곳이 줄어 그대로 준다 */
      Object.assign(shop('바른세제'), { trend: 0, mods: [{ from: d(-7), sub: -12 }] }); Object.assign(shop('새벽양말'), { trend: 0, mods: [{ from: d(-3), sub: -3 }] }); shop('라온스포츠').mods = [{ from: d(-3), sub: -21 }];
    }
    if (name === 'newbrand') {
      S.brands.push({ memo: null, brand: '해맑은치과용품', state: '이관', made_at: at(0, 8), made_by: 'boss', seen_on: null, owner_id: null, starts_on: d(1) });
      [['자료', '광고 자료 연결하기', '성과를 보려면 먼저 자료가 들어와야 해요', 0, 0], ['자료', '이관 전 설정 남기기', '바꾸기 전 상태가 있어야 되돌릴 수 있어요', 1, 0], ['점검', '품절, 가격, 후기 확인하기', '광고를 올리기 전에 상품이 팔릴 준비가 됐는지 봐야 해요', 2, 0], ['조사', '첫 매출 기획 올리기', '이관 첫 주에 무엇부터 할지 정해요', 3, 1]]
        .forEach(([k, t, w, n, mine]) => push(card({ brand: '해맑은치과용품', source: 'move', kind: k, strategy: '이관 첫 점검', who: mine ? 'Claude' : null, due: d(1 + n), ...ok(0), s: t, t, w, _left: 2 })));
    }
    if (name === 'nodata') { S.late = 1; shop('솔빛조명').cut = 3; shop('토리간식').cut = 2; Object.assign(S.sheet, { late: true, seen: at(0, 8) }); }
    if (name === 'sheet') {
      /* 값을 바꾸라고 시키신 일과, Claude가 지금 값을 확인해 올린 승인 카드(한 줄기로 보여야 한다) */
      const kid = S.cards.find((c) => c.view.short === '극세사 입찰가 내리기'), ask = push(said('나래침구', '극세사 이불 입찰가 700원에서 650원으로 내리기', { ad: true, due: d(1), x: doing(0) }));
      Object.assign(kid, { parent: ask.id, why: '시키신 대로 지금 값을 확인했어요.', view: { short: '극세사 입찰가 내리기', easy: { t: '극세사 이불 입찰가 내리기', w: '시키신 대로 지금 값을 확인했어요. 소재 2개를 함께 내려요.' } } });
      push(said('전체', '설 연휴 배송 마감 문구가 상세페이지에 들어갔는지 확인하기\n1월 20일 주문까지 설 전에 도착해요', { who: KIM, due: d(3) }),
        said('다온주방', '프라이팬 상세페이지 맨 위에 설 선물 배너 넣기\n설 선물로 찾는 사람이 늘고 있어요', { who: LEE, due: d(1) }),
        said('가온식품', '선물세트 광고 하루 예산 30만 원에서 40만 원으로 올리기', { ad: true, due: d(1) }),
        said('아람펫', '간식 3종 묶음 상품 만들기\n주문 넷 중 하나가 간식을 2개 넘게 샀어요', { by: 'staff', from: LEE, who: LEE, due: d(4) }));
      S.sheet.check = [{ row: 'r90', brand: '해솔가구', text: '썸네일 바꾸기', note: '혹시 해솔침대, 마루가구인가요? 새 광고주면 이름 뒤에 (신규)를 붙여 주세요.', at: at(0, 8) }];
      /* 시험판 막대의 "시트에 한 줄 적기"를 누를 때마다 차례로 들어오는 줄 */
      const put = (x, { id: old, ...c }) => { const n = x.fresh({ ...c, made_at: x.S.now.toISOString() }); x.S.cards.push(n); x.S.sheet.seen = x.S.now.toISOString(); return n; };   // 번호는 가짜 서버가 새로 매긴다
      S.lines = [
        (x) => put(x, said('라온스포츠', '겨울 러닝화 모음전 배너 만들기\n모음전으로 들어온 손님이 두 켤레씩 사요', { who: LEE, due: d(1) })),
        (x) => { const a = put(x, said('새벽양말', '수면양말 3켤레 세트 입찰가 540원에서 600원으로 올리기', { ad: true, due: d(1) }));
          x.later(6000, () => { const k = put(x, card({ brand: '새벽양말', kind: '입찰가', who: 'Claude', due: d(1), s: '수면양말 입찰가 올리기', t: '수면양말 3켤레 세트 입찰가 올리기', w: '시키신 대로 지금 값을 확인했어요.', change: '소재 1개의 입찰가', back: '사흘 합친 ROAS가 200% 아래면 원래 값으로', checks: [ck(1, '세트 매출과 광고비', '매출이 안 늘면 원래 값으로'), ck(3, '3일치 매출과 광고비', 'ROAS 200%를 지키는지')] }));
            Object.assign(k, { parent: a.id, apply: { ...bid([['수면양말 3켤레 세트', '540원', '600원', '시키신 값']]), id: `b${k.id}`, print: `p-${k.id}`, live_at: x.S.now.toISOString() } }); a.status = '진행중'; }); },
        (x) => { x.S.sheet.check.push({ row: 'r91', brand: '온새미로', text: '상세페이지 점검하기', note: '새 광고주면 이름 뒤에 (신규)를 붙여 주세요.', at: x.S.now.toISOString() }); x.S.sheet.seen = x.S.now.toISOString(); },
        (x) => put(x, said('전체', '1월 1일 휴무 안내 문구 넣기', { who: KIM, due: d(2) })),
      ];
    }
    if (name === 'staff_ask') {
      S.cards = S.cards.filter((c) => !['후기 이벤트 열기', '세트 가격 비교', '대용량 품절 확인', "이름에 '겨울' 넣기", '극세사 입찰가 내리기'].includes(c.view.short));
      push(said('가온식품', '선물세트 상세페이지에 배송 마감일 넣기\n설 전에 받을 수 있는지 묻는 문의가 하루 10건이에요', { by: 'staff', from: KIM, who: KIM, sheet: false, due: d(1) }),
        said('나래침구', '극세사 이불 후기 이벤트 열기\n후기가 8개뿐이라 사진 후기에 적립금을 주면 좋겠어요', { by: 'staff', from: KIM, who: KIM, due: d(3) }),
        said('다온주방', '프라이팬과 뒤집개 묶음 할인을 광고주에게 제안하기\n둘을 같이 사는 주문이 열 건 중 세 건이에요', { by: 'staff', from: LEE, who: LEE, due: d(4) }),
        said('라온스포츠', '러닝화 사이즈표를 상세페이지 맨 위로 올리기\n사이즈를 묻는 문의가 하루 6건이에요', { by: 'staff', from: LEE, who: LEE, sheet: false, due: d(2) }),
        said('바른세제', '대용량 세제에 정기배송 안내 넣기', { by: 'staff', from: KIM, who: KIM, due: d(5) }),
        said('아람펫', '간식 모음전에서 닭가슴살 간식을 첫 줄로 올리기\n가장 잘 팔리는데 셋째 줄에 있어요', { by: 'staff', from: LEE, who: LEE, sheet: false, due: d(2) }));
    }
  }
  return S;
}
/* 진짜 자료(파일 두 개)로 보기. 넣은 자료는 이 브라우저 안에만 있다 */
export function fromFiles(flow, wall) {
  return { now: new Date(flow.at), base: iso(new Date(flow.at)), people: flow.people || [], brands: flow.brands || [], strategies: flow.strategies || [], cards: flow.cards.map((c) => ({ log: [], checks: [], ...c })), shop: [], none: [], off: [], inbox: [], late: 0, wallRaw: wall, sheet: flow.sheet || null };
}
