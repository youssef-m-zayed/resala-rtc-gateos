# GateOS Enterprise Cloud — 7-Layer System Architecture & ADRs

## 7-Layer Architecture
1. **Edge & CDN Layer (Vercel)**: Global Next.js 15 App Router, middleware rate-limiting, `/api/health` keep-alive cron.
2. **Multi-Tenant Identity & RBAC (Supabase Auth + RLS)**: `super_admin`, `event_admin`, `gate_staff`, `cert_officer`.
3. **Transactional Core (PostgreSQL)**: Normalized schema with `UNIQUE(event_id, attendee_id)` atomic anti-passback and composite indexes.
4. **Realtime & Offline Sync Layer**: Supabase Realtime broadcast for live dashboards/projector walls + client `IndexedDB` queue (`src/lib/offline-queue.ts`).
5. **Cryptographic Trust Layer (`src/lib/crypto.ts`)**: `HMAC-SHA256` ticket signing + `SHA-256` certificate digest + revocation registry.
6. **Omnichannel Delivery Layer (`src/lib/email-router.ts`)**: Self-serve `/claim` portal + automatic failover across Resend, Brevo, and Google Apps Script.
7. **Enterprise Integration Layer (`src/lib/webhooks.ts`)**: Signed outbound webhooks (`X-GateOS-Signature`) + inbound Google Forms/n8n ingestion + immutable `audit_logs`.

## Key Architecture Decision Records (ADRs)
- **ADR-01 (Atomic Anti-Passback in Postgres vs Redis)**: Use PostgreSQL `UNIQUE(event_id, attendee_id)` to guarantee ACID durability and zero extra infrastructure cost on free tiers.
- **ADR-02 (Self-Serve Claim + Multi-Provider Email Router)**: Solves the 800+ attendee Day-1 dispatch problem without hitting Resend's 100/day free cap.
- **ADR-03 (Dual-Track Deployment)**: Keep root `index.html` PWA for emergency zero-server fallback while deploying the full Next.js 15 app to Vercel.
