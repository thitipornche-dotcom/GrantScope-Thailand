# Security Specification: GrantScope Research Portal

## 1. Data Invariants
1. **Identity Isolation**: Every `researcherProfiles/{userId}`, `grantAlerts/{alertId}`, `grantApplications/{applicationId}`, and `proposalAnalyses/{analysisId}` document belongs strictly to `uid == request.auth.uid`.
2. **Email Verification Mandate**: All mutations (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Path Variable Hardening**: Every document ID (`userId`, `alertId`, `applicationId`, `analysisId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, length `<= 128`).
4. **Strict Payload Boundaries**: Every string field has explicit `size()` bounds, every array has a `.size() <= MAX` bound and element-type guard, and `keys().hasAll(...)` + `keys().hasOnly(...)` prevent shadow fields.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on write.
6. **Terminal State Locking**: Once a `grantApplications` document reaches `'approved'` or `'rejected'`, status and application content mutations are locked.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Profile**: `{ uid: auth.uid, displayName: "Dr. A", ..., isAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. **Identity Spoofing on Application Create**: `{ uid: "victim_uid", grantId: "nrct-01", ... }` -> Blocked by `data.uid == request.auth.uid`.
3. **Unverified Email Mutation**: Write with `request.auth.token.email_verified == false` -> Blocked by `isVerifiedUser()`.
4. **Cross-Tenant List Scraping**: `list` query on `grantApplications` without `where('uid', '==', auth.uid)` -> Blocked by `allow list: if isSignedIn() && resource.data.uid == request.auth.uid`.
5. **Cross-Tenant Single Document Read**: `get` on `/researcherProfiles/otherUser` -> Blocked by `userId == request.auth.uid`.
6. **ID Poisoning**: Creating `/grantAlerts/bad$id..slash` or >128 chars -> Blocked by `isValidId()`.
7. **Unbounded Array Exhaustion**: `interests` array with 50 items -> Blocked by `data.interests.size() <= 12`.
8. **Type Poisoning in Array**: `interests: [12345]` -> Blocked by `data.interests.size() == 0 || data.interests[0] is string`.
9. **Client Timestamp Forgery**: `createdAt: Timestamp(2020-01-01)` -> Blocked by `incoming().createdAt == request.time`.
10. **Immutable Field Tampering**: Updating `grantApplications` to change `uid`, `grantId`, or `createdAt` -> Blocked by immutability checks and `affectedKeys().hasOnly(...)`.
11. **Terminal State Bypass**: Updating a `grantApplications` document whose `existing().status == 'approved'` back to `'draft'` -> Blocked by terminal state lock.
12. **Denial-of-Wallet Large Payload**: `proposalAbstract` of 50,000 chars -> Blocked by `data.proposalAbstract.size() <= 4000`.
