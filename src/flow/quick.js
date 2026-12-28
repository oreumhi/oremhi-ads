// ============================================
// 직원이 스스로 하는 일: 값 바꾸기, 광고주 부탁 바로 시작, 꺼진 광고 챙기기
//   서버가 lanes를 켜 준 직원에게만 나온다(D.lanes). 닫혀 있으면 board.js가 이 파일을 부르지 않아 직원 화면은 예전 그대로다
//   바로 해도 되는지는 서버(flow_lane)가 정한다. 여기서는 그 답을 그대로 보여 준다. 값이 바뀔 때마다 다시 묻고, 그동안 치던 칸은 건드리지 않는다
//   이 화면은 광고 값을 바꾸지 않는다. 직원이 네이버에서 바꾼 것을 적고, 넘는 것은 승인으로 올린다
// ============================================
import { esc, mdw } from './model.js';
import { ico } from './lanes.js';
import { readLines, writeLines } from './lines.js';

const WHAT = ['입찰가', '가중치', '켜고 끄기', '하루 예산'];
/* 자주 쓰는 까닭. 누르면 칸에 채워지고, 무엇을 더 적으면 좋은지 칸 아래에 묻는다 */
const WHY = [['품절이 많아서', '어떤 상품이 품절인가요?'], ['갑자기 안 팔려서', '언제부터인가요?'], ['순위가 밀려서', '몇 위에서 몇 위로 밀렸나요?'], ['광고비가 너무 빨리 나가서', '얼마나 빨리 나갔나요?']];
const n = (v) => Number(v).toLocaleString('ko-KR'), num = (v) => String(v || '').replace(/[^\d]/g, '').slice(0, 6);

