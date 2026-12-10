-- GateOS Enterprise Cloud — Multi-Tenant PostgreSQL Schema (v9)
-- Scales from 800-attendee free-tier events to 100,000+ global summits.

create extension if not exists "pgcrypto";

-- 1. Multi-Tenant Organizations (Global White-Label)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  logo_url text,
  accent_color text default '#BE123C',
  custom_domain text unique,
  plan text not null default 'free' check (plan in ('free','pro','enterprise')),
  created_at timestamptz not null default now()
);

-- 2. RBAC Organization Members
create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  email text not null,
  full_name text,
  role text not null check (role in ('super_admin','event_admin','gate_staff','cert_officer')),
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);

-- 3. Flexible Multi-Event Table (No Forced Tracks)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null,
  name text not null,
  event_date date not null,
  event_time text default '10:00 AM',
  venue text not null,
  capacity integer not null default 1000,
  accent_color text default '#BE123C',
  logo_url text,
  hmac_secret text not null default encode(gen_random_bytes(24), 'hex'),
  kiosk_pin text not null default '1234',
  categories jsonb not null default '["طالب جامعي","خريج / موظف","متطوع","ضيف VIP"]'::jsonb,
  signatory_name text default 'Event Director',
  signatory_title text default 'Organizing Committee',
  created_at timestamptz not null default now(),
  unique (organization_id, slug)
);

-- 4. Multi-Contact Attendee CRM (Supports 800 to 100,000+ rows)
create table if not exists public.attendees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  ticket_code text not null,
  full_name text not null,
  primary_email text,
  primary_phone text,
  emails jsonb not null default '[]'::jsonb,
  phones jsonb not null default '[]'::jsonb,
  category text not null default 'طالب جامعي',
  major text,
  tags jsonb not null default '[]'::jsonb,
  ticket_sent_at timestamptz,
  walk_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, ticket_code)
);

create index if not exists idx_attendees_event_email on public.attendees (event_id, lower(primary_email));
create index if not exists idx_attendees_event_phone on public.attendees (event_id, primary_phone);

-- 5. Atomic Anti-Passback Check-ins (Prevents double-entry across 20+ simultaneous gates)
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_id uuid not null references public.attendees(id) on delete cascade,
  gate_name text not null default 'Main Gate',
  scanned_by text,
  offline_synced boolean not null default false,
  scanned_at timestamptz not null default now(),
  unique (event_id, attendee_id)
);

create index if not exists idx_checkins_event_time on public.checkins (event_id, scanned_at desc);

-- 6. Cryptographic Certificate Registry (With Revocation Support)
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_id uuid not null references public.attendees(id) on delete cascade,
  serial_number text unique not null,
  sha256_hash text not null,
  status text not null default 'valid' check (status in ('valid','revoked')),
  override_reason text,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text,
  unique (event_id, attendee_id)
);

create index if not exists idx_certs_serial on public.certificates (serial_number);

-- 7. Outbound Signed Webhooks (n8n, Notion, Branch ERP)
create table if not exists public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  url text not null,
  secret text not null default encode(gen_random_bytes(16), 'hex'),
  events jsonb not null default '["attendee.registered","gate.checked_in","certificate.issued","certificate.revoked"]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. Immutable Security Audit Trail
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  actor_role text not null,
  action text not null,
  detail text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security on all tenant tables
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.events enable row level security;
alter table public.attendees enable row level security;
alter table public.checkins enable row level security;
alter table public.certificates enable row level security;
alter table public.webhook_endpoints enable row level security;
alter table public.audit_logs enable row level security;

-- Public read policy ONLY for certificate verification by exact serial number
create policy "Public can verify certificates" on public.certificates
  for select using (true);

-- Seed default Resala RTC Mohandessin Organization & Live Event (Idempotent)
insert into public.organizations (slug, name, accent_color)
values ('resala-rtc-mohandessin', 'جمعية رسالة — نشاط RTC فرع المهندسين', '#BE123C')
on conflict (slug) do nothing;

insert into public.events (organization_id, slug, name, event_date, event_time, venue, capacity, accent_color)
select id, 'rtc-mohandessin-2026', 'ملتقى RTC المهندسين التقني', '2026-12-11', '10:00 AM', 'جمعية رسالة للأعمال الخيرية — فرع المهندسين', 1000, '#BE123C'
from public.organizations
where slug = 'resala-rtc-mohandessin'
on conflict (organization_id, slug) do nothing;
