/* ==========================================================================
   TOPGUN [TOPG] — WARDOGS Aviation Clan
   정적 사이트 스크립트. 프레임워크 없음.

   ▶ 수정할 곳은 아래 CONFIG 하나입니다.
     - discordInvite  : 디스코드 초대 링크 (현재 TOPGUN 서버 초대 주소가 들어 있습니다)
     - admin.pin      : 관리자 기본 PIN (화면에서 바꾼 값이 이 브라우저에 우선 저장)
     - supabase       : url·anonKey 를 넣으면 봇/스케줄 앱과 같은 테이블을 읽기 전용 실시간 연동
     - overlay        : 오버레이 버전 표시 (프로그램은 클랜원 전용 · 디스코드 #오버레이-자료 배포)
   ========================================================================== */
'use strict';

const CONFIG = {
  clanName: 'TOPGUN',
  clanTag: '[TOPG]',

  /* 디스코드 서버 초대 링크. 비우면 합류 버튼이 '준비 중' 안내 창을 띄웁니다. */
  discordInvite: 'https://discord.gg/yWkQj83Gy',

  /* 관리자 기본 PIN (숫자 4~8자리). 화면에서 바꾼 PIN은 이 브라우저에만 저장됩니다. */
  admin: { pin: '1600' },

  /* 항공팀 유틸리티 / 오버레이 — 프로그램은 클랜원 전용입니다.
     공개 다운로드 링크를 두지 않고, 입대 승인 후 디스코드 #오버레이-자료(/툴)에서 배포합니다. */
  overlay: {
    version: 'v1.3.0',            // GitHub Releases 최신 빌드 (2026-12-16)
    channel: '#오버레이-자료'
  },

  /* Supabase — 비워 두면 로컬(브라우저) 모드.
     봇의 supabase_schema.sql 을 실행한 프로젝트의 URL 과 anon(publishable) 키를 넣습니다.
     anon 키는 읽기 전용이며, 명단·일정 수정은 디스코드 봇(service_role)에서 합니다. */
  supabase: {
    url: 'https://ymnwgrhuhdujvsqjsopt.supabase.co',
    anonKey: 'sb_publishable_wZS8V4N0KXcyOKyOryxJVQ_Khb9g_4j',
    schedulesTable: 'topgun_schedules',
    membersTable: 'topgun_members',
    rsvpsTable: 'topgun_rsvps',
    refreshMs: 60000
  },

  timezone: 'Asia/Seoul'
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
const RANKS = ['클랜장', '교관', '정규팀원', '훈련생', '게스트'];
const KIND_LABEL = { sortie: '출격 모집', op: '작전·훈련' };
const STATUS_LABEL = { open: '모집 중', closed: '마감', canceled: '취소' };
const WD_KR = ['일', '월', '화', '수', '목', '금', '토'];

const LS_MEMBERS = 'topgun_members_v1';
const LS_SCHEDULES = 'topgun_schedules_v1';
const LS_PIN = 'topgun_admin_pin_v1';

/* 로컬 모드 기본 주간 일정 (매주 반복, 다음 회차를 자동 계산) */
const DEFAULT_SCHEDULES = [
  { weekday: 2, hour: 21, minute: 0, kind: 'op',     team: '수송', title: '야간 저고도 침투 훈련', note: '수송 편대 주관 · 전 병과 참관 가능' },
  { weekday: 3, hour: 21, minute: 0, kind: 'sortie', team: '하복', title: '하복 편대 주간 출격', note: '파일럿·사수 모집 — 디스코드 #편대-모집에서 참가' },
  { weekday: 4, hour: 21, minute: 0, kind: 'op',     team: '비버', title: 'FOB 건설·보급 작전', note: '전진기지 구축 및 물자 수송' },
  { weekday: 5, hour: 21, minute: 0, kind: 'sortie', team: '리틀버드', title: '리틀버드 저고도 침투 출격', note: '미니건·로켓 파일럿 모집 — 파일럿 단독 운용' },
  { weekday: 6, hour: 20, minute: 0, kind: 'op',     team: '하복', title: '주말 연합 작전', note: '전 병과 합동 출격 · 디스코드 음성 참가' },
  { weekday: 0, hour: 21, minute: 0, kind: 'sortie', team: '수송', title: '자유 출격 — 수송 공수 지원', note: '자유 참여 · 초보 환영' }
];

const OVERLAY_DEFAULT_FOOTNOTE = '기본 일정은 매주 반복되는 주간 편성입니다. Supabase를 연결하면 봇·앱과 같은 실시간 일정으로 바뀝니다.';
const OVERLAY_SERVER_FOOTNOTE = 'SUPABASE의 topgun_schedules를 실시간으로 표시합니다. 일정 추가·변경은 디스코드 봇에서 진행하세요.';

/* ------------------------------------------------------------------ 상태 */
const state = {
  adminOn: false,
  serverMode: false,
  serverError: '',
  serverSchedules: [],
  serverMembers: [],
  rsvpCounts: {},
  lastSync: null,
  schedTeam: 'all',
  rosterBranch: 'all',
  rosterQuery: ''
};

/* ------------------------------------------------------------------ DOM 유틸 */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function el(tag, props, kids) {
  const node = document.createElement(tag);
  if (props) {
    for (const k of Object.keys(props)) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k === 'on') { for (const ev of Object.keys(v)) node.addEventListener(ev, v[ev]); }
      else if (k in node && k !== 'list' && k !== 'form') { try { node[k] = v; } catch (e) { node.setAttribute(k, v); } }
      else node.setAttribute(k, v);
    }
  }
  if (kids != null) {
    for (const kid of [].concat(kids)) {
      if (kid == null || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
  }
  return node;
}

let toastTimer = 0;
function toast(msg, kind) {
  const box = $('#toast');
  if (!box) return;
  box.textContent = msg;
  box.className = 'toast' + (kind ? ' ' + kind : '');
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 3200);
}

