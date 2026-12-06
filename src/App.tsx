import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  Moon,
  Search,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, NAHJ_DATABASE } from './data/nahjDatabase';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReaderView } from './components/ReaderView';
import { ShareModal } from './components/ShareModal';
import { StudyModeView } from './components/StudyModeView';
import { VaultSyncView } from './components/VaultSyncView';
import {
  clearRememberedPassphrase,
  decryptStudyVault,
  encryptStudyVault,
  loadLocalVault,
  loadRememberedPassphrase,
  saveLocalVault,
  saveRememberedPassphrase,
} from './lib/crypto';
import {
  auth,
  ensureUserProfileDoc,
  saveEncryptedVaultDoc,
  setEncryptionEnabledDoc,
  signInWithGoogle,
  signOutUser,
  subscribeToEncryptedVault,
  updateUserPreferencesDoc,
} from './lib/firebase';
import type {
  AppView,
  EncryptedVaultPayload,
  LanguageCode,
  NahjCategory,
  NahjEntry,
  StudyStatus,
  StudyVaultData,
  ThemeMode,
  UrduFontChoice,
  UserPreferences,
} from './types/nahj';

const PREFS_STORAGE_KEY = 'nahj_user_preferences_v1';

function loadStoredPrefs(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        displayName: 'Reader',
        preferredLang: 'ur',
        preferredFont: 'jameel',
        themeMode: 'blue',
        dailyGoal: 3,
        encryptionEnabled: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      displayName: parsed.displayName || 'Reader',
      preferredLang:
        parsed.preferredLang && ['ur', 'en', 'ar', 'fa'].includes(parsed.preferredLang)
          ? parsed.preferredLang
          : 'ur',
      preferredFont:
        parsed.preferredFont && ['jameel', 'noto', 'amiri'].includes(parsed.preferredFont)
          ? parsed.preferredFont
          : 'jameel',
      themeMode: parsed.themeMode === 'dark' ? 'dark' : 'blue',
      dailyGoal:
        typeof parsed.dailyGoal === 'number' && parsed.dailyGoal >= 1 && parsed.dailyGoal <= 50
          ? parsed.dailyGoal
          : 3,
      encryptionEnabled: Boolean(parsed.encryptionEnabled),
    };
  } catch {
    return {
      displayName: 'Reader',
      preferredLang: 'ur',
      preferredFont: 'jameel',
      themeMode: 'blue',
      dailyGoal: 3,
      encryptionEnabled: false,
    };
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('library');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const candidate = window.location.hash.replace('#', '');
      if (NAHJ_DATABASE.some((e) => e.id === candidate)) {
        return candidate;
      }
    }
    return null;
  });

  const [prefs, setPrefs] = useState<UserPreferences>(loadStoredPrefs);
  const [vault, setVault] = useState<StudyVaultData>(loadLocalVault);

  // Library search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NahjCategory>('all');
  const [shareEntry, setShareEntry] = useState<NahjEntry | null>(null);

  // Firebase Auth & E2E Cloud Vault state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [cloudVaultDoc, setCloudVaultDoc] = useState<EncryptedVaultPayload | null>(null);
  const [activePassphrase, setActivePassphrase] = useState<string | null>(null);
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string>('Ready to sync');
  const [vaultError, setVaultError] = useState<string | null>(null);

  const cloudSaltRef = useRef<string | undefined>(undefined);
  const activePassphraseRef = useRef<string | null>(null);
  activePassphraseRef.current = activePassphrase;

  // Apply Dark Mode class cleanly to <html>
  useEffect(() => {
    const isDark = prefs.themeMode === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#071124' : '#0E3A7E');
    }
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  // Persist local vault for instant offline access
  useEffect(() => {
    saveLocalVault(vault);
  }, [vault]);

  // Helper to push encrypted vault update to Firestore if unlocked
  const pushEncryptedVault = useCallback(
    async (nextVault: StudyVaultData, uid: string, passphrase: string, rotateKey = false) => {
      try {
        setSyncStatusMessage('Encrypting & syncing...');
        const payload = await encryptStudyVault(
          nextVault,
          passphrase,
          rotateKey ? undefined : cloudSaltRef.current
        );
        cloudSaltRef.current = payload.salt;
        await saveEncryptedVaultDoc(uid, payload, rotateKey);
        setSyncStatusMessage(`Synced at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
        setVaultError(null);
      } catch (err) {
        setVaultError(err instanceof Error ? err.message : 'Cloud sync encountered an error.');
      }
    },
    []
  );

  // Firebase Auth listener + real-time Firestore subscription
  useEffect(() => {
    let unsubVault: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      setVaultError(null);

      if (unsubVault) {
        unsubVault();
        unsubVault = null;
      }

      if (!firebaseUser) {
        setCloudVaultDoc(null);
        setActivePassphrase(null);
        setVaultUnlocked(false);
        setSyncStatusMessage('Local offline storage only');
        return;
      }

      try {
        setSyncStatusMessage('Connecting to cloud vault...');
        const remotePrefs = await ensureUserProfileDoc(firebaseUser, loadStoredPrefs());
        setPrefs(remotePrefs);

        const remembered = loadRememberedPassphrase(firebaseUser.uid);

        unsubVault = subscribeToEncryptedVault(
          firebaseUser.uid,
          async (encryptedDoc) => {
            setCloudVaultDoc(encryptedDoc);
            if (!encryptedDoc) {
              cloudSaltRef.current = undefined;
              setSyncStatusMessage('Set encryption passphrase to enable sync');
              return;
            }

            cloudSaltRef.current = encryptedDoc.salt;
            const passToTry = activePassphraseRef.current || remembered;
            if (passToTry) {
              try {
                const decrypted = await decryptStudyVault(encryptedDoc, passToTry);
                setActivePassphrase(passToTry);
                setVaultUnlocked(true);
                setVault((localCurrent) => {
                  // Keep whichever timestamp is newer
                  if (decrypted.updatedAtIso >= localCurrent.updatedAtIso) {
                    return decrypted;
                  }
                  return localCurrent;
                });
                setSyncStatusMessage('Encrypted cloud vault synchronized');
                setVaultError(null);
              } catch {
                setVaultUnlocked(false);
                setSyncStatusMessage('Vault locked — passphrase required');
              }
            } else {
              setVaultUnlocked(false);
              setSyncStatusMessage('Vault locked — enter passphrase to unlock');
            }
          },
          (err) => {
            setVaultError(err.message);
          }
        );
      } catch (err) {
        setVaultError(err instanceof Error ? err.message : 'Unable to initialize cloud profile.');
      }
    });

    return () => {
      unsubAuth();
      if (unsubVault) unsubVault();
    };
  }, []);

  // Mutate preferences locally & sync to Firestore profile
  const updatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        if (user) {
          void updateUserPreferencesDoc(user.uid, {
            displayName: next.displayName,
            preferredLang: next.preferredLang,
            preferredFont: next.preferredFont,
            themeMode: next.themeMode,
            dailyGoal: next.dailyGoal,
          }).catch((err) => {
            setVaultError(err instanceof Error ? err.message : 'Failed to sync preferences.');
          });
        }
        return next;
      });
    },
    [user]
  );

  // Mutate study vault locally & auto-encrypt + sync if unlocked
  const mutateVault = useCallback(
    (updater: (prev: StudyVaultData) => StudyVaultData) => {
      setVault((prev) => {
        const next: StudyVaultData = {
          ...updater(prev),
          updatedAtIso: new Date().toISOString(),
        };
        if (user && vaultUnlocked && activePassphraseRef.current) {
          void pushEncryptedVault(next, user.uid, activePassphraseRef.current, false);
        }
        return next;
      });
    },
    [pushEncryptedVault, user, vaultUnlocked]
  );

  const handleToggleFavorite = useCallback(
    (entryId: string) => {
      mutateVault((prev) => {
        const exists = prev.favorites.includes(entryId);
        return {
          ...prev,
          favorites: exists
            ? prev.favorites.filter((id) => id !== entryId)
            : [...prev.favorites, entryId],
        };
      });
    },
    [mutateVault]
  );

  const handleChangeStudyStatus = useCallback(
    (entryId: string, status: StudyStatus) => {
      const todayKey = new Date().toISOString().slice(0, 10);
      mutateVault((prev) => {
        const wasCompleted = prev.progress[entryId] === 'completed';
        const nextDailyLog = { ...prev.dailyLog };
        const nextCompletedDates = { ...prev.completedDates };

        if (status === 'completed' && !wasCompleted) {
          nextDailyLog[todayKey] = (nextDailyLog[todayKey] || 0) + 1;
          nextCompletedDates[entryId] = todayKey;
        } else if (status !== 'completed' && wasCompleted) {
          const prevDate = nextCompletedDates[entryId];
          if (prevDate && nextDailyLog[prevDate]) {
            nextDailyLog[prevDate] = Math.max(0, nextDailyLog[prevDate] - 1);
          }
          delete nextCompletedDates[entryId];
        }

        return {
          ...prev,
          progress: { ...prev.progress, [entryId]: status },
          dailyLog: nextDailyLog,
          completedDates: nextCompletedDates,
        };
      });
    },
    [mutateVault]
  );

  const handleSaveNote = useCallback(
    (entryId: string, content: string) => {
      mutateVault((prev) => {
        const nextNotes = { ...prev.notes };
        if (content.length === 0) {
          delete nextNotes[entryId];
        } else {
          nextNotes[entryId] = {
            entryId,
            content: content.slice(0, 4000),
            updatedAt: new Date().toISOString(),
          };
        }
        return { ...prev, notes: nextNotes };
      });
    },
    [mutateVault]
  );

  const handleToggleFlashcardMastered = useCallback(
    (entryId: string) => {
      mutateVault((prev) => {
        const exists = prev.flashcardMastered.includes(entryId);
        return {
          ...prev,
          flashcardMastered: exists
            ? prev.flashcardMastered.filter((id) => id !== entryId)
            : [...prev.flashcardMastered, entryId],
        };
      });
    },
    [mutateVault]
  );

  const handleOpenEntry = useCallback(
    (entry: NahjEntry) => {
      setSelectedEntryId(entry.id);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${entry.id}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      mutateVault((prev) => ({
        ...prev,
        lastReadId: entry.id,
        progress: {
          ...prev.progress,
          [entry.id]: prev.progress[entry.id] || 'reading',
        },
      }));
    },
    [mutateVault]
  );

  const handleCloseReader = useCallback(() => {
    setSelectedEntryId(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleSignIn = async () => {
    setVaultError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    if (user) {
      clearRememberedPassphrase(user.uid);
    }
    await signOutUser();
  };

  const handleInitializeOrUnlockVault = async (passphrase: string, rememberOnDevice: boolean) => {
    if (!user) return;
    setVaultError(null);
    if (cloudVaultDoc) {
      try {
        const decrypted = await decryptStudyVault(cloudVaultDoc, passphrase);
        setActivePassphrase(passphrase);
        setVaultUnlocked(true);
        if (rememberOnDevice) {
          saveRememberedPassphrase(user.uid, passphrase);
        }
        // Merge favorites & notes cleanly so local offline work is never lost
        const merged: StudyVaultData = {
          favorites: Array.from(new Set([...decrypted.favorites, ...vault.favorites])),
          progress: { ...vault.progress, ...decrypted.progress },
          notes: { ...vault.notes, ...decrypted.notes },
          completedDates: { ...vault.completedDates, ...decrypted.completedDates },
          dailyLog: { ...vault.dailyLog, ...decrypted.dailyLog },
          flashcardMastered: Array.from(
            new Set([...decrypted.flashcardMastered, ...vault.flashcardMastered])
          ),
          lastReadId: decrypted.lastReadId || vault.lastReadId,
          updatedAtIso: new Date().toISOString(),
        };
        setVault(merged);
        await pushEncryptedVault(merged, user.uid, passphrase, false);
      } catch (err) {
        setVaultError(err instanceof Error ? err.message : 'Incorrect passphrase.');
        throw err;
      }
    } else {
      setActivePassphrase(passphrase);
      setVaultUnlocked(true);
      if (rememberOnDevice) {
        saveRememberedPassphrase(user.uid, passphrase);
      }
      await pushEncryptedVault(vault, user.uid, passphrase, true);
      await setEncryptionEnabledDoc(user.uid, true);
      setPrefs((prev) => ({ ...prev, encryptionEnabled: true }));
    }
  };

  const handleRotatePassphrase = async (newPassphrase: string, rememberOnDevice: boolean) => {
    if (!user) return;
    setActivePassphrase(newPassphrase);
    if (rememberOnDevice) {
      saveRememberedPassphrase(user.uid, newPassphrase);
    } else {
      clearRememberedPassphrase(user.uid);
    }
    await pushEncryptedVault(vault, user.uid, newPassphrase, true);
  };

  const handleLockVault = () => {
    if (user) {
      clearRememberedPassphrase(user.uid);
    }
    setActivePassphrase(null);
    setVaultUnlocked(false);
    setSyncStatusMessage('Vault locked on this device');
  };

  const handleExportEncryptedBackup = async (passphrase: string) => {
    const encrypted = await encryptStudyVault(vault, passphrase);
    const blob = new Blob([JSON.stringify(encrypted, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nahj-study-vault-${new Date().toISOString().slice(0, 10)}.nahjvault.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportEncryptedBackup = async (fileText: string, passphrase: string) => {
    const parsed = JSON.parse(fileText) as EncryptedVaultPayload;
    const decrypted = await decryptStudyVault(parsed, passphrase);
    mutateVault(() => decrypted);
  };

  // Filtered entries for Library and Favorites
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NAHJ_DATABASE.filter((entry) => {
      if (activeView === 'favorites' && !vault.favorites.includes(entry.id)) {
        return false;
      }
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.referenceCode,
        String(entry.number),
        entry.titleEn,
        entry.titleUr,
        entry.titleAr,
        entry.titleFa,
        entry.subtitleEn,
        entry.subtitleUr,
        entry.themes.join(' '),
        ...entry.paragraphs.flatMap((p) => [p.en, p.ur, p.ar, p.fa]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeView, categoryFilter, searchQuery, vault.favorites]);

  const selectedEntry = useMemo(
    () => NAHJ_DATABASE.find((e) => e.id === selectedEntryId) || null,
    [selectedEntryId]
  );

  const selectedIndex = selectedEntry
    ? NAHJ_DATABASE.findIndex((e) => e.id === selectedEntry.id)
    : -1;

  const featuredEntry = useMemo(
    () => NAHJ_DATABASE.find((e) => e.id === 'sermon-1') || NAHJ_DATABASE[0],
    []
  );

  const completedCount = useMemo(
    () => Object.values(vault.progress).filter((s) => s === 'completed').length,
    [vault.progress]
  );

  const urduFontClass =
    prefs.preferredFont === 'jameel'
      ? 'font-urdu-jameel'
      : prefs.preferredFont === 'noto'
      ? 'font-urdu-noto'
      : 'font-arabic';

  return (
    <div className="min-h-screen flex flex-col bg-[#0E3A7E] dark:bg-[#071124] text-white">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          handleCloseReader();
        }}
        user={user}
        onPrimaryAction={() => {
          setActiveView('sync');
          handleCloseReader();
        }}
      />

      <main className="flex-1">
        {selectedEntry ? (
          <ReaderView
            entry={selectedEntry}
            hasPrev={selectedIndex > 0}
            hasNext={selectedIndex < NAHJ_DATABASE.length - 1}
            onPrev={() => {
              if (selectedIndex > 0) handleOpenEntry(NAHJ_DATABASE[selectedIndex - 1]);
            }}
            onNext={() => {
              if (selectedIndex < NAHJ_DATABASE.length - 1) {
                handleOpenEntry(NAHJ_DATABASE[selectedIndex + 1]);
              }
            }}
            onBack={handleCloseReader}
            isFavorite={vault.favorites.includes(selectedEntry.id)}
            onToggleFavorite={handleToggleFavorite}
            studyStatus={vault.progress[selectedEntry.id] || 'unread'}
            onChangeStatus={handleChangeStudyStatus}
            noteContent={vault.notes[selectedEntry.id]?.content || ''}
            onSaveNote={handleSaveNote}
            urduFont={prefs.preferredFont}
            onChangeUrduFont={(preferredFont) => updatePrefs({ preferredFont })}
            themeMode={prefs.themeMode}
            onToggleTheme={() =>
              updatePrefs({ themeMode: prefs.themeMode === 'dark' ? 'blue' : 'dark' })
            }
            primaryLang={prefs.preferredLang}
            onShare={(item) => setShareEntry(item)}
            isEncryptedSyncActive={Boolean(user && vaultUnlocked)}
          />
        ) : activeView === 'study' ? (
          <StudyModeView
            entries={NAHJ_DATABASE}
            vault={vault}
            dailyGoal={prefs.dailyGoal}
            urduFont={prefs.preferredFont}
            onChangeDailyGoal={(dailyGoal) => updatePrefs({ dailyGoal })}
            onOpenEntry={handleOpenEntry}
            onToggleFlashcardMastered={handleToggleFlashcardMastered}
          />
        ) : activeView === 'sync' ? (
          <VaultSyncView
            user={user}
            authLoading={authLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            cloudVaultDoc={cloudVaultDoc}
            vaultUnlocked={vaultUnlocked}
            syncStatusMessage={syncStatusMessage}
            vaultError={vaultError}
            localVault={vault}
            onInitializeOrUnlockVault={handleInitializeOrUnlockVault}
            onRotatePassphrase={handleRotatePassphrase}
            onLockVault={handleLockVault}
            onExportEncryptedBackup={handleExportEncryptedBackup}
            onImportEncryptedBackup={handleImportEncryptedBackup}
          />
        ) : (
          <>
            {activeView === 'library' && (
              <HeroSection
                featuredEntry={featuredEntry}
                urduFont={prefs.preferredFont}
                completedCount={completedCount}
                totalCount={NAHJ_DATABASE.length}
                onOpenEntry={handleOpenEntry}
                onStartStudy={() => setActiveView('study')}
              />
            )}

            {/* Workspace Reading & Search Toolbar */}
            <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
              {activeView === 'favorites' && (
                <div className="pb-6 border-b border-white/15 space-y-2">
                  <p className="text-xs text-[#F5C451] font-medium">Saved Collection</p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-white">
                    Favorite Sermons, Letters &amp; Sayings ({vault.favorites.length})
                  </h1>
                  <p className="text-sm text-white/80">
                    Your bookmarked passages are available offline and synced end-to-end encrypted across devices.
                  </p>
                </div>
              )}

              {/* Search, Category Filter & Typography Controls */}
              <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
                  {/* Search Input */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search sermons, letters, sayings in Urdu, Arabic, English, or Persian..."
                      aria-label="Search Nahj al-Balaghah database"
                      className="w-full pl-10 pr-10 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#F5C451]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search query"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-white/70 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Workspace Preferences: Language, Urdu Font, Dark Mode Toggle */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Primary reading language"
                      value={prefs.preferredLang}
                      onChange={(e) => updatePrefs({ preferredLang: e.target.value as LanguageCode })}
                      className="px-3 py-2 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-xs font-medium text-white cursor-pointer"
                    >
                      <option value="ur">Primary: Urdu (اردو)</option>
                      <option value="ar">Primary: Arabic (العربية)</option>
                      <option value="en">Primary: English</option>
                      <option value="fa">Primary: Persian (فارسی)</option>
                    </select>

                    <select
                      aria-label="Urdu typography font"
                      value={prefs.preferredFont}
                      onChange={(e) => updatePrefs({ preferredFont: e.target.value as UrduFontChoice })}
                      className="px-3 py-2 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-xs font-medium text-white cursor-pointer"
                    >
                      <option value="jameel">Font: Jameel Noori Nastaleeq</option>
                      <option value="noto">Font: Noto Nastaliq Urdu</option>
                      <option value="amiri">Font: Amiri Naskh</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        updatePrefs({
                          themeMode: prefs.themeMode === 'dark' ? 'blue' : 'dark',
                        })
                      }
                      className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-xs font-medium text-white hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {prefs.themeMode === 'dark' ? (
                        <>
                          <Sun className="w-4 h-4 text-[#F5C451]" />
                          Classic Blue
                        </>
                      ) : (
                        <>
                          <Moon className="w-4 h-4 text-[#F5C451]" />
                          Dark Mode
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Category Segmented Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/12">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#0E3A7E] dark:bg-[#071124] border border-white/15">
                    {(['all', 'sermon', 'letter', 'saying'] as const).map((cat) => {
                      const active = categoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`px-3.5 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#F5C451] text-[#071124]'
                              : 'text-white/80 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {CATEGORY_LABELS[cat].en} · {CATEGORY_LABELS[cat].ur}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs text-white/75 tabular-nums">
                    Showing {filteredEntries.length} of {NAHJ_DATABASE.length} entries
                  </p>
                </div>
              </div>

              {/* Archive Catalog Grid */}
              {filteredEntries.length === 0 ? (
                <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-12 text-center space-y-4">
                  <h2 className="font-editorial text-2xl font-semibold text-white">
                    {activeView === 'favorites'
                      ? 'No saved favorites match this filter'
                      : 'No matching passages found'}
                  </h2>
                  <p className="text-sm text-white/75 max-w-md mx-auto">
                    {activeView === 'favorites'
                      ? 'Bookmark any sermon, letter, or saying in the library to build your personal study collection.'
                      : 'Try searching by topic (such as Justice, Knowledge, Patience, Tawhid) or clearing your category filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                      if (activeView === 'favorites') setActiveView('library');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors cursor-pointer"
                  >
                    Browse Full Archive
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredEntries.map((entry) => {
                    const isFav = vault.favorites.includes(entry.id);
                    const status = vault.progress[entry.id] || 'unread';
                    const previewPara = entry.paragraphs[0];

                    return (
                      <article
                        key={entry.id}
                        className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 hover:border-[#F5C451]/60 transition-colors"
                      >
                        <div className="space-y-4">
                          {/* Unboxed Metadata Line */}
                          <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="text-[#F5C451] font-semibold whitespace-nowrap">
                                {entry.referenceCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="whitespace-nowrap">{entry.audioDurationLabel}</span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleFavorite(entry.id)}
                                aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                                className={`p-2 min-w-[36px] min-h-[36px] rounded-lg transition-colors cursor-pointer ${
                                  isFav
                                    ? 'text-[#F5C451] bg-white/10'
                                    : 'text-white/65 hover:text-white hover:bg-white/10'
                                }`}
                              >
                                <Bookmark className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setShareEntry(entry)}
                                aria-label={`Share ${entry.titleEn}`}
                                className="p-2 min-w-[36px] min-h-[36px] rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Primary Title & Urdu Title */}
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEntry(entry)}
                              className="text-left block w-full group cursor-pointer"
                            >
                              <h3 className="font-editorial text-2xl font-semibold text-white group-hover:text-[#F5C451] transition-colors leading-snug">
                                {entry.titleEn}
                              </h3>
                            </button>

                            <p
                              dir="rtl"
                              lang="ur"
                              className={`${urduFontClass} text-lg text-white/95 line-clamp-2`}
                            >
                              {entry.titleUr}
                            </p>
                          </div>

                          {/* Primary Language Excerpt */}
                          <div className="pt-3 border-t border-white/12">
                            {prefs.preferredLang === 'ur' ? (
                              <p
                                dir="rtl"
                                lang="ur"
                                className={`${urduFontClass} text-base text-white/85 line-clamp-3`}
                              >
                                {previewPara.ur}
                              </p>
                            ) : prefs.preferredLang === 'ar' ? (
                              <p
                                dir="rtl"
                                lang="ar"
                                className="font-arabic text-lg text-white/90 line-clamp-3"
                              >
                                {previewPara.ar}
                              </p>
                            ) : prefs.preferredLang === 'fa' ? (
                              <p
                                dir="rtl"
                                lang="fa"
                                className="font-arabic text-base text-white/90 line-clamp-3"
                              >
                                {previewPara.fa}
                              </p>
                            ) : (
                              <p className="text-sm text-white/80 leading-relaxed line-clamp-3">
                                {previewPara.en}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Card Footer Action Row */}
                        <div className="mt-6 pt-4 border-t border-white/12 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 text-xs text-white/70">
                            {status === 'completed' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#F5C451]" />
                                <span>Studied</span>
                              </>
                            ) : status === 'reading' ? (
                              <>
                                <Clock className="w-3.5 h-3.5 text-[#F5C451]" />
                                <span>In progress</span>
                              </>
                            ) : (
                              <>
                                <Headphones className="w-3.5 h-3.5 text-white/65" />
                                <span>Audio ready</span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenEntry(entry)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-white/12 text-xs font-semibold text-white hover:bg-[#F5C451] hover:text-[#071124] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Read &amp; Listen
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-white/15 mt-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-editorial text-lg font-semibold text-white">
              Nahj al-Balaghah · نہج البلاغہ
            </p>
            <p className="text-xs text-white/70">
              Multilingual scholarly digital edition honoring classic Urdu &amp; Arabic traditions (including alhassanain.org reference catalog).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() =>
                updatePrefs({ themeMode: prefs.themeMode === 'dark' ? 'blue' : 'dark' })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-white/20 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              {prefs.themeMode === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#F5C451]" /> : <Moon className="w-3.5 h-3.5 text-[#F5C451]" />}
              {prefs.themeMode === 'dark' ? 'Switch to Classic Blue' : 'Switch to Dark Mode'}
            </button>
          </div>
        </div>
      </footer>

      {shareEntry && (
        <ShareModal
          entry={shareEntry}
          urduFont={prefs.preferredFont}
          onClose={() => setShareEntry(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
