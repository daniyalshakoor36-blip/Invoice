# Invoicely Pro Security Specification

## 1. Data Invariants
1. Every private document in `businesses`, `customers`, `invoices`, `expenses`, `sharedInvoices`, `businessInvoiceNumbers`, and `supportRequests` must carry an immutable `ownerId` matching `request.auth.uid` on creation.
2. Users cannot assign themselves `role: 'admin'` or upgrade their own `plan` (`pro` / `business`) on `users/{userId}`.
3. Admin access requires either existence in `/admins/{request.auth.uid}` or a **verified** email matching the project owner (`daniyalshakoor36@gmail.com`).
4. Subcollection writes under `/invoices/{invoiceId}/payments/{paymentId}` require fetching the parent invoice document (`get()`) and verifying `ownerId == request.auth.uid`.
5. Public share snapshots in `/sharedInvoices/{shareId}` allow single-document `get` only (with ID length >= 16), never `list`.
6. Duplicate invoice numbers per business are blocked by creating a unique `/businessInvoiceNumbers/{lockId}` document atomically with the invoice.
7. Every string field is bounded with `.size() <= max`, and every document ID path parameter matches `^[a-zA-Z0-9_\-]+$` and `.size() <= 128`.
8. Timestamps (`createdAt`, `updatedAt`) are verified against `request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Privilege Escalation (User Create)**: `{ uid: "attacker", role: "admin", plan: "business" }` -> DENIED.
2. **Self-Plan Upgrade (User Update)**: `{ plan: "pro" }` on `/users/{uid}` -> DENIED.
3. **Spoofed Owner (Invoice Create)**: `{ ownerId: "victimUid", businessId: "biz1", ... }` -> DENIED.
4. **Cross-User Read (Invoice Get)**: User B requests `/invoices/userA_inv` -> DENIED.
5. **Unbounded List Scrape (Invoices List)**: `collection('invoices')` without `where('ownerId', '==', uid)` -> DENIED.
6. **Public Share Enumeration**: `list` on `/sharedInvoices` -> DENIED.
7. **Ghost Shadow Field (Customer Create)**: `{ ownerId: "u1", name: "Acme", isAdmin: true }` -> DENIED.
8. **ID Poisoning**: Document ID of 500 characters or containing spaces -> DENIED.
9. **Payment Orphan Write**: Writing to `/invoices/otherUsersInvoice/payments/p1` -> DENIED.
10. **Unverified Admin Email Spoof**: Token with `email: "daniyalshakoor36@gmail.com"` and `email_verified: false` -> DENIED.
11. **Timestamp Forgery**: Creating invoice with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> DENIED.
12. **Client Activity Log Scraping**: Non-admin executes `list` on `/activityLogs` -> DENIED.