function lsGet(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw == null ? fallback : raw; }
  catch (e) { return fallback; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch (e) { return false; }
}
function lsRemove(key) { try { localStorage.removeItem(key); } catch (e) { /* 저장 불가 환경 */ } }

/* ------------------------------------------------------------------ 시간 (KST) */
const KST_OFFSET = 9 * 3600 * 1000;

function kstShift(date) { return new Date((date || new Date()).getTime() + KST_OFFSET); }

function kstParts(date) {
  const s = kstShift(date);
  return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate(), wd: s.getUTCDay(), hh: s.getUTCHours(), mm: s.getUTCMinutes() };
}

function fmtWhen(date) {
  const p = kstParts(date);
  const pad = (n) => String(n).padStart(2, '0');
  return { md: pad(p.m) + '.' + pad(p.d), wd: WD_KR[p.wd], hm: pad(p.hh) + ':' + pad(p.mm) };
}

function ddayInfo(date, now) {
  const a = kstParts(now || new Date());
  const b = kstParts(date);
  const dayA = Date.UTC(a.y, a.m - 1, a.d);
  const dayB = Date.UTC(b.y, b.m - 1, b.d);
  const diff = Math.round((dayB - dayA) / 86400000);
  if (diff === 0) return { text: 'D-DAY', soon: true };
  if (diff > 0) return { text: 'D-' + diff, soon: diff <= 1 };
  return { text: 'D+' + Math.abs(diff), soon: false };
}

function nextOccurrence(weekday, hour, minute, now) {
  const nowS = kstShift(now || new Date());
  const y = nowS.getUTCFullYear();
  const m = nowS.getUTCMonth();
  const d = nowS.getUTCDate();
  const wd = nowS.getUTCDay();
  let delta = (weekday - wd + 7) % 7;
  let target = Date.UTC(y, m, d + delta, hour, minute, 0);
  if (delta === 0 && target <= nowS.getTime()) target = Date.UTC(y, m, d + 7, hour, minute, 0);
  return new Date(target - KST_OFFSET);
}

/* ------------------------------------------------------------------ 데이터 정규화 */
function stripTag(name) {
  return String(name == null ? '' : name).replace(/^\s*\[TOPG\]\s*/i, '').trim();
}

function roleLabel(branch, position) {
  if (branch === '비버') return position === '보급' ? '비버(보급)' : '비버(FOB건설)';
  if (branch === '리틀버드') return '리틀버드 ' + position + '(파일럿)';
  return branch + '(' + position + ')';
}

function mapBranch(raw) {
  const t = String(raw == null ? '' : raw).trim();
  if (TEAMS.includes(t)) return t;
  if (/하복|havoc/i.test(t)) return '하복';
  if (/리틀버드|little\s*bird|littlebird/i.test(t)) return '리틀버드';
  if (/수송|transport/i.test(t)) return '수송';
  if (/비버|beaver/i.test(t)) return '비버';
  if (/전투기|fighter/i.test(t)) return '전투기';
  return '';
}

/* 다중 역할 — DB roles 컬럼(쉼표 구분 문자열)을 정규화된 역할 목록으로 파싱합니다.
   예) "하복(파일럿), 수송(파일럿), 비버(FOB건설)" → [{branch:'하복',position:'파일럿',label:'하복(파일럿)'}, …]
   형식이 조금 달라도(리틀버드 미니건, 비버 보급, havoc pilot …) 병과·포지션을 추론합니다. */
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

function roleListOf(m) {
  if (m && Array.isArray(m.rolesList) && m.rolesList.length) return m.rolesList;
  return [roleLabel(m.branch, m.position)];
}

function memberBranchesOf(m) {
  if (m && Array.isArray(m.branches) && m.branches.length) return m.branches;
  return [m.branch];
}

function normalizeMember(m) {
  if (!m || typeof m !== 'object') return null;
  const name = stripTag(m.name != null ? m.name : m.ingame_name).slice(0, 20);
  const legacyBranch = mapBranch(m.branch);
  const parsed = parseRoles(m.roles);
  const branch = legacyBranch || (parsed.length ? parsed[0].branch : '');
  if (!name || !branch) return null;

  let position;
  if (POSITIONS[branch].indexOf(m.position) >= 0) position = m.position;
  else {
    const sameBranch = parsed.filter((r) => r.branch === branch)[0];
    position = sameBranch ? sameBranch.position : POSITIONS[branch][0];
  }

  /* roles 가 비어 있으면 기존 branch·position 단일 역할로 폴백 */
  const roles = parsed.length ? parsed : [{ branch, position, label: roleLabel(branch, position) }];
  const rank = RANKS.indexOf(m.rank) >= 0 ? m.rank : '훈련생';
  const note = String(m.note == null ? '' : m.note).trim().slice(0, 40);
  return {
    id: String(m.id || ('m-' + Math.random().toString(36).slice(2, 9))),
    name,
    branch: roles[0].branch,
    position: roles[0].position,
    rank,
    note,
    roles: roles.map((r) => r.label).join(', '),
    rolesList: roles.map((r) => r.label),
    branches: roleBranchesOf(roles)
  };
}

