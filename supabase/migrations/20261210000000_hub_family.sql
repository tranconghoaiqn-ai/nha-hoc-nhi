-- Nhà Học Nhí 0.22.0 · đồng bộ hồ sơ các bé giữa các máy của cùng một tài khoản gia đình.
-- Một dòng cho mỗi tài khoản: danh sách bé, quyền chơi, giờ chơi, tóm tắt tiến độ, nhật ký vào app, PIN dạng băm.
-- KHÔNG có khuôn mặt: đặc trưng khuôn mặt chỉ nằm trên từng máy.
-- Chỉ chủ tài khoản đọc/ghi được dòng của mình (RLS). rev tăng mỗi lần lưu, để hai máy không ghi đè nhau.
create table if not exists public.hub_family (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null,
  rev        bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint hub_family_size check (pg_column_size(data) < 512000)
);
comment on table public.hub_family is 'Nhà Học Nhí: hồ sơ gia đình đồng bộ giữa các máy (không có khuôn mặt).';
alter table public.hub_family enable row level security;
revoke all on public.hub_family from anon;
grant select, delete on public.hub_family to authenticated;

drop policy if exists hub_family_select on public.hub_family;
create policy hub_family_select on public.hub_family for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists hub_family_delete on public.hub_family;
create policy hub_family_delete on public.hub_family for delete to authenticated using (user_id = (select auth.uid()));

-- lưu bản mới nếu máy đang giữ đúng rev mới nhất (0 = chưa có dòng nào). Trả về rev mới, hoặc -1 khi máy khác vừa lưu trước:
-- lúc đó app tải bản mới về, gộp, rồi lưu lại.
create or replace function public.hub_family_save(p_data jsonb, p_rev bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v bigint; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'bad data'; end if;
  if coalesce(p_rev, 0) = 0 then
    insert into public.hub_family (user_id, data, rev) values (me, p_data, 1)
      on conflict (user_id) do nothing returning rev into v;
  else
    update public.hub_family set data = p_data, rev = rev + 1, updated_at = now()
      where user_id = me and rev = p_rev returning rev into v;
  end if;
  return coalesce(v, -1);
end $$;
revoke all on function public.hub_family_save(jsonb, bigint) from public, anon;
grant execute on function public.hub_family_save(jsonb, bigint) to authenticated;
