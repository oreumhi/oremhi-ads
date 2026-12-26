// ============================================
// 관제 화면: Claude의 글이 아직 없는 날, 숫자만으로 이유와 할 일을 만든다.
//   "왜 그런지"를 아는 척하지 않는다. 어디서 얼마가 움직였는지와, 무엇을 봐야 아는지까지만 말한다.
// ============================================
const man = (n) => Math.round(Math.abs(n) / 1e4).toLocaleString('ko-KR');
const amt = (n) => `${n < 0 ? '−' : '+'}${man(n)}만 원`;
const cnt = (n) => (n >= 1e5 ? `${Math.round(n / 1e4).toLocaleString('ko-KR')}만` : Math.round(n).toLocaleString('ko-KR'));
const pct = (a, b) => Math.round((b / a - 1) * 100);

const KIND = {
  GFA: { n: 'GFA', ga: 'GFA가', reul: 'GFA를' },
  쇼핑: { n: '쇼핑광고', ga: '쇼핑광고가', reul: '쇼핑광고를' },
  파워링크: { n: '파워링크', ga: '파워링크가', reul: '파워링크를' },
  브랜드검색: { n: '브랜드검색', ga: '브랜드검색이', reul: '브랜드검색을' },
};
const kindOf = (t) => KIND[t] || { n: t, ga: `${t} 광고가`, reul: `${t} 광고를` };

// 광고 자리 하나의 매출 변화를 노출, 클릭률, 산 비율, 한 건 금액으로 나눈다
function parts(x) {
  if (!(x.i0 && x.i1 && x.c0 && x.c1 && x.v0 && x.v1 && x.r0 && x.r1)) return null;
  const m = x.r0 === x.r1 ? x.r0 : (x.r1 - x.r0) / Math.log(x.r1 / x.r0);
  return {
    imp: m * Math.log(x.i1 / x.i0),
    ctr: m * Math.log(x.c1 / x.i1 / (x.c0 / x.i0)),
    cvr: m * Math.log(x.v1 / x.c1 / (x.v0 / x.c0)),
    aov: m * Math.log(x.r1 / x.v1 / (x.r0 / x.v0)),
  };
}

const TITLE = {
  imp: (k, up, t) => (t === '브랜드검색' ? `이름으로 찾는 사람이 ${up ? '늘었어요' : '줄었어요'}` : `${k.ga} ${up ? '더' : '덜'} 나갔어요`),
  ctr: (k, up) => `${k.reul} 보고 ${up ? '더' : '덜'} 눌러요`,
  cvr: (k, up) => `${k.reul} 누르고 ${up ? '더' : '덜'} 사요`,
  aov: (k, up) => `${k.n}에서 한 번에 ${up ? '더' : '덜'} 사요`,
};
const SAY = {
  imp: (k, up, t) => (t === '브랜드검색' ? `이름으로 찾는 사람이 ${up ? '늘어' : '줄어'}` : `${k.ga} ${up ? '더' : '덜'} 나가서`),
  ctr: (k, up) => `${k.reul} ${up ? '더' : '덜'} 눌러서`,
  cvr: (k, up) => `${k.reul} 누르고 ${up ? '더' : '덜'} 사서`,
  aov: (k, up) => `${k.n}에서 한 번에 ${up ? '더' : '덜'} 사서`,
};
const BUT = {
  imp: '입찰가, 예산, 찾는 사람 중 무엇 때문인지는 아직 몰라요.',
  ctr: '순위 때문인지, 사진과 이름 때문인지는 아직 못 봤어요.',
  cvr: '품절, 가격, 후기를 봐야 이유를 알아요.',
  aov: '묶음 구성이나 할인이 바뀌었는지 봐야 알아요.',
};
const LOOK = {
  imp: (n) => `${n}: 입찰가, 예산, 품절부터 확인하기`,
  ctr: (n) => `${n}: 검색 순위, 대표 사진, 상품 이름 보기`,
  cvr: (n) => `${n}: 품절, 가격, 최근 후기 보기`,
  aov: (n) => `${n}: 묶음 구성과 할인이 바뀌었는지 보기`,
  on: (n) => `${n}: 원래 광고 자리를 가져갔는지 보기`,
};
const HOW = {
  on: '같은 상품의 다른 광고가 앞에 서면, 잘 팔던 광고가 밀려요.',
  imp: '덜 나간 이유가 품절이면 입찰가를 올려도 소용없어요. 그래서 먼저 봐요.',
  ctr: '보이는데 안 눌리면 입찰가가 아니라 순위와 사진 문제일 수 있어요.',
  cvr: '누르고도 안 사면 광고보다 상품 페이지를 먼저 봐야 해요.',
  aov: '사는 사람은 그대로인데 금액이 줄면 묶음이나 할인 문제일 수 있어요.',
};

