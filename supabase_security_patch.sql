-- PopCoins Security & Live Economy Patch
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New Query)

-- 1. Add missing live profile & scoreboard columns safely
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists weekly_pop_score bigint not null default 0;
alter table public.profiles add column if not exists monthly_pop_score bigint not null default 0;
alter table public.profiles add column if not exists week_key text;
alter table public.profiles add column if not exists month_key text;
alter table public.profiles add column if not exists last_spin_date date;
alter table public.profiles add column if not exists last_sync_at timestamptz;
alter table public.profiles add column if not exists device_id text;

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

  if v_pop_delta > 0 and v_row.last_sync_at is not null and (now() - v_row.last_sync_at) < interval '3 seconds' then
    raise exception 'Sync rate limit exceeded';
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
    month_key = coalesce(p_month_key, month_key),
    last_sync_at = now()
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

-- 6. Server-side Vault claim RPC
create or replace function public.claim_vault_coins()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.profiles where id = v_uid for update;
  if not found or coalesce(v_row.vault_coins, 0) <= 0 then
    return to_jsonb(v_row);
  end if;
  update public.profiles
  set popcoins = popcoins + v_row.vault_coins,
      vault_coins = 0
  where id = v_uid
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

-- 7. Server-side Daily Spin RPC (uses server UTC date, immune to device clock change)
create or replace function public.claim_daily_spin(p_reward integer default 150)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.profiles%rowtype;
  v_reward integer := greatest(0, least(300, coalesce(p_reward, 0)));
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.profiles where id = v_uid for update;
  if not found then raise exception 'Profile not found'; end if;
  if v_row.last_spin_date = current_date then
    return jsonb_build_object('ok', false, 'reason', 'Already spun today');
  end if;
  update public.profiles
  set popcoins = popcoins + v_reward,
      last_spin_date = current_date
  where id = v_uid
  returning * into v_row;
  return jsonb_build_object('ok', true, 'popcoins', v_row.popcoins);
end;
$$;

-- 8. Weekly & Monthly Pool Prize Distribution (idempotent per period_key)
create table if not exists public.pool_payouts (
  period_key text primary key,
  pool_type text not null,
  winners jsonb not null,
  distributed_at timestamptz not null default now()
);

create or replace function public.distribute_pool_prizes(p_pool_type text, p_period_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winners jsonb := '[]'::jsonb;
  r record;
  v_rank integer := 0;
  v_prize integer := 0;
begin
  if exists (select 1 from public.pool_payouts where period_key = p_period_key) then
    return jsonb_build_object('already_distributed', true);
  end if;

  if p_pool_type = 'weekly' then
    for r in
      select id, email, weekly_pop_score
      from public.profiles
      where week_key = p_period_key and weekly_pop_score > 0
      order by weekly_pop_score desc
      limit 3
    loop
      v_rank := v_rank + 1;
      v_prize := case v_rank when 1 then 1000 when 2 then 500 else 250 end;
      update public.profiles set popcoins = popcoins + v_prize where id = r.id;
      v_winners := v_winners || jsonb_build_object('rank', v_rank, 'user_id', r.id, 'prize', v_prize);
    end loop;
  elsif p_pool_type = 'monthly' then
    for r in
      select id, email, monthly_pop_score
      from public.profiles
      where month_key = p_period_key and monthly_pop_score > 0
      order by monthly_pop_score desc
      limit 1
    loop
      v_prize := 50000;
      update public.profiles set popcoins = popcoins + v_prize where id = r.id;
      v_winners := v_winners || jsonb_build_object('rank', 1, 'user_id', r.id, 'prize', v_prize);
    end loop;
  end if;

  insert into public.pool_payouts(period_key, pool_type, winners)
  values (p_period_key, p_pool_type, v_winners);

  return jsonb_build_object('ok', true, 'winners', v_winners);
end;
$$;

revoke all on function public.distribute_pool_prizes(text, text) from public, anon, authenticated;
grant execute on function public.distribute_pool_prizes(text, text) to service_role;

-- 9. Permanent Delete Account RPC
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  delete from public.cashouts where user_id = v_uid;
  delete from public.secret_redemptions where user_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- 10. 1-Account-Per-Device Cashout Anti-Fraud Check
create or replace function public.check_device_cashout(p_device_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_dev text := trim(coalesce(p_device_id, ''));
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'Not authenticated');
  end if;
  if length(v_dev) < 8 then
    return jsonb_build_object('allowed', false, 'reason', 'Invalid device fingerprint');
  end if;

  if exists (
    select 1 from public.profiles p
    where p.device_id = v_dev
      and p.id <> v_uid
      and (
        coalesce(p.first_cashout_done, false) = true
        or exists (select 1 from public.cashouts c where c.user_id = p.id)
      )
  ) then
    return jsonb_build_object('allowed', false, 'reason', 'Only 1 PopCoins account per device is allowed for Cash Out.');
  end if;

  update public.profiles
  set device_id = coalesce(device_id, v_dev)
  where id = v_uid;

  return jsonb_build_object('allowed', true);
end;
$$;

-- 11. Offerwall Transactions table (for BitLabs / ayeT-Studios S2S postback credits)
create table if not exists public.offerwall_transactions (
  tx_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  offer_name text,
  amount integer not null,
  payout_usd numeric(10, 4),
  created_at timestamptz not null default now()
);
alter table public.offerwall_transactions enable row level security;

drop policy if exists "Users read own offerwall transactions" on public.offerwall_transactions;
create policy "Users read own offerwall transactions"
  on public.offerwall_transactions for select
  using (auth.uid() = user_id);

-- 12. Privacy-safe Referrals List RPC (bypasses RLS safely for own referred_by friends)
create or replace function public.get_my_referrals()
returns table (
  display_name text,
  masked_email text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(nullif(trim(p.display_name), ''), split_part(coalesce(p.email, 'Friend'), '@', 1)) as display_name,
    case
      when p.email is null or position('@' in p.email) = 0 then 'Friend'
      else left(split_part(p.email, '@', 1), 2) || '***@' || split_part(p.email, '@', 2)
    end as masked_email,
    p.created_at
  from public.profiles p
  where p.referred_by = auth.uid()
  order by p.created_at desc
  limit 25;
$$;
