// ============================================
// 지시에 Claude의 의견: 진형 님이 "일 시키기"에 짧게 적으시면 Claude가 먼저 읽고 지시서로 만들어 온다(대표 화면에만)
//   보내기 전 지시는 할 일(카드)이 아니다: 직원 화면에 나올 길이 없다. "보내기"를 누르셔야 지금의 시키신 일이 된다
//   서버(flow_briefs)가 열어 주기 전에는(on이 아니면) 아무것도 그리지 않고, 일 시키기는 예전 그대로 바로 간다
//   strip 맨 위의 "보내기 전 지시" · draw 한 건의 판(지시서, 되묻는 말, 고치기, 보내기) · foot 일 시키기의 단추
//   기다리는 것이 있는 동안에만 4초마다 다시 묻는다. 치고 계신 칸은 건드리지 않는다
// ============================================
import { esc, mdw } from './model.js';
import { ico, big, mini, letter } from './lanes.js';

const n = (v) => Number(v).toLocaleString('ko-KR'), WAIT = (b) => b.state !== '의견';
const unit = (x) => (x.kind === 'weight' ? '%' : '원'), kind = (x) => ({ ad_bid: '입찰가', group_bid: '기본 입찰가', weight: '가중치' }[x.kind] || '');

export function startBrief({ api, run, done, D, host, render, busy, boss, note, every = 4000 }) {
  let S = null, dead = false, id = 0, ed = null, say = '', own, tm = 0, was = '', gone = false, seq = 0, seen = 0;   // seq, seen: 늦게 온 옛 답이 새 답을 덮지 않게
  const on = () => !!(S && S.on), of = (i) => (S && S.items || []).find((b) => b.id === i), items = () => (on() ? S.items : []);
  const people = () => (D() || {}).people || [], name = (o) => (people().find((p) => p.id === o) || {}).name || '', who = (b) => (own === undefined ? b.owner || '' : own);
  const mins = (b) => Math.floor((Date.now() - new Date(b.asked)) / 60000);
  /* 지금 어디 있는지: 진형 님 → Claude → 진형 님 → 맡을 사람 → 끝 */
  const flow = (b, o) => ({ at: WAIT(b) ? 1 : 2, st: [{ p: letter(boss(), people()), l: '적으심' }, { p: 'C', l: '의견' }, { p: letter(boss(), people()), l: '보내기' }, { p: o ? letter(o, people()) : '?', l: o && o !== boss() ? o : o ? '직접' : '담당 없음' }, { i: 'ok', l: '끝' }] });
  const wait = (b) => { const m = mins(b); return S.ring ? `Claude가 보는 중${m > 0 ? ` · ${m}분째` : ''}` : '다음 매시 28분에 읽어요'; };
  async function read(quiet) {
    if (dead || gone) return false; const my = ++seq;
    try {
      const s = await api.call('flow_briefs', {}); if (gone || my < seen) return false; seen = my; const old = new Map(items().map((b) => [b.id, b.state])); S = s && Array.isArray(s.items) ? s : null; const k = JSON.stringify(S), ch = k !== was; was = k;
      const came = items().filter((b) => b.state === '의견' && old.has(b.id) && old.get(b.id) !== '의견'); if (came.length && came[0].id !== id && quiet) note(`${came[0].brand}: 지시에 의견이 왔어요`, came[0].id);
      if (id && !of(id)) { id = 0; ed = null; } return ch;
    } catch (e) { if (/미리보기|없는 기능/.test((e && e.message) || '')) dead = true; return false; } finally { next(); }
  }
  /* 화면은 쓰고 계신 것이 없을 때만 다시 그린다 */
  function next() { clearTimeout(tm); if (gone || dead || !items().some(WAIT)) return; tm = setTimeout(async () => { if (document.hidden) return next(); const ch = await read(true); if ((ch || (!id && items().some(WAIT))) && !busy() && ed === null && !say) render(); }, every); }
  function strip() {
    const a = items(); if (!a.length) return '';
    return `<section class="brz" aria-label="보내기 전 지시"><h3>${ico('talk', 18)}보내기 전 지시 <b>${a.length}</b><small>직원에게는 아직 안 보여요</small></h3><div class="brs">${a.map((b) => { const w = WAIT(b), o = name(b.owner); return `<button type="button" class="brc${w ? '' : ' got'}" data-br="${b.id}"><span class="brt"><b>${esc(b.brand)}</b><i>${esc(w ? b.said : b.draft.title)}</i></span>${mini(flow(b, o), 132)}<em>${w ? wait(b) : '의견 보기'}</em></button>`; }).join('')}</div></section>`;
  }
  const moved = (b, x, i) => { const v = b.now && b.now[i]; return x.kind !== 'etc' && v != null && +v !== +x.from ? `<u>${+v === +x.to ? '이미 바뀌어 있어요' : `지금은 ${n(v)}${unit(x)}이에요`}</u>` : ''; };
  const line = (i, k, t) => (t ? `<span>${ico(i, 18)}<small>${k}</small><i>${t}</i></span>` : '');
  function draw(msg) {
    const b = of(id); if (!b) return ''; const w = WAIT(b), d = b.draft || {}, o = name(who(b)), me = who(b) && who(b) === (D() || {}).me, last = b.talk[b.talk.length - 1], bz = busy(-1);
    const head = `<header><span class="br">${esc(b.brand)}</span><span>보내기 전 지시</span><button type="button" class="cx" data-close="1" aria-label="닫기">✕</button></header>${big(flow(b, o))}`;
    const talk = b.talk.filter((t) => t !== last || t.role !== 'claude'), said = `<div class="bts"><q><small>적으신 말</small>${esc(b.said)}</q>${talk.map((t) => `<q class="${t.role === 'claude' ? 'c' : ''}"><small>${t.role === 'claude' ? 'Claude' : '하신 말씀'}</small>${esc(t.t)}</q>`).join('')}</div>`;
    const folk = `<div class="fl2"><b>누가</b><div class="own">${[...people().map((p) => [p.id, p.boss ? '내가 할게요' : p.name]), ['', '나중에 정하기']].map(([v, t]) => `<button type="button" aria-pressed="${who(b) === v}" data-brk="own" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>`;
    const go = me ? '내 할 일로 넣기' : o ? `${esc(o)} 님에게 보내기` : '담당 없이 올리기', dis = bz ? ' disabled' : '', er = msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : '';
    if (w) return `<div class="pn dr brp" role="dialog" aria-label="보내기 전 지시">${head}${said}<div class="qr wt">${ico('look', 22)}<div><b>${wait(b)}</b><span>${S.ring ? '지난 기록과 성과를 읽고 지시서로 만들어 와요. 이 창은 닫으셔도 돼요.' : '급하시면 바로 보내 주세요.'}</span></div></div>${folk}<div class="pf">${er}<footer><button type="button" class="bt" data-brk="quick"${dis}>적은 그대로 바로 보내기</button><button type="button" class="bt sm" data-brk="drop"${dis}>거두기</button></footer></div></div>`;
    const rows = `<ul class="bri">${(d.items || []).map((x, i) => `<li><b>${esc(x.name)}</b>${x.kind === 'etc' ? `<p>${esc(x.to)}</p>` : `<span class="pr2"><i>${kind(x)}</i><s>${n(x.from)}${unit(x)}</s><em>→</em><strong>${n(x.to)}${unit(x)}</strong></span>`}${moved(b, x, i)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</li>`).join('')}</ul>`;
    const L = (a) => (a && a.length ? a.map(esc).join('<br>') : '');
    const ask = `<div class="bra${d.ask ? '' : ' no'}">${d.ask ? `<p>${ico('q', 22)}<b>${esc(d.ask)}</b></p>` : ''}<textarea rows="2" data-brt="say" maxlength="1000" aria-label="Claude에게 하실 말씀" placeholder="${d.ask ? '답을 적으시면 지시서를 고쳐 와요' : '고칠 점을 적으시면 지시서를 고쳐 와요'}">${esc(say)}</textarea><button type="button" class="bt" data-brk="say"${say.trim() && !bz ? '' : ' disabled'}>고쳐 오기</button></div>`;
    const body = ed !== null ? `<div class="fl2"><b>직원이 받을 글</b><textarea class="bre" data-brt="ed" rows="12" maxlength="900" aria-label="직원이 받을 글">${esc(ed)}</textarea></div>`
      : `<div class="brh"><h3 tabindex="-1">${esc(d.title)}</h3>${d.when ? `<p class="brw">${esc(d.when)}</p>` : ''}</div>${rows}<span class="tri">${line('q', '왜', esc(d.why))}${line('hand', '그대로', L(d.keep))}${line('look', '먼저', L(d.first))}${line('ok', '바꾼 뒤', L(d.after))}</span>${d.basis ? `<details><summary>Claude가 본 근거 <small>직원에게 안 가요</small></summary><p class="brb">${esc(d.basis)}</p></details>` : ''}`;
    return `<div class="pn dr brp" role="dialog" aria-label="보내기 전 지시">${head}${said}${body}${ed === null ? ask : ''}${folk}${b.due ? `<p class="dimp">${mdw(b.due)}까지예요</p>` : ''}<div class="pf">${er}<footer><button type="button" class="bt ok" data-brk="send"${dis}>${go}</button><button type="button" class="bt sm" data-brk="ed"${dis}>${ed === null ? '고치기' : '원래대로'}</button><button type="button" class="bt sm" data-brk="drop"${dis}>거두기</button></footer></div></div>`;
  }
  const close = () => { id = 0; ed = null; say = ''; own = undefined; };
  const open = (i) => { close(); id = i; };
  /* 일 시키기에서 적으신 것. 끝나면 판을 닫고, 위의 "보내기 전 지시"에 보인다 */
  const add = (p, clear) => run(() => api.call('flow_brief_add', { p }), async (r) => { clear(); await read(); await done(S && S.ring ? 'Claude가 보고 있어요. 지시서가 되면 알려 드려요' : '적어 두었어요. 다음 매시 28분에 Claude가 읽어요', null, false); return r; });
  function click(d) {
    if (d.br) { open(+d.br); return 'open'; } if (!d.brk || !id) return false; const b = of(id); if (!b) return false;
    if (d.brk === 'own') { own = d.v; render(); return true; }
    if (d.brk === 'ed') { ed = ed === null ? (b.draft || {}).body || '' : null; render(); if (ed !== null) { const t = host.querySelector('.bre'); if (t) t.focus({ preventScroll: true }); } return true; }
    if (d.brk === 'say') { const i = id, t = say.trim(); if (!t) return true; run(() => api.call('flow_brief_say', { p_id: i, p_text: t }), async () => { close(); await read(); await done('Claude가 다시 보고 있어요', null, false); }); return true; }
    if (d.brk === 'drop') { const i = id; run(() => api.call('flow_brief_drop', { p_id: i }), async () => { close(); await read(); await done('거뒀어요. 직원에게는 안 갔어요', null, { ids: [], say: '다시 꺼냈어요', run: async () => { await api.call('flow_brief_drop', { p_id: i, p_back: true }); await read(); } }); }); return true; }
    if (d.brk === 'send' || d.brk === 'quick') {
      const i = id, q = d.brk === 'quick', w = who(b), o = name(w), me = w && w === (D() || {}).me, p = q ? { quick: true, owner: w } : { rev: b.rev, title: b.draft.title, text: (ed === null ? b.draft.body : ed).trim(), owner: w };
      run(() => api.call('flow_brief_send', { p_id: i, p }), async (r) => { close(); await read(); await done(me ? '내 할 일에 넣었어요' : o ? `${o} 님에게 보냈어요` : '올렸어요. 담당을 정하시면 시작돼요', [r.id], false, r.id); }); return true;
    }
    return false;
  }
  function input(t) { const k = t.dataset.brt; if (!k) return false; if (k === 'ed') ed = t.value; else { say = t.value; const b = host.querySelector('[data-brk="say"]'); if (b) b.disabled = !say.trim(); } return true; }
  const foot = (ok, bz) => `<button type="button" class="bt ok" data-bradd="1" ${ok && !bz ? '' : 'disabled'}>Claude에게 먼저 보이기</button><button type="button" class="bt" data-add="1" ${ok && !bz ? '' : 'disabled'}>바로 보내기</button>`;
  const typed = () => ed !== null || !!say;
  return { on, read, strip, draw, click, input, add, foot, close, open, typed, isOpen: () => !!id && !!of(id), stop: () => { gone = true; clearTimeout(tm); } };
}