function evidence(f, x) {
  if (f === 'imp') return `가장 큰 곳은 ${x.n}. 노출 ${cnt(x.i0)} → ${cnt(x.i1)}번, ${pct(x.i0, x.i1) > 0 ? '+' : '−'}${Math.abs(pct(x.i0, x.i1))}%예요.`;
  if (f === 'ctr') return `가장 큰 곳은 ${x.n}. 100번 보면 ${((x.c0 / x.i0) * 100).toFixed(2)} → ${((x.c1 / x.i1) * 100).toFixed(2)}번 눌러요.`;
  if (f === 'cvr') return `가장 큰 곳은 ${x.n}. 100번 누르면 ${((x.v0 / x.c0) * 100).toFixed(1)} → ${((x.v1 / x.c1) * 100).toFixed(1)}건 사요.`;
  return `가장 큰 곳은 ${x.n}. 한 건에 ${(x.r0 / x.v0 / 1e4).toFixed(1)}만 → ${(x.r1 / x.v1 / 1e4).toFixed(1)}만 원이에요.`;
}
function picture(f, x) {
  if (f === 'imp' && x.d) return { d: 1, v: x.d.map((y) => y[0]), h: [7, 8, 9, 10, 11, 12, 13], hc: x.i1 < x.i0 ? 'red' : 'grn', u: `${x.n} 하루 노출, 번` };
  const l = ['앞 7일', '최근 7일'];
  if (f === 'imp') return { l, v: [x.i0, x.i1], h: [1], hc: x.i1 < x.i0 ? 'red' : 'grn', u: `${x.n} 노출, 번` };
  if (f === 'ctr') return { l, v: [+((x.c0 / x.i0) * 100).toFixed(2), +((x.c1 / x.i1) * 100).toFixed(2)], h: [1], hc: x.c1 / x.i1 < x.c0 / x.i0 ? 'red' : 'grn', u: `${x.n}, 100번 보고 누른 횟수` };
  if (f === 'cvr') return { l, v: [+((x.v0 / x.c0) * 100).toFixed(1), +((x.v1 / x.c1) * 100).toFixed(1)], h: [1], hc: x.v1 / x.c1 < x.v0 / x.c0 ? 'red' : 'grn', u: `${x.n}, 100번 눌러 산 횟수` };
  return { l, v: [+(x.r0 / x.v0 / 1e4).toFixed(1), +(x.r1 / x.v1 / 1e4).toFixed(1)], h: [1], hc: x.r1 / x.v1 < x.r0 / x.v0 ? 'red' : 'grn', u: `${x.n}, 한 건 금액, 만 원` };
}
// 서버가 나눠 주지 않은 자료면 여기서 나눈다
function split(G) {
  const f = {};
  G.forEach((x) => {
    const o = (f[x.t] = f[x.t] || {}), p = parts(x), add = (k, v) => { o[k] = (o[k] || 0) + v; };
    if (x.s === 'off' || x.s === 'on') add(x.s, x.r1 - x.r0);
    else if (p) ['imp', 'ctr', 'cvr', 'aov'].forEach((k) => add(k, p[k]));
  });
  return f;
}
const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);

/**
 * @param b 브랜드 하나 (scenes.js가 만든 모양: d 매출 변화, G 광고 자리, f 나눈 금액, LY 작년, cut 자료 끊긴 날 수)
 * @param cutFrom 자료가 끊긴 첫날 글자
 */
