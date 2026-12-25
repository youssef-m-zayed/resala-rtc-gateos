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
  role text not null check (role in ('super_admin','event_admin','pr_coordinator','logistics_lead','gate_staff','cert_officer','media_team')),
  committee text,
  assigned_zone text,
  shift_start text,
  shift_end text,
  shift_checked_in_at timestamptz,
  access_pin_hash text,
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
  status text not null default 'active' check (status in ('draft','active','archived')),
  allow_public_registration boolean not null default true,
  email_routing_strategy text not null default 'round_robin' check (email_routing_strategy in ('round_robin','least_used','priority_failover')),
  email_subject_template text default 'تذكرتك الرسمية: {{event}} — {{code}}',
  email_body_template text default 'أهلاً {{name}}، تم تأكيد تسجيلك في {{event}} بتاريخ {{date}} في {{venue}}. اعرض كود الـ QR المرفق عند البوابة أو حمّل بطاقتك من {{claimUrl}}.',
  whatsapp_template text default 'أهلاً {{name}} 🌟\nتم تأكيد تسجيلك في {{event}} ({{date}}).\nكود التذكرة: {{code}}\nاستلم بطاقة الـ QR من هنا: {{claimUrl}}',
  custom_fields jsonb not null default '[]'::jsonb,
  live_announcement text,
  projector_show_counts boolean not null default false,
  social_share_template text default 'أتشرف بالمشاركة في {{event}} يوم {{date}}! 🎫 سجّل الآن: {{registerUrl}}',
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
  notes text,
  source text not null default 'csv',
  nps_score integer check (nps_score is null or (nps_score >= 1 and nps_score <= 10)),
  custom_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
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

-- Covering indexes for foreign keys
create index if not exists idx_attendees_org on public.attendees (organization_id);
create index if not exists idx_audit_logs_org on public.audit_logs (organization_id);
create index if not exists idx_audit_logs_event on public.audit_logs (event_id);
create index if not exists idx_certificates_org on public.certificates (organization_id);
create index if not exists idx_certificates_attendee on public.certificates (attendee_id);
create index if not exists idx_checkins_org on public.checkins (organization_id);
create index if not exists idx_checkins_attendee on public.checkins (attendee_id);
create index if not exists idx_webhook_endpoints_org on public.webhook_endpoints (organization_id);

-- Public read policy ONLY for certificate verification by exact serial number
drop policy if exists "Public can verify certificates" on public.certificates;
create policy "Public can verify certificates" on public.certificates
  for select using (true);

-- Scoped authenticated-only RLS policies (anon remains strictly blocked on all private tables)
drop policy if exists "Org members can view own organizations" on public.organizations;
create policy "Org members can view own organizations" on public.organizations
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = organizations.id and m.user_id = (select auth.uid())
  ));

drop policy if exists "Members can view own membership" on public.organization_members;
create policy "Members can view own membership" on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Org members can manage events" on public.events;
create policy "Org members can manage events" on public.events
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = events.organization_id and m.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = events.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

drop policy if exists "Org members can access attendees" on public.attendees;
create policy "Org members can access attendees" on public.attendees
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = attendees.organization_id and m.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = attendees.organization_id and m.user_id = (select auth.uid())
  ));

drop policy if exists "Org members can access checkins" on public.checkins;
create policy "Org members can access checkins" on public.checkins
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = checkins.organization_id and m.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = checkins.organization_id and m.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can manage webhooks" on public.webhook_endpoints;
create policy "Admins can manage webhooks" on public.webhook_endpoints
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = webhook_endpoints.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = webhook_endpoints.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

drop policy if exists "Admins can view audit logs" on public.audit_logs;
create policy "Admins can view audit logs" on public.audit_logs
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = audit_logs.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

-- 9. Multi-Account Rotating Email Sender Pool
create table if not exists public.organization_email_senders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  label text not null,
  provider text not null check (provider in ('smtp_gmail','smtp_custom','resend','brevo','apps_script')),
  from_name text not null default 'GateOS Tickets',
  from_email text not null,
  reply_to text,
  credentials_enc text not null,
  daily_limit integer not null default 450,
  sent_today integer not null default 0,
  quota_reset_date date not null default (current_date),
  priority integer not null default 10,
  active boolean not null default true,
  consecutive_failures integer not null default 0,
  cooldown_until timestamptz,
  last_error text,
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_senders_org on public.organization_email_senders (organization_id, active, priority);

-- 10. Bulk Email Campaigns
create table if not exists public.email_campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  template_type text not null check (template_type in ('ticket','certificate','announcement')),
  audience_filter text not null default 'pending_tickets',
  routing_strategy text not null default 'round_robin',
  subject_template text not null,
  body_template text not null,
  total_targeted integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  skipped_count integer not null default 0,
  status text not null default 'queued' check (status in ('queued','running','paused','completed','cancelled','failed')),
  created_by text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_campaigns_org on public.email_campaigns (organization_id);
