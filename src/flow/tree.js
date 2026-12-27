/* 승인하기 그림. 폭과 높이를 받아 크기를 정함.
   위치: 왼쪽과 위쪽이 급한 것, 아래쪽이 끝난 것. 크기: 급한 것이 큼. 번호: 급한 순서(제안) */
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = (s) => { if (!s) return ''; const [, m, d] = s.split('-').map(Number); return `${m}/${d}`; }, DAY = 864e5, fx = (n) => +n.toFixed(1);
const C = { line: '#6b7490', good: '#3dd9a0' };

/* 한 할 일의 상태. lv: 0 진형 님 차례(승인 대기, 담당 없음, 멈춤), 1 진행중, 2 지켜보는 중, 3 보류와 반려, 4 완료 */
export function at(c, now) {
  if (c.stage === 'stop') return { k: 'ask', lv: 0, b: '멈춤', s: '멈춤' };
  if (c.stage === 'noone') return { k: 'ask', lv: 0, b: '담당 없음', s: '담당 없음' };
  if (c.stage === 'end') return { k: c.out === '좋아짐' ? 'good' : c.out === '되돌림' || c.out === '나빠짐' ? 'no' : 'end', lv: 4, b: '완료', s: c.out };
  if (c.dec === '보류') return { k: 'hold', lv: 3, b: '보류', s: c.dect };
  if (c.dec === '반려') return { k: 'off', lv: 3, b: '반려', s: '' };
  if (c.stage === 'watch') { const n = c.chk.filter((x) => x.d).sort((a, b) => a.d.localeCompare(b.d))[0]; return { k: 'watch', lv: 2, b: '지켜보는 중', s: n ? md(n.d) : '매일' }; }
  if (c.stage === 'todo') return { k: 'todo', lv: 1.5, b: '다음 차례', s: '' };
  if (c.stage === 'check') return { k: 'ask', lv: 0, b: '답 기다림', s: '답 기다림' };
  return c.stage === 'work' ? { k: 'work', lv: 1, b: '진행중', s: c.hold } : { k: 'ask', lv: 0, b: '승인 대기', s: '' };
}
/* 급한 정도(제안): 매출이 새는 것 > 날짜 지난 것 > 오늘까지. 카드에 근거가 있는 값만 씀 */
export function urg(c, now) {
  const a = at(c, now); if (c.stage === 'stop') return { p: 5e5, red: true, t: '멈췄어요' };
  if (a.lv > 1 || (!c.due && !c.lose)) return null; const d = !c.due ? -1 : Math.round((Date.parse(now.slice(0, 10)) - Date.parse(c.due)) / DAY), lose = a.lv ? 0 : c.lose || 0;
  if (!lose && d < 0) return null;
  const day = d > 0 ? `${d}일 지남` : d === 0 ? '오늘까지' : '';
  return { p: lose ? 1e6 + lose : d > 0 ? 1e4 + d : 1, red: !!lose || d > 0, t: lose ? `하루 -${lose}만 원` : day };
}
export function rank(cards, now) {
  const a = cards.map((c) => ({ c, a: at(c, now), u: urg(c, now) })).sort((x, y) => (y.u ? y.u.p : 0) - (x.u ? x.u.p : 0) || x.a.lv - y.a.lv || (x.c.due || '9').localeCompare(y.c.due || '9') || x.c.id - y.c.id);
  let n = 0; a.forEach((x, i) => { x.i = i; x.n = x.u ? ++n : 0; }); return a;
}
const OG = { boss: '<i class="og o-boss">지시</i>', staff: '<i class="og o-staff">직원</i>', client: '<i class="og o-client">광고주</i>' };
const box = (x, y, w, h) => `style="left:${fx(x)}px;top:${fx(y)}px;width:${fx(w)}px;height:${fx(h)}px"`;
const P = (d, k = 'line', x = '') => `<path d="${d}" fill="none" stroke="${C[k]}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const dash = 'stroke-dasharray="8 8"';
const head = (x, y, dir, k) => P(dir === 'd' ? `M${fx(x - 6)} ${fx(y - 8)}L${fx(x)} ${fx(y - 1)}L${fx(x + 6)} ${fx(y - 8)}` : `M${fx(x - 7 * dir)} ${fx(y - 6)}L${fx(x)} ${fx(y)}L${fx(x - 7 * dir)} ${fx(y + 6)}`, k);
function nd(r, x, y, w, h, T, brand) {
  const { c, a, u } = r, nar = !brand && T.f && w / T.f < 7.1, big = (u ? ` big${u.red ? ' red' : ''}` : '') + (h < 50 ? ' sh' : ''), s = u ? u.t : a.lv ? (nar ? (a.lv === 2 ? '관찰' : a.b) : [a.lv === 2 ? '관찰' : a.b, a.s].filter(Boolean).join(', ')) : a.s || (h >= 54 && c.due ? `${md(c.due)}까지` : '');
  const who = u && a.lv && !brand && !nar ? `, ${a.s}` : '', b = brand || (c.k === '요청' && !nar && !a.lv) ? c.brand : '';
  return `<button type="button" class="nd n-${a.k}${big}${T.next === c.id ? ' nx' : ''}${T.open === c.id ? ' on' : ''}" data-open="${c.id}" title="${esc(c.full || c.t)}" aria-label="${esc(`${r.n ? `급한 것 ${r.n}번, ` : ''}${c.brand}, ${c.t}, ${a.b} ${s}`)}" ${box(x, y, w, h)}>${r.n ? `<i class="no2">${r.n}</i>` : ''}${OG[c.by || (c.k === '요청' ? 'client' : '')] || ''}<b>${esc(c.t)}</b>${s || b ? `<small>${esc([b, s + who].filter(Boolean).join(', '))}</small>` : ''}</button>`;
}
const oval = (cl, x, y, w, h, b, s, attr = '') => `<${attr ? 'button type="button"' : 'div'} class="${cl}" ${attr} ${box(x, y, w, h)}><b>${b}</b>${s ? `<small>${s}</small>` : ''}</${attr ? 'button' : 'div'}>`;
const wrap = (W, H, f, s, h) => ( `<div class="tr" style="width:${W}px;height:${fx(H)}px;font-size:${fx(f)}px"><svg width="${W}" height="${fx(H)}" viewBox="0 0 ${W} ${fx(H)}" aria-hidden="true">${s}</svg>${h}</div>`);

const dots = (a) => `<span class="ds">${a.map((r) => `<i class="d-${r.a.k}${r.u ? (r.u.red ? ' r' : ' o') : ''}"></i>`).join('')}</span>`;
const mini = (b, a, x, y, w, h) => `<button type="button" class="st" data-fold="${esc(b)}" aria-label="${esc(b)} ${a.length}건 펼치기" ${box(x, y, w, h)}><b>${esc(b)} ${a.length}</b>${dots(a)}</button>`;
/* PC, 노트북: 목표 → 전략 → 할 일. 왼쪽 전략일수록 급함. 자리가 모자라면 나머지는 브랜드 동그라미로 묶음 */
function wide(T) {
  const { W, H } = T, F = T.fold, R = F === '바로' ? T.R.filter((r) => !r.c.s) : F ? T.R.filter((r) => r.c.brand === F && r.c.s) : T.R;
  let G = T.strats.map((g) => ({ ...g, r: R.filter((r) => r.c.s === g.id) })).filter((g) => g.r.length).sort((a, b) => a.r[0].i - b.r[0].i), rest = null;
  const D = R.filter((r) => !r.c.s), dn = D.length || (T.add && !F) ? 1 : 0, M = Math.floor((W - 30) / 118);
  if (G.length + dn > M) { const o = G.slice(M - dn - 1); G = G.slice(0, M - dn - 1); rest = [...new Set(o.map((g) => g.brand))].map((b) => [b, o.filter((g) => g.brand === b).flatMap((g) => g.r)]); }
  const n = G.length + dn + (rest ? 1 : 0), ro = rest ? rest.slice(0, 6) : [], hs = (r) => (r.u ? 78 : 58), colH = (a) => a.reduce((t, r) => t + hs(r) + 10, -10), tall = Math.max(58, ...G.map((g) => colH(g.r)), D.length ? colH(D) : 0, ro.length * 52 - 8), need = 46 + 34 + 52 + 24 + tall + 4;
  const k = Math.min(Math.max(1, H / need), Math.max(W / (n * 128 + 30), Math.min(1, W / (n * 118 + 30))), 1.55), rm = dn ? 22 : 0, cw = Math.min((W - rm) / n, 230 * k), x0 = (W - cw * n - rm) / 2, gn = n - dn, mid = gn ? x0 + (cw * gn) / 2 : W / 2 - cw, slack = Math.min(90, Math.max(0, H - need * k)), g1 = 34 * k + slack * 0.35, g2 = 24 * k + slack * 0.15, gh = 46 * k, sh = 52 * k, sy = gh + g1, ny = sy + sh + g2, gw = 340 * k;
  T.f = 14.5 * k; let s = '', h = F ? oval('gl bk', mid - gw / 2, 0, gw, gh, `${esc(F === '바로' ? '바로 들어온 일' : F)} ${R.length}건`, '‹ 전체로', 'data-fold=""') : oval('gl', mid - gw / 2, 0, gw, gh, '매출 키우기', '정한 ROAS 지키면서'), hi = ny + 58 * k;
  const stack = (a, x, w) => { let y = ny; const o = []; a.forEach((r) => { const e = hs(r) * k; o.push([r, x, y, w, e]); h += nd(r, x, y, w, e, T); y += e + 10 * k; }); hi = Math.max(hi, y - 10 * k); return o; };
  const fan = (i, m, y) => { const f = gn > 1 ? (i / (gn - 1) - 0.5) * gw * 0.7 : 0; s += P(`M${fx(mid + f)} ${fx(gh)}L${fx(m)} ${fx(y - 2)}`); };
  G.forEach((g, i) => {
    const x = x0 + i * cw, m = x + cw / 2; fan(i, m, sy); h += oval('st', x + 5, sy, cw - 10, sh, esc(g.brand), esc(g.name));
    if (g.r.length === 1) { stack(g.r, x + 9, cw - 18); s += P(`M${fx(m)} ${fx(sy + sh)}V${fx(ny - 2)}`) + head(m, ny, 'd'); return; }
    const o = stack(g.r, x + 18, cw - 23), rx = x + 6, last = o[o.length - 1], by = sy + sh + g2 * 0.45;
    s += P(`M${fx(m)} ${fx(sy + sh)}V${fx(by)}H${fx(rx)}V${fx(last[2] + last[4] / 2)}`);
    o.forEach(([, a, y, , e]) => { s += P(`M${fx(rx)} ${fx(y + e / 2)}H${fx(a - 2)}`) + head(a - 1, y + e / 2, 1); });
  });
  if (rest) {
    const x = x0 + G.length * cw, m = x + cw / 2, e = 44 * k; fan(gn - 1, m, sy); h += oval('st', x + 5, sy, cw - 10, sh, `그 밖 ${rest.length}곳`, '누르면 펼쳐요');
    s += P(`M${fx(m)} ${fx(sy + sh)}V${fx(ny - 2)}`); ro.forEach(([b, a], i) => { h += mini(b, a, x + 9, ny + i * (e + 8 * k), cw - 18, e); }); hi = Math.max(hi, ny + ro.length * (e + 8 * k));
  }
  if (dn) {
    const x = x0 + gn * cw, w = cw - 16, rx = x + cw + 14, gy = gh / 2; let o;
    if (D.length) o = stack(D, x + 6, w); else { o = [[0, x + 6, ny, w, 58 * k]]; h += oval('nd gh', x + 6, ny, w, 58 * k, '바로 들어온 일', '등록하기', 'data-go="boss"'); }
    const last = o[o.length - 1]; s += P(`M${fx(mid + gw / 2 + 4)} ${fx(gy)}H${fx(rx)}V${fx(last[2] + last[4] / 2)}`, 'good', dash);
    o.forEach(([, a, y, b, e]) => { s += P(`M${fx(rx)} ${fx(y + e / 2)}H${fx(a + b + 2)}`, 'good') + head(a + b + 1, y + e / 2, -1, 'good'); });
    h += `<span class="rl" style="right:${fx(W - rx + 10)}px;top:${fx(gy + 6)}px">시키신 일, 광고주 요청</span>`;
  }
  return wrap(W, hi + 3, 14.5 * k, s, h);
}
/* 휴대폰: 급한 것은 이름까지, 나머지는 브랜드 동그라미에 점으로. 브랜드를 누르면 그 자리에서 펼침 */
function phone(T) {
  const { H, R } = T, W = Math.min(T.W, 600), pr = 14, cg = 26, mid = (W - pr) / 2, cw = mid - cg / 2, X = (j) => (j ? mid + cg / 2 : 0);
  let s = '', h = '';
  const arm = (j, y, k) => { const e = j ? mid + cg / 2 : mid - cg / 2, d = j ? 1 : -1; s += P(`M${fx(mid)} ${fx(y)}H${fx(e - d)}`, k) + head(e - d, y, d, k); };
  if (T.fold) {
    const a = R.filter((r) => (T.fold === '바로' ? !r.c.s : r.c.s && r.c.brand === T.fold)), rows = Math.ceil(a.length / 2), top = 46, y0 = top + 16, e = Math.min(84, Math.max(50, (H - y0) / rows - 8));
    h += `<button type="button" class="gl bk" data-fold="" ${box(0, 0, W - pr, top)}><b>${esc(T.fold === '바로' ? '바로 들어온 일' : T.fold)} ${a.length}건</b><small>‹ 전체로</small></button>`;
    s += P(`M${fx(mid)} ${top}V${fx(y0 + (rows - 1) * (e + 8) + e / 2)}`);
    a.forEach((r, i) => { const y = y0 + (i >> 1) * (e + 8); h += nd(r, X(i % 2), y, cw, e, T, false); arm(i % 2, y + e / 2); });
    return wrap(W, y0 + rows * (e + 8) - 5, 14.5, s, h);
  }
  const U = R.filter((r) => r.u).slice(0, 4), bs = [...new Set(R.filter((r) => r.c.s).map((r) => r.c.brand))], D = R.filter((r) => !r.c.s), dn = D.length || T.add ? 1 : 0;
  const nb = Math.ceil((bs.length + (dn && bs.length % 2 === 0 ? 2 : dn)) / 2), fx2 = (n) => 40 + 14 + (n ? n * 10 + 10 : 0) + nb * 9 - 5;
  const nu = Math.ceil(U.length / 2), fixed = fx2(nu), k = Math.min(1.35, Math.max(1, (H - fixed) / (nu * 64 + nb * 48))), hu = 64 * k, hb = 48 * k;
  h += oval('gl', mid - 105, 0, 210, 40, '매출 키우기'); let y = 54, last = 20;
  U.forEach((r, i) => { const v = y + (i >> 1) * (hu + 10); h += nd(r, X(i % 2), v, cw, hu, T, true); arm(i % 2, v + hu / 2); last = v + hu / 2; });
  if (nu) y += nu * (hu + 10) + 10;
  bs.forEach((b, i) => { const v = y + (i >> 1) * (hb + 9); h += mini(b, R.filter((r) => r.c.s && r.c.brand === b), X(i % 2), v, cw, hb); arm(i % 2, v + hb / 2); last = v + hb / 2; });
  s += P(`M${fx(mid)} 40V${fx(last)}`);
  const rows = Math.ceil(bs.length / 2);
  if (dn) {
    const row = bs.length % 2 ? rows - 1 : rows, v = y + row * (hb + 9), c = v + hb / 2, rx = W - 3, e = X(1) + cw + 1;
    h += D.length ? `<button type="button" class="st dq" data-fold="바로" ${box(X(1), v, cw, hb)}><b>바로 들어온 일 ${D.length}</b>${dots(D)}</button>` : oval('st dq', X(1), v, cw, hb, '바로 들어온 일', '등록하기', 'data-go="boss"');
    s += P(`M${fx(mid + 109)} 20H${fx(rx)}V${fx(c)}`, 'good', dash) + P(`M${fx(rx)} ${fx(c)}H${fx(e + 1)}`, 'good') + head(e, c, -1, 'good');
  }
  return wrap(W, y + nb * (hb + 9) - 5, 14.5, s, h);
}
export const tree = (T) => (T.W >= 880 ? wide(T) : phone(T));
