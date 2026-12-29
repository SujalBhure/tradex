-- TradeX Multi-Market, Multi-Account, MT5 & Full Parity Migration
-- Safe and additive: keeps all existing TradeX tables and rows intact.

-- 1. Extend trades table with multi-account, multi-market, MT5 & mindset columns
alter table if exists public.trades
  add column if not exists account_id text,
  add column if not exists broker text,
  add column if not exists market text,
  add column if not exists currency text default 'USD',
  add column if not exists segment text,
  add column if not exists order_type text,
  add column if not exists commission numeric default 0,
  add column if not exists swap numeric default 0,
  add column if not exists ticket text,
  add column if not exists magic_number integer,
  add column if not exists setup text,
  add column if not exists emotion_pre text,
  add column if not exists emotion_post text,
  add column if not exists rule_followed boolean,
  add column if not exists mistakes text[] default '{}',
  add column if not exists fno_details jsonb,
  add column if not exists post_trade_answer text,
  add column if not exists trade_group_id text,
  add column if not exists risk_reward_ratio numeric,
  add column if not exists screenshot_url text;

create index if not exists idx_trades_user_ticket on public.trades (user_id, ticket) where ticket is not null;
create index if not exists idx_trades_user_account on public.trades (user_id, account_id) where account_id is not null;
create index if not exists idx_trades_user_market on public.trades (user_id, market) where market is not null;

-- 2. Trading Accounts table (multi-broker / MT5 / Delta / Indian Brokers)
create table if not exists public.trading_accounts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  broker text not null default 'manual',
  market text not null default 'crypto',
  base_currency text not null default 'USD',
  initial_capital numeric not null default 0,
  default_leverage numeric not null default 25,
  fee_rate numeric not null default 0.0005,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.trading_accounts enable row level security;
drop policy if exists "Users manage own trading_accounts" on public.trading_accounts;
create policy "Users manage own trading_accounts" on public.trading_accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Daily Plans (Morning Plan + Post-Close check + Sat-Out streak)
create table if not exists public.daily_plans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  plan_text text default '',
  key_setups text[] default '{}',
  conviction integer check (conviction between 1 and 5),
  ai_score integer check (ai_score between 0 and 100),
  ai_feedback text,
  closed_day_notes text,
  rule_followed_today boolean,
  sat_out boolean default false,
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);
alter table public.daily_plans enable row level security;
drop policy if exists "Users manage own daily_plans" on public.daily_plans;
create policy "Users manage own daily_plans" on public.daily_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Self Journal Entries (mindset, discipline, habits)
create table if not exists public.self_journal_entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  pre_market_mood text,
  post_market_reflection text default '',
  discipline_score integer default 7,
  wins text default '',
  struggles text default '',
  habits_checked text[] default '{}',
  created_at timestamptz not null default now()
);
alter table public.self_journal_entries enable row level security;
drop policy if exists "Users manage own self_journal_entries" on public.self_journal_entries;
create policy "Users manage own self_journal_entries" on public.self_journal_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Goals table
create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  category text not null,
  title text not null,
  description text,
  target_date date,
  target_value numeric,
  current_value numeric,
  unit text,
  progress_percentage numeric default 0,
  completed boolean default false,
  created_at timestamptz not null default now()
);
alter table public.goals enable row level security;
drop policy if exists "Users manage own goals" on public.goals;
create policy "Users manage own goals" on public.goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 6. User Trading Defaults & Notification Preferences
create table if not exists public.user_trading_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  age integer,
  photo_url text,
  default_risk_percent numeric default 1,
  usd_to_inr_rate numeric default 85.7,
  monthly_pnl_goal numeric default 1000,
  active_session_rule jsonb,
  pinned_plan_rules text[] default '{}',
  email_prefs jsonb default '{}'::jsonb,
  push_prefs jsonb default '{}'::jsonb,
  ai_coach_enabled boolean default true,
  updated_at timestamptz not null default now()
);
alter table public.user_trading_settings enable row level security;
drop policy if exists "Users manage own user_trading_settings" on public.user_trading_settings;
create policy "Users manage own user_trading_settings" on public.user_trading_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
