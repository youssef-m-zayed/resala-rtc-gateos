# GateOS Enterprise Cloud — TaskMaster Dependency Tree

| ID | Task | Complexity | Deps | Owner | Status | Verification Strategy |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| T-01 | Spec-Kit Constitution, PRD & 7-Layer Plan | 3 | — | Architect (Done) | [x] | Review `docs/speckit/*` |
| T-02 | Multi-Tenant Postgres Schema + RLS + Indexes | 6 | T-01 | Architect (Done) | [x] | Apply `supabase/schema.sql` with 0 SQL errors |
| T-03 | Cryptographic Engine (`HMAC-SHA256` + `SHA-256`) | 4 | T-01 | Architect (Done) | [x] | Unit test valid/forged tokens |
| T-04 | Multi-Provider Email Router + Offline IndexedDB Queue | 6 | T-03 | Architect (Done) | [x] | Test failover & offline replay |
| T-05 | Full REST API Surface (Checkin, Sync, Claim, Import, Certs, Verify, Health) | 7 | T-02, T-03, T-04 | Architect (Done) | [x] | HTTP 200/403/404/409 integration tests |
| T-06 | Next.js 15 App Router Cloud Pages (`/`, `/claim`, `/verify`, `/gate`) | 6 | T-05 | Architect (Done) | [x] | `npm run build` zero TypeScript errors |
| T-07 | Playwright E2E QA Test Suite | 5 | T-06 | Architect (Done) | [x] | `npx playwright test` passes |
| T-08 | Git Push to `youssef-m-zayed/resala-rtc-gateos` | 2 | T-07 | **Antigravity** | [ ] | Verify commit on GitHub `main` |
| T-09 | Provision Supabase Project & Apply `supabase/schema.sql` | 4 | T-08 | **Antigravity** | [ ] | Query `/api/health` returns `db: ok` |
| T-10 | Deploy to Vercel with Env Vars & Verify Live URLs | 4 | T-09 | **Antigravity** | [ ] | Live `/claim`, `/gate`, `/verify` pass Playwright |
