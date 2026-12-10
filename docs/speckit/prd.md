# GateOS Enterprise Cloud — Product Requirements Document (PRD v9)

## 1. Vision
A global, white-label, multi-tenant **Event Registration, Multi-Gate Check-in, Omnichannel Ticketing, and Cryptographic Certificate Verification Operating System** capable of running 800-attendee community events on `$0/mo` cloud tiers and scaling seamlessly to 100,000+ attendee international summits.

## 2. Core User Portals (RBAC)
- **Organization Super Admin**: Multi-org branding, custom domains, REST API keys, outbound webhooks (n8n/Notion/ERP), team RBAC, immutable audit trail.
- **Event Admin**: Event builder, 800+ smart deduplicating CSV/Google Forms importer, multi-email/multi-phone CRM, ticket dispatch studio, certificate eligibility & revocation registry.
- **Gate Staff (Isolated Kiosk)**: Multi-lane live QR scanner, instant audio/visual HMAC & anti-passback feedback, offline IndexedDB queue, Walk-in express desk, PIN lock.
- **Public Attendee & Verifier Portal**:
  - `/claim` — Self-serve instant QR ticket retrieval for 800+ pre-registered guests (zero email-cap bottleneck).
  - `/verify` — Public cryptographic certificate verification with physical gate-attendance proof & 1-click LinkedIn Add-to-Profile.

## 3. Scale & SLA Targets
- **Concurrent Gates**: 20+ simultaneous scanning phones via Supabase Realtime (up to 200 on Free Tier).
- **Check-in Latency**: `< 150ms` p95 online, `< 20ms` offline queue.
- **Zero-Cost Hosting**: Vercel Hobby (1M invocations/mo) + Supabase Free (500MB Postgres, unlimited API requests, 3-day `/api/health` keep-alive cron).
