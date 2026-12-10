# GateOS Enterprise Cloud — Engineering Constitution

## Non-Negotiable Principles
1. **Zero Double-Entry (Atomic Anti-Passback)**: Duplicate check-ins MUST be blocked at the PostgreSQL database layer via `UNIQUE(event_id, attendee_id)` returning `409 Conflict` in `<15ms`, never relying solely on client-side checks.
2. **Multi-Tenant Isolation (Global White-Label)**: Every table is scoped to `organization_id` with PostgreSQL Row-Level Security (RLS). No tenant can ever read or mutate another organization's events, attendees, or certificates.
3. **Offline-First Gate Resilience**: Gate scanners MUST write scans to an `IndexedDB` queue when venue Wi-Fi drops and sync automatically via `POST /api/checkin/sync` once connectivity returns.
4. **Zero-Cost 800+ Day-One Scale**: Ticket distribution MUST NOT fail on 100/day free email limits. Provide both a zero-cost **Self-Serve Ticket Claim Portal (`/claim`)** and a **Multi-Provider Email Router** (`Resend -> Brevo -> Apps Script`).
5. **Cryptographic Integrity**: Every QR ticket carries a constant-time verified `HMAC-SHA256` signature (`RTC1|<event_id>|<code>|<sig>`). Every certificate carries a `SHA-256` verification digest, public verification endpoint, and instant revocation (`Revoke`).
6. **Flexible Schema (No Hardcoded Tracks)**: Events define custom attendee categories and optional fields via JSONB — usable by charities, universities, tech conferences, or corporate summits worldwide.