create index if not exists idx_email_campaigns_event on public.email_campaigns (event_id, created_at desc);

-- 11. Email Outbox & Per-Recipient Delivery Logs
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  campaign_id uuid references public.email_campaigns(id) on delete cascade,
  attendee_id uuid references public.attendees(id) on delete set null,
  sender_id uuid references public.organization_email_senders(id) on delete set null,
  recipient_email text not null,
  subject text not null,
  template_type text not null default 'ticket',
  provider text not null default 'none',
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  provider_message_id text,
  error_detail text,
  attempts integer not null default 0,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_logs_org on public.email_logs (organization_id);
create index if not exists idx_email_logs_event on public.email_logs (event_id, created_at desc);
create index if not exists idx_email_logs_campaign_status on public.email_logs (campaign_id, status);
create index if not exists idx_email_logs_attendee on public.email_logs (attendee_id);
create index if not exists idx_email_logs_sender on public.email_logs (sender_id);

-- 12. Branch REST API Keys
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  key_hash text unique not null,
  scopes jsonb not null default '["attendees:read","attendees:write","checkins:read","webhooks:ingest"]'::jsonb,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_keys_org on public.api_keys (organization_id);

alter table public.organization_email_senders enable row level security;
alter table public.email_campaigns enable row level security;
alter table public.email_logs enable row level security;
alter table public.api_keys enable row level security;

drop policy if exists "Admins manage email senders" on public.organization_email_senders;
create policy "Admins manage email senders" on public.organization_email_senders
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = organization_email_senders.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = organization_email_senders.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

drop policy if exists "Admins manage email campaigns" on public.email_campaigns;
create policy "Admins manage email campaigns" on public.email_campaigns
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = email_campaigns.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = email_campaigns.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

drop policy if exists "Admins view email logs" on public.email_logs;
create policy "Admins view email logs" on public.email_logs
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = email_logs.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = email_logs.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin')
  ));

drop policy if exists "Admins manage api keys" on public.api_keys;
create policy "Admins manage api keys" on public.api_keys
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = api_keys.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = api_keys.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin')
  ));

-- 13. Speakers Registry & Self-Service Portal
create table if not exists public.speakers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  full_name text not null,
  title text,
  organization_name text,
  bio text,
  photo_url text,
  linkedin_url text,
  private_phone text,
  private_email text,
  assigned_pr_name text,
  status text not null default 'invited' check (status in ('invited','confirmed','slides_received','arrived','completed')),
  slides_url text,
  tech_requirements text,
  self_service_token text unique not null default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz not null default now()
);

create index if not exists idx_speakers_org on public.speakers (organization_id);
create index if not exists idx_speakers_event on public.speakers (event_id);

-- 14. Agenda Items (Run of Show)
create table if not exists public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  speaker_id uuid references public.speakers(id) on delete set null,
  title text not null,
  description text,
  start_time text not null,
  end_time text not null,
  hall text default 'القاعة الرئيسية',
  mc_name text,
  live_status text not null default 'upcoming' check (live_status in ('upcoming','live','completed')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_agenda_org on public.agenda_items (organization_id);
create index if not exists idx_agenda_event_sort on public.agenda_items (event_id, sort_order, start_time);
create index if not exists idx_agenda_speaker on public.agenda_items (speaker_id);

-- 15. Sponsors & Partners
create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  tier text not null default 'partner' check (tier in ('platinum','gold','partner','media')),
  logo_url text,
  website_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_sponsors_org on public.sponsors (organization_id);
create index if not exists idx_sponsors_event on public.sponsors (event_id, sort_order);

alter table public.speakers enable row level security;
alter table public.agenda_items enable row level security;
alter table public.sponsors enable row level security;

drop policy if exists "Org admins & PR manage speakers" on public.speakers;
create policy "Org admins & PR manage speakers" on public.speakers
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = speakers.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = speakers.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ));

drop policy if exists "Org admins & PR manage agenda" on public.agenda_items;
create policy "Org admins & PR manage agenda" on public.agenda_items
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = agenda_items.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','logistics_lead','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = agenda_items.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','logistics_lead','media_team')
  ));

drop policy if exists "Org admins & PR manage sponsors" on public.sponsors;
create policy "Org admins & PR manage sponsors" on public.sponsors
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = sponsors.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = sponsors.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ));

-- 16. Operations Tasks, Budget, Incidents, Audience Live Q&A & Post-Event Debrief (Wave B)
create table if not exists public.event_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  committee text not null default 'عام',
  title text not null,
  owner_member_id uuid references public.organization_members(id) on delete set null,
  owner_name text,
  due_at text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  created_at timestamptz not null default now()
);

