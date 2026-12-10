-- Reklam hesabı senkron durumu: cron hatası sessizce kaybolmasın,
-- Pazarlama panelinde "Meta senkron hatası" uyarısı gösterilsin.

alter table public.ad_accounts
  add column if not exists last_sync_ok_at timestamptz,
  add column if not exists last_sync_error text,
  add column if not exists last_sync_error_at timestamptz;

comment on column public.ad_accounts.last_sync_ok_at is
  'Son başarılı istatistik senkronu (cron).';
comment on column public.ad_accounts.last_sync_error is
  'Son senkron hatası (Meta/Google API mesajı). Başarılı senkronda temizlenir.';
comment on column public.ad_accounts.last_sync_error_at is
  'last_sync_error zamanı.';

-- Güvenli view'e yeni kolonlar (sona eklenir; token kolonları hâlâ hariç).
create or replace view public.ad_accounts_safe
with (security_invoker = false, security_barrier = true)
as
select
  id,
  platform,
  external_account_id,
  display_name,
  token_expires_at,
  is_active,
  created_at,
  updated_at,
  (access_token is not null and length(trim(access_token)) > 0) as has_token,
  last_sync_ok_at,
  last_sync_error,
  last_sync_error_at
from public.ad_accounts;

revoke all on public.ad_accounts_safe from public, anon;
grant select on public.ad_accounts_safe to authenticated;
