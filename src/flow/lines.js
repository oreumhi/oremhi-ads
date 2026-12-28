// ============================================
// 한꺼번에 적은 글을 한 줄씩 읽는다: "페쉬 30원 업 (760->790)" → 입찰가, 페쉬, 760, 790
//   값은 언제나 "바꾸기 전 → 바꾼 값"에서만 읽는다. 하나라도 짐작해야 하면 읽지 않고 까닭을 적는다(err)
//   입찰가인지 가중치인지 글에 없고 숫자로도 모르면 묻는다(ask). 광고주 이름만 있는 줄 아래는 그 광고주의 일로 본다
//   한도는 여기서 보지 않는다. 항목마다 서버(flow_lane)가 정한다
// ============================================
const N = '\\d{1,3}(?:,\\d{3})+|\\d+', U = '원|%|퍼센트|프로';
const PAIR = new RegExp(`(${N})\\s*(${U})?\\s*(?:-+>|=+>|~>|→|➔|➡|에서|>)\\s*(${N})\\s*(${U})?`, 'g');
const UP = '추가\\s*업|업(?![가-힣])|up\\b|상향|올림|인상', DN = '다운|down\\b|하향|내림|인하';
const STEP = new RegExp(`(${N})\\s*(${U})?\\s*(?:추가\\s*)?(?:${UP}|${DN})`, 'gi'), up = new RegExp(UP, 'i'), dn = new RegExp(DN, 'i');
const ONOFF = /(^|[^a-z])(on|off)([^a-z]|$)|오프|켬|끔|켰|껐/i;
const v = (s) => +String(s).replace(/,/g, ''), flat = (s) => String(s).replace(/[\s()[\]:]/g, '').toLowerCase();
export const MAX = 20;

/* 이름만 남긴다: 값, 올림과 내림, 종류를 가리키는 말, 줄머리 기호를 뺀다 */
const name = (s) => s.replace(STEP, ' ').replace(new RegExp(`${UP}|${DN}`, 'gi'), ' ').replace(/기본\s*입찰가|가중치|입찰가|cpc/gi, ' ').replace(/(^|\s)(조정|수정|설정|변경|원복|지금)(?=\s|$)/g, ' ')
  .replace(/[()]/g, ' ').replace(/^\s*(?:[-•*·▪]+|\d{1,2}[.)](?=\s))\s*/, '').replace(/\s+/g, ' ').replace(/^[\s,./:·-]+|[\s,./:·-]+$/g, '').trim();

export function readLines(text, brands = [], first = '', kinds = {}) {
  const items = [], skip = [], seen = new Set(); let brand = first, head = '';
  const push = (x) => { const it = { brand, what: '', where: '', all: false, from: 0, to: 0, err: '', ask: false, ...x }; items.push(it); return it; };
  String(text || '').split(/\r?\n/).forEach((line) => {
    const raw = line.trim(); if (!raw) return;
    const own = brands.find((b) => flat(b) === flat(raw.replace(/^[-•*·▪]+\s*/, ''))); if (own) { brand = own; head = ''; return; }
    const P = [...raw.matchAll(PAIR)];
    if (!P.length) {
      if (ONOFF.test(raw)) push({ raw, err: '켜고 끄기는 "하나씩"에서 승인을 올려 주세요' });
      else if (/\d/.test(raw) && (up.test(raw) || dn.test(raw) || /원복/.test(raw))) push({ raw, err: '바꾸기 전 값과 바꾼 값을 함께 적어 주세요. 예: 베개 760 → 790' });
      else { skip.push(raw); if (!/\d/.test(raw)) head = raw; }
      return;
    }
    let from = 0;
    P.forEach((m, i) => {
      const end = m.index + m[0].length, rest = raw.slice(end), cut = i + 1 < P.length ? Math.max(0, rest.search(/[,/]/)) : rest.length, pre = raw.slice(from, m.index), post = rest.slice(0, cut), me = `${pre} ${post}`;
      const a = v(m[1]), b = v(m[3]), u = `${m[2] || ''}${m[4] || ''}`, big = Math.max(a, b), piece = raw.slice(from, end + cut).replace(/^[\s,/]+/, '').trim(); from = end + cut;
      const it = push({ raw: P.length > 1 ? piece : raw, from: a, to: b });
      let w = name(pre); const said = /가중치/.test(me) ? '가중치' : /입찰가|cpc/i.test(me) ? '입찰가' : '', base = /기본\s*입찰가/.test(pre);
      const bare = !w && !said, h = bare ? head : ''; if (h) w = name(h);
      const hint = `${w} ${h}`, st = [...me.matchAll(STEP)], su = st.map((x) => x[2] || '').join('');
      /* 종류: 글에 적힌 말 → 단위 → 나이, 기기 같은 말 → 숫자 크기. 그래도 모르면 묻는다 */
      it.what = said || (/가중치/.test(h) ? '가중치' : /입찰가|cpc/i.test(h) ? '입찰가' : '') || (/원/.test(u + su) ? '입찰가' : /[%퍼프]/.test(u + su) ? '가중치' : '') || (big <= 200 && /\d{2}\s*[-~]\s*\d{2}|\d0대|모바일|pc|콘텐츠|컨텐츠|남성|여성|연령|시간/i.test(hint) ? '가중치' : '') || (big > 200 ? '입찰가' : '') || (kinds[it.raw] || '');
      if (!it.what || kinds[it.raw]) it.ask = true;
      it.all = /^(전체|모두|전부)$/.test(w) || (!w && (said === '가중치' || base || /가중치/.test(h))); it.where = it.all ? (base ? '기본 입찰가' : '') : w.slice(0, 60);
      const by = st.map((x) => [v(x[1]), x[2] || '']).filter(([, z]) => !(it.what === '입찰가' && /[%퍼프]/.test(z))).map(([z]) => z), gap = Math.abs(a - b), U1 = up.test(me), D1 = dn.test(me);
      if (a === b) it.err = '바꾸기 전 값과 바꾼 값이 같아요';
      else if (big > 999999) it.err = '값을 다시 봐 주세요';
      else if (U1 !== D1 && U1 !== b > a) it.err = `${U1 ? '올렸다' : '내렸다'}고 적으셨는데 숫자는 ${U1 ? '내려갔어요' : '올라갔어요'}`;
      else if (by.length === 1 && by[0] !== gap) it.err = `${by[0].toLocaleString('ko-KR')}만큼이라고 적으셨는데 숫자는 ${gap.toLocaleString('ko-KR')} 차이예요`;
      else if (!it.all && it.where.length < 2) it.err = '어떤 상품이나 그룹인지 함께 적어 주세요';
      else if (it.what) { const k = [it.brand, it.what, it.all, it.all ? '' : flat(it.where)].join('|'); if (seen.has(k)) it.err = '같은 곳이 두 번 있어요. 한 줄로 적어 주세요'; else seen.add(k); }
    });
  });
  items.filter((x) => !x.err).slice(MAX).forEach((x) => { x.err = `한 번에 ${MAX}개까지 적을 수 있어요`; });
  return { items, skip };
}
/* 남은 줄을 다시 글로. 광고주가 따로 있던 줄은 그 이름을 위에 붙인다 */
export const writeLines = (left, first) => { let b = first; return left.map((x) => { const h = x.brand !== b && x.brand ? `${x.brand}\n` : ''; b = x.brand; return h + x.raw; }).join('\n'); };
