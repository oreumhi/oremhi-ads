// ============================================
// 관제 화면 — 노트북에 늘 켜 두는 화면. 브랜드가 저절로 한 장씩 넘어간다
//   사이드바 없이 화면 전체를 쓴다. 글자 크기를 화면에 맞추려고 html 크기를 바꾸므로
//   전용 CSS는 이 화면이 열려 있을 때만 넣고 닫을 때 뺀다.
// ============================================

import React, { useEffect, useRef, useState } from 'react';
import css from '../wall/wall.css?inline';
import flowCss from '../wall/flow.css?inline';
import { startWall } from '../wall/engine.js';
import { toFlow } from '../flow/wallflow.js';
import { wallAll, wallLive } from '../ops';

// 업무 진행도까지 붙은 자료. 직원에게는 서버가 담당 브랜드만으로 줄여 보낸다("scope":"mine")
const read = async () => { const p = await wallAll(); return p && p.flow ? { ...p, flow: toFlow(p.flow, new Date(), p.scope === 'mine') } : p; };
/* 직원인데 보여 줄 브랜드가 없을 때: 담당 브랜드가 아직 없거나, 담당 브랜드에 매출 자료가 아직 없다. 빈 장면을 돌리지 않고 까닭을 말한다 */
const empty = (p) => (p.scope !== 'mine' || (p.data.brands || []).length ? null : (p.data.none || []).length
  ? { title: '담당 브랜드의 매출 자료가 아직 없어요', text: '자료가 들어오면 담당 브랜드만 여기에 보여요.' }
  : { title: '아직 담당 브랜드가 없어요', text: '담당 브랜드는 설정에서 대표님이 정해요. 정해지면 담당 브랜드만 여기에 보여요.' });

const FONTS = ['https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css', 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&display=swap'];

export default function Wall({ onExit }) {
  const host = useRef(null);
  const [state, setState] = useState({ step: 'load' });   // load | run | wait
  const [round, setRound] = useState(0);

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = css + flowCss;
    const links = FONTS.map((href) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; return l; });
    links.forEach((l) => document.head.appendChild(l));
    document.head.appendChild(style);
    return () => { style.remove(); links.forEach((l) => l.remove()); };
  }, []);

  useEffect(() => {
    let wall = null, gone = false, again = 0;
    (async () => {
      try {
        const p = await read();
        if (gone) return;
        if (!p || !p.data) { setState({ step: 'wait', title: '아직 계산된 자료가 없어요', text: '새벽 자료가 들어오면 아침 7시쯤 저절로 떠요.' }); again = setTimeout(() => setRound((n) => n + 1), 3e5); return; }
        const none = empty(p);
        if (none) { setState({ step: 'wait', ...none }); again = setTimeout(() => setRound((n) => n + 1), 3e5); return; }
        setState({ step: 'run' });
        wall = startWall(host.current, p, { onExit, load: read, live: wallLive });
      } catch (e) {
        if (gone) return;
        const gate = e.kind === 'gate';
        setState({ step: 'wait', title: gate ? '로그인이 필요해요' : '화면을 열지 못했어요', text: e.message });
        if (!gate) again = setTimeout(() => setRound((n) => n + 1), 6e4);   // 새벽에 잠깐 끊겨도 스스로 돌아오게
      }
    })();
    return () => { gone = true; clearTimeout(again); if (wall) wall.stop(); };
  }, [round, onExit]);

  return (
    <div className="wallhost">
      <div ref={host} className="wallhost" hidden={state.step !== 'run'} />
      {state.step === 'load' && <div className="wait"><b>관제 화면을 여는 중이에요</b></div>}
      {state.step === 'wait' && (
        <div className="wait">
          <b>{state.title}</b>
          <span>{state.text}</span>
          <div style={{ display: 'flex', gap: '1.2rem' }}>
            <button type="button" onClick={() => { setState({ step: 'load' }); setRound((n) => n + 1); }}>다시 열기</button>
            {onExit && <button type="button" onClick={onExit}>대시보드로</button>}
          </div>
        </div>
      )}
    </div>
  );
}
