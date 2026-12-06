export type NahjCategory = 'sermon' | 'letter' | 'saying';

export type LanguageCode = 'ur' | 'en' | 'ar' | 'fa';

export type UrduFontChoice = 'jameel' | 'noto' | 'amiri';

export type ThemeMode = 'blue' | 'dark';

export type StudyStatus = 'unread' | 'reading' | 'completed';

export type AppView = 'library' | 'study' | 'favorites' | 'sync';

export interface NahjParagraph {
  ar: string;
  ur: string;
  en: string;
  fa: string;
}

export interface NahjEntry {
  id: string;
  category: NahjCategory;
  number: number;
  referenceCode: string;
  titleAr: string;
  titleUr: string;
  titleEn: string;
  titleFa: string;
  subtitleEn: string;
  subtitleUr: string;
  contextEn: string;
  contextUr: string;
  themes: string[];
  readMinutes: number;
  audioDurationLabel: string;
  featured?: boolean;
  paragraphs: NahjParagraph[];
}

export interface StudyNote {
  entryId: string;
  content: string;
  updatedAt: string;
}

export interface StudyVaultData {
  favorites: string[];
  progress: Record<string, StudyStatus>;
  notes: Record<string, StudyNote>;
  completedDates: Record<string, string>; // entryId -> YYYY-MM-DD
  dailyLog: Record<string, number>; // YYYY-MM-DD -> count
  flashcardMastered: string[];
  lastReadId: string | null;
  updatedAtIso: string;
}

export interface UserPreferences {
  displayName: string;
  preferredLang: LanguageCode;
  preferredFont: UrduFontChoice;
  themeMode: ThemeMode;
  dailyGoal: number;
  encryptionEnabled: boolean;
}

export interface EncryptedVaultPayload {
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  keyCheck: string;
  entryCount: number;
  version: number;
}