function normalizeServerMember(row) {
  return normalizeMember({
    id: row.user_id || row.id,
    name: row.ingame_name || '',
    branch: row.branch,
    position: row.position,
    rank: row.rank_role,
    note: row.note || '',
    roles: row.roles
  });
}

function normalizeSchedule(s) {
  if (!s || typeof s !== 'object') return null;
  const starts = String(s.starts_at || '');
  if (!Number.isFinite(Date.parse(starts))) return null;
  const kind = s.kind === 'sortie' ? 'sortie' : 'op';
  const team = TEAMS.includes(s.team) ? s.team : '하복';
  const status = ['open', 'closed', 'canceled'].includes(s.status) ? s.status : 'open';
  return {
    id: String(s.id || ('s-' + Math.random().toString(36).slice(2, 9))),
    kind, team, status,
    title: String(s.title || '').trim().slice(0, 60) || '(제목 없음)',
    note: String(s.note || '').trim().slice(0, 120),
    starts_at: new Date(starts).toISOString(),
    message_url: /^https:\/\//i.test(String(s.message_url || '')) ? String(s.message_url) : ''
  };
}

/* ------------------------------------------------------------------ 로컬 저장소 */
function loadLocalMembers() {
  try {
    const raw = lsGet(LS_MEMBERS, null);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(normalizeMember).filter(Boolean) : [];
  } catch (e) { return []; }
}
function saveLocalMembers(list) { lsSet(LS_MEMBERS, JSON.stringify(list)); }

function defaultScheduleList() {
  const now = new Date();
  return DEFAULT_SCHEDULES.map((t, i) => {
    const at = nextOccurrence(t.weekday, t.hour, t.minute, now);
    return {
      id: 'def-' + (i + 1), kind: t.kind, team: t.team, status: 'open',
      title: t.title, note: t.note, starts_at: at.toISOString(), message_url: ''
    };
  });
}

function loadLocalSchedules() {
  try {
    const raw = lsGet(LS_SCHEDULES, null);
    if (raw == null) return defaultScheduleList();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(normalizeSchedule).filter(Boolean) : defaultScheduleList();
  } catch (e) { return defaultScheduleList(); }
}
function saveLocalSchedules(list) { lsSet(LS_SCHEDULES, JSON.stringify(list)); }

function getPin() { return lsGet(LS_PIN, null) || CONFIG.admin.pin; }

/* ------------------------------------------------------------------ 스케줄 보드 */
function scheduleSource() {
  return state.serverMode ? state.serverSchedules : loadLocalSchedules();
}

