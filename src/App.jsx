// ============================================
// 메인 앱 v2 - 다중 사용자 시스템
//
// 흐름:
//   URL이 /share/CODE → 공유 링크 모드 (클라이언트)
//   그 밖 → 회사 구글 계정 로그인 → 역할에 따라 메뉴 표시
//
// 역할:
//   admin  → 전체 브랜드 + 모든 기능 + 사용자/링크 관리
//   staff  → 담당 브랜드만 + 업로드/매핑
//   viewer → 관제 화면 노트북 (관제 화면과 성과 보기만, 고치기 없음)
//   share  → 특정 브랜드만 + 보기만 (사이드바 없음)
// ============================================

import React, { useState, useEffect, useCallback } from 'react';
import { C } from './config';
import { hashPin } from './utils';
import { sb, useStore, whoAmI, signInWithGoogle, signInScreen, signOut, findShareLinkByCode, authenticateShareLink } from './store';
import { Layout } from './components/Layout';

// ※ 2026-09-10 속도 개선 — 광고 원본 데이터(최근 7일 36,000행 + 매핑 23,755건)를
//   실제로 쓰는 화면 목록. 홈·대화 분석·후기·순위·리포트·팀 업무 등은 각자 필요한 것만
//   따로 받으므로 이 데이터가 필요 없습니다. 예전엔 어느 화면을 열든 이걸 다 받느라
//   앱 전체가 멈춰 있었습니다.
//   (2026-09-15: '클로드 자료' 화면도 광고 원본을 쓰므로 추가)
const TABS_NEEDING_DATA = ['dashboard', 'overview', 'upload', 'mapping', 'settings', 'briefing'];

import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Overview from './pages/Overview';
import Upload from './pages/Upload';
import Mapping from './pages/Mapping';
import Conversations from './pages/Conversations';
import Reviews from './pages/Reviews';
import RankCheck from './pages/RankCheck';
import Report from './pages/Report';
import Diagnosis from './pages/Diagnosis';
import Scaleup from './pages/Scaleup';
import Proposals from './pages/Proposals';
import Questions from './pages/Questions';
import Team from './pages/Team';
import ProductAnalysis from './pages/ProductAnalysis';
import Briefing from './pages/Briefing';
import Settings from './pages/Settings';
import Wall from './pages/Wall';
import Flow from './pages/Flow';   // 대표 화면
import StaffWork from './pages/StaffWork';   // 직원 화면: 같은 나무를 담당 브랜드만으로. 아직 직원에게 열지 않았으면 예전 화면(pages/Work.jsx) 그대로

// ─── 로딩 화면 ───
function Loading() {
  return (
    <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
      <div style={{ fontSize:28, animation:'pulse 1.5s ease infinite' }}>📊</div>
      <div style={{ color:C.txd, fontSize:14, fontFamily:'sans-serif' }}>데이터를 불러오는 중...</div>
      <style>{`@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.5;transform:scale(0.95)}}`}</style>
    </div>
  );
}

// ─── 로그인 화면 (회사 구글 계정) ───
function LoginScreen({ unknownEmail, onScreenLogin, onOtherAccount }) {
  const [error, setError] = useState('');
  const [screen, setScreen] = useState(false);   // 관제 화면 노트북용
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const google = async () => { if (!await signInWithGoogle()) setError('구글 로그인을 열지 못했습니다. 다시 눌러 주세요'); };
  const submitScreen = async () => {
    if (await signInScreen(email, password)) onScreenLogin();
    else { setError('주소 또는 비밀번호가 틀렸습니다'); setPassword(''); }
  };

  return (
    <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ background:C.sf, border:`1px solid ${C.bd}`, borderRadius:16, padding:40, maxWidth:360, width:'100%', textAlign:'center' }}>
        <div style={{ fontSize:40, marginBottom:12 }}>🔒</div>
        <div style={{ fontSize:18, fontWeight:700, color:C.ac, marginBottom:4 }}>주식회사 오름히</div>
        <div style={{ fontSize:13, color:C.txd, marginBottom:24 }}>광고 성과 대시보드</div>
        {unknownEmail && (
          <div style={{ color:C.warn, fontSize:13, lineHeight:1.6, marginBottom:14 }}>
            {unknownEmail}<br />등록되지 않은 계정입니다. 대표님께 등록을 요청하세요.
          </div>
        )}
        {!screen && <button onClick={unknownEmail ? onOtherAccount : google} style={btnPrimary}>{unknownEmail ? '다른 계정으로 로그인' : '회사 구글 계정으로 로그인'}</button>}
        {screen && (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <input style={inp} placeholder="관제 화면 주소" value={email} onChange={e => setEmail(e.target.value)} />
            <input style={inp} type="password" placeholder="비밀번호" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submitScreen()} />
            <button onClick={submitScreen} style={btnPrimary}>관제 화면 켜기</button>
          </div>
        )}
        {error && <div style={{ color:C.no, fontSize:13, marginTop:12 }}>{error}</div>}
        <button onClick={() => { setScreen(!screen); setError(''); }} style={{ background:'none', border:'none', color:C.txm, fontSize:12, marginTop:18, cursor:'pointer' }}>
          {screen ? '구글 계정으로 로그인' : '관제 화면 노트북'}
        </button>
      </div>
    </div>
  );
}

