// ============================================
// 관제 화면 돌리기
//   타이머 하나로 장면을 바꿔 끼우기만 한다. 며칠 켜 둬도 쌓이지 않는다.
//   새 자료가 오면 지금 장면이 끝날 때 갈아 끼운다.
// ============================================
import { buildWall } from './scenes.js';

const CTL = [['prev', '이전 장면'], ['pause', '멈춤'], ['next', '다음 장면'], ['skip', '다음 브랜드'], ['pin', '이 브랜드만'], ['night', '밤 화면'], ['full', '전체 화면'], ['exit', '대시보드로']];
const SHELL = `<div id="wall">
<header><img src="/logo.png" alt="오름히"><span class="asof" id="asof"></span><span class="next" id="next"></span><span class="date" id="date"></span><span class="clock n" id="clock"></span></header>
<div id="net" role="status" hidden></div><main id="stage"></main><nav id="strip" aria-label="브랜드"></nav><footer id="foot"></footer></div>
<div id="ctl">${CTL.map(([k, t]) => `<button id="b-${k}" type="button">${t}</button>`).join('')}</div><div id="say" role="status" hidden></div>`;
const KEY = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowDown: 'skip', ' ': 'pause', p: 'pin', P: 'pin', n: 'night', N: 'night', f: 'full', F: 'full' };

/**
 * @param host    그릴 자리
 * @param payload wall_today()의 답
 * @param opt     { onExit, load: () => 새 payload 또는 null, live: () => wall_live()의 답, pollMs }
 * @returns { stop }
 */
