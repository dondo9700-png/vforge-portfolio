/* ==========================================================================
   TOPGUN [TOPG] 작전앱 — app.js
   프레임워크 없음. 외부 요청 없이 동작하고, CONFIG 에 Supabase 를 채우면
   projects/topgun-discord-bot/supabase_schema.sql 과 같은 테이블을 읽습니다.

   ▶ 고칠 곳
     - CONFIG.supabase : url · anonKey (읽기 전용 anon 키). 비우면 데모 데이터
     - CONFIG.links    : 클랜페이지 · 디스코드 초대 링크
     - CONFIG.admin    : 간부 기본 PIN (화면에서 바꾼 값이 이 기기에 우선)
   ▶ 안전 규칙
     - 서버·입력에서 온 값은 전부 textContent 로만 넣습니다 (innerHTML 사용 안 함)
     - 링크는 https:// 만 통과시킵니다
   ========================================================================== */
'use strict';

const CONFIG = {
  clanName: 'TOPGUN',
  clanTag: '[TOPG]',
  version: '1.0.12',
  timezone: 'Asia/Seoul',

  admin: { pin: '1600' },

  supabase: {
    url: 'https://ymnwgrhuhdujvsqjsopt.supabase.co',   // 예) 'https://xxxx.supabase.co'
    anonKey: 'sb_publishable_wZS8V4N0KXcyOKyOryxJVQ_Khb9g_4j',      // anon(publishable) 키 — 읽기 전용
    membersTable: 'topgun_members',
    schedulesTable: 'topgun_schedules',
    rsvpsTable: 'topgun_rsvps',
    patchesTable: 'topgun_patches',
    refreshMs: 60000
  },

  steam: {
    appId: '1867240',
    feedEndpoint: '',  // CORS 프록시(서버리스) 주소를 넣으면 실시간 패치 피드
    newsUrl: 'https://store.steampowered.com/news/app/1867240',
    storeUrl: 'https://store.steampowered.com/app/1867240/'
  },

  links: {
    clanPage: 'https://topgun-clan.vercel.app/', // 클랜페이지 배포 주소를 넣으면 바로가기가 열립니다 (Vercel 무료 도메인)
    discord: 'https://discord.gg/yWkQj83Gy',  // 디스코드 초대 링크
    /* 오버레이·최적화 툴은 클랜원 전용입니다. 공개 다운로드 링크를 두지 않고,
       입대 승인 후 디스코드 #오버레이-자료 채널의 /툴 명령으로 받습니다. */
    overlayChannel: '#오버레이-자료'
  }
};

/* ------------------------------------------------------------------ 상수 */
const TEAMS = ['하복', '리틀버드', '수송', '비버', '전투기'];
const POSITIONS = {
  하복: ['파일럿', '사수'],
  리틀버드: ['미니건', '로켓'],
  수송: ['파일럿', '사수'],
  비버: ['건설', '보급'],
  전투기: ['파일럿']
};
const ROLES = [
  { id: 'havoc-pilot', branch: '하복', position: '파일럿', label: '하복(파일럿)' },
  { id: 'havoc-gunner', branch: '하복', position: '사수', label: '하복(사수)' },
  { id: 'littlebird-minigun', branch: '리틀버드', position: '미니건', label: '리틀버드 미니건(파일럿)' },
  { id: 'littlebird-rocket', branch: '리틀버드', position: '로켓', label: '리틀버드 로켓(파일럿)' },
  { id: 'transport-pilot', branch: '수송', position: '파일럿', label: '수송(파일럿)' },
  { id: 'transport-gunner', branch: '수송', position: '사수', label: '수송(사수)' },
  { id: 'beaver-fob', branch: '비버', position: '건설', label: '비버(FOB건설)' },
  { id: 'fighter-pilot', branch: '전투기', position: '파일럿', label: '전투기(파일럿)' }
];
const RANKS = ['클랜장', '교관', '정규팀원', '훈련생', '게스트'];
const RSVP_OPTIONS = ['출격', '예비', '불참'];
const KIND_LABEL = { sortie: '출격 모집', op: '작전 · 훈련' };
const STATUS_LABEL = { open: '모집 중', closed: '마감', canceled: '취소' };
const WD_KR = ['일', '월', '화', '수', '목', '금', '토'];

const LS = {
  profile: 'topgun_app_profile_v1',
  votes: 'topgun_app_votes_v1',
  added: 'topgun_app_added_schedules_v1',
  hidden: 'topgun_app_hidden_defaults_v1',
  notices: 'topgun_app_notices_v1',
  pin: 'topgun_app_pin_v1',
  installHide: 'topgun_app_install_hide_v1',
  tab: 'topgun_app_tab_v1'
};

/* ------------------------------------------------------------------ 데모 데이터 */
const DEMO_MEMBERS = [
  { id: 'm1', name: '매버릭', branch: '하복', position: '파일럿', rank: '클랜장', note: '편대 편성 · 작전 브리핑' },
  { id: 'm2', name: '아이스맨', branch: '하복', position: '사수', rank: '교관', note: '야간 사격 교관' },
  { id: 'm3', name: '팬텀', branch: '수송', position: '파일럿', rank: '교관', note: '저고도 침투 리드' },
  { id: 'm4', name: '고스트', branch: '하복', position: '파일럿', rank: '정규팀원', note: '' },
  { id: 'm5', name: '슬링거', branch: '하복', position: '사수', rank: '정규팀원', note: '' },
  { id: 'm6', name: '팰컨', branch: '수송', position: '파일럿', rank: '정규팀원', note: '공수 지원' },
  { id: 'm7', name: '머스탱', branch: '수송', position: '사수', rank: '정규팀원', note: '' },
  { id: 'm8', name: '두더지', branch: '비버', position: '건설', rank: '정규팀원', note: 'FOB 구축 담당' },
  { id: 'm9', name: '크레인', branch: '비버', position: '건설', rank: '정규팀원', note: '' },
  { id: 'm10', name: '팩맨', branch: '비버', position: '보급', rank: '정규팀원', note: '물자 수송' },
  { id: 'm11', name: '제트', branch: '전투기', position: '파일럿', rank: '정규팀원', note: '제공권' },
  { id: 'm12', name: '스카이', branch: '전투기', position: '파일럿', rank: '정규팀원', note: '' },
  { id: 'm13', name: '랩터', branch: '하복', position: '파일럿', rank: '훈련생', note: '훈련 2주차' },
  { id: 'm14', name: '코브라', branch: '수송', position: '사수', rank: '훈련생', note: '' },
  { id: 'm15', name: '노바', branch: '전투기', position: '파일럿', rank: '훈련생', note: '' },
  { id: 'm16', name: '제퍼', branch: '리틀버드', position: '미니건', rank: '정규팀원', note: '저고도 연사 지원' },
  { id: 'm17', name: '스팅', branch: '리틀버드', position: '로켓', rank: '훈련생', note: '로켓 런 훈련' }
];

/* 매주 반복되는 기본 편성 (KST). 다음 회차를 자동 계산합니다. */
const DEMO_TEMPLATES = [
  { id: 'def-1', weekday: 1, hour: 21, minute: 0, kind: 'sortie', team: '하복', title: '하복 편대 주간 출격', note: '파일럿·사수 모집 · 디스코드 #편대-모집에서 참가' },
  { id: 'def-2', weekday: 2, hour: 21, minute: 0, kind: 'op', team: '수송', title: '야간 저고도 침투 훈련', note: '수송 편대 주관 · 전 병과 참관 가능' },
  { id: 'def-3', weekday: 3, hour: 21, minute: 0, kind: 'sortie', team: '하복', title: '하복 편대 주간 출격', note: '파일럿·사수 모집 · 21시 브리핑 후 출격' },
  { id: 'def-4', weekday: 4, hour: 21, minute: 0, kind: 'op', team: '비버', title: 'FOB 건설 · 보급 작전', note: '전진기지 구축 및 물자 수송' },
  { id: 'def-5', weekday: 5, hour: 22, minute: 0, kind: 'op', team: '전투기', title: '전투기 제공권 훈련', note: '전투기 파일럿 전용 · 고도 유지 훈련' },
  { id: 'def-8', weekday: 5, hour: 21, minute: 0, kind: 'sortie', team: '리틀버드', title: '리틀버드 저고도 침투 출격', note: '미니건·로켓 파일럿 모집 · 파일럿 단독 운용' },
  { id: 'def-6', weekday: 6, hour: 20, minute: 0, kind: 'op', team: '하복', title: '주말 연합 작전', note: '전 병과 합동 출격 · 디스코드 음성 필수' },
  { id: 'def-7', weekday: 0, hour: 21, minute: 0, kind: 'sortie', team: '수송', title: '자유 출격 — 수송 공수 지원', note: '자유 참여 · 초보 환영' }
];

