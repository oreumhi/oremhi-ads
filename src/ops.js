// ============================================
// 관제 화면, 오늘의 작업: 서버 함수 부르기
//   표(ops)는 밖에서 열리지 않는다. 누가 볼 수 있고 바꿀 수 있는지는 전부 서버가 확인한다.
//   화면에서 버튼을 감추는 것은 편의일 뿐, 막는 것이 아니다.
// ============================================
import { sb } from './store';

async function call(name, args) {
  if (!sb) throw Object.assign(new Error('서버에 연결되어 있지 않아요'), { kind: 'off' });
  const { data, error } = await sb.rpc(name, args);
  if (!error) return data;
  const gate = error.code === '42501' || error.code === 'PGRST301' || error.code === 'PGRST202' || /permission denied|app_private|JWT/i.test(error.message || '');
  const ours = /[가-힣]/.test(error.message || '');
  throw Object.assign(new Error(ours ? error.message : gate ? '회사 구글 계정으로 로그인하면 열려요' : '서버가 답하지 않아요. 잠시 뒤 다시 눌러 주세요'), { kind: gate && !ours ? 'gate' : 'fail', none: error.code === 'PGRST202' });
}

export const wallToday = () => call('wall_today');
export const wallLive = () => call('wall_live');
export const workList = () => call('work_list');
export const cardApprove = (id, approval, reason) => call('card_approve', { p_id: id, p_approval: approval, p_reason: reason || null });
export const cardStatus = (id, status, memo) => call('card_status', { p_id: id, p_status: status, p_memo: memo || null });
// 승인하기 화면(src/flow). 이름은 정해진 것만 부른다
const FLOW = ['flow_approve', 'flow_hold', 'flow_reject', 'flow_undo', 'flow_revert_view', 'flow_revert', 'flow_resume', 'flow_assign', 'flow_add',
  'flow_decide', 'flow_say', 'flow_seen', 'flow_similar', 'flow_propose', 'flow_same_ok', 'flow_appeal', 'flow_answer', 'flow_learned', 'flow_learned_set', 'flow_teach', 'flow_issue',
  'flow_lane', 'flow_now', 'flow_now_undo', 'flow_briefs', 'flow_brief_add', 'flow_brief_say', 'flow_brief_send', 'flow_brief_drop', 'flow_tick', 'flow_ticks', 'flow_notes', 'flow_told'];   // 의견, 직원 제안, 배운 것(src/flow/talk.js)
const EARLY = '아직 미리보기예요. 정식으로 열리면 눌러져요';
// 서버에 새 기능을 넣기 전에도 화면은 볼 수 있게, 지금 있는 할 일 목록으로 대신 보여 준다(누르기는 안 됨)
export const flowList = () => call('flow_list').catch(async (e) => {
  if (!e.none) throw e;
  const w = await workList();
  return { ...w, on: false, at: new Date().toISOString(), people: [], brands: [], strategies: [], cards: w.cards.map((c) => ({ ...c, worker: c.owner_name || null, checks: [], log: [] })) };
});
// 직원에게 아직 열지 않은 동안 flow_list가 하는 말. 이 말이 오면 직원은 예전 "오늘의 작업"(pages/Work.jsx)을 그대로 본다
export const staffShut = (e) => !!e && /아직 대표님만 쓰는 화면/.test(e.message || '');
export const flowCall = (name, args) => (FLOW.includes(name) ? call(name, args).catch((e) => { throw e.none ? new Error(EARLY) : e; }) : Promise.reject(new Error('없는 기능이에요')));
export const flowWall = () => call('flow_wall');
// flowPulse는 달라졌는지만 알려 주는 짧은 글자(직원에게는 내 담당과 내 일이 달라질 때만 바뀐다), flowSheet는 구글 시트 "작업 지시"의 상태와 광고주 이름을 못 찾은 줄(대표 화면만 부른다)
// 서버에 아직 없으면(e.none) 화면이 예전처럼 60초마다 할 일을 읽는다
export const flowPulse = () => call('flow_pulse');
export const flowSheet = () => call('flow_sheet');
export const flowTalks = () => call('flow_talks');   // 오간 의견, 지난 제안, Claude가 대신 답한 것. 서버에 없으면 화면은 예전 그대로
// 관제 화면 자료에 업무 진행도를 붙인다. 진행도를 못 읽어도 관제 화면은 그대로 뜬다
export const wallAll = async () => { const [p, f] = await Promise.all([wallToday(), flowWall().catch(() => null)]); return p && f ? { ...p, flow: f } : p; };
