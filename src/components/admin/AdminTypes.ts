export interface AdminOrganization {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  accent_color: string;
  custom_domain?: string | null;
  plan: string;
}

export interface AdminEvent {
  id: string;
  organization_id: string;
  slug: string;
  name: string;
  event_date: string;
  event_time: string;
  venue: string;
  capacity: number;
  accent_color: string;
  logo_url: string | null;
  kiosk_pin: string;
  categories: string[];
  signatory_name: string;
  signatory_title: string;
  status?: 'draft' | 'active' | 'archived';
  allow_public_registration?: boolean;
  email_routing_strategy?: 'round_robin' | 'least_used' | 'priority_failover';
  email_subject_template?: string | null;
  email_body_template?: string | null;
  whatsapp_template?: string | null;
  live_announcement?: string | null;
  projector_show_counts?: boolean;
  social_share_template?: string | null;
  networking_enabled?: boolean;
}

export interface AdminCertificate {
  attendee_id: string;
  serial_number: string;
  sha256_hash: string;
  status: 'valid' | 'revoked';
  override_reason: string | null;
  issued_at: string;
  revoked_at: string | null;
  revoke_reason: string | null;
}

export interface AdminAttendee {
  id: string;
  ticket_code: string;
  full_name: string;
  primary_email: string | null;
  primary_phone: string | null;
  emails: string[];
  phones: string[];
  category: string;
  major: string | null;
  tags: string[];
  ticket_sent_at: string | null;
  walk_in: boolean;
  notes?: string | null;
  source?: string;
  nps_score?: number | null;
  custom_data?: Record<string, unknown>;
  created_at: string;
  qrToken: string;
  checkedIn: boolean;
  gateName: string | null;
  scannedAt: string | null;
  certificate: AdminCertificate | null;
}

export interface AdminWebhook {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  created_at: string;
}

export interface AdminAuditLog {
  id: string;
  actor_role: string;
  action: string;
  detail: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminEmailSender {
  id: string;
  source: 'db' | 'env';
  label: string;
  provider: 'smtp_gmail' | 'smtp_custom' | 'resend' | 'brevo' | 'apps_script';
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  dailyLimit: number;
  sentToday: number;
  remainingToday: number;
  priority: number;
  active: boolean;
  consecutiveFailures: number;
  cooldownUntil: string | null;
  lastError: string | null;
  lastSuccessAt: string | null;
  credentialSummary?: string;
}

export interface AdminEmailCampaign {
  id: string;
  event_id: string;
  title: string;
  template_type: 'ticket' | 'certificate' | 'announcement';
  audience_filter: string;
  routing_strategy: string;
  total_targeted: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed';
  created_by: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AdminEmailLog {
  id: string;
  campaign_id: string | null;
  attendee_id: string | null;
  sender_id: string | null;
  recipient_email: string;
  subject: string;
  template_type: string;
  provider: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  error_detail: string | null;
  attempts: number;
  sent_at: string | null;
  created_at: string;
}

export interface AdminTeamMember {
  id: string;
  email: string;
  full_name: string | null;
  role: 'super_admin' | 'event_admin' | 'pr_coordinator' | 'logistics_lead' | 'gate_staff' | 'cert_officer' | 'media_team' | 'exhibitor';
  committee?: string | null;
  assigned_zone?: string | null;
  shift_start?: string | null;
  shift_end?: string | null;
  shift_checked_in_at?: string | null;
  sponsor_id?: string | null;
  created_at: string;
}

export interface AdminSponsorSummary {
  id: string;
  name: string;
  tier: string;
  logo_url?: string | null;
  website_url?: string | null;
}

export interface AdminSpeakerSummary {
  id: string;
  full_name: string;
  title?: string | null;
  organization_name?: string | null;
  assigned_pr_name?: string | null;
  status: string;
  slides_url?: string | null;
  self_service_token: string;
}

export interface AdminDomainEventSummary {
  id: string;
  event_type: string;
  status: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface AdminApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface AdminStats {
  totalRegistered: number;
  ticketsSent: number;
  checkedInCount: number;
  certificatesIssued: number;
  walkInCount: number;
  volunteerOptInCount: number;
  categoryBreakdown: Record<string, { registered: number; checkedIn: number }>;
  hourlyBreakdown: Record<string, number>;
  gateBreakdown?: Record<string, number>;
  sourceBreakdown?: Record<string, number>;
  emailStats?: {
    activeSenders: number;
    poolDailyCapacity: number;
    poolSentToday: number;
    poolRemainingToday: number;
    recentSent: number;
    recentFailed: number;
  };
  bi?: {
    gateVelocityPerMin: number;
    scansLast15Min: number;
    netRevenueCents: number;
    promoDiscountCents: number;
    revenueByTier: Array<{ name: string; soldCount: number; revenueCents: number; currency: string }>;
    promoUsage: Array<{ code: string; usedCount: number; maxUses: number }>;
    sponsorFootfall: Array<{ name: string; tier: string; leadsCount: number; avgRating: number | null }>;
    sessionOccupancy: Array<{ id: string; title: string; hall?: string | null; insideCount: number; totalEntered: number }>;
    timelineSeries?: Array<{ label: string; registered: number; checkedIn: number }>;
  };
}

export interface AdminOverviewData {
  organization: AdminOrganization | null;
  events: AdminEvent[];
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  webhooks: AdminWebhook[];
  auditLogs: AdminAuditLog[];
  emailSenders: AdminEmailSender[];
  campaigns: AdminEmailCampaign[];
  emailLogs: AdminEmailLog[];
  teamMembers: AdminTeamMember[];
  apiKeys: AdminApiKey[];
  sponsors?: AdminSponsorSummary[];
  speakers?: AdminSpeakerSummary[];
  domainEvents?: AdminDomainEventSummary[];
  opsTasks?: Array<{ id: string; title: string; committee: string; owner_member_id?: string | null; status: string; priority: string }>;
  opsIncidents?: Array<{ id: string; reporter_name: string; zone: string; severity: string; status: string; description: string; created_at: string }>;
  stats: AdminStats | null;
}