const DEMO_NOTICES = [
  { id: 'n1', title: '시즌 03 운영 규칙', body: '편대별 슬롯은 고정입니다. 출격 응답은 작전 1시간 전까지 마감하고, 미응답은 예비로 처리합니다.', pinned: true, date: '2026-12-15' },
  { id: 'n2', title: '주말 연합 작전 20:00', body: '토요일 20시 전 병과 합동 출격. 디스코드 음성 필수이며 하복·리틀버드·수송·비버·전투기 전 편대가 참가합니다.', pinned: true, date: '2026-12-14' },
  { id: 'n3', title: '오버레이 v1.2.0 배포', body: '워독스 오버레이 최신 버전이 올라왔습니다. 클랜원 전용이라 디스코드 #오버레이-자료에서 /툴 로 받을 수 있습니다. F9~F11 단축키, 설치 후 게임을 재시작하세요.', pinned: false, date: '2026-12-16' },
  { id: 'n4', title: 'NVIDIA 드라이버 주의', body: '621.14 / 621.24 / 621.35 드라이버에서 프리징이 보고됩니다. 문제가 있으면 617.42로 롤백하세요.', pinned: false, date: '2026-11-24' }
];

/* 패치 스냅샷을 못 읽었을 때 쓰는 최소 폴백 (data/patches.json 이 원본) */
const FALLBACK_PATCHES = [
  {
    gid: '1851729137113863',
    title: 'WARDOGS | Minor Patch 0.3.3',
    title_kr: '마이너 패치 0.3.3',
    date: '2026-12-10T10:00:14Z',
    tag: '패치노트',
    url: 'https://store.steampowered.com/news/app/1867240/view/1851729137113863',
    summary: '연말 마이너 패치 — DMR·양각대·궤도차량 위주 조정.',
    points: ['DMR 피해량 시즌 1 수치로 복구', '양각대 6종 반동 억제 강화', '수류탄·MMGL이 궤도차량에 피해를 주지 않음']
  }
];

/* ------------------------------------------------------------------ 상태 */
const state = {
  tab: 'schedule',
  period: 'week',
  team: 'all',
  roleFilter: 'all',
  query: '',
  admin: false,
  serverMode: false,
  serverError: '',
  serverMembers: [],
  serverSchedules: [],
  serverRsvps: [],
  serverPatches: [],
  lastSync: null,
  patches: [],
  patchSource: 'snapshot',
  notices: [],
  profile: { callsign: '', roleId: 'havoc-pilot' },
  votes: {},
  addedSchedules: [],
  hiddenDefaults: [],
  now: Date.now(),
  installPrompt: null,
  sheetMode: 'unlock',
  pinStage: 0
};

/* ------------------------------------------------------------------ DOM 유틸 */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function el(tag, props, kids) {
  const node = document.createElement(tag);
  if (props) {
    for (const key of Object.keys(props)) {
      const val = props[key];
      if (val === null || val === undefined || val === false) continue;
      if (key === 'class') node.className = val;
      else if (key === 'text') node.textContent = String(val);
      else if (key === 'dataset') Object.assign(node.dataset, val);
      else if (key === 'on') {
        for (const ev of Object.keys(val)) node.addEventListener(ev, val[ev]);
      } else if (key === 'aria') {
        for (const a of Object.keys(val)) node.setAttribute('aria-' + a, String(val[a]));
      } else if (key in node && key !== 'list' && key !== 'form' && key !== 'type') {
        try { node[key] = val; } catch (e) { node.setAttribute(key, String(val)); }
      } else {
        node.setAttribute(key, String(val));
      }
    }
  }
  if (kids !== null && kids !== undefined) {
    for (const kid of [].concat(kids)) {
      if (kid === null || kid === undefined || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
  }
  return node;
}

function safeUrl(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!/^https:\/\//i.test(s)) return '';
  try { return new URL(s).href; } catch (e) { return ''; }
}

let toastTimer = 0;
function toast(msg) {
  const box = $('#toast');
  if (!box) return;
  box.textContent = String(msg);
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 3000);
}

function lsGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw;
  } catch (e) { return fallback; }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
}
function lsJson(key, fallback) {
  const raw = lsGet(key, null);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (e) { return fallback; }
}
function lsDel(key) { try { localStorage.removeItem(key); } catch (e) { /* 저장 불가 환경 */ } }

/* ------------------------------------------------------------------ 시간 (KST) */
const KST_OFFSET = 9 * 3600 * 1000;
const kstShift = (date) => new Date((date || new Date()).getTime() + KST_OFFSET);

function kstParts(date) {
  const s = kstShift(date);
  return {
    y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate(),
    wd: s.getUTCDay(), hh: s.getUTCHours(), mm: s.getUTCMinutes(), ss: s.getUTCSeconds()
  };
}
const pad2 = (n) => String(n).padStart(2, '0');

function nextOccurrence(weekday, hour, minute, now) {
  const nowS = kstShift(now || new Date());
  const y = nowS.getUTCFullYear();
  const m = nowS.getUTCMonth();
  const d = nowS.getUTCDate();
  const wd = nowS.getUTCDay();
  const delta = (weekday - wd + 7) % 7;
  let target = Date.UTC(y, m, d + delta, hour, minute, 0);
  if (delta === 0 && target <= nowS.getTime()) target = Date.UTC(y, m, d + 7, hour, minute, 0);
  return new Date(target - KST_OFFSET);
}

function fmtDate(date) {
  const p = kstParts(date);
  return pad2(p.m) + '.' + pad2(p.d) + ' (' + WD_KR[p.wd] + ')';
}
function fmtTime(date) {
  const p = kstParts(date);
  return pad2(p.hh) + ':' + pad2(p.mm);
}
function fmtStamp(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const p = kstParts(new Date(t));
  return pad2(p.m) + '.' + pad2(p.d) + ' ' + pad2(p.hh) + ':' + pad2(p.mm);
}
function dayDiff(target, now) {
  const a = kstParts(now || new Date());
  const b = kstParts(target);
  const da = Date.UTC(a.y, a.m - 1, a.d);
  const db = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((db - da) / 86400000);
}
function ddayText(date, now) {
  const diff = dayDiff(date, now);
  if (diff === 0) return 'D-DAY';
  if (diff > 0) return 'D-' + diff;
  return 'D+' + Math.abs(diff);
}
function sameKstDay(a, b) {
  const p = kstParts(a);
  const q = kstParts(b);
  return p.y === q.y && p.m === q.m && p.d === q.d;
}

/* ------------------------------------------------------------------ 정규화 */
const stripTag = (name) => String(name == null ? '' : name).replace(/^\s*\[TOPG\]\s*/i, '').trim();

function roleById(id) {
  return ROLES.find((r) => r.id === id) || ROLES[0];
}
function roleLabel(branch, position) {
  if (branch === '비버') return position === '보급' ? '비버(보급)' : '비버(FOB건설)';
  if (branch === '리틀버드') return '리틀버드 ' + position + '(파일럿)';
  return branch + '(' + position + ')';
}
function mapBranch(raw) {
  const t = String(raw == null ? '' : raw).trim();
  if (TEAMS.indexOf(t) >= 0) return t;
  if (/하복|havoc/i.test(t)) return '하복';
  if (/리틀버드|little\s*bird|littlebird/i.test(t)) return '리틀버드';
  if (/수송|transport/i.test(t)) return '수송';
  if (/비버|beaver/i.test(t)) return '비버';
  if (/전투기|fighter|jet/i.test(t)) return '전투기';
  return '';
}

/* 다중 역할 — DB roles 컬럼(쉼표 구분)을 역할 목록으로 파싱합니다.
   예) "하복(파일럿), 수송(파일럿), 비버(FOB건설)"
   표기가 조금 달라도(리틀버드 미니건, 비버 보급 등) 병과·포지션을 추론합니다. */
function roleEntryFromToken(tok) {
  const t = String(tok == null ? '' : tok).trim();
  if (!t) return null;
  const branch = mapBranch(t);
  if (!branch) return null;
  let position = '';
  if (branch === '비버') position = /보급/.test(t) ? '보급' : '건설';
  else if (branch === '리틀버드') position = /로켓/.test(t) ? '로켓' : '미니건';
  else position = /사수|gunner/i.test(t) ? '사수' : '파일럿';
  return { branch, position, label: roleLabel(branch, position) };
}

function parseRoles(raw) {
  const tokens = Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split(/[,;/|\n]+/);
  const out = [];
  tokens.forEach((tok) => {
    const entry = roleEntryFromToken(tok);
    if (entry && !out.some((r) => r.label === entry.label)) out.push(entry);
  });
  return out;
}

function roleBranchesOf(roles) {
  const out = [];
  roles.forEach((r) => { if (out.indexOf(r.branch) < 0) out.push(r.branch); });
  return out;
}