function upcomingOnly(list, now) {
  const cutoff = (now || new Date()).getTime() - 3 * 3600 * 1000;
  return list
    .filter((s) => Number.isFinite(Date.parse(s.starts_at)) && Date.parse(s.starts_at) >= cutoff)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

function buildScheduleRow(s) {
  const dt = new Date(s.starts_at);
  const f = fmtWhen(dt);
  const dd = ddayInfo(dt);
  const stLabel = STATUS_LABEL[s.status] || s.status;

  const tags = el('div', { class: 'op-tags' }, [
    el('span', { class: 'tag kind-' + s.kind, text: KIND_LABEL[s.kind] || KIND_LABEL.op }),
    el('span', { class: 'tag team', text: s.team }),
    el('span', { class: 'tag status-' + s.status, text: stLabel }),
    el('span', { class: 'tag dday' + (dd.soon && s.status === 'open' ? ' is-soon' : ''), text: dd.text })
  ]);

  const body = el('div', { class: 'op-body' }, [tags, el('h3', { class: 'op-title', text: s.title })]);
  if (s.note) body.append(el('p', { class: 'op-note', text: s.note }));

  const side = el('div', { class: 'op-side' });
  if (state.serverMode) {
    const n = state.rsvpCounts[s.id] || 0;
    side.append(el('span', { class: 'op-count', text: '참가 ' + n + '명' }));
  }
  if (s.message_url) {
    side.append(el('a', { class: 'op-link', href: s.message_url, target: '_blank', rel: 'noopener noreferrer', text: '디스코드 모집 카드' }));
  }
  if (state.adminOn && !state.serverMode) {
    side.append(el('button', { type: 'button', class: 'op-del', dataset: { delSchedule: s.id }, text: '삭제' }));
  }
  if (!side.childNodes.length) side.append(el('span', { class: 'op-count', text: '' }));

  const row = el('li', { class: 'op-row', dataset: { team: s.team } }, [
    el('div', { class: 'op-when' }, [
      el('span', { class: 'op-date' }, [f.md, el('i', { text: f.wd })]),
      el('span', { class: 'op-time' }, [f.hm, el('i', { text: 'KST' })])
    ]),
    body,
    side
  ]);
  if (dt.getTime() < Date.now()) row.style.opacity = '.62';
  return row;
}

function renderSchedules() {
  const listEl = $('#schedList');
  const emptyEl = $('#schedEmpty');
  if (!listEl) return;

  let items = upcomingOnly(scheduleSource());
  if (state.schedTeam !== 'all') items = items.filter((s) => s.team === state.schedTeam);

  const frag = document.createDocumentFragment();
  items.forEach((s) => frag.append(buildScheduleRow(s)));
  listEl.replaceChildren(frag);

  if (emptyEl) {
    emptyEl.hidden = items.length > 0;
    const title = emptyEl.querySelector('b');
    const sub = emptyEl.querySelector('span');
    const anySource = upcomingOnly(scheduleSource()).length > 0;
    if (title) title.textContent = anySource ? '이 편대의 예정된 작전이 없습니다' : '예정된 작전이 없습니다';
    if (sub) sub.textContent = anySource ? '다른 편대 필터를 눌러 보세요.' : '새 일정이 등록되면 이곳에 표시됩니다.';
  }
  updateBoardMeta();
}

function updateBoardMeta() {
  const badge = $('#schedBadge');
  const refresh = $('#schedRefresh');
  const note = $('#schedSourceNote');
  const ro = $('#serverReadonlyNote');
  const ready = supabaseReady();

  if (badge) {
    if (state.serverMode) {
      const t = state.lastSync ? new Date(state.lastSync) : null;
      badge.textContent = 'SUPABASE 실시간';
      badge.className = 'board-mode is-server';
      badge.title = 'topgun_schedules · ' + (t ? '최근 동기화 ' + fmtWhen(t).hm + ' KST' : '');
    } else if (state.serverError) {
      badge.textContent = 'LOCAL · 서버 연결 실패';
      badge.className = 'board-mode is-error';
      badge.title = 'Supabase 요청 실패: ' + state.serverError;
    } else {
      badge.textContent = 'LOCAL 기본 일정';
      badge.className = 'board-mode';
      badge.title = ready ? 'Supabase 연결을 시도하는 중입니다.' : '이 브라우저(로컬)에 저장된 일정을 표시합니다.';
    }
  }
  if (refresh) refresh.hidden = !ready;
  if (note) note.textContent = state.serverMode ? OVERLAY_SERVER_FOOTNOTE : OVERLAY_DEFAULT_FOOTNOTE;
  if (ro) ro.hidden = !state.serverMode;
}

/* ------------------------------------------------------------------ 로스터 */
function rosterSource() {
  return state.serverMode ? state.serverMembers : loadLocalMembers();
}

function rankOrder(rank) { return RANKS.indexOf(rank); }

function initialsOf(name) {
  const n = stripTag(name);
  if (!n) return '?';
  return /[a-zA-Z]/.test(n[0]) ? n.slice(0, 2).toUpperCase() : n.slice(0, 1);
}

function buildPilotCard(m) {
  const av = el('div', { class: 'pilot-av', 'aria-hidden': 'true', text: initialsOf(m.name) });
  const top = el('div', { class: 'pilot-top' }, [
    el('span', { class: 'rank r-' + m.rank, text: m.rank })
  ]);
  const name = el('h3', { class: 'pilot-name' }, [
    el('em', { text: CONFIG.clanTag }), ' ', m.name
  ]);
  const roles = roleListOf(m);
  const roleNode = roles.length > 1
    ? el('p', { class: 'pilot-role pilot-roles' }, roles.map((r) => el('span', { class: 'role-badge', text: r })))
    : el('p', { class: 'pilot-role', text: roles[0] });
  const main = el('div', { class: 'pilot-main' }, [top, name, roleNode]);
  if (m.note) main.append(el('p', { class: 'pilot-note', text: m.note }));

  const card = el('article', { class: 'pilot', dataset: { branch: m.branch, branches: memberBranchesOf(m).join(',') } }, [av, main]);
  if (state.adminOn && !state.serverMode) {
    card.append(el('button', { type: 'button', class: 'pilot-del', dataset: { delMember: m.id }, 'aria-label': stripTag(m.name) + ' 삭제', text: '삭제' }));
  }
  return card;
}

function renderRoster() {
  const grid = $('#rosterList');
  const emptyEl = $('#rosterEmpty');
  if (!grid) return;

  const all = rosterSource().slice();
  const counts = { all: all.length };
  /* 중복 역할을 가진 클랜원은 해당 병과 탭 모두에 포함해 셉니다(전체는 인원 수). */
  TEAMS.forEach((t) => { counts[t] = all.filter((m) => memberBranchesOf(m).indexOf(t) >= 0).length; });
  $$('#rosterFilters [data-count]').forEach((n) => { n.textContent = String(counts[n.dataset.count] || 0); });

  const q = state.rosterQuery.trim().toLowerCase();
  let items = all.filter((m) => {
    if (state.rosterBranch !== 'all' && memberBranchesOf(m).indexOf(state.rosterBranch) < 0) return false;
    if (!q) return true;
    return (m.name + ' ' + roleListOf(m).join(' ') + ' ' + memberBranchesOf(m).join(' ') + ' ' + m.rank + ' ' + (m.note || '')).toLowerCase().includes(q);
  });
  items.sort((a, b) => {
    const r = rankOrder(a.rank) - rankOrder(b.rank);
    if (r !== 0) return r;
    return a.name.localeCompare(b.name, 'ko');
  });

  const frag = document.createDocumentFragment();
  items.forEach((m) => frag.append(buildPilotCard(m)));
  grid.replaceChildren(frag);

  if (emptyEl) {
    emptyEl.hidden = items.length > 0;
    if (items.length === 0) {
      const title = $('#rosterEmptyTitle');
      const sub = $('#rosterEmptySub');
      const filtered = all.length > 0;
      if (title) title.textContent = filtered ? '조건에 맞는 파일럿이 없습니다' : '아직 등록된 파일럿이 없습니다';
      if (sub) {
        if (filtered) sub.textContent = '병과 필터를 바꾸거나 검색어를 지워 보세요.';
        else if (state.serverMode) sub.textContent = '디스코드 봇에서 입대 승인된 클랜원이 이곳에 표시됩니다.';
        else if (state.adminOn) sub.textContent = '아래 폼에서 첫 클랜원을 추가해 보세요.';
        else sub.textContent = '관리자 모드(PIN)에서 클랜원을 추가하면 이곳에 표시됩니다.';
      }
    }
  }
  updateAdminUI();
}

/* ------------------------------------------------------------------ 관리자 모드 */
function updateAdminUI() {
  const editable = state.adminOn && !state.serverMode;
  $$('[data-admin-only]').forEach((n) => { n.hidden = !editable; });
  document.body.classList.toggle('admin-on', editable);
  const btn = $('#adminBtn');
  if (btn) {
    btn.hidden = state.serverMode;
    btn.setAttribute('aria-pressed', state.adminOn ? 'true' : 'false');
    btn.lastChild.textContent = state.adminOn ? ' 관리자 모드 종료' : ' 관리자 모드';
  }
}

function setAdmin(on) {
  state.adminOn = !!on;
  renderRoster();
  renderSchedules();
  updateAdminUI();
  toast(state.adminOn ? '관리자 모드가 열렸습니다. 명단과 일정을 편집할 수 있습니다.' : '관리자 모드를 잠갔습니다.', state.adminOn ? 'ok' : '');
}

/* ------------------------------------------------------------------ Supabase 연동 */
function supabaseReady() {
  const s = CONFIG.supabase || {};
  return /^https?:\/\//i.test(String(s.url || '')) && !!s.anonKey;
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
  if (!supabaseReady()) return;
  const board = $('.board');
  const refreshBtn = $('#schedRefresh');
  if (board) board.classList.add('is-loading');
  if (refreshBtn) refreshBtn.classList.add('is-spinning');

  const ctrl = ('AbortController' in window) ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 8000);
  try {
    const signal = ctrl ? ctrl.signal : undefined;
    const s = CONFIG.supabase;
    const [schedules, members, rsvps] = await Promise.all([
      sbGet(s.schedulesTable, { select: '*', order: 'starts_at.asc' }, signal),
      sbGet(s.membersTable, { select: '*', status: 'eq.active', order: 'joined_at.asc' }, signal),
      sbGet(s.rsvpsTable, { select: 'schedule_id' }, signal).catch(() => [])
    ]);
    state.serverSchedules = Array.isArray(schedules) ? schedules.map(normalizeSchedule).filter(Boolean) : [];
    state.serverMembers = Array.isArray(members) ? members.map(normalizeServerMember).filter(Boolean) : [];
    const counts = {};
    if (Array.isArray(rsvps)) {
      rsvps.forEach((r) => {
        const id = String((r && r.schedule_id) || '');
        if (id) counts[id] = (counts[id] || 0) + 1;
      });
    }
    state.rsvpCounts = counts;
    state.serverMode = true;
    state.serverError = '';
    state.lastSync = new Date();
    if (state.adminOn) state.adminOn = false;
    renderSchedules();
    renderRoster();
    if (!silent) toast('SUPABASE 실시간 데이터를 불러왔습니다.', 'ok');
  } catch (err) {
    state.serverMode = false;
    state.serverError = String((err && err.message) || err || 'network');
    renderSchedules();
    renderRoster();
    if (!silent) toast('서버 데이터를 불러오지 못해 로컬 일정으로 표시합니다.', 'err');
  } finally {
    clearTimeout(timer);
    if (board) board.classList.remove('is-loading');
    if (refreshBtn) refreshBtn.classList.remove('is-spinning');
  }
}

