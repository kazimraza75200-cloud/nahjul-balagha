# Nahj al-Balaghah Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: A user can only read, create, update, or delete `/users/{userId}` and `/users/{userId}/vault/{vaultId}` when `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Master Gate Relational Integrity**: Accessing or mutating `/users/{userId}/vault/{vaultId}` requires verifying the parent `/users/{userId}` document exists and belongs to `request.auth.uid`.
3. **Zero Listing Surface**: Collection-level `list` operations on `/users` and `/users/{userId}/vault` are strictly denied (`allow list: if false;`) to prevent enumeration.
4. **Immutable Identity & Creation Timestamps**: `ownerId` and `createdAt` can never be altered after document creation.
5. **Server Timestamp Enforcement**: `createdAt` on creation and `updatedAt` on creation/update MUST strictly equal `request.time`.
6. **Zero-Knowledge Boundary**: Study notes, favorites, and progress are stored exclusively as bounded AES-256-GCM ciphertext (`ciphertext.size() <= 400000`) inside `EncryptedVault`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-User Profile Read**: User B attempts `get` on `/users/userA`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}`.
3. **Shadow Ghost Field Injection**: User A creates `/users/userA` with extra key `isAdmin: true`.
4. **Identity Spoofing on Create**: User A creates `/users/userA` with `ownerId: "userB"`.
5. **Client Forged Timestamp**: User A creates `/users/userA` with client-supplied past timestamp for `createdAt`.
6. **Immutable Owner Tampering**: User A updates `/users/userA` trying to change `ownerId`.
7. **Immutable CreatedAt Tampering**: User A updates `/users/userA` trying to alter `createdAt`.
8. **Resource Poisoning / Oversized Ciphertext**: User A writes `/users/userA/vault/primary` with `ciphertext` > 400,000 bytes.
9. **ID Poisoning**: User A attempts to create `/users/userA/vault/bad$id!with/symbols`.
10. **Orphaned Vault Creation**: User A creates `/users/userA/vault/primary` before parent `/users/userA` exists.
11. **Value Poisoning on Update**: User A updates `dailyGoal` to `99999` or string `"ten"`.
12. **Collection Enumeration Attack**: Authenticated user attempts `list` on `/users` or `/users/userA/vault`.
