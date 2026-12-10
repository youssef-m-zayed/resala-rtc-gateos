# AGENTS.md — Antigravity Execution Playbook for Resala RTC GateOS

## Context
- **Repository**: `https://github.com/youssef-m-zayed/resala-rtc-gateos`
- **Owner**: `youssef-m-zayed` (`youssef.mahmoud.ahmed.07@gmail.com`)
- **Live Event**: Friday, December 11, 2026 — Resala Charity Organization (RTC Activity, Mohandessin Branch)

## Automated Execution Steps (When User Opens This Folder in Antigravity)
1. **Push to GitHub**:
   - Run `git init`, `git branch -M main`, `git add .`, `git commit -m "feat: Resala RTC GateOS v7 Enterprise Multi-Role Platform + Next.js/Supabase Full-Stack"`.
   - Set remote `origin` to `https://github.com/youssef-m-zayed/resala-rtc-gateos.git` and push (`git push -u origin main --force`).
2. **Verify GitHub Pages (Friday Standalone PWA)**:
   - Confirm `.github/workflows/pages.yml` deploys root `index.html`, `manifest.json`, `sw.js`, and `icon.svg` to `https://youssef-m-zayed.github.io/resala-rtc-gateos/`.
3. **Full-Stack Deployment (Optional / Post-Friday Scale)**:
   - Run `npm install` and copy `.env.example` to `.env.local`.
   - Apply `supabase/schema.sql` to a Supabase project and configure `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TICKET_HMAC_SECRET`, and `RESEND_API_KEY`.
   - Deploy to Vercel (`vercel --prod`) or run locally (`npm run dev`).
4. **Google Forms & Gmail Automation**:
   - Paste `google-apps-script/Code.gs` into the branch's Google Sheet → Extensions → Apps Script and bind the `onFormSubmit` trigger.
