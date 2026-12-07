-- Nhà Học Nhí · Cú Sensei: each family's own AI key (Claude; Gemini stays off), encrypted by the Edge Function
-- with AI_KEYS_SECRET before it reaches the database. Only the Edge Function (service role) can read or write it;
-- the app only ever sees the provider and the last 4 characters, through the function.
create table if not exists public.family_ai_keys (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  provider   text not null check (provider in ('anthropic', 'gemini')),
  key_sealed text not null check (key_sealed like 'v1.%' and length(key_sealed) < 1000),
  last4      text not null check (length(last4) = 4),
  updated_at timestamptz not null default now()
);
comment on table public.family_ai_keys is 'Cú Sensei: khoá AI riêng của từng gia đình, đã mã hoá; chỉ Edge Function đọc được.';
alter table public.family_ai_keys enable row level security;
revoke all on public.family_ai_keys from anon, authenticated;
