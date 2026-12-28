// ============================================
// 광고주에게 알릴 글: 일마다 Claude가 써 둔 글을 보여 주고, 직원이 복사해서 광고주 카톡방에 붙인 뒤 "알렸어요"를 누른다
//   서버의 flow_notes(읽기), flow_told(누르기). 그 함수가 없으면 아무것도 나오지 않고 화면은 예전 그대로다
//   이 화면은 어디에도 글을 보내지 않는다. 복사만 한다. 대표 화면에서는 보기만 한다: 알렸는지, 누가 언제인지
// ============================================
import { esc } from './model.js';

/* 복사. 요즘 방식이 막힌 브라우저에서는 옛 방식으로 */
async function copy(t) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch { /* 아래의 옛 방식으로 */ }
  try { const e = document.createElement('textarea'); e.value = t; e.style.position = 'fixed'; e.style.opacity = '0'; document.body.appendChild(e); e.focus(); e.select(); const y = document.execCommand('copy'); e.remove(); return y; } catch { return false; }
}

export function startTell({ api, render, when, me }) {
  const N = new Map(); let off = false, cp = 0, busy = 0, bad = '', at = 0, tm = 0;
  async function read() {
    if (off || busy) return false; const was = JSON.stringify([...N]);
    try { const a = await api.call('flow_notes', {}); if (busy) return false; bad = ''; N.clear(); Object.entries(a || {}).forEach(([k, x]) => N.set(+k, x)); return was !== JSON.stringify([...N]); }
    catch (e) { if (/미리보기|없는 기능/.test((e && e.message) || '')) off = true; return false; }
  }
  /* 할 일에 적어 둔다: 준비(아직 안 알림), 알림, 안 보냄. 글을 고치는 중이면 '' */
  const mark = (c) => { const x = N.get(c.id); c.tell = x && !x.off ? x.s : ''; return c; };
  function box(c) {
    const x = N.get(c.id); if (!x) return '';
    const mine = me() && c.raw.owner_id === me(), done = c.raw.status === '완료', er = bad && at === c.id ? `<p class="bad" role="alert">${esc(bad)}</p>` : '', dis = busy ? ' disabled' : '';
    const wrap = (h, k = '') => `<div class="tl ${k}" role="group" aria-label="광고주에게 알릴 글">${h}${er}</div>`;
    if (x.s === '알림') return wrap(`<p class="tl1"><b>광고주에게 알렸어요</b><small>${[x.at ? when(x.at) : '', x.who && !mine ? `${esc(x.who)} 님` : ''].filter(Boolean).join(' ')}</small></p>${mine ? `<button type="button" class="lnk" data-tell="준비"${dis}>잘못 눌렀어요</button>` : ''}`, 'ok');
    if (x.s === '안 보냄') return wrap(`<p class="tl1"><b>광고주에게 안 보내기로 했어요</b>${x.who && !mine ? `<small>${esc(x.who)} 님</small>` : ''}</p>${mine ? `<button type="button" class="lnk" data-tell="준비"${dis}>다시 보기</button>` : ''}`);
    if (x.off) return wrap(`<h4>광고주에게 알릴 글</h4><p class="dimp">바꾼 값이 처음 글과 달라서 다시 쓰고 있어요. 고쳐지면 여기에 보여요</p>`);
    const t = `<p class="tlt">${esc(x.t || '')}</p>`;
    if (!mine) return wrap(`<h4>광고주에게 알릴 글 <i>${done ? '아직 안 알렸어요' : '끝나면 직원이 보내요'}</i></h4>${t}`);
    return wrap(`<h4>${done ? '광고주에게 알릴 글' : '끝나면 광고주에게 알릴 글'}</h4>${t}<div class="btns v3"><button type="button" class="bt ${done ? 'ok' : 'full'}" data-tellcp="1">${cp === c.id ? '복사했어요' : '글 복사하기'}</button><button type="button" class="bt" data-tell="알림"${dis}>알렸어요</button><button type="button" class="bt" data-tell="안 보냄"${dis}>안 보내도 돼요</button></div><p class="dimp" role="status">${cp === c.id ? '광고주 카톡방에 붙여 넣고, 보낸 뒤 "알렸어요"를 눌러 주세요' : done ? '복사해서 광고주 카톡방에 보내 주세요. 저절로 보내지지는 않아요' : '일을 끝낸 뒤에 보내 주세요. 저절로 보내지지는 않아요'}</p>`);
  }
  /* 누른 것이 이 칸의 것이면 true */
  function click(d, id) {
    if (d.tellcp) { const x = N.get(id); if (!x || !x.t) return true;
      copy(x.t).then((y) => { at = id; bad = y ? '' : '복사가 안 됐어요. 글을 길게 눌러 복사해 주세요'; cp = y ? id : 0; clearTimeout(tm); if (y) tm = setTimeout(() => { cp = 0; }, 6e4); render(); }); return true; }
    if (d.tell) { if (busy) return true; const x = N.get(id); if (!x) return true; busy = id; at = id; bad = ''; render();
      api.call('flow_told', { p_id: id, p_how: d.tell }).then((r) => { N.set(id, { ...x, s: (r && r.s) || d.tell, at: d.tell === '준비' ? undefined : new Date().toISOString(), who: undefined }); cp = 0; }, (e) => { bad = (e && e.message) || '저장하지 못했어요. 다시 눌러 주세요'; }).then(() => { busy = 0; render(); }); return true; }
    return false;
  }
  return { read, mark, box, click };
}
