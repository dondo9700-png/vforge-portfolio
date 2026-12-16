-- ============================================================================
--  TOPGUN [TOPG] 작전앱 — (선택) RSVP 상태 컬럼
--
--  기본 스키마(projects/topgun-discord-bot/supabase_schema.sql)의 topgun_rsvps 는
--  slot 컬럼만 있어서 '출격 / 예비'는 표현되지만 '불참'은 남길 자리가 없습니다.
--  앱은 rsvp_status 컬럼이 있으면 그 값을 우선 읽고, 없으면 slot 으로 해석합니다.
--  → 이 파일은 "불참까지 DB에 남기고 싶을 때만" 실행하세요. 기존 봇과 충돌 없음.
--
--  실행: Supabase 대시보드 → SQL Editor → 붙여넣고 RUN
--  주의: 값 쓰기는 지금처럼 디스코드 봇(service_role)만 합니다.
--        anon 키에는 여전히 SELECT 만 허용됩니다 (앱은 읽기 전용).
-- ============================================================================

alter table public.topgun_rsvps
  add column if not exists rsvp_status text not null default '출격';

-- 허용값: 출격 / 예비 / 불참
alter table public.topgun_rsvps
  drop constraint if exists topgun_rsvps_status_chk;

alter table public.topgun_rsvps
  add constraint topgun_rsvps_status_chk
  check (rsvp_status in ('출격', '예비', '불참'));

create index if not exists topgun_rsvps_status_idx
  on public.topgun_rsvps (schedule_id, rsvp_status);

-- 확인용
-- select schedule_id, rsvp_status, count(*)
--   from public.topgun_rsvps group by schedule_id, rsvp_status order by schedule_id;
