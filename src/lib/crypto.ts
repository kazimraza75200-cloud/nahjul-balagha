import type { EncryptedVaultPayload, StudyVaultData } from '../types/nahj';

const PBKDF2_ITERATIONS = 150000;
const KEY_CHECK_PLAINTEXT = 'NAHJ_BALAGHAH_VAULT_VERIFIED_V1';
const LOCAL_VAULT_STORAGE_KEY = 'nahj_study_vault_local_v1';
const LOCAL_PASSPHRASE_KEY = 'nahj_e2e_device_passphrase_v1';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function createEmptyVaultData(): StudyVaultData {
  return {
    favorites: ['sermon-1', 'letter-53', 'saying-4'],
    progress: {
      'sermon-1': 'reading',
    },
    notes: {},
    completedDates: {},
    dailyLog: {},
    flashcardMastered: [],
    lastReadId: 'sermon-1',
    updatedAtIso: new Date().toISOString(),
  };
}

export async function encryptStudyVault(
  data: StudyVaultData,
  passphrase: string,
  existingSaltBase64?: string
): Promise<EncryptedVaultPayload> {
  const salt = existingSaltBase64
    ? base64ToBytes(existingSaltBase64)
    : window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const keyCheckIv = window.crypto.getRandomValues(new Uint8Array(12));

  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const encoder = new TextEncoder();

  const serialized = JSON.stringify(data);
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoder.encode(serialized)
  );

  const checkBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: keyCheckIv.buffer as ArrayBuffer },
    key,
    encoder.encode(KEY_CHECK_PLAINTEXT)
  );

  // Prefix keyCheckIv (12 bytes) + checkBuffer
  const checkCombined = new Uint8Array(keyCheckIv.length + checkBuffer.byteLength);
  checkCombined.set(keyCheckIv, 0);
  checkCombined.set(new Uint8Array(checkBuffer), keyCheckIv.length);

  const ciphertext = bytesToBase64(new Uint8Array(encryptedBuffer));
  if (ciphertext.length > 400000) {
    throw new Error('Study vault exceeds maximum cloud storage limit (400KB). Please trim long study notes.');
  }

  const trackedCount = Math.min(
    1000,
    new Set([
      ...data.favorites,
      ...Object.keys(data.progress),
      ...Object.keys(data.notes),
    ]).size
  );

  return {
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext,
    keyCheck: bytesToBase64(checkCombined),
    entryCount: trackedCount,
    version: 1,
  };
}

export async function decryptStudyVault(
  payload: Pick<EncryptedVaultPayload, 'salt' | 'iv' | 'ciphertext' | 'keyCheck' | 'iterations'>,
  passphrase: string
): Promise<StudyVaultData> {
  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const cipherBytes = base64ToBytes(payload.ciphertext);
  const key = await deriveAesKey(passphrase, salt, payload.iterations || PBKDF2_ITERATIONS);

  // Verify passphrase using keyCheck first
  try {
    const checkCombined = base64ToBytes(payload.keyCheck);
    const checkIv = checkCombined.subarray(0, 12);
    const checkCipher = checkCombined.subarray(12);
    const verifiedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: checkIv.buffer as ArrayBuffer },
      key,
      checkCipher.buffer as ArrayBuffer
    );
    const verifiedText = new TextDecoder().decode(verifiedBuf);
    if (verifiedText !== KEY_CHECK_PLAINTEXT) {
      throw new Error('Invalid encryption passphrase.');
    }
  } catch {
    throw new Error('Incorrect encryption passphrase. Decryption failed.');
  }

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    cipherBytes.buffer as ArrayBuffer
  );

  const decoded = new TextDecoder().decode(decryptedBuffer);
  const parsed = JSON.parse(decoded) as Partial<StudyVaultData>;

  return {
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
    notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    completedDates:
      parsed.completedDates && typeof parsed.completedDates === 'object' ? parsed.completedDates : {},
    dailyLog: parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : {},
    flashcardMastered: Array.isArray(parsed.flashcardMastered) ? parsed.flashcardMastered : [],
    lastReadId: typeof parsed.lastReadId === 'string' ? parsed.lastReadId : null,
    updatedAtIso:
      typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString(),
  };
}

export function loadLocalVault(): StudyVaultData {
  try {
    const raw = window.localStorage.getItem(LOCAL_VAULT_STORAGE_KEY);
    if (!raw) return createEmptyVaultData();
    const parsed = JSON.parse(raw) as Partial<StudyVaultData>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      completedDates:
        parsed.completedDates && typeof parsed.completedDates === 'object' ? parsed.completedDates : {},
      dailyLog: parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : {},
      flashcardMastered: Array.isArray(parsed.flashcardMastered) ? parsed.flashcardMastered : [],
      lastReadId: typeof parsed.lastReadId === 'string' ? parsed.lastReadId : null,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString(),
    };
  } catch {
    return createEmptyVaultData();
  }
}

export function saveLocalVault(data: StudyVaultData): void {
  try {
    window.localStorage.setItem(LOCAL_VAULT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadRememberedPassphrase(uid: string): string | null {
  try {
    return window.localStorage.getItem(`${LOCAL_PASSPHRASE_KEY}_${uid}`);
  } catch {
    return null;
  }
}

export function saveRememberedPassphrase(uid: string, passphrase: string): void {
  try {
    window.localStorage.setItem(`${LOCAL_PASSPHRASE_KEY}_${uid}`, passphrase);
  } catch {
    // Ignore
  }
}

export function clearRememberedPassphrase(uid: string): void {
  try {
    window.localStorage.removeItem(`${LOCAL_PASSPHRASE_KEY}_${uid}`);
  } catch {
    // Ignore
  }
}