export function autoNote(b, cutFrom) {
  const R = [];
  const G = b.G || [];
  if (b.cut) R.push({ a: 1e12, f: 'cut', x: ['확인', `${cutFrom}부터 자료가 안 들어와요`, '', '광고가 나가는지도 화면에서는 알 수 없어요.', '광고가 멈춘 것인지, 수집만 멈춘 것인지는 네이버에서 봐야 알아요.', null] });
  Object.entries(b.f || split(G)).forEach(([t, o]) => {
    const k = kindOf(t), up = (v) => v > 0;
    ['imp', 'ctr', 'cvr', 'aov'].forEach((f) => {
      const v = o[f];
      if (!v) return;
      const g = G.filter((x) => x.t === t).map((x) => [parts(x), x]).filter((x) => x[0]).sort((x, y) => (y[0][f] - x[0][f]) * Math.sign(v))[0];
      if (!g || Math.sign(g[0][f]) !== Math.sign(v)) return;
      const few = g[1].v0 + g[1].v1 < 20;
      R.push({ a: v, f, g: g[1], say: SAY[f](k, up(v), t), x: ['확인', TITLE[f](k, up(v), t), amt(v), evidence(f, g[1]), few ? '건수가 적어 우연일 수 있어요.' : BUT[f], picture(f, g[1])] });
    });
    if (o.off) {
      const g = G.filter((x) => x.t === t && x.s === 'off').sort((x, y) => y.r0 - x.r0);
      if (g[0]) R.push({ a: o.off, f: 'off', g: g[0], say: `${k.n} ${g.length > 1 ? `${g.length}곳이` : '한 곳이'} 꺼져서`, x: ['확인', `${short(g[0].n, 10)}${g.length > 1 ? ` 등 ${g.length}곳이` : ' 광고가'} 거의 멈췄어요`, amt(o.off), `앞 7일에는 ${man(g[0].r0)}만 원을 팔았어요. ROAS는 ${g[0].k0 ? Math.round((g[0].r0 / g[0].k0) * 100) : 0}%였어요.`, '일부러 껐는지는 담당자에게 물어야 알아요.', g[0].d ? { d: 1, v: g[0].d.map((y) => y[0]), h: [7, 8, 9, 10, 11, 12, 13], u: `${g[0].n} 하루 노출, 번` } : null] });
    }
    if (o.on) {
      const g = G.filter((x) => x.t === t && x.s === 'on').sort((x, y) => y.r1 - x.r1);
      const y = g[0];
      if (y) {
        const won = y.r1 >= y.r0, roas = y.k1 ? Math.round((y.r1 / y.k1) * 100) : 0;
        R.push({
          a: o.on, f: 'on', g: y, say: won ? `${short(y.n, 12)} 광고를 새로 켜서` : `${short(y.n, 12)} 쪽으로 광고가 옮겨 가서`,
          x: ['확인', won ? `새로 켠 ${short(y.n, 14)}` : `${short(y.n, 11)}, 갑자기 많이 나가요`, amt(o.on),
            won ? `최근 7일에 ${man(y.r1)}만 원을 팔았어요. ROAS는 ${roas}%예요.` : `노출은 ${cnt(y.i0)} → ${cnt(y.i1)}번인데 매출은 ${man(y.r0)}만 → ${man(y.r1)}만 원이에요.`,
            won ? null : '벌크나 다른 자리가 원래 광고 자리를 가져간 것인지 봐야 해요.',
            y.d ? { d: 1, v: y.d.map((z) => z[0]), h: [7, 8, 9, 10, 11, 12, 13], hc: won ? 'grn' : 'red', u: `${y.n} 하루 노출, 번` } : null],
        });
      }
    }
  });
  // 하루에 몰린 주문
  const w = b.day.slice(0, 7), n = b.day.slice(7);
  [w, n].forEach((q, i) => {
    const s = q.reduce((y, x) => y + (x ? x.r : 0), 0), m = q.reduce((y, x, j) => (x && x.r > (q[y] ? q[y].r : -1) ? j : y), 0), top = q[m];
    if (!top || s < 5e5 || top.r < s * 0.4) return;
    R.push({ a: (i ? 1 : -1) * (top.r - (s - top.r) / 6), f: 'day', x: ['확인', `${i ? '이번' : '앞'} 주 하루에 주문이 몰렸어요`, `${man(top.r)}만 원`, `하루에 한 주 매출의 ${Math.round((top.r / s) * 100)}%가 나왔어요. 그날을 빼면 변화가 작아져요.`, null, { d: 1, v: b.day.map((x) => (x ? Math.round(x.r / 1e4) : 0)), h: [i * 7 + m], hc: i ? 'grn' : 'red', u: '하루 매출, 만 원' }] });
  });
  const sg = Math.sign(b.d) || 1, big = Math.max(5e4, Math.abs(b.d) * 0.06);
  const S = R.filter((r) => r.f === 'cut' || Math.abs(r.a) >= big).sort((x, y) => Math.abs(y.a) * (Math.sign(y.a) === sg ? 1 : 0.55) - Math.abs(x.a) * (Math.sign(x.a) === sg ? 1 : 0.55)).slice(0, b.st === 'red' ? 5 : 4);
  const l = b.LY;
  if (l && l[1] && l[2]) {
    const p = pct(l[1], l[2]);
    if (Math.abs(p) >= 10) S.push({ a: 0, f: 'ly', x: Math.sign(p) === sg ? ['추정', `작년 이맘때도 ${p < 0 ? '줄었어요' : '늘었어요'}`, '', `작년 같은 주에도 앞 주보다 ${Math.abs(p)}% ${p < 0 ? '줄었어요' : '늘었어요'}. 철에 따른 변화일 수 있어요.`, '올해도 같은 이유인지는 추정이에요.', null] : ['아님', `작년에는 ${p < 0 ? '줄던' : '늘던'} 때예요`, '', `작년 같은 주에는 앞 주보다 ${Math.abs(p)}% ${p < 0 ? '줄었어요' : '늘었어요'}. 철 때문만은 아니에요.`, null, null] });
  }
  const calm = Math.abs(b.d) < 1e5;
  if (S.length < 2) S.push({ a: 0, f: 'flat', x: [calm ? '확인' : '모름', calm ? '크게 달라진 곳이 없어요' : '여러 곳이 조금씩 움직였어요', '', calm ? '광고 자리마다 봐도 10만 원 넘게 움직인 곳이 없어요.' : '한 곳에서 크게 움직이지 않아 숫자만으로는 이유를 고르기 어려워요.', null, { d: 1, v: b.day.map((x) => (x ? Math.round(x.r / 1e4) : 0)), h: [], u: '하루 매출, 만 원' }] });
  if (S.length < 2) S.push({ a: 0, f: 'why', x: ['모름', '바깥의 이유', '', '경쟁사 할인, 날씨, 검색 순위는 이 자료에 없어요.', null, null] });

  const t = S.find((r) => r.say && Math.sign(r.a) === sg) || S.find((r) => r.say);
  const say = b.cut ? `${cutFrom}부터 자료가 안 들어와요.` : t && Math.abs(b.d) >= 5e4 ? `${t.say} ${man(t.a)}만 원이 ${t.a < 0 ? '빠졌어요' : '늘었어요'}.` : Math.abs(b.d) >= 1e5 ? `앞 주보다 ${man(b.d)}만 원 ${b.d < 0 ? '줄었어요' : '늘었어요'}.` : '앞 주와 거의 같아요.';
  const goal = b.goal || b.roas0 || 0;
  let d, how;
  if (b.cut) { d = '네이버 광고계정 권한과 수집이 왜 끊겼는지 보기'; how = '자료가 없으면 다른 판단을 할 수 없어서 가장 먼저 봐요.'; }
  else if (t && t.f === 'off') { const r = t.g.k0 ? (t.g.r0 / t.g.k0) * 100 : 0; d = `${t.g.n}: 일부러 껐는지 담당자에게 확인하기`; how = `꺼지기 전 ROAS가 ${Math.round(r)}%라 ${goal && r >= goal ? '다시 켤 만해요' : '다시 켤 이유는 약해요'}.`; }
  else if (t && b.d < 0 && LOOK[t.f]) { d = LOOK[t.f](t.g.n); how = HOW[t.f]; }
  else { const g = [...G].filter((x) => x.k1 > 0 && x.v1 >= 5).sort((x, y) => y.r1 - y.r0 - (x.r1 - x.r0))[0]; d = g ? `${g.n}: 더 늘릴 수 있는지 재고와 예산 보기` : '자료가 더 쌓일 때까지 그대로 두기'; how = g ? '가장 많이 는 곳이에요. 재고가 모자라면 늘려도 소용없어요.' : '구매가 적어 지금 바꾸면 우연에 끌려가요.'; }
  return {
    auto: true, say, short: b.cut ? `${cutFrom}부터 자료 끊김` : `매출 ${man(b.d)}만 원 ${b.d < 0 ? '감소' : '증가'}`,
    sn: '숫자로 나눈 계산값이에요. 서로 겹치는 부분이 있을 수 있어요', sus: S.map((r) => r.x),
    act: { d, why: say, how, much: '아직 금액은 정하지 않았어요. 이유를 확인한 다음이에요.', exp: '이유를 확인해야 계산할 수 있어요', next: 'Claude가 자료를 읽고 나면 여기에 권하는 일과 금액이 나와요.', back: '값을 바꾸지 않으니 되돌릴 것도 없어요.' },
  };
}
