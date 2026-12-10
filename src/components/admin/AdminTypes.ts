export interface AdminOrganization {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  accent_color: string;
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

export interface AdminStats {
  totalRegistered: number;
  ticketsSent: number;
  checkedInCount: number;
  certificatesIssued: number;
  walkInCount: number;
  volunteerOptInCount: number;
  categoryBreakdown: Record<string, { registered: number; checkedIn: number }>;
  hourlyBreakdown: Record<string, number>;
}

export interface AdminOverviewData {
  organization: AdminOrganization | null;
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  webhooks: AdminWebhook[];
  auditLogs: AdminAuditLog[];
  stats: AdminStats | null;
}
