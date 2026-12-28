// ============================================
// 승인하기 — 그림에서 누르고, 승인하면 다음 일이 이어진다. 화면은 src/flow/board.js
// ============================================
import React, { useEffect, useRef } from 'react';
import '../flow/board.css';
import '../flow/talk.css';
import '../flow/lanes.css';
import { startBoard } from '../flow/board.js';
import { flowList, flowCall, flowPulse, flowSheet, flowTalks, cardStatus, wallToday } from '../ops';

export default function Flow() {
  const host = useRef(null);
  useEffect(() => { const b = startBoard(host.current, { list: flowList, call: flowCall, status: cardStatus, wall: wallToday, pulse: flowPulse, sheet: flowSheet, talks: flowTalks }); return () => b.stop(); }, []);
  return <div ref={host} />;
}