function normalizeMember(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = stripTag(raw.name != null ? raw.name : raw.ingame_name).slice(0, 20);
  const legacyBranch = mapBranch(raw.branch);
  const parsed = parseRoles(raw.roles);
  const branch = legacyBranch || (parsed.length ? parsed[0].branch : '');
  if (!name || !branch) return null;

  const allowed = POSITIONS[branch] || ['파일럿'];
  let position;
  if (allowed.indexOf(raw.position) >= 0) position = raw.position;
  else {
    const sameBranch = parsed.filter((r) => r.branch === branch)[0];
    position = sameBranch ? sameBranch.position : allowed[0];
  }

  const roles = parsed.length ? parsed : [{ branch, position, label: roleLabel(branch, position) }];
  const rankSrc = RANKS.indexOf(raw.rank) >= 0 ? raw.rank : raw.rank_role;
  const rank = RANKS.indexOf(rankSrc) >= 0 ? rankSrc : '훈련생';
  return {
    id: String(raw.id || raw.user_id || name),
    name,
    branch: roles[0].branch,
    position: roles[0].position,
    rank,
    note: String(raw.note == null ? '' : raw.note).trim().slice(0, 40),
    roles: roles.map((r) => r.label).join(', '),
    rolesList: roles.map((r) => r.label),
    branches: roleBranchesOf(roles)
  };
}

function normalizeSchedule(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const starts = Date.parse(String(raw.starts_at || ''));
  if (!Number.isFinite(starts)) return null;
  const team = mapBranch(raw.team);
  if (!team) return null;
  return {
    id: String(raw.id || ''),
    kind: raw.kind === 'sortie' ? 'sortie' : 'op',
    team,
    title: String(raw.title || '').trim().slice(0, 60) || '(제목 없음)',
    note: String(raw.note || '').trim().slice(0, 120),
    starts_at: new Date(starts).toISOString(),
    status: ['open', 'closed', 'canceled'].indexOf(raw.status) >= 0 ? raw.status : 'open',
    message_url: safeUrl(raw.message_url),
    origin: raw.origin || 'local'
  };
}

/* ------------------------------------------------------------------ 저장소 */
function loadProfile() {
  const raw = lsJson(LS.profile, null);
  const roleId = raw && ROLES.some((r) => r.id === raw.roleId) ? raw.roleId : 'havoc-pilot';
  const callsign = raw ? stripTag(raw.callsign).slice(0, 16) : '';
  return { callsign, roleId };
}
function saveProfile(profile) { lsSet(LS.profile, JSON.stringify(profile)); }

function loadVotes() {
  const raw = lsJson(LS.votes, {});
  const out = {};
  if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach((k) => {
      if (RSVP_OPTIONS.indexOf(raw[k]) >= 0) out[k] = raw[k];
    });
  }
  return out;
}
function saveVotes(votes) { lsSet(LS.votes, JSON.stringify(votes)); }

function loadAdded() {
  const raw = lsJson(LS.added, []);
  return Array.isArray(raw) ? raw.map(normalizeSchedule).filter(Boolean) : [];
}
function saveAdded(list) {
  state.addedSchedules = list;
  lsSet(LS.added, JSON.stringify(list.map((s) => ({
    id: s.id, kind: s.kind, team: s.team, title: s.title, note: s.note,
    starts_at: s.starts_at, status: s.status, message_url: s.message_url
  }))));
}
function loadHidden() {
  const raw = lsJson(LS.hidden, []);
  return Array.isArray(raw) ? raw.map(String) : [];
}
function saveHidden(list) { state.hiddenDefaults = list; lsSet(LS.hidden, JSON.stringify(list)); }

function loadNotices() {
  const raw = lsJson(LS.notices, null);
  if (raw === null) {
    lsSet(LS.notices, JSON.stringify(DEMO_NOTICES));
    return DEMO_NOTICES.slice();
  }
  if (!Array.isArray(raw)) return [];
  return raw.map((n) => {
    if (!n || typeof n !== 'object') return null;
    const title = String(n.title || '').trim().slice(0, 60);
    if (!title) return null;
    return {
      id: String(n.id || ('n-' + Math.random().toString(36).slice(2, 8))),
      title,
      body: String(n.body || '').trim().slice(0, 240),
      pinned: !!n.pinned,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(n.date)) ? String(n.date) : new Date().toISOString().slice(0, 10)
    };
  }).filter(Boolean);
}
function saveNotices(list) {
  state.notices = list;
  lsSet(LS.notices, JSON.stringify(list));
}

function getPin() { return lsGet(LS.pin, null) || CONFIG.admin.pin; }
function setPin(pin) { lsSet(LS.pin, String(pin)); }

/* ------------------------------------------------------------------ 데이터 소스 */
function defaultSchedules(now) {
  return DEMO_TEMPLATES
    .filter((t) => state.hiddenDefaults.indexOf(t.id) < 0)
    .map((t) => normalizeSchedule({
      id: t.id, kind: t.kind, team: t.team, title: t.title, note: t.note,
      starts_at: nextOccurrence(t.weekday, t.hour, t.minute, now).toISOString(),
      status: 'open', origin: 'demo'
    }))
    .filter(Boolean);
}

function scheduleSource() {
  if (state.serverMode) return state.serverSchedules.slice();
  return defaultSchedules(new Date()).concat(state.addedSchedules);
}

function memberSource() {
  // 서버 모드에서는 DB에 있는 명단만 표시합니다(빈 DB에 예시 인원을 실제처럼 보이지 않게).
  if (state.serverMode) return state.serverMembers;
  return DEMO_MEMBERS.map(normalizeMember).filter(Boolean);
}

function roleKeyOf(member) {
  const hit = ROLES.find((r) => r.branch === member.branch && r.position === member.position);
  if (hit) return hit.id;
  if (member.branch === '비버') return 'beaver-fob';
  return 'havoc-pilot';
}

/* 클랜원이 가진 모든 역할의 칩 id 목록 (중복 병과 지원) */
function roleIdsOf(member) {
  const list = (member && Array.isArray(member.rolesList) && member.rolesList.length)
    ? member.rolesList
    : [roleLabel(member.branch, member.position)];
  const ids = [];
  list.forEach((label) => {
    const entry = roleEntryFromToken(label) || { branch: member.branch, position: member.position };
    const id = roleKeyOf({ branch: entry.branch, position: entry.position });
    if (ids.indexOf(id) < 0) ids.push(id);
  });
  if (!ids.length) ids.push(roleKeyOf(member));
  return ids;
}

function roleListOf(member) {
  if (member && Array.isArray(member.rolesList) && member.rolesList.length) return member.rolesList;
  return [roleLabel(member.branch, member.position)];
}

function memberBranchesOf(member) {
  if (member && Array.isArray(member.branches) && member.branches.length) return member.branches;
  return [member.branch];
}

function rsvpCountsFor(scheduleId) {
  const counts = { 출격: 0, 예비: 0, 불참: 0 };
  const done = {};
  if (state.serverMode && Array.isArray(state.serverRsvps)) {
    state.serverRsvps.forEach((row) => {
      if (!row || String(row.schedule_id) !== scheduleId) return;
      const key = String(row.user_id || row.display_name || '');
      if (key) {
        if (done[key]) return;
        done[key] = true;
      }
      const status = String(row.rsvp_status || '').trim();
      if (RSVP_OPTIONS.indexOf(status) >= 0) { counts[status] += 1; return; }
      if (row.slot === '예비') counts['예비'] += 1;
      else counts['출격'] += 1;
    });
  }
  const mine = state.votes[scheduleId];
  if (mine && RSVP_OPTIONS.indexOf(mine) >= 0) {
    if (!state.serverMode) counts[mine] += 1;
  }
  return counts;
}