/* ------------------------------------------------------------------ 모달 */
const modal = {
  el: null, lastFocus: null, onClose: null, open: false
};

function openModal(cfg) {
  const root = $('#modal');
  if (!root) return;
  modal.el = root;
  modal.lastFocus = document.activeElement;
  modal.onClose = cfg.onClose || null;
  modal.open = true;

  $('#modalLabel').textContent = cfg.label || 'SYSTEM';
  $('#modalTitle').textContent = cfg.title || '';
  const body = $('#modalBody');
  body.replaceChildren();
  const nodes = [].concat(cfg.body || []);
  nodes.forEach((n) => {
    if (n == null || n === false) return;
    body.append(n.nodeType ? n : document.createTextNode(String(n)));
  });

  const foot = $('#modalFoot');
  foot.replaceChildren();
  (cfg.actions || []).forEach((a) => {
    const btn = el('button', {
      type: a.type || 'button',
      class: 'btn sm' + (a.kind ? ' ' + a.kind : ''),
      text: a.label,
      on: {
        click: () => {
          if (typeof a.onClick === 'function') {
            const keep = a.keepOpen;
            a.onClick();
            if (!keep) closeModal();
          } else if (!a.keepOpen) closeModal();
        }
      }
    });
    if (a.id) btn.id = a.id;
    foot.append(btn);
  });

  root.hidden = false;
  document.body.style.overflow = 'hidden';

  const focusTarget = body.querySelector('input,select,textarea') || foot.querySelector('button') || $('#modalClose');
  if (focusTarget) setTimeout(() => { try { focusTarget.focus(); } catch (e) {} }, 30);
}