// ─── 공유 링크 비밀번호 입력 화면 ───
function ShareAuth({ code, brandName, onAuth }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!password) return setError('비밀번호를 입력해주세요');
    const hash = await hashPin(password);
    const link = await authenticateShareLink(code, hash);
    if (link) { onAuth(link.brand, hash); }
    else { setError('비밀번호가 틀렸습니다'); setPassword(''); }
  };

  return (
    <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ background:C.sf, border:`1px solid ${C.bd}`, borderRadius:16, padding:40, maxWidth:360, width:'100%', textAlign:'center' }}>
        <div style={{ fontSize:40, marginBottom:12 }}>📊</div>
        <div style={{ fontSize:18, fontWeight:700, color:C.ac, marginBottom:4 }}>{brandName || '광고 성과'} 리포트</div>
        <div style={{ fontSize:13, color:C.txd, marginBottom:24 }}>비밀번호를 입력해주세요</div>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          <input style={{...inp, textAlign:'center', letterSpacing:4, fontSize:18}} type="password" placeholder="비밀번호" value={password} onChange={e => { setPassword(e.target.value); setError(''); }} onKeyDown={e => e.key === 'Enter' && submit()} autoFocus />
          {error && <div style={{ color:C.no, fontSize:13 }}>{error}</div>}
          <button onClick={submit} style={btnPrimary}>확인</button>
        </div>
      </div>
    </div>
  );
}

