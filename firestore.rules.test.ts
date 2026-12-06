/**
 * Payload-First Security Verification Suite for Nahj al-Balaghah Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads documented in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email write attempt',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', displayName: 'Reader', preferredLang: 'ur', preferredFont: 'jameel', themeMode: 'blue', dailyGoal: 3, encryptionEnabled: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow ghost field injection (isAdmin)',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', displayName: 'Reader', preferredLang: 'ur', preferredFont: 'jameel', themeMode: 'blue', dailyGoal: 3, encryptionEnabled: false, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing on create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', displayName: 'Spoofer', preferredLang: 'ur', preferredFont: 'jameel', themeMode: 'blue', dailyGoal: 3, encryptionEnabled: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client forged createdAt timestamp',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', displayName: 'Reader', preferredLang: 'ur', preferredFont: 'jameel', themeMode: 'blue', dailyGoal: 3, encryptionEnabled: false, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable ownerId mutation on update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userC' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable createdAt mutation on update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized ciphertext resource poisoning',
    operation: 'create',
    path: '/users/userA/vault/primary',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: 150000, salt: 'aaaaaaaaaaaaaaaa', iv: 'aaaaaaaaaaaa', ciphertext: 'A'.repeat(450000), keyCheck: 'aaaaaaaaaaaaaaaa', entryCount: 1, version: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Invalid document ID poisoning',
    operation: 'create',
    path: '/users/userA/vault/bad$id!invalid',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned vault creation without parent user doc',
    operation: 'create',
    path: '/users/userOrphan/vault/primary',
    auth: { uid: 'userOrphan', email_verified: true },
    payload: { ownerId: 'userOrphan', algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: 150000, salt: 'aaaaaaaaaaaaaaaa', iv: 'aaaaaaaaaaaa', ciphertext: 'aaaaaaaaaaaaaaaa', keyCheck: 'aaaaaaaaaaaaaaaa', entryCount: 0, version: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning on dailyGoal update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { dailyGoal: 99999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Collection list scraping attack',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
