// ============================================
// 레이아웃 (사이드바 + 반응형 + 사용자 정보)
// ============================================

import React, { useState, useEffect } from 'react';
import { C, TABS } from '../config';
import { hasSB } from '../store';
import CollectHealth from './CollectHealth';

export function Layout({ tab, setTab, currentUser, onLogout, staffTree, children }) {
  const [mobile, setMobile] = useState(false);
  const [menuOpen, setMenu] = useState(false);

  useEffect(() => {
    const check = () => setMobile(window.innerWidth < 768);
    check(); window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const go = (id) => { setTab(id); setMenu(false); };

  const roleName = currentUser?.role === 'admin' ? '관리자' : '직원';

  // 나무 화면(오늘의 작업)을 보고 있을 때만 메뉴와 휴대폰 위 띠를 나무 화면과 같은 숯색으로 (2026-12-28).
  // 나무 화면은 회사 사이트에 맞춘 숯색인데 메뉴만 남색이면 이음매가 보인다. 다른 탭은 지금 색 그대로다(나무를 떠나면 원래 색으로 돌아온다).
  // 직원도 나무 화면을 볼 때는 같다(staffTree). 아직 예전 화면(Work.jsx)을 보는 직원은 지금 색 그대로다.
  const oreum = tab === 'work' && (currentUser?.role === 'admin' || !!staffTree);
  const M = oreum
    ? { sf: '#1c1c1c', bd: 'rgba(255,255,255,0.12)', tx: '#ededed', txd: '#a6a6a6', txm: '#8f8f8f', ac: '#ffffff', on: 'rgba(255,255,255,0.1)' }
    : { sf: C.sf, bd: C.bd, tx: C.tx, txd: C.txd, txm: C.txm, ac: C.ac, on: C.ac + '18' };

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.tx, fontFamily: "'Noto Sans KR',-apple-system,sans-serif", fontSize: 14 }}>
      {/* 인쇄(PDF) 시 사이드바·상단바를 숨기고 본문을 종이 전체 폭으로.
          — 광고주 리포트 PDF에 메뉴가 같이 찍히는 문제 수정 (2026-08-04 대표님 지시) */}
      <style>{`@media print {
        .app-sidebar, .app-topbar { display: none !important; }
        .app-main { margin-left: 0 !important; padding: 0 !important; }
        .collect-health { display: none !important; }
      }`}</style>
      {/* 모바일 상단바 */}
      {mobile && (
        <div className={oreum ? 'app-topbar app-oreum' : 'app-topbar'} style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 50, background: M.sf, borderBottom: `1px solid ${M.bd}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 14px', zIndex: 20 }}>
          <button onClick={() => setMenu(!menuOpen)} style={{ background: 'none', border: 'none', color: M.tx, fontSize: 20, cursor: 'pointer' }}>{menuOpen ? '✕' : '☰'}</button>
          <img src="/logo.png" alt="오름히 운영시스템" onClick={() => go('home')} style={{ height: 22, display: 'block', cursor: 'pointer' }} />
          <div style={{ width: 28 }} />
        </div>
      )}

      {/* 오버레이 */}
      {mobile && menuOpen && <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 25 }} />}

      {/* 사이드바 */}
      <div className={oreum ? 'app-sidebar app-oreum' : 'app-sidebar'} style={{ width: 200, background: M.sf, borderRight: `1px solid ${M.bd}`, position: 'fixed', top: 0, left: mobile ? (menuOpen ? 0 : -200) : 0, bottom: 0, display: 'flex', flexDirection: 'column', zIndex: 30, transition: mobile ? 'left 0.25s' : 'none' }}>
        <div onClick={() => go('home')} title="홈으로" style={{ padding: '18px 14px 12px', borderBottom: `1px solid ${M.bd}`, cursor: 'pointer' }}>
          <img src="/logo.png" alt="오름히" style={{ height: 30, display: 'block' }} />
          <div style={{ fontSize: 10, color: M.txd, marginTop: 6 }}>오름히 운영시스템</div>
        </div>

        {/* 탭 메뉴 */}
        <div style={{ padding: '10px 6px', flex: 1 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => go(t.id)} style={{
              display: 'flex', alignItems: 'center', gap: 8, width: '100%',
              padding: '10px 12px', border: 'none', borderRadius: 8, cursor: 'pointer',
              fontSize: 13, marginBottom: 2,
              fontWeight: tab === t.id ? 600 : 400,
              background: tab === t.id ? M.on : 'transparent',
              color: tab === t.id ? M.ac : M.txd,
            }}>
              <span style={{ fontSize: 15 }}>{t.icon}</span>{t.label}
            </button>
          ))}
        </div>

        {/* 사용자 정보 + 로그아웃 */}
        <div style={{ padding: '10px 12px', borderTop: `1px solid ${M.bd}` }}>
          {currentUser && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: M.tx }}>{currentUser.name}</div>
              <div style={{ fontSize: 10, color: M.txd }}>{roleName} · {currentUser.username}</div>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 10, color: M.txm }}>💾 {hasSB ? '☁️ 클라우드' : '📱 로컬'}</span>
            {onLogout && (
              <button onClick={onLogout} style={{ background: 'none', border: `1px solid ${M.bd}`, borderRadius: 5, padding: '3px 8px', color: M.txd, cursor: 'pointer', fontSize: 10 }}>
                로그아웃
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 메인 */}
      <div className="app-main" style={{ marginLeft: mobile ? 0 : 200, padding: mobile ? '64px 14px 20px' : '20px 24px', minHeight: '100vh' }}>
        {/* 수집이 멈추면 이 아래 모든 숫자가 거짓이 된다 — 그래서 홈이 아니라 모든 화면 맨 위 (2026-09-21) */}
        <div className="collect-health">
          <CollectHealth isAdmin={currentUser?.role === 'admin'} />
        </div>
        {children}
      </div>
    </div>
  );
}