// ─── 공유 링크 뷰 (클라이언트용 - 대시보드만) ───
function ShareView({ data, brand, changeRange, rangeLoading }) {
  return (
    <div style={{ minHeight:'100vh', background:C.bg, color:C.tx, fontFamily:"'Noto Sans KR',-apple-system,sans-serif", fontSize:14 }}>
      <div style={{ padding:'14px 24px', borderBottom:`1px solid ${C.bd}`, background:C.sf, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div>
          <span style={{ fontSize:15, fontWeight:700, color:C.ac }}>주식회사 오름히</span>
          <span style={{ fontSize:12, color:C.txd, marginLeft:10 }}>{brand || '전체'} 광고 성과 리포트</span>
        </div>
      </div>
      <div style={{ padding:'20px 24px' }}>
        <Dashboard data={data} allowedBrands={brand ? [brand] : null} changeRange={changeRange} rangeLoading={rangeLoading} />
      </div>
    </div>
  );
}

// ─── 메인 앱 ───
export default function App() {
  const [mode, setMode] = useState('loading');
  // 'loading' | 'login' | 'db_slow' | 'app' | 'share_check' | 'share_auth' | 'share_view' | 'share_invalid'
  const [currentUser, setCurrentUser] = useState(null);
  const [unknownEmail, setUnknownEmail] = useState('');
  const [shareCode, setShareCode] = useState(null);
  const [shareBrand, setShareBrand] = useState(null);
  const [tab, setTab] = useState(() => sessionStorage.getItem('oha_tab') || 'home');

  // 현재 탭을 저장 → F5 새로고침해도 같은 화면 유지
  // 로그인 전에는 저장하지 않는다 → 대표도 직원도 처음 들어올 때는 '오늘의 작업'(나무)이 첫 화면
  const [fresh] = useState(() => !sessionStorage.getItem('oha_tab'));
  // 직원: 나무 화면을 아직 직원에게 열지 않은 동안에는 예전 그대로다. 저절로 '오늘의 작업'에 온 것이면 예전 첫 화면(홈)으로 돌려보내고, 직접 누른 것이면 예전 화면을 보여 준다
  const [landed, setLanded] = useState(false);      // 로그인하자마자 저절로 '오늘의 작업'에 와 있는지
  const [staffMode, setStaffMode] = useState('');   // 직원의 '오늘의 작업'이 지금 어느 쪽인지: 'tree' 나무 화면 · 'old' 예전 화면 · '' 아직 모름
  useEffect(() => {
    if (!landed) return;
    if (tab !== 'work' || staffMode === 'tree') setLanded(false);
    else if (staffMode === 'old') { setLanded(false); setTab('home'); }
  }, [landed, staffMode, tab]);
  useEffect(() => { if (currentUser) try { sessionStorage.setItem('oha_tab', tab); } catch { /* ignore */ } }, [tab, currentUser]);

  const { data, loading: dataLoading, rangeLoading, ensureData, uploadAdData, addMapping, removeMapping, removeBrand, clearAdData, deleteAdDataByKeys, changeRange, changeCustomRange } = useStore(currentUser);

  // 광고 원본이 필요한 화면(또는 공유 대시보드)에 들어갈 때만 데이터를 받는다 (2026-09-10)
  useEffect(() => {
    if (mode === 'share_view' || TABS_NEEDING_DATA.includes(tab)) ensureData();
  }, [tab, mode, currentUser, ensureData]);

  // ─── 초기화: URL 체크 → 사용자 확인 ───
  useEffect(() => {
    (async () => {
      // 1. 공유 링크 체크
      const match = window.location.pathname.match(/^\/share\/(.+)$/);
      if (match) {
        const code = match[1];
        setShareCode(code);
        const linkInfo = await findShareLinkByCode(code);
        if (linkInfo) {
          setShareBrand(linkInfo.brand);
          setMode('share_auth');
        } else {
          setMode('share_invalid');
        }
        return;
      }

      // 2. 로그인 확인
      await enter();
    })();
    // 다른 탭에서 로그아웃하거나 로그인이 끊기면 로그인 화면으로
    const sub = sb?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !window.location.pathname.startsWith('/share/')) { setCurrentUser(null); setMode('login'); }
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);

  // 관제 화면에서 나가기: 노트북(viewer)은 성과 보기로, 나머지는 홈으로
  const viewer = currentUser?.role === 'viewer';
  const leaveWall = useCallback(() => setTab(viewer ? 'dashboard' : 'home'), [viewer]);

  // ─── 누구인지 서버에 묻고 들어가기 ───
  const enter = async () => {
    const me = await whoAmI();
    setUnknownEmail(me.state === 'unknown' ? me.email : '');
    if (me.state === 'in') { if (me.user.role === 'viewer') setTab('wall'); else if (fresh) { setTab('work'); if (me.user.role !== 'admin') setLanded(true); } setCurrentUser(me.user); setMode('app'); }
    else setMode(me.state === 'slow' ? 'db_slow' : 'login');
  };

  // ─── 로그아웃 ───
  const handleLogout = async () => {
    sessionStorage.removeItem('oha_tab');
    await signOut();
    setCurrentUser(null);
    setUnknownEmail('');
    setMode('login');
    setTab('home');
  };

  // ─── 공유 링크 인증 성공 ───
  const handleShareAuth = (brand, hash) => {
    setShareBrand(brand);
    // 공유 모드 유저 설정 → useStore가 데이터를 로드함 (이게 없으면 빈 화면)
    setCurrentUser({ id: null, role: 'share', name: '클라이언트', share: { code: shareCode, hash } });
    setMode('share_view');
  };

  // ─── 현재 사용자의 허용 브랜드 ───
  const getAllowedBrands = () => {
    if (!currentUser) return null;
    if (currentUser.role === 'admin' || currentUser.role === 'viewer') return null; // null = 전체
    try {
      const brands = JSON.parse(currentUser.assigned_brands || '[]');
      return brands.length > 0 ? brands : null; // 미배정이면 전체 보기
    } catch { return null; }
  };

  // ─── 렌더링 ───

  // 로딩
  if (mode === 'loading') return <Loading />;
  // 광고 원본을 받는 중일 때는, 그것이 필요한 화면에서만 로딩 화면을 보여준다 (2026-09-10)
  if (dataLoading && (mode === 'share_view' || TABS_NEEDING_DATA.includes(tab))) return <Loading />;

  // 서버 응답 없음 — 무한 로딩 대신 상황을 알려 준다 (2026-09-11)
  if (mode === 'db_slow') return (
    <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ background:C.sf, border:`1px solid ${C.bd}`, borderRadius:16, padding:40, maxWidth:420, width:'100%', textAlign:'center' }}>
        <div style={{ fontSize:40, marginBottom:12 }}>⏳</div>
        <div style={{ fontSize:16, fontWeight:700, color:C.tx }}>서버가 응답하지 않습니다</div>
        <div style={{ fontSize:13, color:C.txd, marginTop:10, lineHeight:1.7 }}>
          데이터베이스가 집계 작업으로 바쁜 상태입니다.<br />잠시 후 다시 시도해 주세요.
        </div>
        <button onClick={() => window.location.reload()}
          style={{ marginTop:20, padding:'10px 22px', borderRadius:10, border:'none', background:C.ac, color:'#fff', fontWeight:700, cursor:'pointer', fontSize:14 }}>
          다시 시도
        </button>
      </div>
    </div>
  );

  // 로그인
  if (mode === 'login') return <LoginScreen unknownEmail={unknownEmail} onScreenLogin={enter} onOtherAccount={async () => { await signOut(); await signInWithGoogle(); }} />;

  // 공유 링크 - 비밀번호 입력
  if (mode === 'share_auth') {
    return <ShareAuth code={shareCode} brandName={shareBrand} onAuth={handleShareAuth} />;
  }

  // 공유 링크 - 유효하지 않은 링크
  if (mode === 'share_invalid') {
    return (
      <div style={{ minHeight:'100vh', background:C.bg, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
        <div style={{ background:C.sf, border:`1px solid ${C.bd}`, borderRadius:16, padding:40, maxWidth:360, width:'100%', textAlign:'center' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>⚠️</div>
          <div style={{ fontSize:16, fontWeight:600, color:C.no }}>유효하지 않은 링크입니다</div>
          <div style={{ fontSize:13, color:C.txd, marginTop:8 }}>링크가 만료되었거나 잘못된 주소입니다</div>
        </div>
      </div>
    );
  }

  // 공유 링크 - 대시보드 보기
  if (mode === 'share_view') {
    return <ShareView data={data} brand={shareBrand} changeRange={changeRange} rangeLoading={rangeLoading} />;
  }

  // 관제 화면 노트북: 켜면 바로 관제 화면. '대시보드로'를 누르면 성과 보기(새로고침하면 다시 관제 화면)
  if (viewer && tab !== 'dashboard') return <Wall onExit={leaveWall} />;
  if (viewer) return <ShareView data={data} brand={null} changeRange={changeRange} rangeLoading={rangeLoading} />;

  // ─── 메인 앱 (로그인된 상태) ───
  const allowedBrands = getAllowedBrands();
  const isAdmin = currentUser?.role === 'admin';

  // 관제 화면은 사이드바 없이 화면 전체를 쓴다
  if (tab === 'wall') return <Wall onExit={leaveWall} />;

  return (
    <Layout tab={tab} setTab={setTab} currentUser={currentUser} onLogout={handleLogout} staffTree={!isAdmin && staffMode === 'tree'}>
      {tab === 'home' && <Home currentUser={currentUser} allowedBrands={allowedBrands} setTab={setTab} />}
      {tab === 'work' && (isAdmin ? <Flow /> : <StaffWork onMode={setStaffMode} landed={landed} />)}
      {tab === 'dashboard' && <Dashboard data={data} allowedBrands={allowedBrands} changeRange={changeRange} changeCustomRange={changeCustomRange} rangeLoading={rangeLoading} />}
      {tab === 'overview' && <Overview data={data} allowedBrands={allowedBrands} changeRange={changeRange} changeCustomRange={changeCustomRange} rangeLoading={rangeLoading} currentUser={currentUser} />}
      {tab === 'upload' && <Upload data={data} uploadAdData={uploadAdData} currentUser={currentUser} />}
      {tab === 'mapping' && <Mapping data={data} addMapping={addMapping} removeMapping={removeMapping} removeBrand={removeBrand} deleteAdDataByKeys={deleteAdDataByKeys} currentUser={currentUser} />}
      {tab === 'chat' && <Conversations currentUser={currentUser} />}
      {tab === 'reviews' && <Reviews currentUser={currentUser} />}
      {tab === 'rank' && <RankCheck currentUser={currentUser} allowedBrands={allowedBrands} />}
      {tab === 'report' && <Report currentUser={currentUser} allowedBrands={allowedBrands} />}
      {tab === 'proposals' && <Proposals currentUser={currentUser} allowedBrands={allowedBrands} />}
      {tab === 'aiq' && <Questions currentUser={currentUser} allowedBrands={allowedBrands} />}
      {tab === 'briefing' && <Briefing data={data} allowedBrands={allowedBrands} currentUser={currentUser} changeRange={changeRange} rangeLoading={rangeLoading} />}
      {tab === 'diagnosis' && <Diagnosis currentUser={currentUser} allowedBrands={allowedBrands} />}
      {tab === 'scaleup' && <Scaleup allowedBrands={allowedBrands} />}
      {tab === 'team' && <Team currentUser={currentUser} />}
      {tab === 'panal' && <ProductAnalysis currentUser={currentUser} />}
      {tab === 'settings' && <Settings data={data} clearAdData={clearAdData} currentUser={currentUser} isAdmin={isAdmin} allowedBrands={allowedBrands} />}
    </Layout>
  );
}

// ─── 공통 스타일 ───
const inp = { background:'#1a1e2c', border:'1px solid #282d40', borderRadius:8, padding:'12px 14px', color:'#e4e7ed', fontSize:14, outline:'none', width:'100%', boxSizing:'border-box' };
const btnPrimary = { background:'#5b8def', color:'#fff', border:'none', borderRadius:8, padding:'12px 0', cursor:'pointer', fontWeight:600, fontSize:15, width:'100%', marginTop:4 };
