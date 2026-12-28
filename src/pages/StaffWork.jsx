// ============================================
// 직원의 "오늘의 작업"
//   대표님과 같은 나무 화면을 담당 브랜드만으로 본다. 화면은 src/flow/board.js 하나이고, 서버가 직원에게는 담당 브랜드의 자료만 준다.
//   아직 직원에게 열지 않았으면(서버가 "아직 대표님만 쓰는 화면이에요"라고 답한다) 예전 화면(Work.jsx)을 그대로 보여 준다.
//   열리면 따라간다: 예전 화면을 보는 동안 2분마다, 그리고 이 창으로 돌아올 때 다시 묻는다.
//   이 브라우저에서 나무 화면이 열린 적이 있으면(SEEN) 다음에 열 때는 묻기 전에 나무 틀부터 띄운다: 메뉴 색과 "불러오는 중" 글이 깜빡이지 않는다.
//   그사이 닫혔으면 나무가 처음 읽을 때 알게 되어 예전 화면으로 돌아간다(표시도 지운다).
// ============================================
import React, { useCallback, useEffect, useRef, useState } from 'react';
import '../flow/board.css';
import '../flow/talk.css';
import '../flow/lanes.css';
import { startBoard } from '../flow/board.js';
import { C } from '../config';
import { flowList, flowCall, flowPulse, flowTalks, cardStatus, wallToday, staffShut } from '../ops';
import Work from './Work';

let LAST = '';   // 이 창에서 마지막으로 확인한 쪽: 'tree' 나무 화면, 'old' 예전 화면. 다른 메뉴에 다녀와도 깜빡이지 않는다
const SEEN = 'oha_staff_tree';   // 이 브라우저에서 직원 나무 화면이 열린 적이 있다는 표시(값은 '1'뿐이다. 자료는 넣지 않는다)
const seen = () => { try { return window.localStorage.getItem(SEEN) === '1'; } catch { return false; } };
const mark = (on) => { try { if (on) window.localStorage.setItem(SEEN, '1'); else window.localStorage.removeItem(SEEN); } catch { /* 저장을 막아 둔 브라우저: 표시 없이 매번 묻는다 */ } };
/* 서버가 직원에게 나무 화면용으로 준 답인지: 직원이고 담당 브랜드(mine)를 함께 준다. 서버가 아직 예전 것이면 mine이 없다 */
const forStaff = (d) => !!d && d.admin === false && Array.isArray(d.mine);

function Tree({ first, onShut }) {
  const host = useRef(null);
  useEffect(() => {
    /* 미리 읽어 둔 첫 답이 있으면 그것부터 쓴다(같은 것을 두 번 읽지 않는다)
       직원 화면은 시트 상태(flow_sheet)를 부르지 않는다: 서버가 대표님에게만 준다. 승인, 미루기, 맡기기도 서버가 막고 화면에 단추가 없다 */
    /* 읽은 답이 직원용 모양이 아니면 닫힌 것으로 본다(서버가 하는 말과 같은 말로 알려 아래 shut이 예전 화면으로 돌린다). 나무는 담당 브랜드를 모르는 채로 그리지 않는다 */
    const list = async () => { const d0 = first.current; first.current = null; const d = d0 || await flowList(); if (!forStaff(d)) throw new Error('아직 대표님만 쓰는 화면이에요'); return d; };
    const b = startBoard(host.current, { list, call: flowCall, status: cardStatus, wall: wallToday, pulse: flowPulse, talks: flowTalks }, { shut: (e) => { if (!staffShut(e)) return false; onShut(); return true; } });
    return () => b.stop();
  }, [first, onShut]);
  return <div ref={host} />;
}

export default function StaffWork({ onMode, landed }) {   // landed: 로그인하자마자 저절로 온 것(App.jsx). 아직 안 열렸으면 App이 홈으로 보내므로 예전 화면을 띄우지 않는다
  const [mode, setMode] = useState(() => LAST || (seen() ? 'tree' : ''));   // '' 아직 모름 · 'tree' · 'old'. 전에 나무가 열린 적이 있는 브라우저는 나무부터
  const [err, setErr] = useState(null);
  const first = useRef(null), at = useRef(0), live = useRef(true);
  const put = useCallback((m) => { LAST = m; mark(m === 'tree'); if (live.current) setMode(m); }, []);
  const shut = useCallback(() => put('old'), [put]);
  /* 어느 쪽인지 서버에 묻는다. 담당 브랜드(mine)를 함께 주는 서버일 때만 나무 화면으로 간다(서버가 아직 예전 것이어도 화면이 깨지지 않게)
     방금(5초 안에) 물었으면 다시 묻지 않는다. "다시 열기"를 누른 것은 언제나 묻는다 */
  const ask = useCallback(async (force) => {
    if (!force && Date.now() - at.current < 5000) return;
    at.current = Date.now();
    try {
      const d = await flowList();
      if (forStaff(d)) { first.current = d; if (live.current) setErr(null); put('tree'); } else put('old');
    } catch (e) { if (staffShut(e)) put('old'); else if (live.current) setErr(e); }
  }, [put]);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { if (onMode) onMode(mode); }, [mode, onMode]);
  /* 나무 화면을 보는 동안에는 나무가 스스로 읽는다(닫히면 shut이 예전 화면으로 돌린다). 그 밖에는 여기서 묻는다:
     아직 모르면 곧바로와 15초마다, 예전 화면을 보는 동안에는 열 때 한 번과 2분마다, 그리고 이 창으로 돌아올 때 */
  useEffect(() => {
    if (mode === 'tree') return undefined;
    const go = () => { if (!document.hidden) ask(); };
    go();
    const t = setInterval(go, mode ? 12e4 : 15e3);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); };
  }, [mode, ask]);

  if (mode === 'tree') return <Tree first={first} onShut={shut} />;
  if (mode === 'old') return landed ? null : <Work />;
  if (err) return (
    <div style={{ background: C.sf, border: `1px solid ${C.bd}`, borderRadius: 14, padding: 40, textAlign: 'center' }}>
      <div style={{ fontSize: 17, fontWeight: 700 }}>{err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</div>
      <div style={{ color: C.txd, margin: '8px 0 18px' }}>{err.message}</div>
      <button type="button" style={{ border: 'none', borderRadius: 9, background: C.ac, color: '#fff', fontWeight: 700, fontSize: 14, minHeight: 44, padding: '0 18px', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => ask(true)}>다시 열기</button>
    </div>
  );
  return <div style={{ padding: 40, color: C.txd }}>할 일을 불러오는 중이에요</div>;
}
