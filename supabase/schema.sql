-- TurnSavings schema. Paste into Supabase Dashboard > SQL Editor > Run.
-- Also in the dashboard: Authentication > Providers > Email > turn ON "Confirm email".

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, first_name text, last_name text, gender text, birthdate date,
  address text, city text, phone text, avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.lobbies (
  id text primary key,
  name text not null,
  creator_id uuid references public.profiles(id) on delete set null,
  payment integer not null check (payment >= 20),
  frequency text not null check (frequency in ('Weekly', 'Bi-weekly', 'Monthly')),
  max integer not null check (max >= 2),
  is_public boolean not null default false,
  description text not null default '',
  background text, image text, accent text,
  start_date date not null,
  status text not null default 'open' check (status in ('open', 'finished')),
  locked boolean not null default false,        -- creator closed the room to new joiners
  deposit_deadline timestamptz,                 -- set when the creator presses Start: members must pay their deposit before this
  started_at timestamptz,                       -- null = waiting room / deposit stage
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.lobby_members (
  lobby_id text not null references public.lobbies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  deposit_paid boolean not null default false,  -- paid their deposit in the deposit stage
  position integer,                             -- randomized payout order, set when the match starts
  dismissed boolean not null default false,     -- member pressed "Leave Now" on the finished recap
  primary key (lobby_id, user_id)
);
create index lobby_members_user_idx on public.lobby_members (user_id);

create table public.payment_requests (
  id text primary key,                      -- HitPay payment request id
  user_id uuid not null references public.profiles(id) on delete cascade,
  lobby_id text not null references public.lobbies(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.contributions (
  lobby_id text not null references public.lobbies(id) on delete cascade,
  round integer not null,                       -- 0-based turn index (receiver = position round+1)
  payer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (lobby_id, round, payer_id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text,
  action text not null,
  target_type text, target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- Create a profile row whenever someone signs up. The role is ALWAYS 'user' here;
-- sign-up metadata is user-controlled, so it must never decide the role.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_birth date;
begin
  begin v_birth := nullif(new.raw_user_meta_data->>'birthdate', '')::date;
  exception when others then v_birth := null; end;
  insert into public.profiles (id, email, first_name, last_name, gender, birthdate, address, city, phone)
  values (new.id, new.email, new.raw_user_meta_data->>'first_name', new.raw_user_meta_data->>'last_name',
          new.raw_user_meta_data->>'gender', v_birth, new.raw_user_meta_data->>'address',
          new.raw_user_meta_data->>'city', new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- All data goes through the Node server (service-role key, which bypasses RLS).
-- RLS is ON with no public policies, so the browser's anon key cannot read or write these tables.
alter table public.profiles enable row level security;
alter table public.lobbies enable row level security;
alter table public.lobby_members enable row level security;
alter table public.payment_requests enable row level security;
alter table public.contributions enable row level security;
alter table public.audit_logs enable row level security;
create policy "read own profile" on public.profiles for select using (auth.uid() = id);

-- FIRST ADMIN: sign up normally in the app, verify the email, then run (with your email):
--   update public.profiles set role = 'admin' where email = 'you@example.com';