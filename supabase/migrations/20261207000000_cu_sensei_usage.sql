-- Nhà Học Nhí · Cú Sensei: how many AI answers each family account used per day (for the daily allowance).
-- Only the Edge Function (service role) touches it; signed-in users and the anonymous key cannot read or write it.
create table if not exists public.cu_sensei_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  n       integer not null default 0 check (n >= 0),
  primary key (user_id, day)
);
comment on table public.cu_sensei_usage is 'Cú Sensei: số câu trả lời AI mỗi tài khoản gia đình đã dùng trong ngày.';
alter table public.cu_sensei_usage enable row level security;
revoke all on public.cu_sensei_usage from anon, authenticated;

-- adds one answer for today and returns the new count, or -1 when the day's allowance is used up
create or replace function public.cu_sensei_take(p_user uuid, p_limit integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  insert into public.cu_sensei_usage as u (user_id, day, n) values (p_user, current_date, 1)
    on conflict (user_id, day) do update set n = u.n + 1 where u.n < p_limit
    returning u.n into v;
  delete from public.cu_sensei_usage where day < current_date - 60;
  return coalesce(v, -1);
end $$;
revoke all on function public.cu_sensei_take(uuid, integer) from public, anon, authenticated;
grant execute on function public.cu_sensei_take(uuid, integer) to service_role;