/* ------------------------------------------------------------------ 작전 스케줄 */
function upcomingList() {
  const cutoff = Date.now() - 3 * 3600 * 1000;
  return scheduleSource()
    .filter((s) => Date.parse(s.starts_at) >= cutoff)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

function filteredList() {
  let list = scheduleSource().slice().sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const now = new Date();
  if (state.period === 'today') {
    list = list.filter((s) => sameKstDay(new Date(s.starts_at), now));
  } else if (state.period === 'week') {
    const from = Date.now() - 3 * 3600 * 1000;
    const to = Date.now() + 7 * 86400 * 1000;
    list = list.filter((s) => {
      const t = Date.parse(s.starts_at);
      return t >= from && t <= to;
    });
  }
  if (state.team !== 'all') list = list.filter((s) => s.team === state.team);
  return list;
}

function buildOpCard(s, nextId) {
  const when = new Date(s.starts_at);
  const past = Date.parse(s.starts_at) < Date.now();
  const dd = ddayText(when);
  const counts = rsvpCountsFor(s.id);
  const mine = state.votes[s.id] || '';

  const head = el('div', { class: 'op-head' }, [
    el('span', { class: 'tag t-team', text: s.team }),
    el('span', { class: 'tag ' + (s.kind === 'sortie' ? 't-kind-sortie' : 't-kind-op'), text: KIND_LABEL[s.kind] }),
    s.status !== 'open' ? el('span', { class: 'tag', text: STATUS_LABEL[s.status] || s.status }) : null,
    el('span', { class: 'tag t-dday' + (dd === 'D-DAY' || dd === 'D-1' ? ' is-soon' : ''), text: dd })
  ]);

  const body = [head, el('h3', { class: 'op-title', text: s.title })];
  if (s.note) body.push(el('p', { class: 'op-note', text: s.note }));
  body.push(el('div', { class: 'op-when' }, [
    el('span', { text: fmtDate(when) + ' ' + fmtTime(when) }),
    el('span', { class: 'kst', text: 'KST' })
  ]));
  body.push(el('div', { class: 'op-counts' }, [
    el('span', {}, ['출격 ', el('b', { text: counts['출격'] })]),
    el('span', {}, ['예비 ', el('b', { text: counts['예비'] })]),
    el('span', {}, ['불참 ', el('b', { text: counts['불참'] })]),
    el('span', { text: mine ? '내 응답 ' + mine : '내 응답 미응답' })
  ]));

  const rsvp = el('div', { class: 'rsvp', role: 'group', 'aria-label': s.title + ' 참가 응답' },
    RSVP_OPTIONS.map((opt) => el('button', {
      type: 'button',
      'data-rsvp': opt,
      'aria-pressed': mine === opt ? 'true' : 'false',
      text: opt,
      on: { click: () => handleRsvp(s.id, opt) }
    }))
  );

  const foot = el('div', { class: 'op-foot' }, [
    s.message_url
      ? el('a', { class: 'op-link', href: s.message_url, target: '_blank', rel: 'noopener noreferrer', text: '디스코드 모집 카드' })
      : el('span', { class: 'op-link', text: '' }),
    state.admin && s.origin !== 'server'
      ? el('button', { type: 'button', class: 'op-del', text: '삭제', on: { click: (ev) => armDelete(ev.currentTarget, '삭제', () => deleteSchedule(s.id)) } })
      : null
  ]);

  const card = el('li', {
    class: 'op' + (past ? ' is-past' : '') + (s.id === nextId ? ' is-next' : ''),
    dataset: { team: s.team, id: s.id }
  }, body.concat([rsvp, foot]));
  return card;
}

function renderSchedules() {
  const listEl = $('#opList');
  const emptyEl = $('#opEmpty');
  if (!listEl) return;

  const items = filteredList();
  const nextId = nextUpcoming() ? nextUpcoming().id : '';
  const frag = document.createDocumentFragment();
  items.forEach((s) => frag.append(buildOpCard(s, nextId)));
  listEl.replaceChildren(frag);

  if (emptyEl) {
    emptyEl.hidden = items.length > 0;
    if (items.length === 0) {
      emptyEl.querySelector('b').textContent = state.period === 'today'
        ? '오늘 예정된 작전이 없습니다'
        : (state.team !== 'all' ? '이 편대의 예정된 작전이 없습니다' : '예정된 작전이 없습니다');
      emptyEl.querySelector('span').textContent = state.admin
        ? '위의 "작전 일정 추가"로 새 일정을 등록할 수 있습니다.'
        : (state.serverMode && scheduleSource().length === 0
          ? '디스코드 봇에서 새 일정이 등록되면 이곳에 표시됩니다.'
          : '다른 기간·편대 필터를 눌러 보세요.');
    }
  }

  const badge = $('#schedSrcBadge');
  if (badge) {
    if (state.serverMode) {
      badge.textContent = 'SUPABASE';
      badge.className = 'src-badge is-server';
    } else if (state.serverError) {
      badge.textContent = 'LOCAL · 연결 실패';
      badge.className = 'src-badge is-error';
    } else {
      badge.textContent = 'LOCAL 데모';
      badge.className = 'src-badge';
    }
  }

  const note = $('#schedFootNote');
  if (note) {
    note.textContent = state.serverMode
      ? 'Supabase의 ' + CONFIG.supabase.schedulesTable + ' · ' + CONFIG.supabase.rsvpsTable + ' 를 읽어 표시합니다. 일정 수정은 디스코드 봇(service_role)에서 합니다.'
      : '일정·응답은 이 기기에 저장됩니다. CONFIG.supabase 에 URL·anon 키를 넣으면 봇·클랜페이지와 같은 일정을 실시간으로 읽습니다.';
  }

  const adminBar = $('#adminScheduleBar');
  if (adminBar) adminBar.hidden = !state.admin;
}

function nextUpcoming() {
  const now = Date.now();
  const list = scheduleSource()
    .filter((s) => s.status === 'open' && Date.parse(s.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return list.length ? list[0] : null;
}

function liveNow() {
  const now = Date.now();
  const list = scheduleSource()
    .filter((s) => {
      const t = Date.parse(s.starts_at);
      return s.status === 'open' && t <= now && now - t < 2 * 3600 * 1000;
    })
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return list.length ? list[0] : null;
}

function renderCountdown() {
  const timeEl = $('#cdTime');
  const titleEl = $('#cdTitle');
  const metaEl = $('#cdMeta');
  const teamEl = $('#cdTeam');
  if (!timeEl) return;

  const now = new Date();
  const live = liveNow();
  if (live) {
    timeEl.textContent = '진행 중';
    timeEl.className = 'cd-time is-live';
    titleEl.textContent = live.title;
    metaEl.textContent = fmtTime(new Date(live.starts_at)) + ' 시작 · ' + live.team + ' 편대';
    teamEl.textContent = live.team;
    return;
  }

  const next = nextUpcoming();
  if (!next) {
    timeEl.textContent = '--:--:--';
    timeEl.className = 'cd-time';
    titleEl.textContent = '예정된 작전 없음';
    metaEl.textContent = state.admin ? '간부 모드에서 일정을 추가해 보세요.' : '새 일정이 등록되면 여기에 표시됩니다.';
    teamEl.textContent = '';
    return;
  }

  const start = Date.parse(next.starts_at);
  const diff = start - now.getTime();
  teamEl.textContent = next.team;
  titleEl.textContent = next.title;

  if (diff > 48 * 3600 * 1000) {
    timeEl.textContent = ddayText(new Date(start), now);
    timeEl.className = 'cd-time';
    metaEl.textContent = fmtDate(new Date(start)) + ' ' + fmtTime(new Date(start)) + ' KST';
    return;
  }

  const total = Math.max(0, Math.floor(diff / 1000));
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  timeEl.textContent = pad2(hh) + ':' + pad2(mm) + ':' + pad2(ss);
  timeEl.className = 'cd-time' + (total <= 600 ? ' is-urgent' : '');
  metaEl.textContent = fmtDate(new Date(start)) + ' ' + fmtTime(new Date(start)) + ' KST · ' + KIND_LABEL[next.kind];
}

function handleRsvp(scheduleId, option) {
  const current = state.votes[scheduleId];
  if (current === option) {
    delete state.votes[scheduleId];
    toast('응답을 취소했습니다.');
  } else {
    state.votes[scheduleId] = option;
    toast(option + ' 응답을 저장했습니다.');
  }
  saveVotes(state.votes);
  renderSchedules();
  renderMyRsvp();
  if (!state.profile.callsign) {
    toast(option + ' 응답 저장 · "내 정보"에서 콜사인을 넣으면 명단에 표시됩니다.');
  }
}

/* ------------------------------------------------------------------ 삭제 확인 */
/* 모바일 PWA·인앱 브라우저에서 window.confirm 이 막히는 경우가 있어
   버튼을 인라인 2단 확인으로 씁니다:
   첫 클릭 → 3초간 버튼이 '정말 삭제?' 로 바뀜 → 그 안에 다시 누르면 즉시 실행 */
const DELETE_ARM_MS = 3000;
let deleteArmTimer = null;

function armDelete(btn, idleLabel, action) {
  if (!btn) { action(); return; }
  if (btn.getAttribute('data-armed') === '1') {
    if (deleteArmTimer) { clearTimeout(deleteArmTimer); deleteArmTimer = null; }
    btn.removeAttribute('data-armed');
    btn.classList.remove('is-armed');
    action();
    return;
  }
  btn.setAttribute('data-armed', '1');
  btn.classList.add('is-armed');
  btn.textContent = '정말 삭제?';
  if (deleteArmTimer) clearTimeout(deleteArmTimer);
  deleteArmTimer = setTimeout(() => {
    deleteArmTimer = null;
    btn.removeAttribute('data-armed');
    btn.classList.remove('is-armed');
    if (btn.isConnected) btn.textContent = idleLabel;
  }, DELETE_ARM_MS);
}

function deleteSchedule(id) {
  const added = state.addedSchedules.filter((s) => s.id !== id);
  if (added.length !== state.addedSchedules.length) {
    saveAdded(added);
  } else {
    const hidden = state.hiddenDefaults.slice();
    if (hidden.indexOf(id) < 0) hidden.push(id);
    saveHidden(hidden);
  }
  const votes = Object.assign({}, state.votes);
  delete votes[id];
  state.votes = votes;
  saveVotes(votes);
  renderSchedules();
  renderCountdown();
  renderMyRsvp();
  toast('일정을 삭제했습니다.');
}

/* ------------------------------------------------------------------ 공지 */
function renderNotices() {
  const listEl = $('#noticeList');
  const emptyEl = $('#noticeEmpty');
  if (!listEl) return;

  const items = state.notices.slice().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return String(b.date).localeCompare(String(a.date));
  });

  const frag = document.createDocumentFragment();
  items.forEach((n) => {
    const card = el('li', { class: 'notice' + (n.pinned ? ' is-pinned' : '') }, [
      el('div', { class: 'notice-top' }, [
        n.pinned ? el('span', { class: 'notice-pin', text: '📌 고정' }) : null,
        el('span', { class: 'notice-date', text: String(n.date).slice(5).replace('-', '.') })
      ]),
      el('h4', { text: n.title }),
      n.body ? el('p', { text: n.body }) : null
    ]);
    if (state.admin) {
      card.append(el('div', { class: 'notice-tools' }, [
        el('button', {
          type: 'button', class: 'mini-btn', text: n.pinned ? '고정 해제' : '상단 고정',
          on: { click: () => togglePin(n.id) }
        }),
        el('button', {
          type: 'button', class: 'mini-btn is-danger', text: '삭제',
          on: { click: (ev) => armDelete(ev.currentTarget, '삭제', () => removeNotice(n.id)) }
        })
      ]));
    }
    frag.append(card);
  });
  listEl.replaceChildren(frag);
  if (emptyEl) emptyEl.hidden = items.length > 0;

  const btn = $('#addNoticeToggle');
  if (btn) btn.hidden = !state.admin;
}

function togglePin(id) {
  const list = state.notices.map((n) => (n.id === id ? Object.assign({}, n, { pinned: !n.pinned }) : n));
  saveNotices(list);
  renderNotices();
  toast('공지를 ' + (list.find((n) => n.id === id).pinned ? '상단에 고정했습니다.' : '고정에서 풀었습니다.'));
}

function removeNotice(id) {
  saveNotices(state.notices.filter((n) => n.id !== id));
  renderNotices();
  toast('공지를 삭제했습니다.');
}

/* ------------------------------------------------------------------ 패치 피드 */
function stripMarkup(text) {
  return String(text || '')
    .replace(/\[img[^\]]*\]/gi, ' ')
    .replace(/\[\/?[^\]]{1,60}\]/g, ' ')
    .replace(/<[^>]{1,200}>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePatch(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || '').trim().slice(0, 120);
  if (!title) return null;
  const date = Date.parse(String(raw.date || ''));
  const url = safeUrl(raw.url);
  const points = Array.isArray(raw.points)
    ? raw.points.map((p) => String(p).trim().slice(0, 160)).filter(Boolean).slice(0, 10)
    : [];
  return {
    gid: String(raw.gid || ''),
    title,
    titleKr: String(raw.title_kr || '').trim().slice(0, 80),
    date: Number.isFinite(date) ? new Date(date).toISOString() : '',
    tag: raw.tag === '패치노트' ? '패치노트' : '공지',
    url,
    summary: String(raw.summary || '').trim().slice(0, 200),
    points
  };
}

