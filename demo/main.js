// ============================================
// 시험판 화면. 진짜 화면 코드(src/flow)를 가짜 서버(server.js)에 붙인다
//   주소: ?s=상황 (data.js의 SCENES) · &w=390 이면 그 폭의 틀 안에 띄운다(&h=900 으로 높이도) · &as=s1 이면 직원(김담당)이 보는 화면
//   진짜 화면(Layout.jsx)처럼 왼쪽 200px은 메뉴 자리로 비우고 같은 여백을 둔다. 그래서 창 폭이 같으면 나무의 폭도 진짜와 같다
//   맨 아래 막대는 시험판 도구다. 대표 화면이 아니다
// ============================================
import css from '../src/flow/board.css' with { type: 'text' };
import bar from './demo.css' with { type: 'text' };
import { startBoard } from '../src/flow/board.js';
import { makeServer } from './server.js';
import { scenario, fromFiles, SCENES } from './data.js';

const Q = new URLSearchParams(location.search), sc = SCENES.some((x) => x[0] === Q.get('s')) ? Q.get('s') : 'morning', wid = Math.max(0, Math.min(2400, +Q.get('w') || 0)), hei = Math.max(0, Math.min(3000, +Q.get('h') || 0)), framed = Q.get('frame') === '1', as = ['s1', 's2'].includes(Q.get('as')) ? Q.get('as') : '';
const WK = '일월화수목금토', dayText = (d) => `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style><style>${bar}</style>`);
const root = document.getElementById('app');

/* 화면 하나를 띄운다. 틀 안(frame=1)이거나, 틀 없이 넓게 볼 때 */
function mount(host) {
  let server, board;
  const start = (S) => { if (board) board.stop(); if (as) S.me = as; server = makeServer(S); board = startBoard(host, server.api, { now: () => new Date(server.S.now), every: 20000, wait: 700, bottom: framed ? 0 : 46 }); };
  start(scenario(sc));
  return { day: () => dayText(server.S.now), reset: () => start(scenario(sc)), files: (flow, wall) => start(fromFiles(flow, wall)),
    async tick() { server.tick(); await board.wall(); await board.load(); } };
}

/* 진짜 화면의 틀: 메뉴 자리와 본문 */
const shell = (cls) => { root.className = cls; root.innerHTML = '<div class="menu" aria-hidden="true"><b>메뉴 자리</b><span>진짜 화면에서는 여기에 메뉴가 있어요</span></div><div class="main"><div></div></div>'; return root.querySelector('.main > div'); };
if (framed) window.demo = mount(shell('page in'));
else {
  let demo;
  if (wid) { root.className = 'stage'; root.innerHTML = `<iframe title="시험판 화면" class="${wid <= 820 ? 'phone' : ''}" style="width:${wid}px${hei ? `;height:${hei}px` : ''}" src="?s=${sc}&frame=1${as ? `&as=${as}` : ''}"></iframe>`; }
  else demo = mount(shell('page'));
  const target = () => demo || (root.querySelector('iframe').contentWindow || {}).demo, link = (w, t) => `<a href="?s=${sc}${w ? `&w=${w}` : ''}${as ? `&as=${as}` : ''}" aria-current="${wid === w}">${t}</a>`;
  document.body.insertAdjacentHTML('beforeend', `<div class="dbar" role="group" aria-label="시험판 도구"><b>시험판</b><span>지어낸 자료예요. 누른 것은 이 브라우저 안에서만 바뀌어요.</span>
    <label>상황 <select id="d-sc">${SCENES.map(([k, t]) => `<option value="${k}" ${k === sc ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <span class="ws">폭 ${link(0, '넓게')}${link(1366, '1366')}${link(390, '휴대폰')}</span>
    <button type="button" id="d-tick">하루 넘기기 ▶ <i id="d-day"></i></button><button type="button" id="d-reset">처음으로</button>
    <span class="fs">진짜 자료로 보기 <label>할 일 <input type="file" id="d-f1" accept=".json,application/json"></label><label>매출 <input type="file" id="d-f2" accept=".json,application/json"></label><i id="d-msg"></i></span></div>`);
  const $ = (s) => document.querySelector(s), show = () => { const t = target(); $('#d-day').textContent = t ? `지금 ${t.day()}` : ''; };
  $('#d-sc').addEventListener('change', (e) => { location.search = `?s=${e.target.value}${wid ? `&w=${wid}` : ''}${as ? `&as=${as}` : ''}`; });
  $('#d-tick').addEventListener('click', async () => { const t = target(); if (t) { await t.tick(); show(); } });
  $('#d-reset').addEventListener('click', () => { const t = target(); if (t) { t.reset(); show(); } });
  const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { try { ok(JSON.parse(r.result)); } catch (e) { no(e); } }; r.onerror = no; r.readAsText(f); });
  const files = async () => { const a = $('#d-f1').files[0], b = $('#d-f2').files[0]; if (!a || !b) { $('#d-msg').textContent = a || b ? '두 파일을 모두 골라 주세요' : ''; return; }
    try { const [flow, wall] = await Promise.all([read(a), read(b)]); if (!flow.cards || !wall.data) throw new Error('모양이 달라요'); target().files(flow, wall); $('#d-msg').textContent = '넣은 자료로 보는 중'; show(); } catch (e) { $('#d-msg').textContent = '읽지 못했어요. flow_list와 wall_today 결과인지 봐 주세요'; } };
  $('#d-f1').addEventListener('change', files); $('#d-f2').addEventListener('change', files);
  if (wid) root.querySelector('iframe').addEventListener('load', show); show();
}
