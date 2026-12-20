-- Run this in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  billing_cycle text not null check (billing_cycle in ('weekly','monthly','quarterly','yearly')),
  renewal_date date not null,
  category text not null default 'Other',
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists subscriptions_user_renewal_idx
  on public.subscriptions(user_id, renewal_date);

alter table public.subscriptions enable row level security;

drop policy if exists "Users can view their subscriptions" on public.subscriptions;
create policy "Users can view their subscriptions"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their subscriptions" on public.subscriptions;
create policy "Users can insert their subscriptions"
  on public.subscriptions for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their subscriptions" on public.subscriptions;
create policy "Users can update their subscriptions"
  on public.subscriptions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their subscriptions" on public.subscriptions;
create policy "Users can delete their subscriptions"
  on public.subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.subscriptions to authenticated;