async function loadPatches() {
  try {
    const res = await fetch('data/patches.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items.map(normalizePatch).filter(Boolean) : [];
    if (!items.length) throw new Error('empty');
    state.patches = items;
    state.patchSource = 'snapshot';
    const fetched = Date.parse(String(data.fetched_at || ''));
    state.patchFetchedAt = Number.isFinite(fetched) ? new Date(fetched).toISOString() : '';
  } catch (e) {
    state.patches = FALLBACK_PATCHES.map(normalizePatch).filter(Boolean);
    state.patchSource = 'fallback';
    state.patchFetchedAt = '';
  }
  renderPatches();
}

async function refreshPatches() {
  const btn = $('#feedRefresh');
  if (btn) btn.disabled = true;
  if (CONFIG.steam.feedEndpoint) {
    try {
      const api = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=' + encodeURIComponent(CONFIG.steam.appId) + '&count=30&maxlength=1200&format=json&l=korean';
      const res = await fetch(CONFIG.steam.feedEndpoint + (CONFIG.steam.feedEndpoint.indexOf('?') >= 0 ? '&' : '?') + 'url=' + encodeURIComponent(api));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const rows = data && data.appnews && Array.isArray(data.appnews.newsitems) ? data.appnews.newsitems : [];
      const official = rows.filter((r) => r && r.feedname === 'steam_community_announcements');
      const items = official.map((r) => normalizePatch({
        gid: r.gid,
        title: r.title,
        date: new Date(Number(r.date) * 1000).toISOString(),
        tag: /patch|hotfix|핫픽스/i.test(String(r.title)) ? '패치노트' : '공지',
        url: 'https://store.steampowered.com/news/app/1867240/view/' + r.gid,
        summary: stripMarkup(r.contents).slice(0, 180) + '…',
        points: []
      })).filter(Boolean);
      if (!items.length) throw new Error('empty');
      state.patches = items;
      state.patchSource = 'live';
      state.patchFetchedAt = new Date().toISOString();
      renderPatches();
      toast('Steam 패치 피드를 새로 불러왔습니다.');
    } catch (e) {
      toast('실시간 피드를 못 받아 스냅샷을 보여 줍니다.');
    }
  } else {
    await loadPatches();
    toast(state.patchSource === 'snapshot' ? '스냅샷을 다시 읽었습니다.' : '패치 스냅샷을 읽지 못했습니다.');
  }
  if (btn) btn.disabled = false;
}

function patchesForDisplay() {
  // Steam 스냅샷(한국어 요약)을 먼저, 같은 gid 는 스냅샷을 남기고 봇이 기록한 소식을 뒤에 붙입니다.
  const seen = {};
  const out = [];
  state.patches.forEach((p) => {
    if (p.gid) { if (seen[p.gid]) return; seen[p.gid] = true; }
    out.push(p);
  });
  (state.serverPatches || []).forEach((p) => {
    if (p.gid) { if (seen[p.gid]) return; seen[p.gid] = true; }
    out.push(p);
  });
  return out.sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0));
}

function renderPatches() {
  const listEl = $('#patchList');
  const emptyEl = $('#patchEmpty');
  if (!listEl) return;

  const items = patchesForDisplay();
  const frag = document.createDocumentFragment();
  items.forEach((p) => {
    const card = el('li', { class: 'patch' }, [
      el('div', { class: 'patch-top' }, [
        el('span', { class: 'tag ' + (p.tag === '패치노트' ? 't-patch' : 't-news'), text: p.tag }),
        el('span', { class: 'patch-date', text: p.date ? fmtStamp(p.date) : '' })
      ]),
      el('h4', { text: p.titleKr || p.title }),
      p.titleKr ? el('span', { class: 'en', text: p.title }) : null,
      p.summary ? el('p', { class: 'sum', text: p.summary }) : null,
      p.points.length
        ? el('ul', { class: 'pts' }, p.points.map((pt) => el('li', { text: pt })))
        : null,
      p.url
        ? el('a', { class: 'origin', href: p.url, target: '_blank', rel: 'noopener noreferrer', text: 'Steam 원문 보기 →' })
        : null
    ]);
    frag.append(card);
  });
  listEl.replaceChildren(frag);
  if (emptyEl) emptyEl.hidden = items.length > 0;

  const badge = $('#feedSrcBadge');
  if (badge) {
    if (state.patchSource === 'live') { badge.textContent = 'STEAM 실시간'; badge.className = 'src-badge is-server'; }
    else if (state.serverPatches && state.serverPatches.length) { badge.textContent = 'DB + STEAM'; badge.className = 'src-badge is-server'; }
    else if (state.patchSource === 'snapshot') { badge.textContent = 'STEAM 스냅샷'; badge.className = 'src-badge'; }
    else { badge.textContent = '오프라인'; badge.className = 'src-badge is-error'; }
  }
  const note = $('#feedFootNote');
  if (note) {
    note.textContent = state.patchSource === 'live'
      ? 'Steam App ID 1867240 공식 공지 피드를 실시간으로 읽고 있습니다.'
      : 'Steam App ID 1867240 공식 공지 피드 스냅샷' + (state.patchFetchedAt ? ' (' + fmtStamp(state.patchFetchedAt) + ' 기준)' : '') + '입니다. 최신 원문은 Steam에서 확인하세요.';
  }
}

