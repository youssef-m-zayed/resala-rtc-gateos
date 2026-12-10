# RTC GateOS Enterprise — CTO Architecture & 6-Role Council Verdict

## 1. Real Open-Source GitHub References Studied
- **Hi.Events (`HiEventsDev/Hi.Events`)**: RBAC Team Roles, isolated check-in links, REST API, event messaging, recurring multi-date events.
- **RSVP Event Management (`Praveen-Suthar-08/event-management-system---RSVP`)**: Next.js + Supabase + Owner/Staff/Guest role segregation, 4-6 digit Kiosk PIN, JSONB custom registration forms, live projection wall.
- **Twenty CRM (`twentyhq/twenty`)**: Multi-contact CRM architecture & extensible webhook workflows.
- **Pretix Check-in (`VzFaK/pretix-checkin-client`)**: Offline-first check-in sync and event-isolated security.

## 2. 6-Role Council Verdict (Why This Design Wins)
1. **CTO**: Real PostgreSQL + RLS (`supabase/schema.sql`) with database-level `UNIQUE(event_id, attendee_id)` anti-passback, constant-time `HMAC-SHA256`, and signed outbound Webhooks for n8n/Notion/Branch Systems.
2. **Product Manager**: Strict separation into **4 Portals** — Public Attendee Portal (zero-friction), Gate Staff Mode (PIN-isolated, cannot delete data), Event Admin Console (full CRM + Email/WhatsApp dispatch), and Branch Super-Admin & Integrations Hub.
3. **Principal UI/UX Designer**: **Hybrid Executive Contrast** — Deep Obsidian Navy (`#0B1220`) Command Sidebar + crisp Porcelain Workspace (`#F8FAFC`) with instant Dark Mode toggle. Zero AI neon gradients, zero clutter.
4. **Gate Volunteer**: Split-second scan (<150ms), USB barcode + camera support, instant Walk-in form right beside the scanner, works offline if hall Wi-Fi drops.
5. **First-Time Attendee**: Receives full visual Boarding Pass by Email & WhatsApp, adds to calendar (`.ics`), checks in in 2 seconds, downloads verified certificate with public verification link, and can opt in to volunteer in RTC Mohandessin.
6. **Branch Manager**: Full multi-event flexibility (create any future event with its own tracks, colors, and logos), connected to Google Sheets, Gmail, n8n, Notion, and Branch REST API.
