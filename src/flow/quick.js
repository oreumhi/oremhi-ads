// ============================================
// 직원이 스스로 하는 일: 값 바꾸기, 광고주 부탁 바로 시작, 꺼진 광고 챙기기
//   서버가 lanes를 켜 준 직원에게만 나온다(D.lanes). 닫혀 있으면 board.js가 이 파일을 부르지 않아 직원 화면은 예전 그대로다
//   바로 해도 되는지는 서버(flow_lane)가 정한다. 여기서는 그 답을 그대로 보여 준다. 값이 바뀔 때마다 다시 묻고, 그동안 치던 칸은 건드리지 않는다
//   이 화면은 광고 값을 바꾸지 않는다. 직원이 네이버에서 바꾼 것을 적고, 넘는 것은 승인으로 올린다
// ============================================
import { esc, mdw } from './model.js';
import { ico } from './lanes.js';

const WHAT = ['입찰가', '가중치', '켜고 끄기', '하루 예산'];
/* 자주 쓰는 까닭. 누르면 칸에 채워지고, 무엇을 더 적으면 좋은지 칸 아래에 묻는다 */
const WHY = [['품절이 많아서', '어떤 상품이 품절인가요?'], ['갑자기 안 팔려서', '언제부터인가요?'], ['순위가 밀려서', '몇 위에서 몇 위로 밀렸나요?'], ['광고비가 너무 빨리 나가서', '얼마나 빨리 나갔나요?']];
const n = (v) => Number(v).toLocaleString('ko-KR'), num = (v) => String(v || '').replace(/[^\d]/g, '').slice(0, 6);

export function startQuick({ api, F, D, run, done, propose, host }) {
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
    const ok = full() && R && !wrong, u = unit(), x = p(), dis = ok ? '' : ' disabled';
    if (R && R.road === 'boss') return `${R.first ? `<button type="button" class="bt ok" data-qk="split"${dis}>${n(R.first)}${u}까지 바꿨어요. 나머지는 올리기</button><button type="button" class="bt" data-qk="ask"${dis}>모두 승인 올리기</button>` : `<button type="button" class="bt ok" data-qk="ask"${dis}>승인 올리기</button>`}<p class="dimp">${R.first ? `네이버에서 ${n(x.from)}${u} → ${n(R.first)}${u}로 먼저 바꾼 뒤 누르세요` : '승인되면 내 할 일에 들어와요. 그 전에는 바꾸지 마세요'}</p>`;
    return `<button type="button" class="bt ok" data-qk="did"${dis}>바꿨어요</button><p class="dimp">네이버에서 바꾼 뒤 누르세요. 대표님 화면에 바로 보이고, 사흘 뒤 효과를 확인해요</p>`;
  }
  const chips = (k, a, cur) => `<div class="own">${a.map(([v, t]) => `<button type="button" aria-pressed="${cur === v}" data-f="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  function form(bs) {
    const f = F(), x = p(), u = unit(), tip = (WHY.find(([w]) => (f.why || '').trim() === w) || [])[1] || '';
    const val = x.what === '켜고 끄기' ? `<div class="fl2"><b>무엇을</b>${chips('dir', [['끄기', '끄기'], ['켜기', '켜기']], f.dir)}</div>`
      : `<div class="fl2"><b>얼마로</b><div class="qv"><input class="ip" data-r="from" inputmode="numeric" maxlength="7" aria-label="바꾸기 전 값" placeholder="지금" value="${esc(f.from || '')}"><i>→</i><input class="ip" data-r="to" inputmode="numeric" maxlength="7" aria-label="바꿀 값" placeholder="바꿀 값" value="${esc(f.to || '')}"><i>${u}</i></div></div>`;
    ask();
    return `<div class="fl2"><b>광고주</b><select data-r="brand"><option value="">고르기</option>${bs.map((b) => `<option ${f.brand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div><div class="fl2"><b>종류</b>${chips('what', WHAT.map((w) => [w, w]), x.what)}</div><div class="fl2"><b>어디</b><div class="qw">${chips('all', [['', '하나만'], ['1', '전체']], f.all || '')}${x.all ? '' : `<input class="ip" data-r="where" maxlength="60" aria-label="상품이나 그룹 이름" placeholder="상품이나 그룹 이름" value="${esc(f.where || '')}">`}</div></div>${val}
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
    if (k === 'why') { const e = host.querySelector('[data-qtip]'), w = (WHY.find(([z]) => z === t.value.trim()) || [])[1] || ''; if (e && e.textContent !== w) e.textContent = w; host.querySelectorAll('[data-f="why"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === t.value.trim()))); }
    ask(); put(); return true;
  }
  const undo = (id) => ({ ids: [id], say: '적은 것을 거뒀어요. 네이버 값은 그대로예요', run: () => api.call('flow_now_undo', { p_id: id }) });
  const reset = () => { R = null; key = ''; wrong = ''; seq += 1; };
  function send(how, clear) {
    const f = F(), x = p(), why = (f.why || '').trim(), u = unit();
    if (how === 'ask') {
      const w = x.all ? '전체' : x.where, t = x.what === '켜고 끄기' ? `${w} 광고 ${f.dir}` : `${w} ${x.what} ${n(x.from)}${u} → ${n(x.to)}${u === '원' ? '원으' : u}로 바꾸기`;
      return run(() => propose({ brand: x.brand, text: `${t}\n${why}`, due: '', owner: (D() || {}).me || '' }), async (r) => { clear(); reset(); await done('올렸어요. 승인되면 내 할 일에 들어와요', r && r.id ? [r.id] : null, false, r && r.id ? r.id : 0); });
    }
    return run(() => api.call('flow_now', { p: { kind: 'did', ...x, why, split: how === 'split' } }), async (r) => { clear(); reset(); await done(r.rest ? '적었어요. 나머지는 대표님께 올렸어요' : `적었어요. ${r.check ? `${mdw(r.check)}에 효과를 확인해요` : ''}`, r.rest ? [r.id, r.rest] : [r.id], undo(r.id), r.id); });
  }
  const client = (f, clear) => run(() => api.call('flow_now', { p: { kind: 'client', brand: f.brand, text: f.text, due: f.due || '' } }), async (r) => { clear(); await done('시작했어요. 내 할 일에 넣었어요', [r.id], undo(r.id), r.id); });
  const take = (b) => run(() => api.call('flow_now', { p: { kind: 'fire', brand: b } }), async (r) => { await done(`${b}: 내가 하기로 했어요. 광고가 다시 나가면 완료를 눌러 주세요`, [r.id], undo(r.id), r.id); }, -1);
  return { form, foot, input, send, client, take, reset, stop: () => clearTimeout(tm) };
}
