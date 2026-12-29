// ============================================
// 일일보고: 클로드 초안의 표시들 (직원 화면과 대표 모아보기가 함께 씀)
//   초안 원본과 글자 수는 전부 서버가 셈한다. 여기는 보여 주기만 한다
// ============================================
import React, { useState } from 'react';
import { C } from '../config';

const pill = (bg, color) => ({ display: 'inline-block', padding: '2px 9px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: bg, color, whiteSpace: 'nowrap' });
const ORANGE = ['rgba(245,164,69,0.15)', C.warn], GREEN = ['rgba(61,217,160,0.15)', C.ok], GRAY = ['rgba(136,144,166,0.15)', C.txd];

export const stateText = (s) => {
  if (!s) return '';
  if (s.kind === '고침') return [s.added > 0 && `직접 쓴 글자 ${s.added}자`, s.removed > 0 && `지운 글자 ${s.removed}자`].filter(Boolean).join(' · ');
  if (s.kind === '직접 작성') return `초안 없이 직접 작성 ${s.added}자`;
  return s.kind;
};
// strong: 대표 화면. 기록 없는 곳이 있는데 하나도 안 고쳤으면 눈에 띄게
export function StateBadge({ s, strong }) {
  if (!s || s.kind === '초안 없음') return null;
  const gap = s.kind === '수정 없음' && (s.quiet || []).length > 0;
  const c = s.kind === '확인 전' ? ORANGE : s.kind === '수정 없음' ? (gap && strong ? ORANGE : GRAY) : GREEN;
  return <span style={pill(...c)}>{stateText(s)}{gap && strong ? ` · 기록 없음 ${s.quiet.length}곳` : ''}</span>;
}

// 한 줄을 조각으로: 직접 쓴 말은 초록, 지운 말은 가운데 줄
export function Segs({ segs }) {
  return (segs || []).map((g, i) => (
    <React.Fragment key={i}>{i > 0 && ' '}
      {g.k === 'a' ? <span style={{ color: C.ok, fontWeight: 600 }}>{g.t}</span>
        : g.k === 'd' ? <s style={{ color: C.txd }}>{g.t}</s>
        : g.k === 'c' ? <span style={{ color: C.txd }} title="같은 줄을 한 번 더 붙인 것이라 세지 않았어요">{g.t}</span>
        : g.t}
    </React.Fragment>
  ));
}

// 바뀐 값 내역: 그룹마다 소재명, 앞 값 → 뒤 값, 시각. 보고 글에는 값을 적지 않고 여기에만 둔다
function Values({ list }) {
  const groups = [];
  list.forEach(x => { const k = x.g || ''; let g = groups.find(q => q.k === k); if (!g) groups.push(g = { k, rows: [] }); g.rows.push(x); });
  return (
    <div style={{ background: C.bg, borderRadius: 8, padding: '10px 12px', margin: '6px 0 4px', fontSize: 12.5, lineHeight: 1.5 }}>
      {groups.map(g => (
        <div key={g.k} style={{ marginBottom: 8 }}>
          {g.k && <div style={{ fontWeight: 700, color: C.txd, marginBottom: 2 }}>{g.k} 그룹</div>}
          {g.rows.map((x, i) => { const name = x.n === '그룹 전체' ? `그룹 ${x.w}` : x.w === '입찰가' ? x.n : `${x.n} ${x.w}`; return x.raw ? <div key={i} style={{ padding: '4px 0' }}>{x.raw} <span style={{ color: C.txd }}>{x.at}</span></div> : (
            <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: '0 8px', alignItems: 'baseline', padding: '4px 0', borderTop: i ? `1px solid ${C.bd}` : 'none' }}>
              <span style={{ flex: name.length > 16 ? '1 1 280px' : '1 1 0', minWidth: 0, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{name}</span>
              <span style={{ whiteSpace: 'nowrap', textAlign: 'right', marginLeft: 'auto' }}><span style={{ color: C.txd }}>{x.a === '그룹 기본 입찰가' ? '기본' : x.a} → </span><b>{x.z}</b></span>
              <span style={{ width: 62, flexShrink: 0, textAlign: 'right', color: C.txd, fontSize: 11 }}>{x.u ? '○ ' : ''}{x.at.replace(/~.*/, '')}</span>
            </div>); })}
        </div>
      ))}
      {list.some(x => x.u) && <div style={{ fontSize: 11, color: C.txd }}>○ 네이버 기록에서 온 값이라 누가 바꿨는지는 모릅니다</div>}
    </div>
  );
}

// 눌러서 내역 펼치기
export function Detail({ list }) {
  const [open, setOpen] = useState(false);
  if (!list || list.length === 0) return null;
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ background: 'none', border: 'none', padding: '6px 0', color: C.ac, cursor: 'pointer', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit' }}>바뀐 값 {list.length}개 {open ? '접기 ▴' : '보기 ▾'}</button>
      {open && <Values list={list} />}
    </>
  );
}

// '광고주 : 일의 이름 - 까닭'을 광고주, 일의 이름, 까닭으로 나눈다. 직원이 다른 모양으로 써도 글은 하나도 빠지지 않는다
export const asSegs = (line) => [{ t: line, k: 's' }];
export function cut(segs) {
  const w = (segs || []).flatMap(g => g.t.split(' ').filter(Boolean).map(t => ({ t, k: g.k })));
  const live = w.map((x, i) => (x.k === 'd' ? -1 : i)).filter(i => i >= 0);
  let brand = '', rest = w;
  for (let n = 0; n < Math.min(5, live.length); n++) {
    const i = live[n], t = w[i].t, dash = t === '-' && n > 0 && n < 4;
    if (t === ':' || dash || /[^0-9]:$/.test(t)) { brand = [...live.slice(0, n).map(j => w[j].t), t.replace(/[:-]$/, '')].join(' ').trim(); rest = w.slice(i + 1); break; }
  }
  const join = (a) => a.reduce((o, x) => { const p = o[o.length - 1]; if (p && p.k === x.k) p.t += ` ${x.t}`; else o.push({ ...x }); return o; }, []);
  const at = rest.findIndex(x => x.t === '-' && x.k !== 'd');
  return at > 0 ? { brand, title: join(rest.slice(0, at)), why: join(rest.slice(at + 1)) } : { brand, title: join(rest), why: [] };
}
export const groupBy = (rows) => {   // 같은 광고주끼리, 처음 나온 순서대로
  const out = []; rows.forEach(r => { let g = out.find(x => x.brand === r.brand); if (!g) out.push(g = { brand: r.brand, rows: [] }); g.rows.push(r); }); return out;
};

// 일 하나: 이름은 굵게, 까닭은 아래 줄. 바뀐 값이 있으면 어디를 눌러도 내역이 펼쳐진다
function Work({ x }) {
  const [open, setOpen] = useState(false);
  const n = (x.detail || []).length, long = !x.why.length && x.title.map(t => t.t).join(' ').length > 34;
  const flip = () => { if (!window.getSelection?.()?.toString()) setOpen(o => !o); };
  return (
    <div style={{ padding: '7px 0 7px 12px', borderLeft: `2px solid ${C.bd}`, marginBottom: 6 }}>
      <div {...(n ? { role: 'button', tabIndex: 0, 'aria-expanded': open, onClick: flip, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o); } } } : {})} style={{ cursor: n ? 'pointer' : 'auto' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, fontWeight: long ? 400 : 700, lineHeight: 1.45 }}><Segs segs={x.title} /></span>
          {n > 0 && <span style={{ color: C.ac, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>바뀐 값 {n}개 {open ? '▴' : '▾'}</span>}
        </div>
        {x.why.length > 0 && <div style={{ fontSize: 13, color: C.txd, lineHeight: 1.55, marginTop: 2 }}><Segs segs={x.why} /></div>}
      </div>
      {open && n > 0 && <Values list={x.detail} />}
    </div>
  );
}
export function Works({ rows }) {
  return groupBy(rows).map((g, i) => (
    <div key={g.brand + i} style={{ marginBottom: 12 }}>
      {g.brand && <div style={{ fontSize: 13, fontWeight: 800, color: C.ac, marginBottom: 4 }}>{g.brand}</div>}
      {g.rows.map((x, j) => <Work key={j} x={x} />)}
    </div>
  ));
}

