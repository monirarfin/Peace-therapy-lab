# Peace Therapy Lab — Security Specification

## Data Invariants
1. All public website sections (`siteSections`) are readable by anyone, bounded in client queries (`limit(40)`), and modifiable only by verified admin accounts.
2. All clinic settings (`siteSettings/main`) are readable by single-document `get`, never blanket-listed, and modifiable only by verified admin accounts.
3. Appointment requests (`appointments`) may be created by public visitors with strict schema validation and forced `status: 'pending'`, `adminNotes: ''`, and server timestamps (`request.time`), preventing spoofed status or shadow fields.
4. Appointment PII (`phone`, `parentName`, `childName`, `notes`) is strictly isolated: `get`, `list`, `update`, and `delete` require `isAdmin()`.
5. Admin role records (`admins/{adminUid}`) can only be created, updated, or deleted by the verified bootstrap owner account (`mdmonirahamedarfin@gmail.com` with `email_verified == true`). A signed-in user may only `get` their own `admins/{uid}` document.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Shadow field on booking create**: `{ ..., isAdmin: true }` -> DENIED (`hasOnly`).
2. **Pre-confirmed booking status**: `{ ..., status: 'confirmed' }` -> DENIED (`status == 'pending'`).
3. **Spoofed timestamp on booking create**: `{ ..., createdAt: '2020-01-01' }` -> DENIED (`== request.time`).
4. **Invalid phone injection**: `{ ..., phone: '<script>alert(1)</script>' }` -> DENIED (regex guard).
5. **Oversized notes DoS**: `{ ..., notes: 'a'.repeat(5000) }` -> DENIED (`size() <= 1000`).
6. **Public read of appointments**: unauthenticated `get` / `list` on `/appointments` -> DENIED (`isAdmin()`).
7. **Non-admin signed-in read of appointments**: random verified Google user `list` on `/appointments` -> DENIED (`isAdmin()`).
8. **Email spoofing attack**: token email equals owner email with `email_verified: false` -> DENIED (`email_verified == true`).
9. **Self-assigned admin escalation**: signed-in non-owner writes `/admins/{ownUid}` -> DENIED (`isBootstrapAdmin()`).
10. **ID poisoning**: creating `/siteSections/{200-char-invalid-id}` -> DENIED (`isValidId`).
11. **Value poisoning on section update**: updating `order` to string `'first'` or `items` length to `50` -> DENIED (`isValidSiteSection`).
12. **Immutable createdAt tampering**: updating `siteSections` or `appointments` with modified `createdAt` -> DENIED (`incoming().createdAt == existing().createdAt`).