/* ------------------------------------------------------------------ 편대 */
function renderRoleChips() {
  const box = $('#roleChips');
  if (!box) return;
  const all = memberSource();
  const counts = {};
  all.forEach((m) => { roleIdsOf(m).forEach((k) => { counts[k] = (counts[k] || 0) + 1; }); });

  const frag = document.createDocumentFragment();
  frag.append(chip('all', '전체', all.length));
  ROLES.forEach((r) => frag.append(chip(r.id, r.label, counts[r.id] || 0)));
  box.replaceChildren(frag);

  function chip(id, label, n) {
    return el('button', {
      type: 'button',
      class: 'chip-btn' + (state.roleFilter === id ? ' is-on' : ''),
      'data-role': id,
      'aria-pressed': state.roleFilter === id ? 'true' : 'false',
      on: { click: () => { state.roleFilter = id; renderRoleChips(); renderRoster(); } }
    }, [label, el('span', { class: 'cnt', text: String(n) })]);
  }
}

function renderRoster() {
  const listEl = $('#rosterList');
  const emptyEl = $('#rosterEmpty');
  const sumEl = $('#rosterSummary');
  if (!listEl) return;

  const all = memberSource().slice();
  if (sumEl) {
    const frag = document.createDocumentFragment();
    TEAMS.forEach((t) => {
      const n = all.filter((m) => memberBranchesOf(m).indexOf(t) >= 0).length;
      frag.append(el('div', { class: 'rs-item' }, [
        el('b', { text: String(n) }),
        el('span', { text: t === '비버' ? '비버 FOB' : t })
      ]));
    });
    sumEl.replaceChildren(frag);
  }

  const q = state.query.trim().toLowerCase();
  let items = all.filter((m) => {
    if (state.roleFilter !== 'all' && roleIdsOf(m).indexOf(state.roleFilter) < 0) return false;
    if (!q) return true;
    return (m.name + ' ' + roleListOf(m).join(' ') + ' ' + memberBranchesOf(m).join(' ') + ' ' + m.rank + ' ' + (m.note || '')).toLowerCase().indexOf(q) >= 0;
  });
  items.sort((a, b) => {
    const r = RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank);
    if (r !== 0) return r;
    return a.name.localeCompare(b.name, 'ko');
  });

  const myName = stripTag(state.profile.callsign);
  const frag = document.createDocumentFragment();
  items.forEach((m) => {
    const initials = /[a-zA-Z]/.test(m.name.charAt(0)) ? m.name.slice(0, 2).toUpperCase() : m.name.slice(0, 1);
    const roles = roleListOf(m);
    const roleNode = roles.length > 1
      ? el('span', { class: 'mate-roles' }, roles.map((r) => el('span', { class: 'role-badge', text: r })))
      : el('span', { text: roles[0] });
    const nameLine = el('div', { class: 'mate-name' }, [
      el('em', { text: CONFIG.clanTag }),
      el('span', { class: 'name-txt', text: m.name }),
      myName && myName === m.name ? el('span', { class: 'me-badge', text: 'ME' }) : null
    ]);
    frag.append(el('li', { class: 'mate', dataset: { branch: m.branch } }, [
      el('div', { class: 'mate-ava', 'aria-hidden': 'true', text: initials }),
      el('div', { class: 'mate-body' }, [
        nameLine,
        el('div', { class: 'mate-sub' }, [
          el('span', { class: 'rank', dataset: { rank: m.rank }, text: m.rank }),
          roleNode,
          m.note ? el('span', { text: '· ' + m.note }) : null
        ])
      ])
    ]));
  });
  listEl.replaceChildren(frag);
  if (emptyEl) {
    emptyEl.hidden = items.length > 0;
    if (items.length === 0) {
      const emptyTitle = emptyEl.querySelector('b');
      const emptySub = emptyEl.querySelector('span');
      if (state.serverMode && all.length === 0) {
        if (emptyTitle) emptyTitle.textContent = '아직 등록된 클랜원이 없습니다';
        if (emptySub) emptySub.textContent = '디스코드 봇에서 입대 승인된 클랜원이 이곳에 표시됩니다.';
      } else {
        if (emptyTitle) emptyTitle.textContent = '조건에 맞는 팀원이 없습니다';
        if (emptySub) emptySub.textContent = '병과 필터를 바꾸거나 검색어를 지워 보세요.';
      }
    }
  }

  const badge = $('#rosterSrcBadge');
  if (badge) {
    if (state.serverMode) { badge.textContent = 'SUPABASE'; badge.className = 'src-badge is-server'; }
    else if (state.serverError) { badge.textContent = 'LOCAL · 연결 실패'; badge.className = 'src-badge is-error'; }
    else { badge.textContent = 'LOCAL 데모'; badge.className = 'src-badge'; }
  }
}

/* ------------------------------------------------------------------ 내 정보 */
function renderMe() {
  const role = roleById(state.profile.roleId);
  const name = stripTag(state.profile.callsign);
  const meName = $('#meName');
  const meRole = $('#meRole');
  const meAva = $('#meAva');
  if (meName) meName.textContent = name ? CONFIG.clanTag + ' ' + name : CONFIG.clanTag + ' 콜사인';
  if (meRole) meRole.textContent = role.label;
  if (meAva) meAva.textContent = name ? (/[a-zA-Z]/.test(name.charAt(0)) ? name.slice(0, 2).toUpperCase() : name.slice(0, 1)) : '?';

  const input = $('#pCallsign');
  if (input && document.activeElement !== input) input.value = name;
  const select = $('#pRole');
  if (select && document.activeElement !== select) select.value = state.profile.roleId;

  const connMode = $('#connMode');
  if (connMode) connMode.textContent = state.serverMode ? 'SUPABASE 연결' : (state.serverError ? 'LOCAL (연결 실패)' : 'LOCAL 데모');
  const connSync = $('#connSync');
  if (connSync) connSync.textContent = state.lastSync ? fmtStamp(state.lastSync) + ' KST' : '—';
  const connVer = $('#connVer');
  if (connVer) connVer.textContent = 'v' + CONFIG.version;
  const connInstall = $('#connInstall');
  if (connInstall) connInstall.textContent = isStandalone() ? '설치됨 (standalone)' : '브라우저';
}

function renderMyRsvp() {
  const box = $('#myRsvpList');
  if (!box) return;
  const list = upcomingList().slice(0, 5);
  if (!list.length) {
    box.replaceChildren(el('li', { class: 'my-rsvp-item' }, [
      el('span', { class: 'what', text: '예정된 작전이 없습니다.' })
    ]));
    return;
  }
  const frag = document.createDocumentFragment();
  list.forEach((s) => {
    const mine = state.votes[s.id] || '미응답';
    frag.append(el('li', { class: 'my-rsvp-item' }, [
      el('span', { class: 'when', text: fmtDate(new Date(s.starts_at)) }),
      el('span', { class: 'what', text: s.title }),
      el('span', { class: 'state', dataset: { state: mine }, text: mine })
    ]));
  });
  box.replaceChildren(frag);
}

function renderTools() {
  const box = $('#toolList');
  if (!box) return;
  const tools = [
    { icon: '🎯', title: '워독스 오버레이 · 최적화 툴', desc: '클랜원 전용 · 디스코드 ' + CONFIG.links.overlayChannel + '(/툴)', url: CONFIG.links.discord },
    { icon: '🛩️', title: '클랜 페이지', desc: CONFIG.links.clanPage ? '병과 소개 · 입대 안내' : '배포 주소 미설정', url: CONFIG.links.clanPage },
    { icon: '💬', title: '디스코드', desc: CONFIG.links.discord ? '편대 모집 · 음성방' : '초대 링크 미설정', url: CONFIG.links.discord },
    { icon: '📰', title: '워독스 패치노트', desc: 'Steam 공지 전체 보기', url: CONFIG.steam.newsUrl },
    { icon: '🛒', title: '워독스 상점', desc: 'App ID 1867240', url: CONFIG.steam.storeUrl }
  ];

  const frag = document.createDocumentFragment();
  tools.forEach((t) => {
    const href = safeUrl(t.url);
    const inner = [
      el('span', { class: 't-ico', 'aria-hidden': 'true', text: t.icon }),
      el('span', { class: 't-body' }, [
        el('b', { text: t.title }),
        el('i', { text: t.desc })
      ]),
      el('span', { class: 't-arrow', 'aria-hidden': 'true', text: '›' })
    ];
    if (href) {
      frag.append(el('li', {}, el('a', { class: 'tool', href, target: '_blank', rel: 'noopener noreferrer' }, inner)));
    } else {
      frag.append(el('li', {}, el('button', {
        type: 'button',
        class: 'tool is-off',
        on: { click: () => toast('링크가 아직 설정되지 않았습니다. CONFIG.links 에서 넣을 수 있습니다.') }
      }, inner)));
    }
  });
  box.replaceChildren(frag);
}

