-- TurnSavings migration 002: match start / lock, leave, per-turn payments, finished recap.
-- Run once in Supabase Dashboard > SQL Editor. (Fresh installs: schema.sql already includes this.)

alter table public.lobbies
  add column if not exists locked boolean not null default false,        -- creator closed the room to new joiners
  add column if not exists deposit_deadline timestamptz,                 -- set when the creator presses Start: members pay their deposit before this
  add column if not exists started_at timestamptz,                       -- null = waiting room / deposit stage
  add column if not exists finished_at timestamptz;

alter table public.lobby_members
  add column if not exists deposit_paid boolean not null default false,  -- paid their deposit in the deposit stage
  add column if not exists position integer,                             -- randomized payout order, set when the match starts
  add column if not exists dismissed boolean not null default false;     -- member pressed "Leave Now" on the finished recap

create table if not exists public.contributions (
  lobby_id text not null references public.lobbies(id) on delete cascade,
  round integer not null,                                                -- 0-based turn index (receiver = position round+1)
  payer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (lobby_id, round, payer_id)
);
alter table public.contributions enable row level security;

-- OPTIONAL: lobbies that were already running before this migration should count as started
-- (their order stays "join order"). Uncomment if you have live data you want to keep running:
-- update public.lobbies set started_at = created_at, locked = true where status = 'open' and started_at is null;
-- update public.lobby_members m set position = r.rn from (select lobby_id, user_id, row_number() over (partition by lobby_id order by joined_at) rn from public.lobby_members) r
--   where m.lobby_id = r.lobby_id and m.user_id = r.user_id;