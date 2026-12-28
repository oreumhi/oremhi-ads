// ============================================
// 관제 화면 안의 업무 진행도: 목표 → 전략 → 할 일 → 효과 확인
//   flow = { now, brands:{이름:{goal}}, strats:[{id,brand,name,why}], cards:[…], found:{…}, one:{…}, ex }
//   card = { id, brand, s, t, k:'제안|확인|요청', stage:'ask|work|watch|end', hold, who, due, days, out, chk:[{n:'day|week|month',t,d,ok}] }
//   한 일은 한 자리에만 있다. stage = 어디까지 왔나, hold = 지금 누구 차례인가
//   mine: 직원이 보는 화면(담당 브랜드의 일만 온다). 정하는 사람은 대표님이므로 "정하시면" 대신 "대표님이 정하시면"이라고 쓴다
// ============================================
const WK = '일월화수목금토';
export const ST = { ask: ['승인 대기', 'amb'], work: ['작업 중', 'ink'], watch: ['관찰 중', 'blu'], end: ['효과 확인', 'grn'] };
const ORD = ['ask', 'work', 'watch', 'end'];
export const OUT = { 키우기: 'grn', 유지: 'gry', 되돌리기: 'red', '다음 제안': 'gry' };
const PAGE = 1536, TALL = 500;