function closeModal() {
  const root = $('#modal');
  if (!root || root.hidden) return;
  root.hidden = true;
  document.body.style.overflow = '';
  modal.open = false;
  const cb = modal.onClose;
  modal.onClose = null;
  if (modal.lastFocus && typeof modal.lastFocus.focus === 'function') {
    try { modal.lastFocus.focus(); } catch (e) {}
  }
  if (typeof cb === 'function') cb();
}

function confirmDialog(cfg) {
  return new Promise((resolve) => {
    let answered = false;
    openModal({
      label: cfg.label || 'CONFIRM',
      title: cfg.title || '확인',
      body: [el('p', { text: cfg.message || '' })],
      actions: [
        { label: '취소', kind: 'ghost', onClick: () => { answered = true; resolve(false); } },
        { label: cfg.okLabel || '확인', kind: cfg.danger === false ? '' : 'danger', onClick: () => { answered = true; resolve(true); } }
      ],
      onClose: () => { if (!answered) resolve(false); }
    });
  });
}

/* -------------------------------- PIN 모달 */
function pinModal() {
  const input = el('input', {
    id: 'pinInput', type: 'password', inputmode: 'numeric', maxlength: 8,
    placeholder: '• • • •', autocomplete: 'off', 'aria-label': '관리자 PIN'
  });
  const err = el('p', { class: 'field-err', id: 'pinErr', role: 'alert' });
  const form = el('form', {
    id: 'pinForm', autocomplete: 'off',
    on: { submit: (e) => { e.preventDefault(); tryPin(); } }
  }, [
    el('p', { text: '명단·일정을 추가하거나 삭제하려면 관리자 PIN이 필요합니다. 기본 PIN은 1600이며, 관리자 모드에서 바꿀 수 있습니다.' }),
    el('label', { class: 'field', for: 'pinInput', text: 'ADMIN PIN' }),
    input, err
  ]);

  openModal({
    label: 'ADMIN ACCESS',
    title: '관리자 모드 잠금 해제',
    body: [form],
    actions: [
      { label: '취소', kind: 'ghost' },
      { label: '잠금 해제', keepOpen: true, onClick: tryPin }
    ]
  });

  function tryPin() {
    const val = (input.value || '').trim();
    if (val === getPin()) {
      closeModal();
      setAdmin(true);
    } else {
      err.textContent = val ? 'PIN이 맞지 않습니다.' : 'PIN을 입력해 주세요.';
      input.select();
      input.focus();
    }
  }
}

/* -------------------------------- 디스코드 합류 CTA */
function onJoinClick(e) {
  e.preventDefault();
  const url = String(CONFIG.discordInvite || '').trim();
  if (/^https?:\/\//i.test(url)) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  openModal({
    label: 'DISCORD INVITE',
    title: '디스코드 초대 링크 준비 중',
    body: [
      el('p', { text: '클랜 디스코드 서버의 초대 링크가 아직 이 페이지에 등록되지 않았습니다.' }),
      el('p', { text: '운영진에게 초대를 요청하거나, 서버에 들어오면 #입대신청 채널에서 병과와 포지션을 남겨 주세요.' })
    ],
    actions: [
      { label: '닫기', kind: 'ghost' },
      {
        label: '입대 안내 보기',
        onClick: () => { const target = $('#enlist'); if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      }
    ]
  });
}

/* ------------------------------------------------------------------ 폼: 일정 추가 */
function submitScheduleForm(e) {
  e.preventDefault();
  if (state.serverMode) { toast('SUPABASE 연결 중에는 일정을 로컬에서 수정할 수 없습니다.', 'err'); return; }
  const kind = $('#sKind').value === 'sortie' ? 'sortie' : 'op';
  const team = TEAMS.includes($('#sTeam').value) ? $('#sTeam').value : '하복';
  const title = $('#sTitle').value.trim().slice(0, 40);
  const note = $('#sNote').value.trim().slice(0, 80);
  const raw = $('#sStarts').value;
  const dt = raw ? new Date(raw) : null;

  if (!title) { toast('작전명을 입력해 주세요.', 'err'); $('#sTitle').focus(); return; }
  if (!dt || !Number.isFinite(dt.getTime())) { toast('시작 시각을 올바르게 입력해 주세요.', 'err'); $('#sStarts').focus(); return; }

  const list = loadLocalSchedules();
  list.push({
    id: 'loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    kind, team, status: 'open', title, note, starts_at: dt.toISOString(), message_url: ''
  });
  saveLocalSchedules(list);
  e.target.reset();
  renderSchedules();
  toast('일정을 등록했습니다.', 'ok');
}

async function deleteSchedule(id) {
  const target = scheduleSource().find((s) => s.id === id);
  if (!target) return;
  const ok = await confirmDialog({
    label: 'DELETE SCHEDULE',
    title: '일정을 삭제할까요?',
    message: '[' + target.team + '] ' + target.title + ' — 삭제하면 되돌릴 수 없습니다.',
    okLabel: '삭제'
  });
  if (!ok) return;
  const list = loadLocalSchedules().filter((s) => s.id !== id);
  saveLocalSchedules(list);
  renderSchedules();
  toast('일정을 삭제했습니다.', 'ok');
}

async function resetSchedules() {
  const ok = await confirmDialog({
    label: 'RESET SCHEDULE',
    title: '기본 일정으로 되돌릴까요?',
    message: '이 브라우저에 추가·삭제한 일정이 모두 사라지고, 주간 기본 일정으로 돌아갑니다.',
    okLabel: '되돌리기'
  });
  if (!ok) return;
  lsRemove(LS_SCHEDULES);
  renderSchedules();
  toast('기본 일정으로 되돌렸습니다.', 'ok');
}