export function startQuick({ api, F, D, run, done, propose, host, stay }) {
  let R = null, key = '', tm = 0, seq = 0, wrong = '';
  const p = () => { const f = F(); return { brand: f.brand || '', what: f.what || '입찰가', where: (f.where || '').trim(), all: f.all === '1', from: num(f.from), to: num(f.to) }; };
  const asks = () => { const x = p(); return WHAT.slice(2).includes(x.what); };
  /* 다 적었는지: 광고주, 어디, 값(켜고 끄기는 값이 없다), 까닭 */
  const full = () => { const f = F(), x = p(); return !!x.brand && (x.all || x.where.length > 1) && (x.what === '켜고 끄기' ? !!f.dir : x.from && x.to && x.from !== x.to) && (f.why || '').trim().length > 1; };
  const unit = () => (p().what === '가중치' ? '%' : '원');
  /* 규칙 칸: 바로, 까닭 먼저, 대표님이 정하심 */
  function box() {
    if (wrong) return `<div class="qr no">${ico('no', 22)}<div><b>값을 다시 봐 주세요</b><span>${esc(wrong)}</span></div></div>`;
    if (!R) return `<div class="qr">${ico('adj', 22)}<div><b>얼마까지 바로 할 수 있나요</b><span>입찰가는 100원 올리기, 50원 내리기까지. 가중치는 10%까지예요.</span></div></div>`;
    const c = { now: ['ok', 'ok'], why: ['q', 'why'], boss: ['stamp', 'boss'] }[R.road];
    return `<div class="qr ${c[1]}">${ico(c[0], 22)}<div><b>${esc(R.t)}</b><span>${esc(R.m)}</span>${R.past ? `<q><small>${esc(R.past.on)} 대표님 말씀</small>${esc(R.past.t)}</q>` : ''}</div></div>`;
  }
  /* 누르는 단추. 규칙에 따라 이름이 달라진다: 바꿨어요 / 승인 올리기 / 여기까지 바꾸고 나머지 올리기 */
  function foot() {
    if (F().many === '1') return foot2();
    const ok = full() && R && !wrong, u = unit(), x = p(), dis = ok ? '' : ' disabled';
    if (R && R.road === 'boss') return `${R.first ? `<button type="button" class="bt ok" data-qk="split"${dis}>${n(R.first)}${u}까지 바꿨어요. 나머지는 올리기</button><button type="button" class="bt" data-qk="ask"${dis}>모두 승인 올리기</button>` : `<button type="button" class="bt ok" data-qk="ask"${dis}>승인 올리기</button>`}<p class="dimp">${R.first ? `네이버에서 ${n(x.from)}${u} → ${n(R.first)}${u}로 먼저 바꾼 뒤 누르세요` : '승인되면 내 할 일에 들어와요. 그 전에는 바꾸지 마세요'}</p>`;
    return `<button type="button" class="bt ok" data-qk="did"${dis}>바꿨어요</button><p class="dimp">네이버에서 바꾼 뒤 누르세요. 대표님 화면에 바로 보이고, 사흘 뒤 효과를 확인해요</p>`;
  }
  const chips = (k, a, cur) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${cur === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  /* ── 한꺼번에: 여러 줄을 붙여 넣으면 줄마다 읽고, 줄마다 서버에 한도를 묻는다 ── */
  let BS = [], tm2 = 0; const said = new Map();   // 물어본 답. 같은 줄은 다시 묻지 않는다
  const kinds = () => Object.fromEntries(Object.entries(F()).filter(([k]) => k.startsWith('k|')).map(([k, v]) => [k.slice(2), v]));
  const read = () => readLines(F().lines, BS, F().brand || '', kinds()).items;
  const q1 = (x) => ({ brand: x.brand, what: x.what, where: x.where, all: x.all, from: String(x.from), to: String(x.to) }), qk = (x) => JSON.stringify(q1(x));
  const okay = (x) => !x.err && !!x.what && !!x.brand;
  /* 항목의 길: bad 못 읽음, kind 종류를 물음, wait 묻는 중, 아니면 서버의 답(now, why, boss) */
  const road = (x) => (x.err ? 'bad' : !x.what ? 'kind' : !x.brand ? 'brand' : (said.get(qk(x)) || {}).road || ((said.get(qk(x)) || {}).wrong ? 'bad' : 'wait'));
  const u1 = (x) => (x.what === '가중치' ? '%' : '원'), nm1 = (x) => (x.all ? `전체${x.where ? ` (${x.where})` : ''}` : x.where), diff = (x) => `${n(x.from)}${u1(x)} → ${n(x.to)}${u1(x)}`;
  function list() {
    const a = read(); if (!a.length) return '';
    const row = (x) => { const w = road(x), R1 = said.get(qk(x)) || {}, c = { now: ['ok', 'ok'], why: ['q', 'why'], boss: ['stamp', 'boss'], bad: ['no', 'no'] }[w] || ['adj', ''];
      const t = w === 'bad' ? x.err || R1.wrong : w === 'brand' ? '광고주를 골라 주세요' : w === 'wait' ? '한도를 확인하는 중이에요' : w === 'kind' ? '' : w === 'now' ? '바로 하셔도 돼요' : `${R1.t}${w === 'boss' ? `. ${R1.m}` : ` ${R1.m}`}`;
      const pick = x.ask && !x.err ? `<div class="own">${['입찰가', '가중치'].map((k) => `<button type="button" aria-pressed="${x.what === k}" data-f="${esc(`k|${x.raw}`)}" data-v="${k}">${k}예요</button>`).join('')}</div>` : '';
      return `<li class="${c[1]}">${ico(c[0], 20)}<div>${x.err ? `<b>${esc(x.raw)}</b>` : `<b>${esc(nm1(x))}</b><i>${x.brand && x.brand !== F().brand ? `${esc(x.brand)} · ` : ''}${x.what ? `${x.what} ${diff(x)}` : `${n(x.from)} → ${n(x.to)}`}</i>`}${t ? `<span>${esc(t)}</span>` : ''}${R1.past ? `<q><small>${esc(R1.past.on)} 대표님 말씀</small>${esc(R1.past.t)}</q>` : ''}${pick}</div></li>`; };
    return `<ul class="ql">${a.map(row).join('')}</ul>`;
  }
  const chars = () => (F().why || '').replace(/\s/g, '').length;
  function foot2() {
    const a = read(), g = a.filter(okay), w = g.map(road), now = w.filter((r) => r === 'now' || r === 'why').length, boss = g.filter((x) => road(x) === 'boss'), part = boss.filter((x) => said.get(qk(x)).first), left = a.length - now - boss.length;
    const more = w.includes('why') && chars() < 8, dis = !(now + boss.length) || w.includes('wait') || chars() < 2 || more ? ' disabled' : '';
    const t = !(now + boss.length) ? '바꿨어요' : !boss.length ? `${now}개 바꿨어요` : !now ? `승인 ${boss.length}개 올리기` : `${now}개 바꿨어요. ${boss.length}개는 승인 올리기`;
    const tip = [part.length ? `네이버에는 ${part.map((x) => `${nm1(x)} ${n(said.get(qk(x)).first)}${u1(x)}`).join(', ')}까지만 바꿔 주세요. 나머지는 승인되면 내 할 일에 들어와요` : boss.length ? '승인할 것은 승인되기 전에 바꾸지 마세요' : '네이버에서 바꾼 뒤 누르세요. 대표님 화면에 바로 보이고, 사흘 뒤 효과를 확인해요', left > 0 && now + boss.length ? `못 읽은 ${left}개는 여기에 남아요` : '', more ? '까닭을 조금만 더 적어 주세요. 대표님이 그대로 보세요' : ''].filter(Boolean);
    return `<button type="button" class="bt ok" data-qk="many"${dis}>${t}</button>${tip.map((x) => `<p class="dimp">${esc(x)}</p>`).join('')}`;
  }
  function put2() { const b = host.querySelector('[data-qlist]'), t = host.querySelector('[data-qfoot]'); if (b) b.innerHTML = list(); if (t) t.innerHTML = foot2(); }
  function ask2() {
    clearTimeout(tm2); if (!read().some((x) => okay(x) && !said.has(qk(x)))) return; const s = seq;
    tm2 = setTimeout(async () => { const a = [...new Map(read().filter((x) => okay(x) && !said.has(qk(x))).map((x) => [qk(x), q1(x)]))];
      await Promise.all(a.map(async ([k, x]) => { let r; try { r = (await api.call('flow_lane', { p: x })) || { wrong: '값을 다시 봐 주세요' }; } catch (e) { r = { wrong: (e && e.message) || '확인하지 못했어요. 다시 적어 주세요' }; } if (s === seq) said.set(k, r); })); if (s === seq) put2(); }, 300);
  }
  const mode = () => `<div class="fl2"><b>적는 법</b><div class="own">${[['', '하나씩'], ['1', '한꺼번에']].map(([v, t]) => `<button type="button" aria-pressed="${(F().many || '') === v}" data-f="many" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const brandSel = (bs) => `<div class="fl2"><b>광고주</b><select data-r="brand"><option value="">고르기</option>${bs.map((b) => `<option ${F().brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>`;
  function form2(bs) {
    const f = F(); ask2();
    return `${mode()}${brandSel(bs)}<div class="fl2"><b>바꾼 것</b><div class="qw"><textarea rows="6" data-r="lines" maxlength="3000" aria-label="바꾼 것 여러 줄" placeholder="한 줄에 하나씩, 구글챗에 적던 대로 붙여 넣으세요&#10;베개 760 → 790&#10;모바일 가중치 90 → 100">${esc(f.lines || '')}</textarea><div data-qlist="1">${list()}</div></div></div><div class="fl2"><b>왜</b><div class="qw"><textarea rows="2" data-r="why" maxlength="800" aria-label="바꾸는 까닭" placeholder="무엇을 보고 바꾸는지. 모두에 같이 적혀요">${esc(f.why || '')}</textarea></div></div>`;
  }
  function form(bs) {
    BS = bs; if (F().many === '1') return form2(bs);
    const f = F(), x = p(), u = unit(), tip = (WHY.find(([w]) => (f.why || '').trim() === w) || [])[1] || '';
    const val = x.what === '켜고 끄기' ? `<div class="fl2"><b>무엇을</b>${chips('dir', [['끄기', '끄기'], ['켜기', '켜기']], f.dir)}</div>`
      : `<div class="fl2"><b>얼마로</b><div class="qv"><input class="ip" data-r="from" inputmode="numeric" maxlength="7" aria-label="바꾸기 전 값" placeholder="지금" value="${esc(f.from || '')}"><i>→</i><input class="ip" data-r="to" inputmode="numeric" maxlength="7" aria-label="바꿀 값" placeholder="바꿀 값" value="${esc(f.to || '')}"><i>${u}</i></div></div>`;
    ask();
    return `${mode()}${brandSel(bs)}<div class="fl2"><b>종류</b>${chips('what', WHAT.map((w) => [w, w]), x.what)}</div><div class="fl2"><b>어디</b><div class="qw">${chips('all', [['', '하나만'], ['1', '전체']], f.all || '')}${x.all ? '' : `<input class="ip" data-r="where" maxlength="60" aria-label="상품이나 그룹 이름" placeholder="상품이나 그룹 이름" value="${esc(f.where || '')}">`}</div></div>${val}
    <div data-qbox="1">${box()}</div><div class="fl2"><b>왜</b><div class="qw"><div class="own">${WHY.map(([w]) => `<button type="button" aria-pressed="${(f.why || '').trim() === w}" data-f="why" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div><textarea rows="2" data-r="why" maxlength="800" aria-label="바꾸는 까닭" placeholder="무엇을 보고 바꾸는지 한 줄">${esc(f.why || '')}</textarea><p class="dimp" data-qtip="1">${esc(tip)}</p></div></div>`;
  }
  /* 규칙을 다시 묻는다. 답이 오면 규칙 칸과 단추만 갈아 끼운다(치던 칸의 초점이 그대로다) */
  function put() { const b = host.querySelector('[data-qbox]'), t = host.querySelector('[data-qfoot]'); if (b) b.innerHTML = box(); if (t) t.innerHTML = foot(); }
  function ask() {
    const x = p(), k = JSON.stringify(x); if (k === key) return; key = k; clearTimeout(tm); wrong = '';
    if (!x.brand || (!asks() && (!x.from || !x.to || x.from === x.to))) { R = null; tm = setTimeout(put, 0); return; }
    const s = ++seq; tm = setTimeout(async () => { try { const r = await api.call('flow_lane', { p: x }); if (s !== seq) return; R = r; } catch (e) { if (s !== seq) return; R = null; wrong = (e && e.message) || ''; } put(); }, 220);
  }
  /* 치는 동안: 숫자 칸은 숫자만 남기고, 규칙을 다시 묻는다 */
  function input(t) {
    const k = t.dataset.r, f = F(); if (!k) return false; f[k] = t.value;
    if (k === 'from' || k === 'to') { const v = num(t.value); if (v !== t.value) t.value = v; f[k] = v; }
    if (f.many === '1') { put2(); if (k !== 'why') ask2(); return true; }
    if (k === 'why') { const e = host.querySelector('[data-qtip]'), w = (WHY.find(([z]) => z === t.value.trim()) || [])[1] || ''; if (e && e.textContent !== w) e.textContent = w; host.querySelectorAll('[data-f="why"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === t.value.trim()))); }
    ask(); put(); return true;
  }
  const undo = (id) => ({ ids: [id], say: '적은 것을 거뒀어요. 네이버 값은 그대로예요', run: () => api.call('flow_now_undo', { p_id: id }) });
  const reset = () => { R = null; key = ''; wrong = ''; seq += 1; said.clear(); };
  /* 줄마다 차례로 적는다. 하나가 막혀도 나머지는 적고, 막힌 줄은 까닭과 함께 판에 남긴다 */
  function many(clear) {
    const f = F(), why = (f.why || '').trim(), all = read(), go = all.filter((x) => okay(x) && ['now', 'why', 'boss'].includes(road(x))), roads = go.map((x) => ({ x, r: said.get(qk(x)) }));
    return run(async () => {
      const did = [], up = [], fail = [];
      for (const { x, r } of roads) {
        try {
          if (r.road === 'boss' && !r.first) { const y = await propose({ brand: x.brand, text: `${x.all ? '전체' : x.where} ${x.what} ${n(x.from)}${u1(x)} → ${n(x.to)}${x.what === '입찰가' ? '원으' : '%'}로 바꾸기\n${why}`, due: '', owner: (D() || {}).me || '' }); up.push(y && y.id); }
          else { const y = await api.call('flow_now', { p: { kind: 'did', ...q1(x), why, split: r.road === 'boss' } }); did.push(y.id); if (y.rest) up.push(y.rest); }
        } catch (e) { fail.push([x, (e && e.message) || '서버가 답하지 않아요']); }
      }
      if (!did.length && !up.length) throw new Error(fail.length ? fail[0][1] : '적을 것이 없어요');
      return { did, up, fail };
    }, async ({ did, up, fail }) => {
      const left = [...fail.map(([x]) => x), ...all.filter((x) => !go.includes(x))], ids = [...did, ...up].filter(Boolean), t = `${did.length ? `${did.length}개를 적었어요` : ''}${up.length ? `${did.length ? '. ' : ''}${up.length}개는 대표님께 올렸어요` : ''}`; reset();
      if (left.length) { f.lines = writeLines(left, f.brand || ''); return stay(`${t}. 아래 ${left.length}개는 아직 못 적었어요${fail.length ? `: ${fail[0][1]}` : ''}`, ids); }
      clear(); await done(t, ids, did.length ? { ids: did, say: `적은 ${did.length}개를 거뒀어요. 네이버 값${up.length ? '과 올린 승인' : ''}은 그대로예요`, run: async () => { for (const i of did) await api.call('flow_now_undo', { p_id: i }); } } : null, ids[0] || 0);
    });
  }
  function send(how, clear) {
    if (how === 'many') return many(clear);
    const f = F(), x = p(), why = (f.why || '').trim(), u = unit();
    if (how === 'ask') {
      const w = x.all ? '전체' : x.where, t = x.what === '켜고 끄기' ? `${w} 광고 ${f.dir}` : `${w} ${x.what} ${n(x.from)}${u} → ${n(x.to)}${u === '원' ? '원으' : u}로 바꾸기`;
      return run(() => propose({ brand: x.brand, text: `${t}\n${why}`, due: '', owner: (D() || {}).me || '' }), async (r) => { clear(); reset(); await done('올렸어요. 승인되면 내 할 일에 들어와요', r && r.id ? [r.id] : null, false, r && r.id ? r.id : 0); });
    }
    return run(() => api.call('flow_now', { p: { kind: 'did', ...x, why, split: how === 'split' } }), async (r) => { clear(); reset(); await done(r.rest ? '적었어요. 나머지는 대표님께 올렸어요' : `적었어요. ${r.check ? `${mdw(r.check)}에 효과를 확인해요` : ''}`, r.rest ? [r.id, r.rest] : [r.id], undo(r.id), r.id); });
  }
  const client = (f, clear) => run(() => api.call('flow_now', { p: { kind: 'client', brand: f.brand, text: f.text, due: f.due || '' } }), async (r) => { clear(); await done('시작했어요. 내 할 일에 넣었어요', [r.id], undo(r.id), r.id); });
  const take = (b) => run(() => api.call('flow_now', { p: { kind: 'fire', brand: b } }), async (r) => { await done(`${b}: 내가 하기로 했어요. 광고가 다시 나가면 완료를 눌러 주세요`, [r.id], undo(r.id), r.id); }, -1);
  return { form, foot, input, send, client, take, reset, stop: () => { clearTimeout(tm); clearTimeout(tm2); } };
}
