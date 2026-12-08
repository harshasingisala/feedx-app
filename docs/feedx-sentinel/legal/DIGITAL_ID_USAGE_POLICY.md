# FEEDX Digital Student ID & Event QR Usage Policy

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Scope:** Digital Student ID (`services/idService.ts`, `screens/IDGeneratorScreen.js`), Event Entry Tickets (`app/student/ticket.tsx`), and QR Verification (`app/verify-qr.tsx`)  
**Status:** Draft — Pending Cryptographic QR Remediation (`DIGITAL_ID_QR_SECURITY_REPORT.md`)

---

## 1. Purpose & Scope of Digital IDs
FEEDX generates a **FEEDX Digital ID** (`fid`, e.g., `FX-26-IA-...`) and **Event Entry QR Tickets** to streamline campus identification and event check-in.

- **Supplementary Campus Utility:** `[MANAGEMENT CONFIRMATION REQUIRED]` Unless explicitly authorized in writing by the Participating Institution, the FEEDX Digital ID is a **campus convenience credential** and does **not** replace government-issued photo ID or official college-issued physical identity cards for statutory examinations or government verification.

---

## 2. Prohibited Misuse & Anti-Forgery Rules
Users and Administrators must NOT:
1. Share screenshots of Digital IDs or Event QR tickets to allow another person to enter a campus or event.
2. Forge, reverse-engineer, or replay QR payloads or manually enter another student's `roll_number` / `feedx_id` at check-in (`app/verify-qr.tsx`).
3. Share public verification links (`IDGeneratorScreen.js:263`) in a manner that exposes another student's personal information without consent.

---

## 3. Security & Verification Disclosure
*(Technical Gap Note from `DIGITAL_ID_QR_SECURITY_REPORT.md`:)*
- Currently, `verify-qr.tsx:169` displays *"Checking cryptographic signature with server"*, whereas `services/idService.ts` and `supabaseService.js` use static/deterministic IDs (`fid`, `qrToken`) without cryptographic signatures or expiry nonces.
- **Compliance Action:** Until server-side HMAC/Ed25519 signed short-lived QR tokens are deployed, the UI text in `verify-qr.tsx:169` must not claim cryptographic signature verification, and campus gate/event operators should visually cross-check the student's photo and Roll/PIN number.