function handleScheduleListClick(e) {
  const btn = e.target.closest ? e.target.closest('[data-del-schedule]') : null;
  if (!btn) return;
  deleteSchedule(btn.dataset.delSchedule);
}

/* ------------------------------------------------------------------ 폼: 클랜원 */
function fillPositionOptions() {
  const branchSel = $('#mBranch');
  const posSel = $('#mPosition');
  if (!branchSel || !posSel) return;
  const branch = TEAMS.includes(branchSel.value) ? branchSel.value : '하복';
  const prev = posSel.value;
  posSel.replaceChildren();
  POSITIONS[branch].forEach((p) => {
    posSel.append(el('option', { value: p, text: roleLabel(branch, p) }));
  });
  if (POSITIONS[branch].includes(prev)) posSel.value = prev;
}

function submitMemberForm(e) {
  e.preventDefault();
  if (state.serverMode) { toast('SUPABASE 연결 중에는 명단을 로컬에서 수정할 수 없습니다.', 'err'); return; }
  const name = stripTag($('#mName').value).slice(0, 20);
  const branch = TEAMS.includes($('#mBranch').value) ? $('#mBranch').value : '하복';
  const position = POSITIONS[branch].includes($('#mPosition').value) ? $('#mPosition').value : POSITIONS[branch][0];
  const rank = RANKS.includes($('#mRank').value) ? $('#mRank').value : '훈련생';
  const note = $('#mNote').value.trim().slice(0, 40);

  if (!name) { toast('인게임 닉네임을 입력해 주세요.', 'err'); $('#mName').focus(); return; }

  const list = loadLocalMembers();
  if (list.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    toast('이미 명단에 있는 닉네임입니다.', 'err');
    $('#mName').focus();
    return;
  }
  list.push({ id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, branch, position, rank, note });
  saveLocalMembers(list);
  $('#mName').value = '';
  $('#mNote').value = '';
  renderRoster();
  toast(CONFIG.clanTag + ' ' + name + ' 님을 명단에 추가했습니다.', 'ok');
}

async function deleteMember(id) {
  const list = loadLocalMembers();
  const target = list.find((m) => m.id === id);
  if (!target) return;
  const ok = await confirmDialog({
    label: 'DELETE PILOT',
    title: '명단에서 삭제할까요?',
    message: CONFIG.clanTag + ' ' + target.name + ' (' + roleListOf(target).join(', ') + ') — 삭제하면 되돌릴 수 없습니다.',
    okLabel: '삭제'
  });
  if (!ok) return;
  saveLocalMembers(list.filter((m) => m.id !== id));
  renderRoster();
  toast('명단에서 삭제했습니다.', 'ok');
}

function handleRosterClick(e) {
  const btn = e.target.closest ? e.target.closest('[data-del-member]') : null;
  if (!btn) return;
  deleteMember(btn.dataset.delMember);
}

function exportMembers() {
  const list = loadLocalMembers();
  const payload = {
    exportedAt: new Date().toISOString(),
    clan: CONFIG.clanName + ' ' + CONFIG.clanTag,
    members: list.map((m) => ({ name: m.name, branch: m.branch, position: m.position, rank: m.rank, note: m.note, roles: roleListOf(m).join(', ') }))
  };
  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: 'topgun-roster-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('명단 JSON을 내보냈습니다.', 'ok');
  } catch (err) {
    toast('내보내기에 실패했습니다.', 'err');
  }
}

function importMembersFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    let data;
    try { data = JSON.parse(String(reader.result)); } catch (err) { toast('JSON 파일을 읽을 수 없습니다.', 'err'); return; }
    const raw = Array.isArray(data) ? data : (data && Array.isArray(data.members) ? data.members : null);
    if (!raw) { toast('members 배열이 있는 JSON이 아닙니다.', 'err'); return; }
    const next = raw.map(normalizeMember).filter(Boolean);
    if (!next.length) { toast('가져올 수 있는 클랜원이 없습니다.', 'err'); return; }
    const ok = await confirmDialog({
      label: 'IMPORT ROSTER',
      title: '명단을 가져올까요?',
      message: '현재 명단을 ' + next.length + '명으로 바꿉니다. 기존 명단은 덮어써집니다.',
      okLabel: '가져오기'
    });
    if (!ok) return;
    saveLocalMembers(next);
    renderRoster();
    toast(next.length + '명의 명단을 가져왔습니다.', 'ok');
  };
  reader.onerror = () => toast('파일을 읽지 못했습니다.', 'err');
  reader.readAsText(file);
}

function submitPinChange(e) {
  e.preventDefault();
  const input = $('#pinNew');
  const val = (input.value || '').trim();
  if (!/^\d{4,8}$/.test(val)) { toast('PIN은 숫자 4~8자리로 정해 주세요.', 'err'); input.focus(); return; }
  if (!lsSet(LS_PIN, val)) { toast('이 브라우저에 PIN을 저장할 수 없습니다.', 'err'); return; }
  input.value = '';
  toast('관리자 PIN을 변경했습니다.', 'ok');
}