export function startWall(host, payload, opt = {}) {
  host.innerHTML = SHELL;
  const $ = (id) => host.querySelector('#' + id);
  const root = document.documentElement, body = document.body;
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W, btns = [], pending = null, stopped = false, trouble = '';
  let i = 0, past = 0, step = 0, mode = 'run', until = 0, cur = null, t0 = Date.now(), nightSet = null, lastMove = Date.now(), swap = 0, sayT = 0;
  let stamp = '', alarmQ = [], alarmAt = {}, inAlarm = false, lock = null;

  const load = (p) => {
    payload = p;
    stamp = `${p.at}|${p.notes_at || ''}`;
    W = buildWall(p);
    $('strip').innerHTML = W.strip;
    $('foot').innerHTML = W.foot;
    btns = [...host.querySelectorAll('#strip button')];
    queueAlarm(W.off);
  };
  // 비즈머니가 떨어져 광고가 꺼진 곳: 바로 한 번, 그 뒤로는 10분마다
  function queueAlarm(off) {
    const names = (off || []).map((x) => x.brand);
    Object.keys(alarmAt).forEach((k) => { if (!names.includes(k)) delete alarmAt[k]; });
    alarmQ = (off || []).filter((x) => !alarmAt[x.brand] || Date.now() - alarmAt[x.brand] > 6e5);
  }

  const mark = () => $('stage').querySelectorAll('[data-s]').forEach((e) => e.classList.toggle('on', +e.dataset.s === step));
  const nextText = () => {
    if (inAlarm) return '';
    const n = W.ORDER[(i + 1) % W.ORDER.length];
    return mode === 'pin' ? (cur.id === '진행도' ? '진행도만 보는 중' : '이 브랜드만 보는 중') : mode === 'pause' ? '멈춤' : `다음 <b>${n.id === cur.id ? n.k : n.id}</b>`;
  };
  const paint = (x) => {
    $('stage').innerHTML = x.h();
    $('stage').classList.remove('out');
    mark();
    const s = $('steps');
    if (s) s.innerHTML = x.all.map((k, j) => `<i class="${j === x.n ? 'on' : j < x.n ? 'past' : ''}">${k}</i>`).join('');
    btns.forEach((b) => { const on = b.dataset.go === x.id; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    $('next').innerHTML = nextText();
  };
  const show = (x, now) => {
    cur = x; past = 0; step = 0; clearTimeout(swap);
    if (now || still) paint(x);
    else { $('stage').classList.add('out'); swap = setTimeout(() => { if (!stopped) paint(x); }, 450); }
  };
  const first = (n) => W.ORDER.findIndex((x) => x.id === n);
  const go = (k, now) => {
    inAlarm = false;
    if (pending) {                                  // 새 자료로 갈아 끼우기. 보던 브랜드가 있으면 그 자리에서 이어 감
      const id = W.ORDER[(k + W.ORDER.length) % W.ORDER.length].id, kk = W.ORDER[(k + W.ORDER.length) % W.ORDER.length].k;
      load(pending); pending = null;
      const j = W.ORDER.findIndex((x) => x.id === id && x.k === kk);
      k = j >= 0 ? j : Math.max(0, first(id));
      tell('새 자료로 바꿨어요');
    }
    i = (k + W.ORDER.length) % W.ORDER.length;
    if (alarmQ.length) {
      const o = alarmQ.shift();
      alarmAt[o.brand] = Date.now(); inAlarm = true;
      return show({ id: '긴급', k: '긴급', st: [20000], ms: 20000, h: () => W.alarm(o) }, true);
    }
    return show(W.ORDER[i], now);
  };
  const skipTo = () => { let k = i; const n = W.ORDER[i].id; while (W.ORDER[k % W.ORDER.length].id === n && k < i + W.ORDER.length) k++; return k; };
  const forward = (now) => {
    if (inAlarm) return go(i, now);
    if (mode === 'pin') { const n = W.ORDER[(i + 1) % W.ORDER.length]; return go(n.id === cur.id && n.n ? i + 1 : Math.max(0, first(cur.id)), now); }
    return go(i + 1, now);
  };
  function tell(t) { $('say').textContent = t; $('say').hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { if (!stopped) $('say').hidden = true; }, 3500); }
  const setMode = (m, ms, t) => {
    mode = m; until = ms ? Date.now() + ms : 0;
    $('b-pause').setAttribute('aria-pressed', m === 'pause'); $('b-pin').setAttribute('aria-pressed', m === 'pin');
    if (cur) $('next').innerHTML = nextText();
    if (t) tell(t);
  };
  const night = () => { const h = new Date().getHours(), on = nightSet === null ? h >= 22 || h < 7 : nightSet; root.classList.toggle('night', on); $('b-night').setAttribute('aria-pressed', on); };
  const clock = () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0'), t = `${p(d.getHours())}:${p(d.getMinutes())}`;
    if ($('clock').textContent === t && $('asof').dataset.day === W.dayText) return;
    $('clock').textContent = t;
    $('date').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;
    const old = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - W.day) / 864e5), late = old > 2 || (old === 2 && d.getHours() >= 9);
    $('asof').dataset.day = W.dayText;
    $('asof').className = 'asof' + (late ? ' old' : '');
    $('asof').innerHTML = late ? `성과 <b>${W.dayText}까지, ${old}일 전 자료</b>` : `성과 <b>${W.dayText}까지</b> · 하루치가 다음 날 새벽에 들어와요`;
    night();
    const m = Math.floor(d.getMinutes() / 3) % 4;   // 같은 자리에 오래 켜 둔 자국이 남지 않게 3분마다 2px
    $('wall').style.transform = `translate(${[0, 2, 2, 0][m]}px,${[0, 0, 2, 2][m]}px)`;
  };
  const tick = () => {
    const n = Date.now(), dt = Math.min(n - t0, 2000);
    t0 = n; clock();
    if (until && n > until) setMode('run', 0, '다시 돌아가요');
    if (alarmQ.length && !inAlarm) go(i, true);
    if (mode !== 'pause' || inAlarm) {
      past += dt;
      const a = $('arc');
      if (a) a.setAttribute('stroke-dashoffset', (276.5 * Math.min(1, past / cur.ms)).toFixed(1));
      if (past >= cur.ms) forward();
      else { let s = 0, q = cur.st[0]; while (past >= q && s < cur.st.length - 1) q += cur.st[++s]; if (s !== step) { step = s; mark(); } }
    }
    body.classList.toggle('idle', n - lastMove > 4000);
  };
  const net = () => {
    const off = navigator.onLine === false;
    $('net').hidden = !off && !trouble;
    $('net').textContent = off ? '인터넷이 끊겼어요. 마지막으로 받은 자료를 보여 드리고 있어요' : trouble;
  };
  // 새 자료가 있는지 묻기. 실패하면 화면은 그대로 두고 띠로만 알린다
  const poll = async () => {
    if (stopped || !opt.live) return;
    try {
      const l = await opt.live();
      if (stopped) return;
      trouble = '';
      if (`${l.at}|${l.notes_at || ''}` !== stamp) { const p = await opt.load(); if (!stopped && p && p.data) { stamp = `${l.at}|${l.notes_at || ''}`; pending = p; } }
      else queueAlarm(l.off);
    } catch (e) {
      const d = new Date();
      if (!trouble) trouble = `${d.getHours()}시 ${d.getMinutes()}분부터 새 자료를 못 받고 있어요. 마지막으로 받은 자료예요`;
    }
    if (!stopped) net();
  };
  const wake = async () => { try { if (document.visibilityState === 'visible' && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch { /* 화면 꺼짐 막기를 못 해도 화면은 돈다 */ } };
  const full = () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen && root.requestFullscreen();
    const no = () => tell('여기서는 안 돼요. 키보드 F11을 누르세요');
    if (p && p.catch) p.catch(no); else if (!p) no();
    wake();
  };
  const act = {
    prev: () => go(i - 1, true), next: () => (inAlarm ? go(i, true) : go(i + 1, true)), skip: () => { if (mode === 'pin') setMode('run', 0); go(skipTo(), true); },
    pause: () => (mode === 'pause' ? setMode('run', 0, '다시 돌아가요') : setMode('pause', 3e5, '멈췄어요. 5분 뒤 저절로 다시 돌아가요')),
    pin: () => (mode === 'pin' ? setMode('run', 0, '다시 돌아가요') : setMode('pin', 0, '이 브랜드만 계속 보여요. 다시 누르면 풀려요')),
    night: () => { nightSet = !root.classList.contains('night'); night(); }, full, exit: () => opt.onExit && opt.onExit(),
  };
  if (!opt.onExit) $('b-exit').hidden = true;
  CTL.forEach(([k]) => { $('b-' + k).onclick = act[k]; });
  $('strip').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const k = first(b.dataset.go); if (k < 0) return;
    if (mode !== 'run') setMode('run', 0);
    tell(`${b.dataset.n}부터 이어서 보여 드려요`); go(k, true);
  };
  const onKey = (e) => { lastMove = Date.now(); const k = KEY[e.key]; if (!k || e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.closest && e.target.closest('button'))) return; e.preventDefault(); act[k](); };
  const onMove = () => { lastMove = Date.now(); };
  window.addEventListener('keydown', onKey);
  ['pointermove', 'pointerdown'].forEach((x) => window.addEventListener(x, onMove));
  window.addEventListener('online', net); window.addEventListener('offline', net);
  document.addEventListener('visibilitychange', wake);

  load(payload); clock(); net(); wake(); go(opt.start ? Math.max(0, first(opt.start)) : 0, true);
  if (opt.pin) setMode('pin', 0);
  const timer = setInterval(tick, 250), pollTimer = setInterval(poll, opt.pollMs || 3e5);
  return {
    alarm: (off) => queueAlarm(off),   // 확인용
    jump(id, k) { const j = W.ORDER.findIndex((x) => x.id === id && (!k || x.k === k)); if (j >= 0) go(j, true); },
    list: (id) => W.ORDER.filter((x, j) => x.id === id && W.ORDER.findIndex((y) => y.id === id && y.k === x.k) === j).map((x) => x.k),
    stop() {
      stopped = true;
      clearInterval(timer); clearInterval(pollTimer); clearTimeout(swap); clearTimeout(sayT);
      window.removeEventListener('keydown', onKey);
      ['pointermove', 'pointerdown'].forEach((x) => window.removeEventListener(x, onMove));
      window.removeEventListener('online', net); window.removeEventListener('offline', net);
      document.removeEventListener('visibilitychange', wake);
      if (lock) lock.release().catch(() => {});
      root.classList.remove('night'); body.classList.remove('idle'); host.innerHTML = '';
    },
  };
}