/* ------------------------------------------------------------------ 탭 */
const TAB_ORDER = ['schedule', 'feed', 'roster', 'me'];

function switchTab(tab) {
  if (TAB_ORDER.indexOf(tab) < 0) tab = 'schedule';
  state.tab = tab;
  TAB_ORDER.forEach((name) => {
    const view = $('#view-' + name);
    const btn = $('#tab-' + name);
    const on = name === tab;
    if (view) view.classList.toggle('is-active', on);
    if (btn) {
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    }
  });
  lsSet(LS.tab, tab);
  if (tab === 'me') { renderMe(); renderMyRsvp(); }
  if (tab === 'roster') { renderRoleChips(); renderRoster(); }
  if (tab === 'schedule') { renderSchedules(); renderCountdown(); }
  window.scrollTo(0, 0);
}

function bindTabs() {
  $$('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    btn.addEventListener('keydown', (ev) => {
      const idx = TAB_ORDER.indexOf(btn.dataset.tab);
      let next = -1;
      if (ev.key === 'ArrowRight') next = (idx + 1) % TAB_ORDER.length;
      if (ev.key === 'ArrowLeft') next = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      if (ev.key === 'Home') next = 0;
      if (ev.key === 'End') next = TAB_ORDER.length - 1;
      if (next >= 0) {
        ev.preventDefault();
        const target = $('#tab-' + TAB_ORDER[next]);
        switchTab(TAB_ORDER[next]);
        if (target) target.focus();
      }
    });
  });

  window.addEventListener('hashchange', () => {
    const hash = String(location.hash || '').replace('#', '');
    if (TAB_ORDER.indexOf(hash) >= 0) switchTab(hash);
  });
}

/* ------------------------------------------------------------------ 필터 바인딩 */
function bindFilters() {
  $$('#periodSeg .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.period = b.dataset.period;
      $$('#periodSeg .seg-btn').forEach((x) => {
        const on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderSchedules();
    });
  });

  $$('#teamChips .chip-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.team = b.dataset.team;
      $$('#teamChips .chip-btn').forEach((x) => {
        const on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderSchedules();
    });
  });

  const search = $('#rosterSearch');
  if (search) {
    search.addEventListener('input', () => {
      state.query = search.value || '';
      renderRoster();
    });
  }
}

/* ------------------------------------------------------------------ 간부 모드 */
function applyAdmin() {
  const btn = $('#adminBtn');
  if (btn) {
    btn.setAttribute('aria-pressed', state.admin ? 'true' : 'false');
    btn.setAttribute('aria-label', state.admin ? '간부 모드 종료' : '간부 모드 열기');
    btn.querySelector('.lock-ico').textContent = state.admin ? '🔓' : '🔒';
  }
  const adminBar = $('#adminScheduleBar');
  if (adminBar) adminBar.hidden = !state.admin;
  const addNotice = $('#addNoticeToggle');
  if (addNotice) addNotice.hidden = !state.admin;
  if (!state.admin) {
    const form = $('#addScheduleForm');
    if (form) form.hidden = true;
    const nForm = $('#addNoticeForm');
    if (nForm) nForm.hidden = true;
    const toggle = $('#addScheduleToggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    if (addNotice) addNotice.setAttribute('aria-expanded', 'false');
  }
  renderSchedules();
  renderNotices();
}

function openSheet(mode) {
  state.sheetMode = mode || 'unlock';
  state.pinStage = 0;
  const wrap = $('#sheetWrap');
  const title = $('#sheetTitle');
  const desc = $('#sheetDesc');
  const input = $('#pinInput');
  const err = $('#pinError');
  if (!wrap) return;
  if (state.sheetMode === 'change') {
    title.textContent = '간부 PIN 변경';
    desc.textContent = '지금 쓰는 PIN을 먼저 입력해 주세요.';
  } else {
    title.textContent = '간부 PIN';
    desc.textContent = state.admin ? 'PIN을 입력하면 간부 모드를 잠급니다.' : '간부 PIN을 입력하면 일정·공지를 편집할 수 있습니다.';
  }
  if (input) { input.value = ''; input.type = 'password'; }
  if (err) err.hidden = true;
  wrap.hidden = false;
  setTimeout(() => { if (input) input.focus(); }, 120);
}

function closeSheet() {
  const wrap = $('#sheetWrap');
  if (wrap) wrap.hidden = true;
  state.pinStage = 0;
}

function submitPin(ev) {
  ev.preventDefault();
  const input = $('#pinInput');
  const err = $('#pinError');
  const value = (input ? input.value : '').replace(/[^0-9]/g, '');

  if (state.sheetMode === 'change') {
    if (state.pinStage === 0) {
      if (value && value === getPin()) {
        state.pinStage = 1;
        $('#sheetTitle').textContent = '새 PIN 입력';
        $('#sheetDesc').textContent = '숫자 4~8자리로 새 PIN을 정해 주세요. 이 기기에만 저장됩니다.';
        input.value = '';
        if (err) err.hidden = true;
        input.focus();
      } else if (err) {
        err.hidden = false;
      }
      return;
    }
    if (value.length < 4 || value.length > 8) {
      if (err) { err.textContent = '4~8자리 숫자로 입력해 주세요.'; err.hidden = false; }
      return;
    }
    setPin(value);
    closeSheet();
    toast('간부 PIN을 변경했습니다.');
    return;
  }

  if (value && value === getPin()) {
    closeSheet();
    state.admin = !state.admin;
    applyAdmin();
    toast(state.admin ? '간부 모드가 열렸습니다.' : '간부 모드를 잠갔습니다.');
  } else if (err) {
    err.hidden = false;
    if (input) { input.value = ''; input.focus(); }
  }
}

/* ------------------------------------------------------------------ 폼 바인딩 */
function todayKstInput() {
  const p = kstParts(new Date());
  return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
}

function bindForms() {
  $('#adminBtn').addEventListener('click', () => {
    if (state.admin) {
      state.admin = false;
      applyAdmin();
      toast('간부 모드를 잠갔습니다.');
    } else {
      openSheet('unlock');
    }
  });

  const toggle = $('#addScheduleToggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const form = $('#addScheduleForm');
      const open = form.hidden;
      form.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        if (!$('#fDate').value) $('#fDate').value = todayKstInput();
        $('#fTitle').focus();
      }
    });
  }
  $('#cancelSchedule').addEventListener('click', () => {
    $('#addScheduleForm').hidden = true;
    $('#addScheduleToggle').setAttribute('aria-expanded', 'false');
  });

  $('#addScheduleForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const team = mapBranch($('#fTeam').value) || '하복';
    const kind = $('#fKind').value === 'sortie' ? 'sortie' : 'op';
    const title = String($('#fTitle').value || '').trim();
    const date = String($('#fDate').value || '');
    const time = String($('#fTime').value || '');
    const note = String($('#fNote').value || '').trim();
    if (!title) { toast('작전명을 입력해 주세요.'); $('#fTitle').focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      toast('날짜와 시각을 입력해 주세요.');
      return;
    }
    const starts = new Date(date + 'T' + time + ':00+09:00');
    if (!Number.isFinite(starts.getTime())) { toast('날짜 형식을 확인해 주세요.'); return; }

    const item = normalizeSchedule({
      id: 'loc-' + Date.now().toString(36),
      kind, team, title, note,
      starts_at: starts.toISOString(),
      status: 'open',
      origin: 'local'
    });
    if (!item) { toast('일정을 만들지 못했습니다.'); return; }

    saveAdded(state.addedSchedules.concat([item]));
    $('#addScheduleForm').reset();
    $('#addScheduleForm').hidden = true;
    $('#addScheduleToggle').setAttribute('aria-expanded', 'false');
    state.period = 'week';
    $$('#periodSeg .seg-btn').forEach((x) => {
      const on = x.dataset.period === 'week';
      x.classList.toggle('is-on', on);
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderSchedules();
    renderCountdown();
    toast('작전 일정을 등록했습니다.');
  });

  const addNotice = $('#addNoticeToggle');
  if (addNotice) {
    addNotice.addEventListener('click', () => {
      const form = $('#addNoticeForm');
      const open = form.hidden;
      form.hidden = !open;
      addNotice.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) $('#nTitle').focus();
    });
  }
  $('#cancelNotice').addEventListener('click', () => {
    $('#addNoticeForm').hidden = true;
    $('#addNoticeToggle').setAttribute('aria-expanded', 'false');
  });

  $('#addNoticeForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const title = String($('#nTitle').value || '').trim();
    const body = String($('#nBody').value || '').trim();
    if (!title) { toast('공지 제목을 입력해 주세요.'); $('#nTitle').focus(); return; }
    const notice = {
      id: 'n-' + Date.now().toString(36),
      title: title.slice(0, 60),
      body: body.slice(0, 240),
      pinned: !!$('#nPinned').checked,
      date: todayKstInput()
    };
    saveNotices([notice].concat(state.notices));
    $('#addNoticeForm').reset();
    $('#addNoticeForm').hidden = true;
    $('#addNoticeToggle').setAttribute('aria-expanded', 'false');
    renderNotices();
    toast('공지를 등록했습니다.');
  });

  $('#profileForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const raw = String($('#pCallsign').value || '').trim();
    const name = stripTag(raw).slice(0, 16);
    if (!name) { toast('콜사인을 입력해 주세요.'); return; }
    state.profile = { callsign: name, roleId: $('#pRole').value };
    saveProfile(state.profile);
    renderMe();
    renderRoster();
    renderMyRsvp();
    toast('저장했습니다. ' + CONFIG.clanTag + ' ' + name);
  });

  $('#feedRefresh').addEventListener('click', refreshPatches);
  $('#pinForm').addEventListener('submit', submitPin);
  $('#sheetCancel').addEventListener('click', closeSheet);
  $('#sheetBackdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !$('#sheetWrap').hidden) closeSheet();
  });

  $('#pinChangeBtn').addEventListener('click', () => openSheet('change'));

  $('#installGuideBtn').addEventListener('click', () => {
    if (state.installPrompt) {
      promptInstall();
      return;
    }
    if (isIos()) {
      toast('Safari 하단 공유 → "홈 화면에 추가"를 누르세요.');
    } else if (isStandalone()) {
      toast('이미 홈 화면에 설치되어 있습니다.');
    } else {
      toast('브라우저 메뉴 ⋮ → "앱 설치" / "홈 화면에 추가"를 선택하세요.');
    }
  });

  $('#resetBtn').addEventListener('click', () => {
    if (!window.confirm('이 기기에 저장된 콜사인·응답·추가 일정·공지를 모두 지울까요?')) return;
    [LS.profile, LS.votes, LS.added, LS.hidden, LS.notices, LS.pin, LS.tab].forEach(lsDel);
    toast('초기화했습니다. 다시 불러옵니다.');
    setTimeout(() => location.reload(), 500);
  });
}

