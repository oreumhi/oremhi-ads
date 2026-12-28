// ============================================
// 업무 첨부 파일 (일일보고 · 회의록 · 일정)
//   로그인한 회사 계정에만 열리는 보관함(work-files)에 둡니다.
//   누구나 열 수 있는 주소는 만들지 않습니다. 볼 때마다 로그인한 사람의 권한으로
//   파일을 받아서 이 브라우저 안에서만 엽니다.
//   ※ 'attachments' 보관함은 PC 프로그램과 설정용입니다. 업무 파일을 거기에 올리지 마세요.
// ============================================

import { sb } from './store';

export const WORK_BUCKET = 'work-files';
const OLD_BUCKET = 'attachments';   // 옮기기 전 파일. 로그인한 직원 권한으로만 읽습니다

// 새 창에서 바로 볼 수 있는 종류. 여기 없는 것은 원래 이름으로 내려받습니다
// (html·svg처럼 안에서 코드가 도는 파일은 절대 넣지 말 것)
const VIEW = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  pdf: 'application/pdf', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
};

// 확장자 — 저장된 값, 이름, 보관함 경로 순서로 찾습니다 (옛 일정에는 확장자 없는 이름이 있음)
export const attExt = (a) => {
  const pick = (s) => (/\.([a-z0-9]{1,5})$/i.exec(String(s || '')) || [])[1];
  return String(a?.ext || pick(a?.name) || pick(a?.path) || '').toLowerCase();
};
// 사진인지 — 화면에 그림으로 보여 줄 것
export const isImageAtt = (a) => (VIEW[attExt(a)] || '').startsWith('image/');

// 파일 받기 → Blob (못 받으면 null)
export async function loadAttachment(a) {
  if (!sb || !a?.path) return null;
  for (const bucket of [WORK_BUCKET, OLD_BUCKET]) {
    try {
      const { data, error } = await sb.storage.from(bucket).download(a.path);
      if (data && !error) return new Blob([data], { type: VIEW[attExt(a)] || 'application/octet-stream' });
    } catch { /* 다음 보관함에서 찾아봅니다 */ }
  }
  return null;
}

const saveAs = (blob, name) => {
  const u = URL.createObjectURL(blob);
  const el = document.createElement('a');
  el.href = u; el.download = name || '첨부파일';
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
};

// 눌렀을 때: 사진·PDF·영상은 새 창으로, 나머지는 원래 이름으로 내려받기
//   새 창은 누른 순간에 먼저 열어야 브라우저가 막지 않습니다
export async function openAttachment(a, ready) {
  const viewable = !!VIEW[attExt(a)];
  const w = viewable ? window.open('', '_blank') : null;
  if (w && !ready) { try { w.document.body.textContent = '여는 중…'; } catch { /* 무시 */ } }
  const blob = ready || await loadAttachment(a);
  if (!blob) {
    if (w) w.close();
    alert('파일을 열지 못했습니다. 새로고침한 뒤 다시 눌러 주세요.');
    return false;
  }
  if (w) w.location.href = URL.createObjectURL(blob);
  else saveAs(blob, a.name);
  return true;
}
