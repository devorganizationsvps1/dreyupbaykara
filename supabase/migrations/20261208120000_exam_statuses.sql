-- Durum Panosu: "Muayene" grubu.
-- Sıra: yeni → arandi → muayene_randevulu → muayene_edildi → operasyon_onerildi
--        → muayeneye_gelmedi → ameliyat_olacak → ameliyat_edildi → bitti
--
-- Muayene randevusu tarihi leads.exam_at'te tutulur; appointments tablosu
-- (takvim, çakışma kısıtı, WA hatırlatmaları) bilerek yalnızca ameliyat içindir.

-- 1) Muayene randevusu tarihi
alter table public.leads
  add column if not exists exam_at timestamptz;

comment on column public.leads.exam_at is
  'Muayene randevusu (Europe/Istanbul girilir, UTC saklanır). Durum Panosu "Muayene randevulu" kolonunda gösterilir/sıralanır.';

-- 2) Durum kısıtı
alter table public.leads
  drop constraint if exists leads_status_check;

alter table public.leads
  add constraint leads_status_check
  check (
    status in (
      'yeni',
      'arandi',
      'muayene_randevulu',
      'muayene_edildi',
      'operasyon_onerildi',
      'muayeneye_gelmedi',
      'ameliyat_olacak',
      'ameliyat_edildi',
      'bitti'
    )
  );

comment on column public.message_rules.lead_statuses is
  'Durum Panosu lead status filtreleri (yeni, arandi, muayene_randevulu, muayene_edildi, operasyon_onerildi, muayeneye_gelmedi, ameliyat_olacak, ameliyat_edildi, bitti). Boş = filtre yok.';

-- 3) Meta CRM hunisi: yeni muayene durumları
create or replace function public.admin_meta_crm_breakdown(
  start_date date,
  end_date date,
  site_filter text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with bounds as (
    select
      (start_date::timestamp at time zone 'Europe/Istanbul') as ts0,
      ((end_date + 1)::timestamp at time zone 'Europe/Istanbul') as ts1
  ),
  classified as (
    select
      l.status,
      case
        when lower(btrim(coalesce(l.channel, ''))) = 'calendar'
          then 'other'
        when nullif(btrim(coalesce(l.gclid, '')), '') is not null
          or nullif(btrim(coalesce(l.gbraid, '')), '') is not null
          or nullif(btrim(coalesce(l.wbraid, '')), '') is not null
          then 'google_ads'
        when nullif(btrim(coalesce(l.fbclid, '')), '') is not null
          or nullif(btrim(coalesce(l.ctwa_clid, '')), '') is not null
          or lower(btrim(coalesce(l.channel, ''))) = 'meta_ctwa'
          then 'meta'
        when lower(btrim(coalesce(l.utm_source, ''))) in (
          'google', 'googleads', 'adwords', 'google_ads', 'youtube'
        ) then 'google_ads'
        when lower(btrim(coalesce(l.utm_source, ''))) in (
          'facebook', 'fb', 'ig', 'instagram', 'meta', 'fbads', 'an'
        ) then 'meta'
        when lower(btrim(coalesce(l.utm_medium, ''))) in (
          'facebook', 'fb', 'ig', 'instagram', 'meta', 'fbads', 'an'
        ) then 'meta'
        else 'other'
      end as platform,
      case
        when nullif(btrim(coalesce(l.ctwa_clid, '')), '') is not null
          or lower(btrim(coalesce(l.channel, ''))) = 'meta_ctwa'
          then 'ctwa'
        when nullif(btrim(coalesce(l.fbclid, '')), '') is not null
          then 'fbclid'
        when lower(btrim(coalesce(l.utm_source, ''))) in (
          'facebook', 'fb', 'ig', 'instagram', 'meta', 'fbads', 'an'
        ) or lower(btrim(coalesce(l.utm_medium, ''))) in (
          'facebook', 'fb', 'ig', 'instagram', 'meta', 'fbads', 'an'
        ) then 'utm'
        else 'other'
      end as meta_touch
    from public.leads l
    cross join bounds b
    where l.created_at >= b.ts0
      and l.created_at < b.ts1
      and (
        site_filter is null
        or l.site = site_filter
        or (
          site_filter in ('endospineistanbul', 'fitikameliyati')
          and (
            exists (
              select 1
              from public.ad_campaigns c
              left join public.ad_accounts_safe a on a.id = c.account_id
              where nullif(btrim(coalesce(l.utm_campaign, l.campaign, '')), '') is not null
                and (
                  c.site = site_filter
                  or (
                    c.platform = 'meta'
                    and c.site is null
                    and exists (
                      select 1
                      from public.ad_customer_site_map m
                      where m.platform = 'meta'
                        and m.site = site_filter
                        and regexp_replace(m.external_customer_id, '\D', '', 'g')
                          = regexp_replace(coalesce(a.external_account_id, ''), '\D', '', 'g')
                    )
                  )
                )
                and (
                  lower(btrim(coalesce(l.utm_campaign, l.campaign, ''))) = lower(c.name)
                  or lower(btrim(coalesce(l.utm_campaign, l.campaign, '')))
                    like '%' || lower(c.name) || '%'
                  or lower(c.name) like '%'
                    || lower(btrim(coalesce(l.utm_campaign, l.campaign, '')))
                    || '%'
                  or btrim(coalesce(l.utm_campaign, l.campaign, '')) = c.external_campaign_id
                )
            )
          )
        )
      )
  ),
  meta_leads as (
    select * from classified where platform = 'meta'
  )
  select jsonb_build_object(
    'leads', (select count(*)::int from meta_leads),
    'appointmentLeads', (
      select count(*)::int from meta_leads
      where status in ('ameliyat_olacak', 'ameliyat_edildi', 'bitti')
    ),
    'surgeryDone', (
      select count(*)::int from meta_leads
      where status in ('ameliyat_edildi', 'bitti')
    ),
    'funnel', jsonb_build_object(
      'yeni', (select count(*)::int from meta_leads where status = 'yeni'),
      'arandi', (select count(*)::int from meta_leads where status = 'arandi'),
      'muayene_randevulu', (select count(*)::int from meta_leads where status = 'muayene_randevulu'),
      'muayene_edildi', (select count(*)::int from meta_leads where status = 'muayene_edildi'),
      'operasyon_onerildi', (select count(*)::int from meta_leads where status = 'operasyon_onerildi'),
      'muayeneye_gelmedi', (select count(*)::int from meta_leads where status = 'muayeneye_gelmedi'),
      'ameliyat_olacak', (select count(*)::int from meta_leads where status = 'ameliyat_olacak'),
      'ameliyat_edildi', (select count(*)::int from meta_leads where status = 'ameliyat_edildi'),
      'bitti', (select count(*)::int from meta_leads where status = 'bitti')
    ),
    'attribution', jsonb_build_object(
      'ctwa', (select count(*)::int from meta_leads where meta_touch = 'ctwa'),
      'fbclid', (select count(*)::int from meta_leads where meta_touch = 'fbclid'),
      'utm', (select count(*)::int from meta_leads where meta_touch = 'utm'),
      'other', (select count(*)::int from meta_leads where meta_touch = 'other')
    )
  );
$$;

revoke all on function public.admin_meta_crm_breakdown(date, date, text) from public, anon;
grant execute on function public.admin_meta_crm_breakdown(date, date, text) to authenticated;
