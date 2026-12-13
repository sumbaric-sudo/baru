# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: No read or write is permitted unless explicitly allowed by an authenticated, email-verified rule.
2. **PII Isolation & Quota Efficiency**: User email addresses are stored in `/users/{userId}` (optional `email`) and `/users/{userId}/private/info` (legacy fallback), both readable/writable strictly by `userId` (`isOwner`) or a verified admin (`isAdmin()` via `/admins/{uid}` or the minimal `isBootstrapOwner()` rule guard). Non-admin users cannot spoof another user's email on `/users/{userId}`.
3. **No Self-Assigned Admin Roles or Approval Bypass**: Users creating `/users/{userId}` must set `role == 'farmer'` and `approvalStatus == 'pending'` unless they already satisfy `isAdmin()`. They cannot escalate `role` or modify `approvalStatus` (`approved`/`rejected`), `approvedBy`, `approvedAt`, or `rejectionReason` on update. Legacy user accounts lacking `approvalStatus` are treated as unapproved until an Admin sets `approvalStatus == 'approved'`.
4. **Master Gate Ownership & Approval**: Every `/blocks/{blockId}` read/write requires `isApprovedUser()` (explicitly `approvalStatus == 'approved'` on `/users/{uid}`, or `isAdmin()`) and binds `ownerUid == request.auth.uid`. Every subcollection record (`harvests`, `fertilizations`, `cashbook`, `diagnostics`) under `/blocks/{blockId}` verifies parent block existence, ownership, and `isApprovedUser()` via `isBlockOwnerOrAdmin(blockId)`.
5. **Immutable Identity & Timestamps**: `ownerUid`, `block_id`, `id`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Size Guards**: Every document uses strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded string `.size()`, positive/bounded numbers, and regex `isValidId()` on path variables.
7. **Cooperative Dues Isolation**: `/coop_dues/{duesId}` records are writable only by verified `isAdmin()` (`updatedAt == request.time`), and readable only by `isAdmin()` or the matching approved member (`existing().uid == request.auth.uid`), preventing cross-member dues scraping.
8. **Cooperative Settings & Announcements Governance**: `/coop_settings/dues_config` and `/coop_announcements/{announcementId}` are strictly writable by `isAdmin()`. Approved farmers may read `/coop_settings/dues_config` and list active announcements (`existing().is_active == true`), while inactive/archived notices remain hidden to non-admins.
9. **Field Photo Subcollection Sync**: `/blocks/{blockId}/photos/{photoId}` stores immutable compressed base64 images strictly bounded to `<= 260,000` chars (`data:image/(jpeg|jpg|png|webp);base64,...`) and `size_bytes <= 200,000`, isolated under the parent block with `isApprovedUser()` and `isBlockOwnerOrAdmin(blockId)`.
10. **Unified Google Admin RBAC & Retired Shared-Password Collections**: Researcher/Owner access is governed exclusively by verified Google Admin identity (`isAdmin()` checking `/admins/{uid}` first with a narrow `isBootstrapOwner()` fallback strictly inside `firestore.rules`). Admins cannot delete their own `/admins/{uid}` record to prevent accidental self-lockout. Legacy `/system_auth*` shared-password collections are closed (`allow read, write: if false`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/blocks/blk-1`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` creating a block.
3. **Admin Email Spoofing**: Attacker sets `token.email == 'Febri.whae29@gmail.com'` with `email_verified: false`.
4. **Identity Spoofing on Create**: User A sets `ownerUid: 'user-B'` on `/blocks/blk-x`.
5. **Privilege Escalation & Self-Approval**: User A creates `/users/userA` with `role: 'researcher'` or `approvalStatus: 'approved'`, updates `approvalStatus` to `'approved'`, or writes `/admins/userA`.
6. **Shadow / Ghost Field Injection**: User A adds `isVerified: true` to `/blocks/blk-x`.
7. **Orphaned or Unapproved Subcollection Write**: Unapproved/legacy User A writes `/blocks/blk-a/harvests/h1` or `/blocks/nonexistent/harvests/h1` or `/blocks/userB-block/harvests/h1`.
8. **Cross-Tenant List Scraping**: User A runs `list` on `/blocks` without `where('ownerUid', '==', uid)` or queries `/users`.
9. **Path ID Poisoning**: User A writes `/blocks/${'a'.repeat(500)}`.
10. **Immutable Field Tampering**: User A updates `ownerUid` or `createdAt` on an existing block.
11. **Timestamp Forgery**: User A sets `createdAt` to a past client timestamp instead of `request.time`.
12. **Array / Type Poisoning**: User A submits `differential_checks_verified` with > 10 entries or non-string element `[123]`.