/* ------------------------------------------------------------------ UI 바인딩 */
function initHeader() {
  const burger = $('#burger');
  const nav = $('#nav');
  const top = $('.top');
  if (burger && nav) {
    burger.addEventListener('click', () => {
      const open = document.body.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a') && !e.target.closest('[data-join]')) {
        document.body.classList.remove('nav-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }
  const onScroll = () => {
    if (top) top.classList.toggle('is-scrolled', window.scrollY > 12);
    const toTop = $('#toTop');
    if (toTop) toTop.hidden = window.scrollY < 560;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const toTop = $('#toTop');
  if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* 스크롤 스파이 */
  const links = $$('#nav a[data-nav]');
  const clearSpy = () => links.forEach((a) => a.classList.remove('is-active'));
  const onScrollSpy = () => {
    if (window.scrollY < window.innerHeight * 0.55) clearSpy();
  };
  window.addEventListener('scroll', onScrollSpy, { passive: true });
  const map = {};
  links.forEach((a) => { map[a.dataset.nav] = a; });
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.classList.remove('is-active'));
        const a = map[en.target.id];
        if (a) a.classList.add('is-active');
      });
    }, { rootMargin: '-40% 0px -52% 0px', threshold: 0 });
    ['squads', 'ops', 'roster', 'utility', 'enlist'].forEach((id) => {
      const sec = document.getElementById(id);
      if (sec) spy.observe(sec);
    });
  }
}

function initReveal() {
  const items = $$('.reveal');
  if (!items.length) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((n) => n.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  items.forEach((n) => io.observe(n));
}

function initStatic() {
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  const ov = CONFIG.overlay || {};
  const ver = $('#overlayVersion');
  if (ver && ov.version) ver.textContent = ov.version;

  $$('[data-join]').forEach((n) => n.addEventListener('click', onJoinClick));

  const invite = String(CONFIG.discordInvite || '').trim();
  const note = $('#inviteNote');
  if (note && /^https?:\/\//i.test(invite)) {
    note.textContent = '디스코드 초대 링크가 열려 있습니다. 합류 후 #입대신청에서 병과와 포지션을 남겨 주세요.';
  }
}

function initAdmin() {
  const adminBtn = $('#adminBtn');
  if (adminBtn) adminBtn.addEventListener('click', () => { if (state.adminOn) setAdmin(false); else pinModal(); });

  const mBranch = $('#mBranch');
  if (mBranch) mBranch.addEventListener('change', fillPositionOptions);
  fillPositionOptions();

  const memberForm = $('#memberForm');
  if (memberForm) memberForm.addEventListener('submit', submitMemberForm);
  const rosterList = $('#rosterList');
  if (rosterList) rosterList.addEventListener('click', handleRosterClick);

  const exportBtn = $('#memberExport');
  if (exportBtn) exportBtn.addEventListener('click', exportMembers);
  const importBtn = $('#memberImport');
  const importFile = $('#memberImportFile');
  if (importBtn && importFile) {
    importBtn.addEventListener('click', () => { importFile.value = ''; importFile.click(); });
    importFile.addEventListener('change', () => importMembersFile(importFile.files && importFile.files[0]));
  }
  const pinForm = $('#pinChangeForm');
  if (pinForm) pinForm.addEventListener('submit', submitPinChange);

  const schedForm = $('#schedAddForm');
  if (schedForm) schedForm.addEventListener('submit', submitScheduleForm);
  const resetBtn = $('#schedResetBtn');
  if (resetBtn) resetBtn.addEventListener('click', resetSchedules);
  const schedList = $('#schedList');
  if (schedList) schedList.addEventListener('click', handleScheduleListClick);
  const refreshBtn = $('#schedRefresh');
  if (refreshBtn) refreshBtn.addEventListener('click', () => syncFromServer({ silent: false }));
}

function initFilters() {
  const schedFilters = $('#schedFilters');
  if (schedFilters) {
    schedFilters.addEventListener('click', (e) => {
      const btn = e.target.closest ? e.target.closest('.chip[data-team]') : null;
      if (!btn) return;
      state.schedTeam = btn.dataset.team;
      $$('.chip', schedFilters).forEach((c) => c.classList.toggle('is-on', c === btn));
      renderSchedules();
    });
  }
  const rosterFilters = $('#rosterFilters');
  if (rosterFilters) {
    rosterFilters.addEventListener('click', (e) => {
      const btn = e.target.closest ? e.target.closest('.chip[data-branch]') : null;
      if (!btn) return;
      state.rosterBranch = btn.dataset.branch;
      $$('.chip', rosterFilters).forEach((c) => c.classList.toggle('is-on', c === btn));
      renderRoster();
    });
  }
  const search = $('#rosterSearch');
  if (search) {
    search.addEventListener('input', () => { state.rosterQuery = search.value || ''; renderRoster(); });
  }
}

function initModal() {
  const root = $('#modal');
  if (!root) return;
  $('#modalClose').addEventListener('click', closeModal);
  root.addEventListener('click', (e) => { if (e.target && e.target.dataset && e.target.dataset.close) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.open) closeModal();
  });
}

function renderAll() {
  renderSchedules();
  renderRoster();
  updateAdminUI();
}

function init() {
  initStatic();
  initHeader();
  initModal();
  initAdmin();
  initFilters();
  renderAll();
  initReveal();

  if (supabaseReady()) {
    syncFromServer({ silent: true });
    const ms = Math.max(15000, Number(CONFIG.supabase.refreshMs) || 60000);
    setInterval(() => {
      if (state.serverMode && !document.hidden) syncFromServer({ silent: true });
    }, ms);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

/* 디버그·검증용 */
window.TOPGUN = { CONFIG, state, syncFromServer, getPin };
