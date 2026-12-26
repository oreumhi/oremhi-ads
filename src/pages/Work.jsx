// ============================================
// 오늘의 작업 — 카드 하나가 할 일 하나
//   대표: 근거를 보고 승인 또는 보류. 직원: 승인된 내 일만 보고 진행중, 완료, 보류.
//   여기서 승인해도 광고 값이 저절로 바뀌지는 않는다. Claude가 바꾸는 일은 채팅에서 한 번 더 말한 뒤에 시작한다.
// ============================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { C } from '../config';
import { workList, cardApprove, cardStatus } from '../ops';

const HOLD_BOSS = ['근거가 더 필요해요', '지금은 때가 아니에요', '금액이 커요', '광고주에게 먼저 물어요'];
const HOLD_STAFF = ['품절이에요', '광고주 답을 기다려요', '방법을 모르겠어요', '권한이 없어요'];
const WK = '일월화수목금토';
const day = (s) => { const d = new Date(s + 'T00:00:00'); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
const left = (s) => { if (!s) return null; const t = new Date(); return Math.round((new Date(s + 'T00:00:00') - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); };
const TONE = { 대기: C.txd, 진행중: C.ac, 완료: C.ok, 보류: C.warn, 승인: C.ok };

const box = { background: C.sf, border: `1px solid ${C.bd}`, borderRadius: 14 };
const btn = (bg, fg) => ({ border: 'none', borderRadius: 9, background: bg, color: fg, fontWeight: 700, fontSize: 14, minHeight: 44, padding: '0 18px', cursor: 'pointer', fontFamily: 'inherit' });
const chip = (on) => ({ border: `1px solid ${on ? C.ac : C.bd}`, background: on ? C.ac + '22' : 'transparent', color: on ? C.tx : C.txd, borderRadius: 999, minHeight: 38, padding: '0 14px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' });

function Bars({ v, title }) {
  if (!v || v.length < 2) return null;
  const m = Math.max(...v, 0.0001), hi = v.indexOf(Math.max(...v)), last = v.length - 1;
  return (
    <div style={{ flex: '1 1 230px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: C.txd, marginBottom: 6 }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 92 }} role="img" aria-label={`${title}. 가장 큰 값 ${v[hi]}, 마지막 값 ${v[last]}`}>
        {v.map((x, i) => (
          <div key={i} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%', textAlign: 'center' }}>
            {(i === hi || i === last) && <span style={{ fontSize: 11, color: C.tx, whiteSpace: 'nowrap', marginLeft: -8, marginRight: -8 }}>{x.toLocaleString('ko-KR')}</span>}
            <div style={{ height: Math.max(2, (x / m) * 70), borderRadius: '3px 3px 0 0', background: i === last ? C.ac : '#3a4156' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
function Compare({ a, b }) {
  if (!a || !b) return null;
  const m = Math.max(a[1], b[1], 0.0001);
  return (
    <div style={{ flex: '1 1 200px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
      {[a, b].map((x, i) => (
        <div key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}><span style={{ color: C.txd }}>{x[0]}</span><b style={{ whiteSpace: 'nowrap' }}>{x[2]}</b></div>
          <div style={{ height: 9, borderRadius: 5, background: C.sf3, marginTop: 4 }}><div style={{ width: `${Math.max(2, (x[1] / m) * 100)}%`, height: '100%', borderRadius: 5, background: i ? '#6d768f' : C.ac }} /></div>
        </div>
      ))}
    </div>
  );
}

function Card({ c, admin, me, onDone }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState('');      // '' | 'hold' | 'done'
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const v = c.view || {}, mine = c.owner_id === me, claude = !c.owner_id, d = left(c.due);
  const run = async (f) => {
    setBusy(true); setErr('');
    try { onDone(await f()); setAsk(''); setMemo(''); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const canApprove = admin && c.status !== '진행중' && c.status !== '완료';
  const canWork = mine && c.approval === '승인' && c.status !== '완료';
  const reasons = canWork && !canApprove ? HOLD_STAFF : HOLD_BOSS;
  const state = c.approval !== '승인' ? (c.approval === '보류' ? ['보류', c.hold_reason] : ['승인 대기', '']) : c.status === '대기' ? ['승인됨', ''] : [c.status, c.status === '보류' ? c.status_reason : c.result];
  return (
    <article style={{ ...box, padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, color: C.txd }}>
        <span style={{ fontWeight: 700, color: C.tx }}>{c.id}</span>
        <span style={{ background: C.sf3, borderRadius: 6, padding: '3px 9px', color: C.tx, fontWeight: 600 }}>{c.brand}</span>
        <span>{c.owner_name}</span>
        {c.due && <span style={{ color: c.status !== '완료' && d < 0 ? C.no : d <= 1 ? C.warn : C.txd }}>{day(c.due)}까지{c.status !== '완료' && d < 0 ? `, ${-d}일 지남` : ''}</span>}
        <span style={{ marginLeft: 'auto', fontWeight: 700, color: state[0] === '승인됨' ? C.ok : TONE[state[0]] || C.warn }}>{state[0]}</span>
      </header>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ flex: '1.2 1 260px', minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 19, lineHeight: 1.35, wordBreak: 'keep-all' }}>{v.short || c.title}</h3>
          {v.big && <div style={{ marginTop: 8 }}><span style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.02em' }}>{v.big}</span><div style={{ fontSize: 12.5, color: C.txd }}>{v.bigk}</div></div>}
          {v.to && <div style={{ marginTop: 10, fontSize: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><span style={{ color: C.txd }}>{v.now}</span><span aria-hidden="true" style={{ color: C.txm }}>→</span><b style={{ color: C.ok }}>{v.to}</b></div>}
          {v.one && <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.55, wordBreak: 'keep-all' }}>{v.one}</p>}
        </div>
        <Compare a={v.a} b={v.b} />
        <Bars v={v.g} title={v.gname} />
      </div>
      {v.img && v.img.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {v.img.map((x) => <img key={x[1]} src={x[1]} alt={x[0]} title={x[0]} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ width: 62, height: 62, objectFit: 'cover', borderRadius: 8 }} />)}
        </div>
      )}
      {open && (
        <div style={{ borderTop: `1px solid ${C.bd}`, paddingTop: 12, fontSize: 14, lineHeight: 1.6, wordBreak: 'keep-all', display: 'grid', gap: 8 }}>
          {[['왜', c.why], ['바꿀 값', c.change], ['어디서', v.where], ['되돌리는 기준', c.back]].filter((x) => x[1]).map((x) => <div key={x[0]} style={{ display: 'flex', gap: 12 }}><b style={{ flex: '0 0 84px', color: C.txd, fontWeight: 600 }}>{x[0]}</b><span style={{ minWidth: 0 }}>{x[1]}</span></div>)}
          {v.more && v.more.map((x, i) => (
            <div key={i} style={{ background: C.sf2, borderRadius: 9, padding: '10px 12px' }}>
              <div style={{ fontWeight: 600 }}>{x[0]}{x[1] && <span style={{ color: C.txd, fontWeight: 400, marginLeft: 8, fontSize: 12.5, overflowWrap: 'anywhere' }}>{x[1]}</span>}</div>
              {x[2] && <div style={{ color: C.txd }}>지금: {x[2]}</div>}
              {x[3] && <div style={{ whiteSpace: 'pre-wrap' }}>{x[2] ? '바꿀 값: ' : ''}{x[3]}</div>}
            </div>
          ))}
          {c.asof && <div style={{ fontSize: 12.5, color: C.txd }}>근거 숫자는 {day(c.asof)}까지의 자료예요.</div>}
        </div>
      )}
      {state[1] && <div style={{ fontSize: 13.5, background: C.sf2, borderRadius: 9, padding: '9px 12px', whiteSpace: 'pre-wrap' }}>{state[0] === '보류' ? '보류 이유: ' : '결과: '}{state[1]}</div>}
      {claude && c.approval === '승인' && c.status !== '완료' && <div style={{ fontSize: 13.5, background: C.ac + '18', borderRadius: 9, padding: '9px 12px' }}>Claude가 할 일이에요. 채팅에서 "{c.id}번 적용해 주세요"라고 말씀하시면 시작해요.</div>}
      {ask === 'hold' && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{reasons.map((r) => <button key={r} type="button" style={chip(memo === r)} onClick={() => setMemo(r)}>{r}</button>)}</div>
          <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="보류하는 이유" aria-label="보류하는 이유" style={inp} maxLength={200} />
        </div>
      )}
      {ask === 'done' && <textarea value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="무엇을 얼마로 바꿨는지, 몇 시에 했는지" aria-label="결과" rows={2} style={{ ...inp, resize: 'vertical' }} maxLength={500} />}
      {err && <div role="alert" style={{ color: C.no, fontSize: 13.5 }}>{err}</div>}
      <footer style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {!ask && canApprove && c.approval !== '승인' && <button type="button" disabled={busy} style={btn(C.ok, '#06281c')} onClick={() => run(() => cardApprove(c.id, '승인'))}>승인</button>}
        {!ask && canApprove && c.approval !== '보류' && <button type="button" disabled={busy} style={btn(C.sf3, C.tx)} onClick={() => { setAsk('hold'); setMemo(''); }}>보류</button>}
        {!ask && canApprove && c.approval !== '대기' && <button type="button" disabled={busy} style={btn('transparent', C.txd)} onClick={() => run(() => cardApprove(c.id, '대기'))}>대기로 되돌리기</button>}
        {!ask && canWork && c.status !== '진행중' && <button type="button" disabled={busy} style={btn(C.ac, '#fff')} onClick={() => run(() => cardStatus(c.id, '진행중'))}>시작</button>}
        {!ask && canWork && c.status === '진행중' && <button type="button" disabled={busy} style={btn(C.ok, '#06281c')} onClick={() => { setAsk('done'); setMemo(''); }}>완료</button>}
        {!ask && canWork && c.status !== '보류' && !canApprove && <button type="button" disabled={busy} style={btn(C.sf3, C.tx)} onClick={() => { setAsk('hold'); setMemo(''); }}>보류</button>}
        {ask && <button type="button" disabled={busy || !memo.trim()} style={{ ...btn(C.ac, '#fff'), opacity: memo.trim() ? 1 : 0.45 }} onClick={() => run(() => (ask === 'done' ? cardStatus(c.id, '완료', memo) : canWork && !canApprove ? cardStatus(c.id, '보류', memo) : cardApprove(c.id, '보류', memo)))}>{busy ? '저장 중' : ask === 'done' ? '완료로 저장' : '보류로 저장'}</button>}
        {ask && <button type="button" style={btn('transparent', C.txd)} onClick={() => { setAsk(''); setErr(''); }}>그만두기</button>}
        <button type="button" aria-expanded={open} style={{ ...btn('transparent', C.txd), marginLeft: 'auto', padding: '0 8px' }} onClick={() => setOpen(!open)}>{open ? '접기' : '근거 자세히'}</button>
      </footer>
    </article>
  );
}

export default function Work() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [view, setView] = useState('');
  const load = useCallback(async () => { try { setData(await workList()); setErr(null); } catch (e) { setErr(e); } }, []);
  useEffect(() => { load(); const t = setInterval(load, 12e4); return () => clearInterval(t); }, [load]);
  const patch = (c) => setData((d) => ({ ...d, cards: d.cards.map((x) => (x.id === c.id ? c : x)) }));

  const G = useMemo(() => {
    const o = { 결정: [], 진행: [], 보류: [], 끝: [] };
    ((data && data.cards) || []).forEach((c) => { (c.closed_at || c.status === '완료' ? o.끝 : c.approval === '보류' || c.status === '보류' ? o.보류 : c.approval === '승인' ? o.진행 : o.결정).push(c); });
    return o;
  }, [data]);

  if (err && !data) return <div style={{ ...box, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 17, fontWeight: 700 }}>{err.kind === 'gate' ? '로그인이 필요해요' : '할 일을 불러오지 못했어요'}</div><div style={{ color: C.txd, margin: '8px 0 18px' }}>{err.message}</div><button type="button" style={btn(C.ac, '#fff')} onClick={load}>다시 열기</button></div>;
  if (!data) return <div style={{ padding: 40, color: C.txd }}>할 일을 불러오는 중이에요</div>;

  const tabs = (data.admin ? [['결정', '결정할 것'], ['진행', '진행'], ['보류', '보류'], ['끝', '끝난 일']] : [['진행', '내 할 일'], ['보류', '보류'], ['끝', '끝난 일']]);
  const now = view && tabs.some((t) => t[0] === view) ? view : tabs[0][0], list = G[now];
  const people = data.admin ? Object.entries(data.cards.reduce((o, c) => { if (c.approval === '승인') { const p = (o[c.owner_name] = o[c.owner_name] || { n: 0, ok: 0, go: 0 }); p.n++; if (c.status === '완료') p.ok++; if (c.status === '진행중') p.go++; } return o; }, {})) : [];
  return (
    <div style={{ maxWidth: 1080 }}>
      <h2 style={{ margin: '0 0 4px', fontSize: 24 }}>오늘의 작업</h2>
      <p style={{ margin: '0 0 16px', color: C.txd, fontSize: 14 }}>{data.admin ? (G.결정.length ? `결정할 일이 ${G.결정.length}건 있어요.` : '결정할 일이 없어요.') : `${G.진행.length ? `할 일이 ${G.진행.length}건 있어요.` : '지금 할 일이 없어요.'}${data.wait ? ` 승인을 기다리는 일은 ${data.wait}건이에요.` : ''}`}</p>
      {people.length > 0 && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          {people.map(([n, p]) => (
            <div key={n} style={{ ...box, padding: '12px 16px', flex: '1 1 200px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><b>{n}</b><span style={{ color: C.txd }}>{p.n}건 중 {p.ok}건 끝</span></div>
              <div style={{ display: 'flex', height: 9, borderRadius: 5, overflow: 'hidden', background: C.sf3, marginTop: 8 }}><i style={{ width: `${(p.ok / p.n) * 100}%`, background: C.ok }} /><i style={{ width: `${(p.go / p.n) * 100}%`, background: C.ac }} /></div>
            </div>
          ))}
        </div>
      )}
      <div role="tablist" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={now === k} type="button" style={chip(now === k)} onClick={() => setView(k)}>{t} {G[k].length}</button>)}
      </div>
      {err && <div role="alert" style={{ color: C.warn, fontSize: 13.5, marginBottom: 12 }}>새로 불러오지 못했어요. 마지막으로 받은 목록이에요.</div>}
      <div style={{ display: 'grid', gap: 14 }}>
        {list.map((c) => <Card key={c.id} c={c} admin={data.admin} me={data.me} onDone={patch} />)}
        {!list.length && <div style={{ ...box, padding: 34, textAlign: 'center', color: C.txd }}>{now === '결정' ? '모두 결정하셨어요' : '아직 없어요'}</div>}
      </div>
    </div>
  );
}
const inp = { width: '100%', boxSizing: 'border-box', background: C.sf2, border: `1px solid ${C.bd}`, borderRadius: 9, color: C.tx, padding: '11px 13px', fontSize: 15, fontFamily: 'inherit', outlineColor: C.ac };