export function flowScenes(F, { head, brand, man, sg, cls, mine }) {
  if (!F || !F.cards || !F.cards.length) return [];
  const T0 = new Date(F.now.slice(0, 10) + 'T00:00:00'), dt = (s) => new Date(s + 'T00:00:00'), gap = (s) => Math.round((dt(s) - T0) / 864e5);
  const md = (s) => { const d = dt(s); return `${d.getMonth() + 1}/${d.getDate()}`; }, mdw = (s) => `${md(s)}(${WK[dt(s).getDay()]})`;
  const C = F.cards, live = C.filter((c) => c.stage !== 'end'), at = (s, a = C) => a.filter((c) => c.stage === s);
  const late = (c) => c.stage !== 'end' && c.stage !== 'watch' && c.due && gap(c.due) < 0;
  const next = (c) => (c.chk || []).filter((x) => x.d && !x.ok).sort((a, b) => a.d.localeCompare(b.d))[0];
  const col = (c) => (c.stage === 'end' ? OUT[c.out] || 'grn' : late(c) ? 'red' : ST[c.stage][1]);
  const tag = F.ex ? `<div class="fex"><b>예시 화면</b><small>${md(F.now.slice(0, 10))}쯤의 모습. 상태는 만든 것이에요</small></div>` : '';
  const say = (c) => (c.stage === 'end' ? c.out : c.stage === 'watch' ? '관찰 중' : late(c) ? `${-gap(c.due)}일 밀림` : c.stage === 'ask' ? '승인 대기' : '작업 중');
  /* 마감일과 다음 확인일. 끝난 일은 비움 */
  const days = (c) => { if (c.stage === 'end') return ''; const x = next(c); return `<span class="td2">${c.stage !== 'watch' && c.due ? `<i class="${late(c) ? 'red' : ''}">마감 <b>${md(c.due)}</b></i>` : ''}${x ? `<i>확인 <b>${md(x.d)}</b></i>` : c.k === '제안' ? '<i>확인 날 없음</i>' : ''}</span>`; };
  const who = (c) => (c.stage === 'end' ? '끝' : c.stage === 'watch' ? `${c.hold}가 봄` : c.hold === c.who ? c.who : `${c.hold} 차례`);
  const pill = (x, y, w, h, c, body, a = '') => `<div class="fp ${c}" ${a} style="left:${x / 10}rem;top:${y / 10}rem;width:${w / 10}rem;height:${h / 10}rem">${body}</div>`;
  const svg = (d) => `<svg class="fl" viewBox="0 0 ${PAGE} ${TALL}" aria-hidden="true">${d}</svg>`;
  const ln = (p, c = 'dim', o = '') => `<path d="${p}" fill="none" stroke="var(--${c})" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
  const arr = (x, y, c = 'dim', r = 0) => `<path d="M${x - 8} ${y - 13}L${x} ${y}L${x + 8} ${y - 13}" fill="none" stroke="var(--${c})" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}/>`;
  const dot = (c) => `<i class="fd1 ${col(c)}"></i>`;
  const trk = (c) => { const n = ORD.indexOf(c.stage); return `<div class="ft">${ORD.map((s, i) => `<i class="${i < n ? 'past' : i === n ? 'on ' + col(c) : ''}"></i>`).join('')}</div>`; };
  const hl = (t) => t.replace(/\{(.+?)\}/g, '<span class="grn">$1</span>'), eok = (v) => { const n = +String(v).replace(/,/g, ''); return n >= 1e4 ? `${Math.floor(n / 1e4)}억 ${(n % 1e4).toLocaleString('ko-KR')}만 원` : `${v}만 원`; };
  const canvas = (d, m) => `<div class="fc">${d}</div>${m ? `<div class="fm">${m}</div>` : ''}`;
  const O = [], add = (k, h) => O.push({ id: '진행도', k, h });

  /* ── 1. 전체 순서도 ── */
  const X = { find: 118, ask: 410, work: 702, watch: 994, end: 1262 }, Y = 178;
  const sAll = () => {
    const n = Object.fromEntries(ORD.map((s) => [s, at(s).length])), top = ORD.slice(0, 3).reduce((a, s) => (n[s] > n[a] ? s : a), 'ask'), req = C.filter((c) => c.k === '요청');
    const S = F.ex ? null : brand('*'), jam = n[top] / Math.max(1, live.length) >= 0.5;
    const line = jam ? `${live.length}건 ${n[top] === live.length ? '모두' : `중 ${n[top]}건이`} <span class="${ST[top][1]}">${ST[top][0]}</span>에 있어요.` : `효과까지 확인한 일이 <span class="grn">${n.end}건</span>이에요.`;
    const rows = (s) => { const o = {}; at(s).forEach((c) => { (o[c.brand] = o[c.brand] || []).push(c); }); const e = Object.entries(o).sort((a, b) => b[1].length - a[1].length); return e.slice(0, 5).map(([b, a]) => `<div><b>${b}</b><span>${a.map(dot).join('')}</span></div>`).join('') + (e.length > 5 ? `<div class="mo">외 ${e.slice(5).reduce((q, x) => q + x[1].length, 0)}건</div>` : ''); };
    const node = (x, v, name, sub, c, on) => pill(x - 62, Y - 62, 124, 124, `fo ${c} ${on ? 'jam' : ''} ${v ? '' : 'zero'}`, `<b class="n">${v}</b>`) + `<div class="fn" style="left:${(x - 130) / 10}rem;top:${(Y + 74) / 10}rem;width:26rem"><b>${name}</b><small>${sub}</small></div>`;
    const list = (x, s) => `<div class="fr" style="left:${(x - 128) / 10}rem;top:${(Y + 150) / 10}rem;width:25.6rem">${rows(s)}</div>`;
    const f = F.found || {}, exits = ['키우기', '유지', '되돌리기'].map((k) => [k, at('end').filter((c) => c.out === k).length]), nx = at('end').filter((c) => c.out === '다음 제안').length;
    const goalTxt = `<b>매출 키우기</b>${S ? `<span>최근 7일 <b class="n">${eok(S.now)}</b> <em class="n ${S.c}">${S.d}만</em></span>` : ''}`;
    const d = svg(
      ln(`M470 38H${X.find}V${Y - 80}`) + arr(X.find, Y - 70)
      + ln(`M1066 38H${X.work}`, 'bg') + ln(`M1066 38H1130M1130 38V98H${X.work}V${Y - 80}`, req.length ? 'grn' : 'dim', 'stroke-dasharray="12 11"') + arr(X.work, Y - 70, req.length ? 'grn' : 'dim')
      + [['find', 'ask'], ['ask', 'work'], ['work', 'watch'], ['watch', 'end']].map(([a, b]) => ln(`M${X[a] + 74} ${Y}H${X[b] - 84}`) + arr(X[b] - 72, Y, 'dim', -90)).join('')
      + exits.map((e, i) => ln(`M${X.end + 66} ${Y}C${X.end + 92} ${Y} ${X.end + 78} ${Y - 74 + i * 74} ${X.end + 100} ${Y - 74 + i * 74}`)).join('')
      + ln(`M${X.end} ${Y + 142}V484H${X.find}V${Y + 156}`, 'dim', 'stroke-dasharray="12 11"') + arr(X.find, Y + 146, 'dim', 180))
      + pill(470, 2, 596, 72, 'goal', goalTxt)
      + `<div class="fq" style="left:115rem;top:3rem">광고주 요청 <b class="n">${req.length}</b>건<br>찾기를 거치지 않고 바로</div>`
      + node(X.find, f.n || 0, '찾은 일', f.sub || '1~2시간마다', 'gry', 0) + node(X.ask, n.ask, '승인 대기', at('ask').filter(late).length ? `대표님, <span class="red">${at('ask').filter(late).length}건은 날짜 지남</span>` : '대표님', 'amb', jam && top === 'ask') + node(X.work, n.work, '작업 중', '직원, 광고주, Claude', 'ink', jam && top === 'work') + node(X.watch, n.watch, '관찰 중', '매일, 3~7일, 한 달', 'blu', jam && top === 'watch') + node(X.end, n.end, '효과 확인', '여기까지 와야 끝', 'grn', 0)
      + exits.map(([k, v], i) => pill(X.end + 104, Y - 74 + i * 74 - 28, 166, 56, `ex ${OUT[k]} ${v ? '' : 'zero'}`, `<span>${k}</span><b class="n">${v}</b>`)).join('')
      + list(X.ask, 'ask') + list(X.work, 'work') + list(X.watch, 'watch')
      + `<div class="fq mid" style="left:46rem;top:46.6rem"><span>배운 것은 다음 제안에 씀${nx ? ` <b class="n">${nx}</b>건` : ''}</span></div>`;
    const mob = `<div class="mg">${goalTxt}</div>` + [['찾은 일', f.n || 0, 'gry', f.sub || ''], ...ORD.map((s) => [ST[s][0], n[s], ST[s][1], ''])].map(([a, v, c, sub], i) => `<div class="ms"><b class="n ${c}">${v}</b><div><strong>${a}</strong>${i ? `<div class="fr">${rows(ORD[i - 1])}</div>` : `<small>${sub}</small>`}</div></div>`).join('');
    return head('진행', jam ? ST[top][1] === 'ink' ? 'gry' : ST[top][1] : 'grn', '업무 진행도', `끝나지 않은 일 ${live.length}건`, line, tag) + canvas(d, mob);
  };
  add('전체', sAll);

  /* ── 2. 목표에서 갈라지는 나무 ── */
  const tree = (title, goal, S, req, sayT) => {
    const cap = 11, all = S.flatMap((s) => s.c).length + req.length, sorted = S.map((s) => ({ ...s, c: s.c.slice(0, Math.max(1, Math.round(cap * s.c.length / Math.max(cap, all)))) }));
    const N = sorted.reduce((q, s) => q + s.c.length, 0) + req.length, W = Math.min(PAGE / N, 236), x0 = (PAGE - W * N) / 2; let i = 0, L = '', H = '', M = '';
    const card = (c, x, y, k) => pill(x - W / 2 + 7, y, W - 14, 196, `tk ${col(c)} ${c.stage}`, `<b class="tt">${c.t}</b>${days(c)}<span class="tb2">${trk(c)}<em class="${col(c)}">${say(c)}</em><small>${who(c)}</small></span>`, `data-b="${k}"`);
    sorted.forEach((s, k) => {
      const a = i, b = i + s.c.length - 1, cx = x0 + W * ((a + b) / 2 + 0.5), w = Math.min(Math.max(W * s.c.length - 26, 200), 420), done = s.c.filter((c) => c.stage === 'end').length;
      L += ln(`M768 78C768 112 ${cx} 82 ${cx} 128`) + ln(`M${cx} 212V232M${x0 + W * (a + 0.5)} 232H${x0 + W * (b + 0.5)}`);
      H += pill(cx - w / 2, 128, w, 84, 'sg', `<b>${s.name}</b><small>${s.c.length}건 중 ${done}건 효과 확인</small>`, `data-s="${k}"`);
      M += `<div class="mt1"><h3>${s.name}</h3><p>${s.why}</p>${s.c.map((c) => `<div class="mk1"><b>${c.t}</b><em class="${col(c)}">${say(c)}</em><small>${who(c)}</small>${days(c)}</div>`).join('')}</div>`;
      s.c.forEach((c, j) => { const x = x0 + W * (a + j + 0.5); L += ln(`M${x} 232V248`) + arr(x, 256); H += card(c, x, 260, k); });
      i += s.c.length;
    });
    req.forEach((c) => { const x = x0 + W * (i + 0.5); L += ln(`M1148 38H${x}V248`, 'grn', 'stroke-dasharray="12 11"') + arr(x, 256, 'grn'); H += `<div class="fq" style="left:${(x - 108) / 10}rem;top:13rem;width:9.8rem;text-align:right">광고주<br>요청</div>` + card(c, x, 260, 'r'); i++; });
    return head(title === '그 밖의 브랜드' ? '진행' : '전략', 'grn', title, `할 일 ${all}건`, sayT, tag)
      + canvas(svg(L) + pill(388, 0, 760, 78, 'goal', goal) + H + `<div class="fy">${sorted.map((s, k) => `<p data-s="${k}"><b>${s.name}</b>${s.why}</p>`).join('')}</div>`, `<div class="mg">${goal}</div>${M}${req.length ? `<div class="mt1"><h3>광고주 요청</h3>${req.map((c) => `<div class="mk1"><b>${c.t}</b><em class="${col(c)}">${say(c)}</em><small>${who(c)}</small>${days(c)}</div>`).join('')}</div>` : ''}`);
  };
  const cnt = (a) => { const o = ORD.map((s) => [s, at(s, a).length]).filter((x) => x[1]); return o.length === 1 ? `${a.length}건 모두 <span class="${ST[o[0][0]][1]}">${ST[o[0][0]][0]}</span>${o[0][0] === 'ask' ? '예요' : '이에요'}.` : o.map(([s, n]) => `<span class="${ST[s][1]}">${ST[s][0]} ${n}</span>`).join(', '); };
  const goalOf = (n) => { const b = F.ex ? null : brand(n), g = (F.brands || {})[n] || {}; return `<b>매출 키우기${g.goal ? `, ${g.goal}` : ''}</b>${b ? `<span>최근 7일 <b class="n">${b.now}만 원</b> <em class="n ${b.c}">${b.d}만</em></span>` : ''}`; };
  const names = [...new Set(C.map((c) => c.brand))].map((n) => [n, C.filter((c) => c.brand === n)]).sort((a, b) => b[1].length - a[1].length);
  const big = names.filter((x) => x[1].length >= 4), rest = names.filter((x) => x[1].length < 4);
  big.forEach(([n, a]) => { const S = (F.strats || []).filter((s) => s.brand === n).map((s) => ({ ...s, c: a.filter((c) => c.s === s.id && c.k !== '요청') })).filter((s) => s.c.length); add(n, () => tree(n, goalOf(n), S, a.filter((c) => c.k === '요청'), cnt(a))); });
  if (rest.length) add('그 밖', () => tree('그 밖의 브랜드', `<b>매출 키우기</b><span>브랜드 ${rest.length}곳</span>`, rest.map(([n, a]) => { const s = (F.strats || []).find((x) => x.brand === n) || {}; return { name: n, why: s.name ? `${s.name}. ${s.why}` : '광고주 요청으로 들어온 일이에요.', c: a }; }), [], cnt(rest.flatMap((x) => x[1]))));

  /* ── 3. 누구 차례인가 ── */
  const sWho = () => {
    const P = F.people.map((p) => { const now = live.filter((c) => c.hold === p.n), soon = live.filter((c) => c.hold !== p.n && c.who === p.n && c.stage === 'ask'), l = now.filter(late); return { ...p, now, soon, l, old: Math.max(0, ...now.map((c) => c.days || 0)) }; });
    const m = [...P].sort((a, b) => b.l.length * 100 + b.now.length - a.l.length * 100 - a.now.length)[0], ask = at('ask').length, go = P.filter((p) => p.soon.length).map((p) => `${p.n} ${p.soon.length}건`);
    const line = ask && ask === live.length ? `${mine ? '대표님이 정하시면' : '정하시면'} ${go.join(', ')}이 바로 움직여요.` : m.l.length ? `<span class="red">${m.n}</span>에게 밀린 일이 ${m.l.length}건 있어요.` : `가장 많이 쥔 쪽은 ${m.n}, ${m.now.length}건이에요.`;
    return head('차례', m.l.length ? 'red' : 'amb', '지금 누구 차례인가', `끝나지 않은 일 ${live.length}건`, line, tag)
      + `<div class="pw">${P.map((p, i) => `<div class="pp" data-s="${i}"><div class="pn"><b>${p.n}</b><small>${p.r}</small></div><div class="pc n ${p.l.length ? 'red' : p.now.length ? '' : 'gry'}">${p.now.length}</div><div class="pb">${p.now.map((c) => `<i class="${col(c)}"></i>`).join('')}${p.soon.map(() => '<i class="nx"></i>').join('')}</div><div class="pt">${p.l.length ? `<b class="red">밀린 일 ${p.l.length}건</b>` : p.now.length ? `<b>${p.now[0].stage === 'watch' ? '지켜보는 중' : '밀린 일 없음'}</b>` : '<b class="gry">지금은 없음</b>'}<small>${p.now.length && p.now[0].stage === 'watch' ? `다음 확인 ${mdw(p.now.map(next).filter(Boolean).map((x) => x.d).sort()[0])}` : p.now.length ? `가장 오래된 것 ${p.old ? p.old + '일째' : '오늘 들어옴'}` : p.soon.length ? `승인되면 ${p.soon.length}건` : '&nbsp;'}</small></div></div>`).join('')}</div>
      <div class="lgd" style="margin:1.2rem 0 0"><span><i style="background:var(--amb)"></i>승인 대기</span><span><i style="background:var(--ink)"></i>작업 중</span><span><i style="background:var(--blu)"></i>관찰 중</span><span><i style="background:var(--red)"></i>날짜가 지남</span><span><i class="nx"></i>앞 단계가 끝나면 올 일</span></div>`;
  };
  if (F.people) add('누구 차례', sWho);

  /* ── 4. 다시 볼 날 ── */
  const sDay = () => {
    const D = 16, day = Array.from({ length: D }, (_, i) => new Date(T0.getFullYear(), T0.getMonth(), T0.getDate() + i)), R = C.filter((c) => c.stage !== 'end' && next(c)).map((c) => ({ c, x: next(c), g: gap(next(c).d) })).filter((r) => r.g >= 0).sort((a, b) => a.g - b.g);
    const show = R.filter((r) => r.g < D).slice(0, 7), none = (k) => live.filter((c) => c.k === '제안' && !(c.chk || []).some((x) => x.n === k)).length, pro = live.filter((c) => c.k === '제안').length, t = R.filter((r) => r.g === 0).length, nd = none('day'), nm = none('month');
    const line = nm === pro && pro ? `한 달 뒤 다시 볼 날이 정해진 일은 <span class="red">0건</span>이에요.` : t ? `오늘 다시 볼 일이 <span class="blu">${t}건</span>이에요.` : `다음은 <span class="blu">${R[0] ? mdw(R[0].x.d) : '-'}</span>이에요.`;
    const cell = (r) => day.map((d, i) => { const e = (r.c.chk || []).filter((x) => x.d && gap(x.d) === i), daily = (r.c.chk || []).some((x) => x.n === 'day') && r.c.stage === 'watch'; return `<span class="${d.getDay() % 6 === 0 ? 'we' : ''}">${e.length ? `<i class="mk2 ${e[0].n}"></i>` : daily ? '<i class="mk2 day"></i>' : ''}</span>`; }).join('');
    return head('확인', nm === pro && pro ? 'red' : 'blu', '다시 볼 날', '날이 되면 화면과 할 일에 먼저 떠요', line, tag)
      + `<div class="dy"><div class="dr hd"><b></b><div class="dg">${day.map((d, i) => `<span class="${d.getDay() % 6 === 0 ? 'we' : ''} ${i ? '' : 'td'}">${i === 0 || d.getDate() === 1 ? `${d.getMonth() + 1}/${d.getDate()}` : d.getDate()}<small>${i ? WK[d.getDay()] : '오늘'}</small></span>`).join('')}</div><em>그날 볼 것</em></div>
      ${show.map((r, i) => `<div class="dr" data-s="${Math.floor(i / 2)}"><b>${r.c.t}<small>${r.c.brand}${r.c.stage === 'ask' ? ' · 승인되면' : ''}</small></b><div class="dg">${cell(r)}</div><em><strong>${mdw(r.x.d)}</strong> ${r.x.t}</em></div>`).join('')}</div>
      <div class="lgd" style="margin:1rem 0 0"><span><i class="mk2 day"></i>매일</span><span><i class="mk2 week"></i>3~7일</span><span><i class="mk2 month"></i>한 달</span>${R.some((r) => r.x.n === 'etc') ? '<span><i class="mk2 etc"></i>그 밖</span>' : ''}${R.length > show.length ? `<span>외 ${R.length - show.length}건</span>` : ''}<span style="margin-left:auto">${nd || nm ? `바꾸는 일 ${pro}건 중 매일 볼 숫자가 없는 일 <b class="${nd ? 'red' : ''}">${nd}건</b>, 한 달 뒤 볼 날이 없는 일 <b class="${nm ? 'red' : ''}">${nm}건</b>` : ''}</span></div>`;
  };
  add('다시 볼 날', sDay);

  /* ── 5. 찾은 일 ── */
  if (F.found && F.found.cols) add('찾은 일', () => {
    const f = F.found;
    return head('찾기', 'grn', '오늘 찾은 일', f.meta, hl(f.say), tag)
      + `<div class="rd1">${f.rounds.map((r) => `<div class="${r.on ? 'on' : ''}"><b class="n">${r.t}</b><small>${r.d}</small></div>`).join('')}</div>
      <div class="kc">${f.cols.map((c, i) => `<div class="kk" data-s="${i}"><h2>${ICON[c.i]}${c.k}<small>${c.d}</small></h2>${c.r.map((x) => `<div class="ki ${x.p ? 'pl2' : ''}"><div class="kh"><b>${x.b}</b><em>${x.p || x.w}</em></div><strong>${x.t}</strong><p>${x.y}</p></div>`).join('')}</div>`).join('')}</div>`;
  });

  /* ── 6. 한 건의 길 ── */
  if (F.one) add('한 건의 길', () => {
    const o = F.one;
    return head('한 건', 'amb', o.t, o.meta, hl(o.say), tag)
      + `<div class="wy">${o.w.map((x, i) => `<div class="wc ${x.s}" data-s="${i}"><div class="wd"><i></i></div><h3>${x.h}</h3><b class="wh">${x.w}</b><p>${x.p}</p>${x.g ? `<small>${x.g}</small>` : ''}</div>`).join('')}</div>
      <h2 class="wq">마지막은 셋 중 하나예요</h2><div class="we3">${o.e.map((x) => `<div class="${OUT[x[0]]}"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`;
  });
  return O;
}
const ICON = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9M15 6h6v6" fill="none" stroke="var(--grn)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ask: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="4" fill="none" stroke="var(--amb)" stroke-width="2.6"/><path d="M2.5 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M16 11l2 2 4-4.500" fill="none" stroke="var(--amb)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lab: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" fill="none" stroke="var(--blu)" stroke-width="2.8"/><path d="M15.500 15.500L21 21" stroke="var(--blu)" stroke-width="3" stroke-linecap="round"/></svg>',
};
