# Digital ID & QR Verification Security Report

**Audit Scope:** `services/idService.ts`, `app/verify-qr.tsx`, `app/student/ticket.tsx`, `services/supabaseService.js` (`generateFeedxId`, `verifyStudentFeedxId`, `registerForEvent`, `verifyEventRegistrationQR`, `verifyQRToken`, `verifyQrAttendance`)

---

## 1. Executive Summary

FEEDX's Digital Student ID QR codes and Event Entry Ticket QR codes rely on **static, unsigned, deterministic identifiers** rather than cryptographically signed tokens. Although `app/verify-qr.tsx:169` displays `"Checking cryptographic signature with server"` to the operator, **no cryptographic signature verification exists** anywhere in the QR generation or verification pipeline.

---

## 2. Detailed Findings

### QR-01: Unsigned, Static Student ID QR Payload (`services/idService.ts:137-147`) — **High**
- **Observation:** `getQrVerificationPayload(feedxId, quizueId)` generates:
  ```json
  {
    "fid": "FX-26-IA-0004582",
    "qid": "QUIZUE-XXXXXXXX",
    "type": "FEEDX_STUDENT_VERIFICATION",
    "v": 1
  }
  ```
  Furthermore, `formatFeedXId` (`idService.ts:55-83`) and `resolveQuizueId` (`idService.ts:120-132`) derive these IDs deterministically using simple polynomial hashes (`hash * 31 % 10000000` and `hash * 33 % 100000000`).
- **Verification Behavior (`app/verify-qr.tsx:81`, `services/supabaseService.js:402-442`):** `verifyStudentFeedxId` extracts `parsed.fid` and runs a plain database `.or('feedx_id.eq...,roll_number.eq...')` lookup on `students`.
- **Impact:** Anyone who observes or guesses a student's `feedx_id` or `roll_number` can forge a valid QR code (or type the roll number directly into `verify-qr.tsx`) to impersonate that student at campus gates or events. Screenshot replay is permanently valid (no expiry/nonce).

### QR-02: Predictable Event Ticket QR Tokens (`app/student/ticket.tsx:75`, `services/supabaseService.js:1284, 1404-1506`) — **High**
- **Observation:**
  - In `registerForEvent` (`supabaseService.js:1284`), `qrToken` is constructed as `` `${feedxId}_${eventId.substring(0, 6)}` `` — a completely predictable concatenation of two public/semi-public identifiers.
  - In `ticket.tsx:75`, the displayed QR code prefers `registration?.feedx_id || registration?.event_qr || registration?.qr_token`.
  - In `verifyEventRegistrationQR` (`supabaseService.js:1413, 1421`), the scanner accepts **any** of `qr_token`, `event_qr`, `feedx_id`, `registration_number`, `id`, `roll_number`, or `pin_number`!
- **Impact:** An attacker can forge an event entry ticket or check in as another registered student using only their `roll_number` or `feedx_id`.
- **Note:** `verifyQRToken` (`supabaseService.js:1598-1607`) calls an RPC `verify_event_qr_token`, which is a better pattern, but `verifyQrAttendance` (`5302-5355`) and `verifyEventRegistrationQR` (`1404-1506`) perform direct client-side table lookups and updates.

### QR-03: Missing College Isolation & Client-Side Role Check in `verify-qr.tsx` — **Medium**
- **Observation:** `verify-qr.tsx:26-39` enforces `isAdminRole(user)` only in React UI. `verifyStudentFeedxId` has no `college_id` scoping, and `verifyEventRegistrationQR` (`1455`) omits `college_admin` and `campus_admin` from its `isCollegeAdmin` check.

---

## 3. Recommended Remediation
1. **Sign QR Payloads Server-Side:** Issue short-lived, HMAC-SHA256 or Ed25519 signed JWTs/tokens (containing `sub`, `fid`, `event_id` if applicable, `iat`, `exp`, `jti` nonce) from a Supabase Edge Function.
2. **Verify Signatures Server-Side:** Replace `verifyStudentFeedxId` and `verifyEventRegistrationQR` with a `SECURITY DEFINER` RPC or Edge Function that validates the cryptographic signature, expiry, `jti` replay status, and scanner's `college_id`.
3. **Remove Roll-Number Fallback on Event Check-in:** Require a valid signed ticket token for event entry rather than accepting raw `roll_number` / `feedx_id`.
