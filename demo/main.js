// ============================================
// 시험판 화면. 진짜 화면 코드(src/flow)를 가짜 서버(server.js)에 붙인다
//   주소: ?s=상황 (data.js의 SCENES) · &w=390 이면 그 폭의 틀 안에 띄운다(&h=900 으로 높이도) · &as=s1 이면 직원(김담당)이 보는 화면, s2 이담당, s3 담당 브랜드가 아직 없는 직원
//   보는 사람은 맨 아래 막대의 "보는 사람"에서도 고른다. 직원이 보는 화면은 새 디자인에만 있다: 지금 정식(&live=1)에서는 대표님 화면만 보이고, 직원으로 보는 동안에는 디자인 고르기와 진짜 자료 넣기를 감춘다
//   직원이 보는 화면은 대표님과 같은 나무에 담당 브랜드만 보인다(가짜 서버가 진짜 서버처럼 줄여 준다). 하루를 넘기면 그사이 대표님이 승인하신 것처럼 내 일 두 건이 승인되어 내려온다
//   진짜 화면(Layout.jsx)처럼 왼쪽 200px은 메뉴 자리로 비우고 같은 여백을 둔다. 그래서 창 폭이 같으면 나무의 폭도 진짜와 같다. 메뉴 자리의 색과 맨 위 로고도 진짜 화면 그대로다(회사 사이트에 맞춘 것은 나무 화면뿐)
//   맨 아래 막대는 시험판 도구다. 대표 화면이 아니다. 막대 높이만큼 본문 아래를 비워 진짜 화면의 맨 아래를 가리지 않는다. "시트에 한 줄 적기"는 구글 시트에 적은 것처럼 몇 초 뒤 새 일을 들여보낸다(상황 sheet)
//   시험판은 시트 주소를 열지 않는다(지어낸 주소다). 대신 막대에 그렇게 적는다
//   틀 안(&w=)에서는 틀이 창보다 커서 바깥 창이 스크롤되면 틀의 위나 아래가 가려진다. 가려진 높이를 화면에 알려 알림과 말풍선이 보이는 곳 안에 뜨게 한다(진짜 화면은 틀이 없어 늘 0이다)
//   &live=1 이면 지금 정식 화면의 디자인(claude/tree의 src/flow)을 같은 지어낸 자료로 띄운다(public/demo/live.js. build.sh가 따로 묶는다). 새 디자인과 나란히 견줄 때 쓴다
//   나무 화면에서는 메뉴 자리도 나무 화면과 같은 숯색이다(진짜 화면의 Layout.jsx와 같게. 직원이 보는 화면도 같다). 지금 정식 디자인(&live=1)은 남색 그대로
// ============================================
import css from '../src/flow/board.css' with { type: 'text' };
import bar from './demo.css' with { type: 'text' };
import { startBoard } from '../src/flow/board.js';
import { makeServer } from './server.js';
import { scenario, fromFiles, SCENES, VIEWERS } from './data.js';

const LIVE = typeof DEMO_LIVE !== 'undefined' && !!DEMO_LIVE;   // 지금 정식 디자인으로 묶은 것(build.sh)
const Q = new URLSearchParams(location.search), more = LIVE ? '&live=1' : '', sc = SCENES.some((x) => x[0] === Q.get('s')) ? Q.get('s') : 'morning', wid = Math.max(0, Math.min(2400, +Q.get('w') || 0)), hei = Math.max(0, Math.min(3000, +Q.get('h') || 0)), framed = Q.get('frame') === '1', as = !LIVE && VIEWERS.some((v) => v[0] && v[0] === Q.get('as')) ? Q.get('as') : '';
const WK = '일월화수목금토', dayText = (d) => `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style><style>${bar}</style>`);
const root = document.getElementById('app');
/* 도구 막대의 높이. 막대가 두 줄이 되어도 진짜 화면의 맨 아래를 가리지 않게, 본문의 아래 여백과 말풍선이 뜨는 자리를 여기에 맞춘다 */
const barH = () => { const b = document.querySelector('.dbar'); return b ? b.offsetHeight : 46; };

/* 화면 하나를 띄운다. 틀 안(frame=1)이거나, 틀 없이 넓게 볼 때 */
function mount(host) {
  let server, board;
  const say = (t) => { const e = (framed ? parent : window).document.querySelector('#d-msg'); if (e) e.textContent = t; };
  /* 가려진 높이 [위, 아래]. 틀 없이 볼 때는 아래 도구 막대만. 틀 안에서는 바깥 창에서 잰 틀의 자리로 센다 */
  const fe = framed ? window.frameElement : null;
  const cut = () => { if (!fe) return [0, framed ? 0 : barH()]; const r = fe.getBoundingClientRect(), b = parent.document.querySelector('.dbar'), low = parent.innerHeight - (b ? b.offsetHeight : 0); return [Math.max(0, Math.round(-r.top - fe.clientTop)), Math.max(0, Math.round(r.bottom - fe.clientTop - low))]; };
  if (fe) { const poke = () => window.dispatchEvent(new Event('scroll')); parent.addEventListener('scroll', poke, { passive: true }); parent.addEventListener('resize', poke); window.addEventListener('pagehide', () => { parent.removeEventListener('scroll', poke); parent.removeEventListener('resize', poke); }); }   // 바깥 창이 움직이면 화면이 자리를 다시 잡는다
  const start = (S) => { if (board) board.stop(); if (as) S.me = as; server = makeServer(S); board = startBoard(host, server.api, { now: () => new Date(server.S.now), pulse: 1500, every: 20000, wait: 700, top: () => cut()[0], bottom: () => cut()[1], open: () => say('시험판이라 시트는 열지 않아요. 진짜 화면에서는 새 탭에서 열려요') }); };
  start(scenario(sc));
  return { day: () => dayText(server.S.now), reset: () => start(scenario(sc)), files: (flow, wall) => start(fromFiles(flow, wall)), lines: () => (server.S.lines || []).length, line: () => server.line(),
    async tick() { server.tick(); await board.wall(); await board.load(!!as); } };   // 직원이 보는 화면: 조용히 읽어서 "승인됐어요" 알림이 뜨게
}

