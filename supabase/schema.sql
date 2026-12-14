-- PopCoins Supabase Schema (PostgreSQL + RLS + 7% x 11 Months Referral + Zero-Loss SSV Credit)

create extension if not exists "pgcrypto";

-- 1. User Profiles & PopCoins Ledger
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  popcoins bigint not null default 0 check (popcoins >= 0),
  vault_coins bigint not null default 0 check (vault_coins >= 0),
  energy int not null default 25 check (energy >= 0 and energy <= 25),
  sparks int not null default 4 check (sparks >= 0),
  streak_days int not null default 0,
  current_level int not null default 1,
  invite_code text unique not null,
  referred_by uuid references public.profiles(id) on delete set null,
  referral_expires_at timestamptz,
  device_id text,
  first_cashout_done boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Verified Ad Events (Prevents replay & fake client credits)
create table if not exists public.ad_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ad_tx_id text unique not null,
  est_revenue_usd numeric(10, 6) not null check (est_revenue_usd > 0),
  user_popcoins_awarded int not null,
  referrer_popcoins_awarded int not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Crypto Cashout Requests
create table if not exists public.cashouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  popcoins_spent bigint not null check (popcoins_spent >= 5000),
  usd_value numeric(10, 4) not null,
  network text not null check (network in ('USDT-BEP20', 'BTC-LN', 'FAUCETPAY')),
  wallet_address text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'rejected')),
  tx_hash text,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.ad_events enable row level security;
alter table public.cashouts enable row level security;

-- Read-only policies for users (PopCoins balance can ONLY be modified via SECURITY DEFINER RPCs)
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users read own cashouts" on public.cashouts;
create policy "Users read own cashouts" on public.cashouts
  for select using (auth.uid() = user_id);

-- Auto-create profile on Google/Email signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
declare
  v_code text;
begin
  v_code := 'POP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
  insert into public.profiles (id, email, invite_code)
  values (new.id, coalesce(new.email, 'player@popcoins.app'), v_code)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Apply Referral Code (7% ad revenue for 11 months, anti-self-referral)
create or replace function public.apply_referral_code(p_invite_code text, p_device_id text default null)
returns boolean language plpgsql security definer as $$
declare
  v_uid uuid := auth.uid();
  v_ref_id uuid;
  v_ref_device text;
begin
  if v_uid is null then raise exception 'Unauthorized'; end if;

  select id, device_id into v_ref_id, v_ref_device
  from public.profiles
  where invite_code = upper(trim(p_invite_code));

  if v_ref_id is null or v_ref_id = v_uid then return false; end if;
  if p_device_id is not null and v_ref_device = p_device_id then return false; end if;

  update public.profiles
  set referred_by = v_ref_id,
      referral_expires_at = created_at + interval '11 months',
      device_id = coalesce(device_id, p_device_id)
  where id = v_uid and referred_by is null;

  return found;
end;
$$;

-- Zero-Loss SSV Credit: 35% User PopCoins + 7% Referrer (11 months), 1,000 PopCoins = $0.01
create or replace function public.credit_ad_reward(
  p_user_id uuid,
  p_ad_tx_id text,
  p_est_revenue_usd numeric
) returns int language plpgsql security definer as $$
declare
  v_user_coins int;
  v_ref_coins int := 0;
  v_ref_id uuid;
  v_ref_exp timestamptz;
begin
  -- $0.01 = 1,000 PopCoins => $1 = 100,000 PopCoins
  v_user_coins := greatest(1, floor(p_est_revenue_usd * 0.35 * 100000)::int);

  select referred_by, referral_expires_at into v_ref_id, v_ref_exp
  from public.profiles where id = p_user_id;

  if v_ref_id is not null and v_ref_exp is not null and now() <= v_ref_exp then
    v_ref_coins := greatest(1, floor(p_est_revenue_usd * 0.07 * 100000)::int);
  end if;

  insert into public.ad_events (user_id, ad_tx_id, est_revenue_usd, user_popcoins_awarded, referrer_popcoins_awarded)
  values (p_user_id, p_ad_tx_id, p_est_revenue_usd, v_user_coins, v_ref_coins);

  update public.profiles set popcoins = popcoins + v_user_coins where id = p_user_id;

  if v_ref_coins > 0 then
    update public.profiles set popcoins = popcoins + v_ref_coins where id = v_ref_id;
  end if;

  return v_user_coins;
end;
$$;

-- Atomic Cashout Request (5,000 P first / 10,000 P regular)
create or replace function public.request_cashout(p_network text, p_wallet_address text)
returns uuid language plpgsql security definer as $$
declare
  v_uid uuid := auth.uid();
  v_bal bigint;
  v_first_done boolean;
  v_min bigint;
  v_cashout_id uuid;
begin
  if v_uid is null then raise exception 'Unauthorized'; end if;

  select popcoins, first_cashout_done into v_bal, v_first_done
  from public.profiles where id = v_uid for update;

  v_min := case when v_first_done then 10000 else 5000 end;
  if v_bal < v_min then raise exception 'Insufficient PopCoins'; end if;

  update public.profiles
  set popcoins = popcoins - v_min,
      first_cashout_done = true
  where id = v_uid;

  insert into public.cashouts (user_id, popcoins_spent, usd_value, network, wallet_address)
  values (v_uid, v_min, (v_min::numeric / 100000.0), p_network, trim(p_wallet_address))
  returning id into v_cashout_id;

  return v_cashout_id;
end;
$$;

-- Google Play Mandatory Account Deletion
create or replace function public.delete_my_account()
returns void language plpgsql security definer as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Unauthorized'; end if;
  delete from auth.users where id = v_uid;
end;
$$;

-- Weekly Batch Payout Admin Helpers (Run in Supabase SQL Editor every Sunday)
create or replace view public.weekly_payout_queue as
select
  c.id as cashout_id,
  p.email,
  p.device_id,
  c.network,
  c.wallet_address,
  c.popcoins_spent,
  c.usd_value,
  c.status,
  c.created_at,
  (select count(*) from public.ad_events ae where ae.user_id = p.id) as verified_ads_count
from public.cashouts c
join public.profiles p on p.id = c.user_id
where c.status = 'pending'
order by c.created_at asc;

create or replace function public.mark_cashout_sent(p_cashout_id uuid, p_tx_hash text)
returns void language plpgsql security definer as $$
begin
  update public.cashouts
  set status = 'sent', tx_hash = trim(p_tx_hash)
  where id = p_cashout_id and status = 'pending';
end;
$$;

create or replace function public.reject_cashout_and_refund(p_cashout_id uuid, p_refund boolean default false)
returns void language plpgsql security definer as $$
declare
  v_uid uuid;
  v_coins bigint;
begin
  update public.cashouts
  set status = 'rejected'
  where id = p_cashout_id and status = 'pending'
  returning user_id, popcoins_spent into v_uid, v_coins;

  if v_uid is not null and p_refund then
    update public.profiles set popcoins = popcoins + v_coins where id = v_uid;
  end if;
end;
$$;