/* ------------------------------------------------------------------ 설치 · PWA */
function isStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}
function isIos() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
}

function showInstallBanner() {
  const banner = $('#installBanner');
  if (!banner) return;
  if (isStandalone()) { banner.hidden = true; return; }
  if (lsGet(LS.installHide, '') === '1') { banner.hidden = true; return; }

  const title = $('#installTitle');
  const desc = $('#installDesc');
  const action = $('#installAction');

  if (state.installPrompt) {
    title.textContent = '앱으로 설치';
    desc.textContent = '홈 화면에 추가하면 주소창 없이 전체 화면으로 열립니다.';
    action.textContent = '설치';
    action.hidden = false;
  } else if (isIos()) {
    title.textContent = '홈 화면에 추가';
    desc.textContent = 'Safari 하단 공유 → "홈 화면에 추가"를 누르면 앱처럼 열립니다.';
    action.textContent = '안내';
    action.hidden = false;
  } else {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
}

async function promptInstall() {
  if (state.installPrompt) {
    const ev = state.installPrompt;
    state.installPrompt = null;
    ev.prompt();
    try {
      const res = await ev.userChoice;
      toast(res && res.outcome === 'accepted' ? '설치를 시작합니다.' : '설치를 취소했습니다.');
    } catch (e) {
      toast('설치 창을 열지 못했습니다. 브라우저 메뉴를 이용해 주세요.');
    }
    showInstallBanner();
    return;
  }
  toast('Safari 하단 공유 → "홈 화면에 추가"를 누르세요.');
}

function bindInstall() {
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    state.installPrompt = ev;
    showInstallBanner();
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    const banner = $('#installBanner');
    if (banner) banner.hidden = true;
    toast('홈 화면에 설치했습니다.');
    renderMe();
  });
  const close = $('#installClose');
  if (close) {
    close.addEventListener('click', () => {
      const banner = $('#installBanner');
      if (banner) banner.hidden = true;
      lsSet(LS.installHide, '1');
    });
  }
  const action = $('#installAction');
  if (action) action.addEventListener('click', promptInstall);
  setTimeout(showInstallBanner, 1200);
}

function bindOffline() {
  const strip = $('#offlineStrip');
  const update = () => {
    if (strip) strip.hidden = navigator.onLine !== false;
  };
  window.addEventListener('online', () => { update(); toast('다시 연결되었습니다.'); syncFromServer({ silent: true }); });
  window.addEventListener('offline', update);
  update();
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  try {
    /* updateViaCache: 'none' — sw.js 는 항상 네트워크에서 새로 받아 새 버전이 바로 적용되게 합니다. */
    const reg = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
    if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
  } catch (e) {
    /* 등록 실패는 앱 동작에 영향 없음 */
  }
}

/* ------------------------------------------------------------------ Supabase */
function supabaseReady() {
  const s = CONFIG.supabase;
  return /^https:\/\//i.test(String(s.url || '')) && !!String(s.anonKey || '');
}

async function sbGet(table, params, signal) {
  const base = String(CONFIG.supabase.url).replace(/\/+$/, '');
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(base + '/rest/v1/' + table + (qs ? '?' + qs : ''), {
    method: 'GET',
    headers: {
      apikey: CONFIG.supabase.anonKey,
      Authorization: 'Bearer ' + CONFIG.supabase.anonKey,
      Accept: 'application/json'
    },
    signal
  });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' (' + table + ')');
  return res.json();
}

async function syncFromServer(opts) {
  const silent = !!(opts && opts.silent);
  if (!supabaseReady()) return false;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 8000);
  try {
    const signal = ctrl ? ctrl.signal : undefined;
    const s = CONFIG.supabase;
    const [members, schedules, rsvps, patches] = await Promise.all([
      sbGet(s.membersTable, { select: '*', status: 'eq.active', order: 'joined_at.asc' }, signal),
      sbGet(s.schedulesTable, { select: '*', order: 'starts_at.asc' }, signal),
      sbGet(s.rsvpsTable, { select: '*' }, signal),
      sbGet(s.patchesTable, { select: '*', order: 'published_at.desc', limit: '20' }, signal).catch(() => [])
    ]);
    state.serverMembers = Array.isArray(members) ? members.map(normalizeMember).filter(Boolean) : [];
    state.serverSchedules = Array.isArray(schedules)
      ? schedules.map((r) => normalizeSchedule(Object.assign({}, r, { origin: 'server' }))).filter(Boolean)
      : [];
    state.serverRsvps = Array.isArray(rsvps) ? rsvps : [];
    state.serverPatches = Array.isArray(patches)
      ? patches.map((row) => normalizePatch({
        gid: row && row.gid,
        title: row && row.title,
        date: row && row.published_at,
        tag: row && row.is_patch ? '패치노트' : '공지',
        url: row && row.url,
        summary: '디스코드 봇이 기록한 소식입니다.'
      })).filter(Boolean)
      : [];
    state.serverMode = true;
    state.serverError = '';
    state.lastSync = new Date().toISOString();
    if (!silent) toast('Supabase에서 최신 일정·명단을 받았습니다.');
    return true;
  } catch (e) {
    state.serverMode = false;
    state.serverError = e && e.message ? e.message : '연결 실패';
    if (!silent) toast('Supabase 연결 실패 — 저장된 데이터로 표시합니다.');
    return false;
  } finally {
    clearTimeout(timer);
    renderAll();
  }
}

/* ------------------------------------------------------------------ 렌더 묶음 */
function renderAll() {
  renderSchedules();
  renderCountdown();
  renderNotices();
  renderPatches();
  renderRoleChips();
  renderRoster();
  renderMe();
  renderMyRsvp();
}

/* ------------------------------------------------------------------ 초기화 */
function init() {
  state.profile = loadProfile();
  state.votes = loadVotes();
  state.addedSchedules = loadAdded();
  state.hiddenDefaults = loadHidden();
  state.notices = loadNotices();

  const roleSel = $('#pRole');
  if (roleSel) {
    roleSel.replaceChildren(...ROLES.map((r) => el('option', { value: r.id, text: r.label })));
    roleSel.value = state.profile.roleId;
  }

  bindTabs();
  bindFilters();
  bindForms();
  bindInstall();
  bindOffline();
  renderTools();
  renderAll();
  loadPatches();

  const savedTab = lsGet(LS.tab, '');
  const hashTab = String(location.hash || '').replace('#', '');
  switchTab(TAB_ORDER.indexOf(hashTab) >= 0 ? hashTab : (TAB_ORDER.indexOf(savedTab) >= 0 ? savedTab : 'schedule'));

  setInterval(() => { renderCountdown(); }, 1000);

  if (supabaseReady()) {
    syncFromServer({ silent: true });
    setInterval(() => syncFromServer({ silent: true }), Math.max(15000, Number(CONFIG.supabase.refreshMs) || 60000));
  }

  registerServiceWorker();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
