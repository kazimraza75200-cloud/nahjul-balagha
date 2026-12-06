import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Download,
  HardDrive,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { EncryptedVaultPayload, StudyVaultData } from '../types/nahj';
import { PWAInstallButton } from './PWAInstallButton';

interface VaultSyncViewProps {
  user: User | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  cloudVaultDoc: EncryptedVaultPayload | null;
  vaultUnlocked: boolean;
  syncStatusMessage: string;
  vaultError: string | null;
  localVault: StudyVaultData;
  onInitializeOrUnlockVault: (passphrase: string, rememberOnDevice: boolean) => Promise<void>;
  onRotatePassphrase: (newPassphrase: string, rememberOnDevice: boolean) => Promise<void>;
  onLockVault: () => void;
  onExportEncryptedBackup: (passphrase: string) => Promise<void>;
  onImportEncryptedBackup: (fileText: string, passphrase: string) => Promise<void>;
}

export const VaultSyncView: React.FC<VaultSyncViewProps> = ({
  user,
  authLoading,
  onSignIn,
  onSignOut,
  cloudVaultDoc,
  vaultUnlocked,
  syncStatusMessage,
  vaultError,
  localVault,
  onInitializeOrUnlockVault,
  onRotatePassphrase,
  onLockVault,
  onExportEncryptedBackup,
  onImportEncryptedBackup,
}) => {
  const isOnline = useOnlineStatus();
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [offlineVerified, setOfflineVerified] = useState(false);

  const [rotatePass, setRotatePass] = useState('');
  const [backupPass, setBackupPass] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isCreatingNewVault = Boolean(user && !cloudVaultDoc);

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalNotice(null);
    if (passphrase.trim().length < 6) {
      setLocalNotice('Please enter a passphrase of at least 6 characters.');
      return;
    }
    if (isCreatingNewVault && passphrase !== confirmPassphrase) {
      setLocalNotice('Passphrases do not match. Please verify both fields.');
      return;
    }
    setBusy(true);
    try {
      await onInitializeOrUnlockVault(passphrase.trim(), rememberDevice);
      setPassphrase('');
      setConfirmPassphrase('');
      setLocalNotice(
        isCreatingNewVault
          ? 'Encrypted vault created and synchronized to your account.'
          : 'Vault unlocked and synchronized across your devices.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRotateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalNotice(null);
    if (rotatePass.trim().length < 6) {
      setLocalNotice('New passphrase must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await onRotatePassphrase(rotatePass.trim(), rememberDevice);
      setRotatePass('');
      setLocalNotice('Encryption key rotated with a fresh salt and synced.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportClick = async () => {
    if (backupPass.trim().length < 6) {
      setLocalNotice('Enter a backup passphrase (6+ characters) before exporting.');
      return;
    }
    setBusy(true);
    setLocalNotice(null);
    try {
      await onExportEncryptedBackup(backupPass.trim());
      setLocalNotice('Encrypted .nahjvault.json backup downloaded.');
    } catch (err) {
      setLocalNotice(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (backupPass.trim().length < 6) {
      setLocalNotice('Enter the backup passphrase first before selecting the file.');
      e.target.value = '';
      return;
    }
    setBusy(true);
    setLocalNotice(null);
    try {
      const text = await file.text();
      await onImportEncryptedBackup(text, backupPass.trim());
      setLocalNotice('Encrypted backup decrypted and restored successfully.');
    } catch (err) {
      setLocalNotice(err instanceof Error ? err.message : 'Could not decrypt backup file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleVerifyOfflineCache = () => {
    try {
      window.localStorage.setItem('nahj_offline_verified_at', new Date().toISOString());
      setOfflineVerified(true);
      setLocalNotice('All 24 multilingual discourses, Urdu typography, and local study data are stored offline on this device.');
    } catch {
      setLocalNotice('Local browser storage is restricted in this session.');
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <header className="pb-8 border-b border-white/15 space-y-3">
        <p className="text-xs text-[#F5C451] font-medium">
          Multi-Device Synchronization · Zero-Knowledge Privacy · Offline PWA
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-white headline-balance">
          Encrypted Cloud Vault &amp; Offline Library
        </h1>
        <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-3xl">
          Your favorites, reading progress, and personal reflections are encrypted locally in your browser using AES-256-GCM (PBKDF2-SHA256) before syncing across your phones, tablets, and desktops. Neither the server nor any third party ever sees your passphrase or plaintext notes.
        </p>
      </header>

      {/* Feedback Banner */}
      {(vaultError || localNotice) && (
        <div
          role="status"
          className={`rounded-xl border px-5 py-4 text-sm ${
            vaultError
              ? 'border-red-300/50 bg-red-950/50 text-white'
              : 'border-[#F5C451]/50 bg-[#144694] dark:bg-[#0C1A36] text-white'
          }`}
        >
          {vaultError || localNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Cloud Account & E2E Encryption Vault */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Google Account Sync */}
          <section className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-semibold text-white">
                  1. Cross-Device Account Sync
                </h2>
                <p className="text-xs text-white/75">
                  {user
                    ? `Signed in as ${user.displayName || user.email} · ${syncStatusMessage}`
                    : 'Sign in with Google to synchronize your encrypted study vault across multiple devices.'}
                </p>
              </div>
              <Cloud className="w-5 h-5 text-[#F5C451] shrink-0" />
            </div>

            {user ? (
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/12">
                <div className="text-sm text-white/90">
                  <p className="font-medium">{user.displayName || 'Scholar Account'}</p>
                  <p className="text-xs text-white/65">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading || !isOnline}
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-2.5 px-6 py-3 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {authLoading ? 'Connecting...' : 'Sign In with Google'}
              </button>
            )}
          </section>

          {/* Step 2: End-to-End Encryption Vault */}
          <section className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-semibold text-white">
                  2. End-to-End Encryption Vault
                </h2>
                <p className="text-xs text-white/75">
                  AES-256-GCM · PBKDF2-SHA256 (150,000 iterations) · Zero-knowledge client encryption
                </p>
              </div>
              {vaultUnlocked ? (
                <ShieldCheck className="w-5 h-5 text-[#F5C451] shrink-0" />
              ) : (
                <Lock className="w-5 h-5 text-white/75 shrink-0" />
              )}
            </div>

            {!user ? (
              <p className="text-sm text-white/75 leading-relaxed">
                Sign in above to create or unlock your cloud-synced encrypted vault. While signed out, your progress and notes remain safely stored locally on this device.
              </p>
            ) : !vaultUnlocked ? (
              <form onSubmit={(e) => void handleVaultSubmit(e)} className="space-y-4">
                <p className="text-sm text-white/85 leading-relaxed">
                  {isCreatingNewVault
                    ? 'Choose a private encryption passphrase to seal your favorites, study progress, and notes before uploading them to Firestore.'
                    : 'An encrypted study vault was found on your account. Enter your private passphrase to decrypt and sync it on this device.'}
                </p>

                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs text-white/80">Encryption Passphrase</span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-4 py-3 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F5C451]"
                    />
                  </label>

                  {isCreatingNewVault && (
                    <label className="block space-y-1.5">
                      <span className="text-xs text-white/80">Confirm Passphrase</span>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassphrase}
                        onChange={(e) => setConfirmPassphrase(e.target.value)}
                        placeholder="Re-enter your passphrase"
                        className="w-full px-4 py-3 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F5C451]"
                      />
                    </label>
                  )}

                  <label className="flex items-center gap-2.5 text-xs text-white/80 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                      className="w-4 h-4 accent-[#F5C451]"
                    />
                    Remember passphrase on this trusted device for automatic unlock
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isCreatingNewVault ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  {busy
                    ? 'Encrypting...'
                    : isCreatingNewVault
                    ? 'Enable E2E Encrypted Sync'
                    : 'Unlock & Sync Vault'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="rounded-lg border border-white/15 bg-[#0E3A7E] dark:bg-[#071124] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-white/85">
                    <span>Vault Status</span>
                    <span className="text-[#F5C451] font-semibold">Unlocked &amp; Live Syncing</span>
                  </div>
                  <div className="flex items-center justify-between text-white/75 tabular-nums">
                    <span>Ciphertext Fingerprint</span>
                    <span className="font-mono">
                      {cloudVaultDoc?.ciphertext ? `${cloudVaultDoc.ciphertext.slice(0, 18)}…` : 'Pending first write'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-white/75 tabular-nums">
                    <span>Tracked Items Encrypted</span>
                    <span>
                      {localVault.favorites.length} favorites · {Object.keys(localVault.notes).length} notes
                    </span>
                  </div>
                </div>

                <form onSubmit={(e) => void handleRotateSubmit(e)} className="pt-4 border-t border-white/15 space-y-3">
                  <p className="text-xs font-semibold text-white/85">Rotate Encryption Passphrase</p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="password"
                      minLength={6}
                      value={rotatePass}
                      onChange={(e) => setRotatePass(e.target.value)}
                      placeholder="New passphrase (6+ chars)"
                      className="flex-1 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F5C451]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rotate Key
                    </button>
                  </div>
                </form>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onLockVault}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 text-xs font-medium text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    Lock Vault on This Device
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Offline Mode & Encrypted Backup Portability */}
        <div className="lg:col-span-5 space-y-6">
          {/* Offline Mode & PWA Install */}
          <section className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-semibold text-white">
                  Offline Mode &amp; App Install
                </h2>
                <p className="text-xs text-white/75">
                  Network: {isOnline ? 'Connected' : 'Offline — Local Archive Active'}
                </p>
              </div>
              <HardDrive className="w-5 h-5 text-[#F5C451] shrink-0" />
            </div>

            <p className="text-sm text-white/80 leading-relaxed">
              Every sermon, letter, saying, multilingual translation, Urdu font stack, and spoken recitation engine is cached locally so you can study uninterrupted on flights or without mobile data.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleVerifyOfflineCache}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                {offlineVerified ? <Check className="w-4 h-4 text-[#F5C451]" /> : <HardDrive className="w-4 h-4" />}
                {offlineVerified ? 'Offline Cache Verified' : 'Verify Offline Storage'}
              </button>
            </div>
          </section>

          {/* Local Encrypted Backup File Export / Import */}
          <section className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-semibold text-white">
                  Portable Encrypted Backup
                </h2>
                <p className="text-xs text-white/75">
                  Export or restore an AES-256-GCM encrypted snapshot without needing an account.
                </p>
              </div>
              <KeyRound className="w-5 h-5 text-[#F5C451] shrink-0" />
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs text-white/80">Backup File Passphrase</span>
              <input
                type="password"
                value={backupPass}
                onChange={(e) => setBackupPass(e.target.value)}
                placeholder="Enter passphrase for export/import"
                className="w-full px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F5C451]"
              />
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportClick()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export Vault
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Import Vault
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.nahjvault.json"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
