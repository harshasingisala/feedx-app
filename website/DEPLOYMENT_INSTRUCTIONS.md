# FEEDX Public Website — Deployment Instructions

**Target Domain:** `https://www.feedxpolytechnic.com/` (with root `feedxpolytechnic.com` redirected to `https://www.feedxpolytechnic.com/`)

---

## 1. Directory Structure
The `website/` folder is a zero-build, static HTML5/CSS3/JS site using clean directory routes (all 9 legal routes plus overview and contact):
- `/` -> `index.html`
- `/privacy-policy` -> `privacy-policy/index.html`
- `/terms-and-conditions` -> `terms-and-conditions/index.html`
- `/account-deletion` -> `account-deletion/index.html`
- `/community-guidelines` -> `community-guidelines/index.html`
- `/child-safety` -> `child-safety/index.html`
- `/rewards-policy` -> `rewards-policy/index.html`
- `/security` -> `security/index.html`
- `/copyright` -> `copyright/index.html`
- `/grievance` -> `grievance/index.html`
- `/contact` -> `contact/index.html`

Security headers are configured for both Vercel (`website/vercel.json`) and Cloudflare Pages / Netlify (`website/_headers`).

---

## 2. Deploying to a Static Host (Vercel / Cloudflare Pages / Netlify)
1. **Select Root Directory:** Point your hosting project's publish/root directory to `website/`. No build step is required.
2. **Custom Domain & HTTPS:**
   - Bind `www.feedxpolytechnic.com` as the primary domain with automatic TLS/HTTPS enabled.
   - Configure a `301` redirect from apex `feedxpolytechnic.com` to `https://www.feedxpolytechnic.com/`.
3. **Clean URLs & Security Headers:**
   - Vercel automatically applies `website/vercel.json` (`cleanUrls: true`, strict CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control`).
   - Cloudflare Pages / Netlify automatically apply `website/_headers`.

---

## 3. Account Deletion Mechanism (Email-Only Web Portal + In-App Flow)
- `/account-deletion` uses an **email-only request mechanism** (`mailto:feedxhub@gmail.com`) without unauthenticated public form submissions or client-generated tracking tokens.
- Signed-in mobile app users can also submit requests in-app via **Profile -> Institutional Settings -> Account & Privacy -> Account & Data Deletion** (`submit_account_deletion_request`).

---

## 4. Pre-Publication Verification Checklist
- [ ] Replace `[PENDING DESIGNATION]` with the officially appointed Privacy/Grievance Officer and Child Safety Officer names once confirmed by the founder.
- [ ] Verify all 11 routes (9 legal routes + `/` + `/contact`) load over HTTPS without login or geo-blocking (`200 OK`) and return the configured security headers.
- [ ] Verify `https://www.feedxpolytechnic.com/privacy-policy`, `https://www.feedxpolytechnic.com/account-deletion`, and `https://www.feedxpolytechnic.com/child-safety` match the URLs entered in Google Play Console.