/* 진짜 화면의 틀: 메뉴 자리와 본문 */
const shell = (cls) => { root.className = `${cls}${LIVE ? '' : ' oreum'}`; root.innerHTML = '<div class="menu" aria-hidden="true"><i class="lg"><img src="/logo.png" alt=""><small>오름히 운영시스템</small></i><b>메뉴 자리</b><span>진짜 화면에서는 여기에 메뉴가 있어요</span></div><div class="main"><div></div></div>'; return root.querySelector('.main > div'); };
if (framed) window.demo = mount(shell('page in'));
else {
  let demo;
  if (wid) { root.className = 'stage'; root.innerHTML = `<iframe title="시험판 화면" class="${wid <= 820 ? 'phone' : ''}" style="width:${wid}px${hei ? `;height:${hei}px` : ''}" src="?s=${sc}&frame=1${as ? `&as=${as}` : ''}${more}"></iframe>`; }
  else demo = mount(shell('page'));
  const target = () => demo || (root.querySelector('iframe').contentWindow || {}).demo, link = (w, t) => `<a href="?s=${sc}${w ? `&w=${w}` : ''}${as ? `&as=${as}` : ''}${more}" aria-current="${wid === w}">${t}</a>`, skin = (l, t) => `<a href="?s=${sc}${wid ? `&w=${wid}` : ''}${hei ? `&h=${hei}` : ''}${as ? `&as=${as}` : ''}${l ? '&live=1' : ''}" aria-current="${LIVE === l}">${t}</a>`;
  document.body.insertAdjacentHTML('beforeend', `<div class="dbar" role="group" aria-label="시험판 도구"><b>시험판</b><span>지어낸 자료예요. 누른 것은 이 브라우저 안에서만 바뀌어요.</span>
    <label>상황 <select id="d-sc">${SCENES.map(([k, t]) => `<option value="${k}" ${k === sc ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${LIVE ? '' : `<label>보는 사람 <select id="d-as">${VIEWERS.map(([k, t]) => `<option value="${k}" ${k === as ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
    <span class="ws">폭 ${link(0, '넓게')}${link(1366, '1366')}${link(390, '휴대폰')}</span>${as ? '' : `<span class="ws">디자인 ${skin(false, '새 디자인')}${skin(true, '지금 정식')}</span>`}
    <button type="button" id="d-tick">하루 넘기기 ▶ <i id="d-day"></i></button><button type="button" id="d-line" hidden>시트에 한 줄 적기 ▶</button><button type="button" id="d-reset">처음으로</button>
    <span class="fs">${as ? '' : '진짜 자료로 보기 <label>할 일 <input type="file" id="d-f1" accept=".json,application/json"></label><label>매출 <input type="file" id="d-f2" accept=".json,application/json"></label>'}<i id="d-msg"></i></span></div>`);
  const $ = (s) => document.querySelector(s), show = () => { const t = target(); $('#d-day').textContent = t ? `지금 ${t.day()}` : ''; $('#d-line').hidden = !(t && t.lines()); };
  $('#d-line').addEventListener('click', () => { const t = target(); if (!t) return; $('#d-msg').textContent = t.line() ? '시트에 적었어요. 몇 초 뒤 화면에 들어와요' : '더 적을 줄이 없어요'; show(); });
  $('#d-sc').addEventListener('change', (e) => { location.search = `?s=${e.target.value}${wid ? `&w=${wid}` : ''}${hei ? `&h=${hei}` : ''}${as ? `&as=${as}` : ''}${more}`; });
  if ($('#d-as')) $('#d-as').addEventListener('change', (e) => { location.search = `?s=${sc}${wid ? `&w=${wid}` : ''}${hei ? `&h=${hei}` : ''}${e.target.value ? `&as=${e.target.value}` : ''}`; });
  $('#d-tick').addEventListener('click', async () => { const t = target(); if (t) { await t.tick(); show(); } });
  $('#d-reset').addEventListener('click', () => { const t = target(); if (t) { t.reset(); $('#d-msg').textContent = ''; show(); } });
  const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { try { ok(JSON.parse(r.result)); } catch (e) { no(e); } }; r.onerror = no; r.readAsText(f); });
  const files = async () => { const a = $('#d-f1').files[0], b = $('#d-f2').files[0]; if (!a || !b) { $('#d-msg').textContent = a || b ? '두 파일을 모두 골라 주세요' : ''; return; }
    try { const [flow, wall] = await Promise.all([read(a), read(b)]); if (!flow.cards || !wall.data) throw new Error('모양이 달라요'); target().files(flow, wall); $('#d-msg').textContent = '넣은 자료로 보는 중'; show(); } catch (e) { $('#d-msg').textContent = '읽지 못했어요. flow_list와 wall_today 결과인지 봐 주세요'; } };
  if ($('#d-f1')) { $('#d-f1').addEventListener('change', files); $('#d-f2').addEventListener('change', files); }
  const fit = () => document.documentElement.style.setProperty('--dbar', `${barH()}px`); fit(); window.addEventListener('resize', fit); if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe($('.dbar'));
  if (wid) root.querySelector('iframe').addEventListener('load', show); show();
}
