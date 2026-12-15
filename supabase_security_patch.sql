-- PopCoins Security & Live Economy Patch
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New Query)

-- 1. Add missing live profile & scoreboard columns safely
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists weekly_pop_score bigint not null default 0;
alter table public.profiles add column if not exists monthly_pop_score bigint not null default 0;
alter table public.profiles add column if not exists week_key text;
alter table public.profiles add column if not exists month_key text;

-- 2. Track one-time promo/secret code redemptions per user on server
create table if not exists public.secret_redemptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, code)
);
alter table public.secret_redemptions enable row level security;

drop policy if exists "Users read own promo redemptions" on public.secret_redemptions;
create policy "Users read own promo redemptions"
  on public.secret_redemptions for select
  using (auth.uid() = user_id);

-- 3. Server-validated progress sync RPC (prevents arbitrary client balance tampering)
create or replace function public.sync_player_progress(
  p_popcoins_delta integer default 0,
  p_vault_delta integer default 0,
  p_score_delta integer default 0,
  p_energy integer default null,
  p_sparks_delta integer default 0,
  p_level integer default null,
  p_display_name text default null,
  p_week_key text default null,
  p_month_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.profiles%rowtype;
  v_pop_delta integer := greatest(-10000, least(600, coalesce(p_popcoins_delta, 0)));
  v_vault_delta integer := greatest(-5000, least(150, coalesce(p_vault_delta, 0)));
  v_score_delta integer := greatest(0, least(50000, coalesce(p_score_delta, 0)));
  v_sparks_delta integer := greatest(0, least(10, coalesce(p_sparks_delta, 0)));
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_row from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if p_week_key is not null and v_row.week_key is distinct from p_week_key then
    v_row.weekly_pop_score := 0;
  end if;
  if p_month_key is not null and v_row.month_key is distinct from p_month_key then
    v_row.monthly_pop_score := 0;
  end if;

  update public.profiles
  set
    popcoins = greatest(0, popcoins + v_pop_delta),
    vault_coins = greatest(0, vault_coins + v_vault_delta),
    energy = case when p_energy is null then energy else greatest(0, least(25, p_energy)) end,
    sparks = greatest(0, sparks + v_sparks_delta),
    current_level = case when p_level is null then current_level else greatest(current_level, least(current_level + 1, p_level)) end,
    display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
    weekly_pop_score = v_row.weekly_pop_score + v_score_delta,
    monthly_pop_score = v_row.monthly_pop_score + v_score_delta,
    week_key = coalesce(p_week_key, week_key),
    month_key = coalesce(p_month_key, month_key)
  where id = v_uid
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- 4. Server-side one-time promo code redemption (POP100 / WELCOME)
create or replace function public.redeem_promo_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
begin
  if v_uid is null then
    return false;
  end if;
  if v_code not in ('POP100', 'WELCOME') then
    return false;
  end if;

  insert into public.secret_redemptions(user_id, code)
  values (v_uid, v_code)
  on conflict do nothing;

  if not found then
    return false;
  end if;

  update public.profiles set popcoins = popcoins + 100 where id = v_uid;
  return true;
end;
$$;

-- 5. Privacy-safe public scoreboard RPC (masks email, never exposes raw emails)
create or replace function public.get_public_scoreboard()
returns table (
  display_name text,
  masked_email text,
  current_level integer,
  popcoins bigint,
  weekly_pop_score bigint,
  monthly_pop_score bigint,
  week_key text,
  month_key text,
  is_me boolean
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(nullif(trim(p.display_name), ''), split_part(coalesce(p.email, 'player'), '@', 1)) as display_name,
    case
      when p.email is null or position('@' in p.email) = 0 then 'player'
      else left(split_part(p.email, '@', 1), 2) || '***@' || split_part(p.email, '@', 2)
    end as masked_email,
    coalesce(p.current_level, 1) as current_level,
    coalesce(p.popcoins, 0)::bigint as popcoins,
    coalesce(p.weekly_pop_score, 0)::bigint as weekly_pop_score,
    coalesce(p.monthly_pop_score, 0)::bigint as monthly_pop_score,
    p.week_key,
    p.month_key,
    (p.id = auth.uid()) as is_me
  from public.profiles p
  order by p.weekly_pop_score desc, p.popcoins desc
  limit 25;
$$;
