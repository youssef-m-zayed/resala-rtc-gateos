# GateOS Cloud — White-Label Event Operations, Ticketing & Credentials OS

**GateOS** is a commercial-grade, bilingual (`Arabic RTL / English LTR`) multi-tenant Event Operating System built with **Next.js 15 App Router, TypeScript, Tailwind CSS, Recharts, Framer Motion, Supabase PostgreSQL (RLS + Realtime), and Vercel**.

## Core Architecture

1. **White-Label Multi-Tenant Portals (`/`, `/[orgSlug]/[eventSlug]`, `/signup`)**:
   - Server-rendered event showcase with zero loading lag, interactive 3D digital wallet pass & live QR scanner playground, speakers, live stage agenda, and paid ticket tiers.
   - 60-second organization onboarding (`/signup`) with custom domain routing in `src/middleware.ts`.
2. **Ticketing Commerce & Smart Passes (`/register`, `/claim`, `/pass/[token]`)**:
   - Ticket tiers, percentage/fixed promo codes, payment proof uploads (`InstaPay` / `Vodafone Cash`) with Stripe & Paymob webhook endpoints.
   - Instant `840x460` high-DPI QR boarding passes signed with `HMAC-SHA256`, `.ics` calendar export, and opt-in attendee networking (`/network`).
3. **Offline-Resilient Gate & Workshop Telemetry (`/gate`, `/projector`, `/exhibitor`)**:
   - Atomic database anti-passback (`UNIQUE(event_id, attendee_id)`), IndexedDB offline scan queue with automatic sync (`/api/checkin/sync`), real-time stage welcome projector, and workshop IN/OUT CME/CPD hour tracking.
   - Mobile-first exhibitor booth lead capture (`/exhibitor`) with 1–5 star ratings and CSV/webhook export.
4. **Verifiable Credentials & Executive BI (`/verify`, `/admin`, `/admin/report`)**:
   - `1200x850` cryptographically hashed (`SHA-256`) certificates with one-click LinkedIn integration and instant revocation control.
   - Interactive Recharts dashboards (`AreaChart`, `BarChart`, `Gate Velocity Radial Gauge`), `Ctrl+K` Command Engine, AES-256-GCM multi-sender email routing pool, and printable executive post-event reports.
5. **Event Bus, Transactional Outbox & Connectors (`/api/workers/outbox`)**:
   - Durable `domain_events` queue, visual If-This-Then-That automation rules, Dead-Letter replay inspector, and encrypted connectors (`Telegram Bot`, `Notion Database`, `Google Sheets 2-Way`, `Discord`, `Slack`, `Signed Webhooks`).