// 막힌 일, 정하실 일, 내일
const DECIDE = /^정하실 일 ?: ?/;
export function After({ tomorrow, blocker }) {   // 줄마다 조각(segs)
  const strip = (l) => { const w = l.flatMap(g => g.t.split(' ').map(t => ({ t, k: g.k }))); const i = w.findIndex(x => x.t === ':'); return DECIDE.test(w.map(x => x.t).join(' ')) ? w.slice(i + 1) : null; };
  const decide = blocker.map(strip).filter(Boolean), stuck = blocker.filter(l => !strip(l));
  const part = (name, color, list) => list.length === 0 ? null : (
    <div style={{ display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.55, marginTop: 6 }}>
      <b style={{ color, width: 62, flexShrink: 0 }}>{name}</b>
      <div style={{ flex: 1, minWidth: 0 }}>{list.map((l, i) => <div key={i}><Segs segs={l} /></div>)}</div>
    </div>);
  return (
    <div style={{ borderTop: `1px solid ${C.bd}`, paddingTop: 6, marginTop: 4 }}>
      {part('정하실 일', C.warn, decide)}
      {part('막힌 일', C.warn, stuck)}
      {part('내일', C.tx, tomorrow)}
      {blocker.length === 0 && <div style={{ fontSize: 12, color: C.txd, marginTop: 6 }}>막힌 일 없음</div>}
    </div>
  );
}

export const Quiet = ({ list, style }) => !list || list.length === 0 ? null : (
  <div style={{ fontSize: 12, color: C.txd, lineHeight: 1.6, marginTop: 6, ...style }}><b style={{ color: C.txd }}>기록 없음 {list.length}곳</b> {list.join(', ')}</div>
);