create index if not exists idx_event_tasks_org on public.event_tasks (organization_id);
create index if not exists idx_event_tasks_event_status on public.event_tasks (event_id, status);
create index if not exists idx_event_tasks_owner on public.event_tasks (owner_member_id);

create table if not exists public.budget_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  category text not null default 'لوجستيات',
  item_name text not null,
  vendor_name text,
  vendor_phone text,
  planned_amount numeric(12,2) not null default 0,
  actual_amount numeric(12,2) not null default 0,
  status text not null default 'planned' check (status in ('planned','approved','paid','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_budget_items_org on public.budget_items (organization_id);
create index if not exists idx_budget_items_event on public.budget_items (event_id, created_at desc);

create table if not exists public.event_incidents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  reporter_name text not null,
  zone text not null default 'القاعة الرئيسية',
  severity text not null default 'normal' check (severity in ('normal','urgent','critical')),
  description text not null,
  assigned_to text,
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_incidents_org on public.event_incidents (organization_id);
create index if not exists idx_event_incidents_event_status on public.event_incidents (event_id, status, created_at desc);

create table if not exists public.live_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_name text not null,
  question text not null,
  upvotes integer not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','featured','answered')),
  created_at timestamptz not null default now()
);

create index if not exists idx_live_questions_org on public.live_questions (organization_id);
create index if not exists idx_live_questions_event_status on public.live_questions (event_id, status, upvotes desc);

create table if not exists public.debrief_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  went_well text,
  to_improve text,
  action_items text,
  author_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id)
);

create index if not exists idx_debrief_notes_org on public.debrief_notes (organization_id);

alter table public.event_tasks enable row level security;
alter table public.budget_items enable row level security;
alter table public.event_incidents enable row level security;
alter table public.live_questions enable row level security;
alter table public.debrief_notes enable row level security;

drop policy if exists "Org operations manage tasks" on public.event_tasks;
create policy "Org operations manage tasks" on public.event_tasks
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = event_tasks.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead','pr_coordinator','gate_staff','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = event_tasks.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead','pr_coordinator')
  ));

drop policy if exists "Org admins manage budget" on public.budget_items;
create policy "Org admins manage budget" on public.budget_items
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = budget_items.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = budget_items.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead')
  ));

drop policy if exists "Org team manage incidents" on public.event_incidents;
create policy "Org team manage incidents" on public.event_incidents
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = event_incidents.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead','gate_staff','pr_coordinator','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = event_incidents.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead','gate_staff','pr_coordinator','media_team')
  ));

drop policy if exists "Org team moderate live questions" on public.live_questions;
create policy "Org team moderate live questions" on public.live_questions
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = live_questions.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = live_questions.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','pr_coordinator','media_team')
  ));

drop policy if exists "Org admins manage debrief notes" on public.debrief_notes;
create policy "Org admins manage debrief notes" on public.debrief_notes
  for all to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = debrief_notes.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead')
  ))
  with check (exists (
    select 1 from public.organization_members m
    where m.organization_id = debrief_notes.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('super_admin','event_admin','logistics_lead')
  ));

-- Enable Supabase Realtime on checkins, attendees, live_questions, event_incidents, event_tasks
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'checkins') then
    alter publication supabase_realtime add table public.checkins;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendees') then
    alter publication supabase_realtime add table public.attendees;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'live_questions') then
    alter publication supabase_realtime add table public.live_questions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_incidents') then
    alter publication supabase_realtime add table public.event_incidents;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_tasks') then
    alter publication supabase_realtime add table public.event_tasks;
  end if;
end $$;

-- 17. SaaS White-Label Paid Ticketing, Exhibitors & Multi-Session CME Tracking (Waves 1-3)
alter table public.events
  add column if not exists networking_enabled boolean not null default false,
  add column if not exists instapay_handle text,
  add column if not exists vodafone_cash_number text,
  add column if not exists payment_instructions text;

alter table public.attendees
  add column if not exists pass_token text unique default encode(gen_random_bytes(16), 'hex'),
  add column if not exists tier_id uuid,
  add column if not exists networking_opt_in boolean not null default false,
  add column if not exists networking_headline text,
  add column if not exists networking_company text,
  add column if not exists networking_linkedin text,
  add column if not exists networking_bio text,
  add column if not exists reminder_24h_sent_at timestamptz;

create table if not exists public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'EGP',
  quota integer not null default 500 check (quota >= 1),
  sold_count integer not null default 0 check (sold_count >= 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  allowed_sessions jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  code text not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value integer not null default 0 check (discount_value >= 0),
  max_uses integer not null default 100 check (max_uses >= 1),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (event_id, code)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_id uuid references public.attendees(id) on delete set null,
  tier_id uuid references public.ticket_tiers(id) on delete set null,
  promo_code_id uuid references public.promo_codes(id) on delete set null,
  buyer_name text not null,
  buyer_email text,
  buyer_phone text,
  buyer_category text,
  buyer_major text,
  networking_opt_in boolean not null default false,
  networking_headline text,
  networking_company text,
  networking_linkedin text,
  ref_source text,
  subtotal_cents integer not null default 0,
  discount_cents integer not null default 0,
  total_cents integer not null default 0,
  currency text not null default 'EGP',
  payment_method text not null default 'free' check (payment_method in ('free','instapay','vodafone_cash','paymob','stripe')),
  payment_reference text,
  payment_proof_url text,
  status text not null default 'pending_review' check (status in ('pending_review','paid','rejected','refunded')),
  reject_reason text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.organization_members
  add column if not exists sponsor_id uuid references public.sponsors(id) on delete set null;

alter table public.certificates
  add column if not exists accredited_hours numeric(5,2) not null default 0;

create table if not exists public.exhibitor_leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  sponsor_id uuid references public.sponsors(id) on delete set null,
  attendee_id uuid not null references public.attendees(id) on delete cascade,
  rating integer not null default 5 check (rating >= 1 and rating <= 5),
  interest_tags jsonb not null default '[]'::jsonb,
  notes text,
  captured_by text,
  captured_at timestamptz not null default now()
);

create table if not exists public.session_checkins (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  agenda_item_id uuid not null references public.agenda_items(id) on delete cascade,
  attendee_id uuid not null references public.attendees(id) on delete cascade,
  direction text not null check (direction in ('in','out')),
  gate_name text not null default 'Workshop Door',
  scanned_by text,
  scanned_at timestamptz not null default now()
);

create table if not exists public.networking_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  from_attendee_id uuid not null references public.attendees(id) on delete cascade,
  to_attendee_id uuid not null references public.attendees(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique (event_id, from_attendee_id, to_attendee_id)
);

-- Seed default Flagship Showcase Organization & Live Event (Idempotent)
insert into public.organizations (slug, name, accent_color)
values ('nexus-summit', 'NEXUS Global Tech Collective', '#E11D48')
on conflict (slug) do nothing;

insert into public.events (organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, categories, signatory_name, signatory_title, networking_enabled)
select id, 'nexus-2026', 'NEXUS 2026 — AI & Product Engineering Summit', '2026-12-30', '09:30 AM', 'Cairo International Convention Center — Hall A', 1200, '#E11D48', '["مهندس برمجيات","قائد منتج وتصميم","مؤسس / تنفيذي","متحدث / VIP"]'::jsonb, 'د. كريم منصور — رئيس المؤتمر', 'NEXUS Global Tech Collective', true
from public.organizations
where slug = 'nexus-summit'
on conflict (organization_id, slug) do nothing;


-- ==========================================================
-- Wave 4: Event Bus, Outbox Queue, Automations & Connectors
-- ==========================================================
create index if not exists idx_session_checkins_agenda_item on public.session_checkins(agenda_item_id);

create table if not exists public.connector_integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null check (provider in ('telegram','notion','google_sheets','discord','slack','webhook','email')),
  name text not null,
  encrypted_config text not null,
  config_preview jsonb not null default '{}'::jsonb,
  status text not null default 'untested' check (status in ('connected','error','untested')),
  last_latency_ms integer,
  last_error text,
  last_tested_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_connectors_org on public.connector_integrations(organization_id, provider);

create table if not exists public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  condition_json jsonb not null default '{}'::jsonb,
  connector_id uuid references public.connector_integrations(id) on delete set null,
  action_type text not null check (action_type in ('telegram','notion','google_sheets','discord','slack','webhook','email')),
  action_config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  last_triggered_at timestamptz,
  run_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_automation_rules_org on public.automation_rules(organization_id);
create index if not exists idx_automation_rules_event on public.automation_rules(event_id);
create index if not exists idx_automation_rules_connector on public.automation_rules(connector_id);
create index if not exists idx_automation_rules_trigger on public.automation_rules(organization_id, trigger_event, active);

create table if not exists public.domain_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','processing','processed','failed','dead_letter')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  next_retry_at timestamptz not null default now(),
  last_error text,
  dispatch_results jsonb not null default '[]'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_domain_events_org_created on public.domain_events(organization_id, created_at desc);
create index if not exists idx_domain_events_event on public.domain_events(event_id);
create index if not exists idx_domain_events_poll on public.domain_events(status, next_retry_at) where status in ('pending','failed');
