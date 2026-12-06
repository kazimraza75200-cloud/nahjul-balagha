import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Save,
  Share2,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAudioReciter } from '../hooks/useAudioReciter';
import type {
  LanguageCode,
  NahjEntry,
  StudyStatus,
  ThemeMode,
  UrduFontChoice,
} from '../types/nahj';

interface ReaderViewProps {
  entry: NahjEntry;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onBack: () => void;
  isFavorite: boolean;
  onToggleFavorite: (entryId: string) => void;
  studyStatus: StudyStatus;
  onChangeStatus: (entryId: string, status: StudyStatus) => void;
  noteContent: string;
  onSaveNote: (entryId: string, content: string) => void;
  urduFont: UrduFontChoice;
  onChangeUrduFont: (font: UrduFontChoice) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  primaryLang: LanguageCode;
  onShare: (entry: NahjEntry) => void;
  isEncryptedSyncActive: boolean;
}

const LANG_OPTIONS: { code: LanguageCode; label: string; native: string }[] = [
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'en', label: 'English', native: 'English' },
  { code: 'fa', label: 'Persian', native: 'فارسی' },
];

export const ReaderView: React.FC<ReaderViewProps> = ({
  entry,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onBack,
  isFavorite,
  onToggleFavorite,
  studyStatus,
  onChangeStatus,
  noteContent,
  onSaveNote,
  urduFont,
  onChangeUrduFont,
  themeMode,
  onToggleTheme,
  primaryLang,
  onShare,
  isEncryptedSyncActive,
}) => {
  const [visibleLangs, setVisibleLangs] = useState<LanguageCode[]>(() => {
    const base: LanguageCode[] = ['ar', 'ur', 'en'];
    if (!base.includes(primaryLang)) base.push(primaryLang);
    return base;
  });
  const [fontSize, setFontSize] = useState<number>(21);
  const [draftNote, setDraftNote] = useState<string>(noteContent);
  const [noteSavedFlash, setNoteSavedFlash] = useState<boolean>(false);

  const reciter = useAudioReciter(entry, primaryLang);

  useEffect(() => {
    setDraftNote(noteContent);
  }, [entry.id, noteContent]);

  const toggleLanguage = (lang: LanguageCode) => {
    setVisibleLangs((prev) => {
      if (prev.includes(lang)) {
        if (prev.length === 1) return prev; // Keep at least one language active
        return prev.filter((l) => l !== lang);
      }
      return [...prev, lang];
    });
  };

  const handleSaveNoteClick = () => {
    onSaveNote(entry.id, draftNote.trim());
    setNoteSavedFlash(true);
    window.setTimeout(() => setNoteSavedFlash(false), 2000);
  };

  const urduFontClass =
    urduFont === 'jameel'
      ? 'font-urdu-jameel'
      : urduFont === 'noto'
      ? 'font-urdu-noto'
      : 'font-arabic';

  return (
    <article className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/15">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg border border-white/20 bg-white/10 text-sm font-medium text-white hover:bg-white/18 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Archive
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/18 transition-colors whitespace-nowrap cursor-pointer"
          >
            {themeMode === 'dark' ? <Sun className="w-4 h-4 text-[#F5C451]" /> : <Moon className="w-4 h-4" />}
            {themeMode === 'dark' ? 'Classic Blue' : 'Dark Mode'}
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(entry.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isFavorite
                ? 'border-[#F5C451] bg-[#F5C451] text-[#071124]'
                : 'border-white/20 bg-white/10 text-white hover:bg-white/18'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            {isFavorite ? 'Saved in Favorites' : 'Save Favorite'}
          </button>

          <button
            type="button"
            onClick={() => onShare(entry)}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/18 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
        </div>
      </div>

      {/* Editorial Discourse Header */}
      <header className="py-8 border-b border-white/15 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
          <span className="text-[#F5C451] font-semibold">{entry.referenceCode}</span>
          <span aria-hidden="true">·</span>
          <span>{entry.readMinutes} min study</span>
          <span aria-hidden="true">·</span>
          <span>Audio {entry.audioDurationLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{entry.themes.join(' / ')}</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-white headline-balance">
          {entry.titleEn}
        </h1>

        <h2
          dir="rtl"
          lang="ur"
          className={`${urduFontClass} text-2xl sm:text-3xl text-white/95`}
        >
          {entry.titleUr}
        </h2>

        <p dir="rtl" lang="ar" className="font-arabic text-xl text-white/80">
          {entry.titleAr}
        </p>

        <p className="text-sm text-white/80 leading-relaxed max-w-3xl pt-2">
          {entry.contextEn}
        </p>
      </header>

      {/* Audio Recitation Player */}
      <section
        aria-label="Audio recitation controls"
        className="my-8 rounded-xl border border-white/20 bg-[#144694] dark:bg-[#0C1A36] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={reciter.togglePlayPause}
              aria-label={reciter.state.isPlaying && !reciter.state.isPaused ? 'Pause audio recitation' : 'Play audio recitation'}
              className="w-12 h-12 rounded-lg bg-[#F5C451] text-[#071124] flex items-center justify-center hover:bg-[#f7cf6d] transition-colors shrink-0 cursor-pointer"
            >
              {reciter.state.isPlaying && !reciter.state.isPaused ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 ml-0.5" />
              )}
            </button>

            <div>
              <p className="text-sm font-semibold text-white">
                Audio Recitation · Passage {Math.min(reciter.state.currentSegment + 1, reciter.state.totalSegments)} of {reciter.state.totalSegments}
              </p>
              <p className="text-xs text-white/70 truncate max-w-[260px] sm:max-w-sm">
                {reciter.state.activeVoiceName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Audio Language Switcher */}
            <div className="flex items-center p-1 rounded-lg bg-[#0E3A7E] dark:bg-[#071124] border border-white/15">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => reciter.changeAudioLang(opt.code)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    reciter.state.audioLang === opt.code
                      ? 'bg-[#F5C451] text-[#071124]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Playback Speed */}
            <select
              aria-label="Audio playback speed"
              value={reciter.state.rate}
              onChange={(e) => reciter.changeRate(Number(e.target.value))}
              className="px-2.5 py-2 min-h-[40px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-xs font-medium text-white tabular-nums cursor-pointer"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>

            <button
              type="button"
              onClick={reciter.toggleMute}
              aria-label={reciter.state.isMuted ? 'Unmute audio' : 'Mute audio'}
              className="p-2.5 min-w-[40px] min-h-[40px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              {reciter.state.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={reciter.stop}
              aria-label="Restart recitation"
              className="p-2.5 min-w-[40px] min-h-[40px] rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#F5C451] transition-all duration-200"
              style={{ width: `${reciter.state.progressPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-white/65 tabular-nums">
            <span>{reciter.state.progressPercent}% recited</span>
            <span>Duration {entry.audioDurationLabel}</span>
          </div>
        </div>
      </section>

      {/* Reading & Typography Controls */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 py-4 border-y border-white/15">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/70 mr-1">Languages:</span>
          {LANG_OPTIONS.map((opt) => {
            const active = visibleLangs.includes(opt.code);
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => toggleLanguage(opt.code)}
                className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#0E3A7E] dark:bg-[#F5C451] dark:text-[#071124]'
                    : 'border border-white/20 text-white/80 hover:bg-white/10'
                }`}
              >
                {opt.label} ({opt.native})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-white/80">
            <span>Urdu Font:</span>
            <select
              value={urduFont}
              onChange={(e) => onChangeUrduFont(e.target.value as UrduFontChoice)}
              className="px-2.5 py-1.5 min-h-[38px] rounded-lg border border-white/20 bg-[#144694] dark:bg-[#0C1A36] text-xs text-white cursor-pointer"
            >
              <option value="jameel">Jameel Noori Nastaleeq</option>
              <option value="noto">Noto Nastaliq Urdu</option>
              <option value="amiri">Amiri Classical Naskh</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-white/80">
            <span>Size:</span>
            <input
              type="range"
              min={16}
              max={30}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              aria-label="Adjust reading text size"
              className="w-24 accent-[#F5C451] cursor-pointer"
            />
            <span className="tabular-nums w-8 text-right">{fontSize}px</span>
          </label>
        </div>
      </div>

      {/* Main Two-Column Asymmetric Reading Layout (70% Text / 30% Study Margin) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Reading Column */}
        <div className="lg:col-span-8 space-y-8">
          {entry.paragraphs.map((para, idx) => {
            const isSpeakingThis = reciter.state.isPlaying && reciter.state.currentSegment === idx;
            return (
              <div
                key={idx}
                className={`rounded-xl border p-6 sm:p-8 space-y-6 transition-colors ${
                  isSpeakingThis
                    ? 'border-[#F5C451] bg-[#1A52AA] dark:bg-[#122447]'
                    : 'border-white/15 bg-[#144694] dark:bg-[#0C1A36]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/12">
                  <span className="text-xs text-white/65 tabular-nums">
                    Passage {String(idx + 1).padStart(2, '0')} of {String(entry.paragraphs.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => reciter.playFromSegment(idx)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Listen to passage
                  </button>
                </div>

                {visibleLangs.includes('ar') && (
                  <div dir="rtl" lang="ar" className="space-y-1">
                    <p className="text-xs font-sans-ui text-white/60 text-left" dir="ltr">
                      Arabic Original
                    </p>
                    <p
                      className="font-arabic text-white text-right"
                      style={{ fontSize: `${Math.round(fontSize * 1.15)}px` }}
                    >
                      {para.ar}
                    </p>
                  </div>
                )}

                {visibleLangs.includes('ur') && (
                  <div dir="rtl" lang="ur" className="space-y-1 pt-2 border-t border-white/10">
                    <p className="text-xs font-sans-ui text-white/60 text-left" dir="ltr">
                      Urdu Translation ({urduFont === 'jameel' ? 'Jameel Noori Nastaleeq' : urduFont === 'noto' ? 'Noto Nastaliq' : 'Amiri'})
                    </p>
                    <p
                      className={`${urduFontClass} text-white text-right`}
                      style={{ fontSize: `${fontSize}px` }}
                    >
                      {para.ur}
                    </p>
                  </div>
                )}

                {visibleLangs.includes('en') && (
                  <div lang="en" className="space-y-1 pt-2 border-t border-white/10">
                    <p className="text-xs text-white/60">English Translation</p>
                    <p
                      className="text-white/95 leading-[1.8]"
                      style={{ fontSize: `${Math.max(15, fontSize - 3)}px` }}
                    >
                      {para.en}
                    </p>
                  </div>
                )}

                {visibleLangs.includes('fa') && (
                  <div dir="rtl" lang="fa" className="space-y-1 pt-2 border-t border-white/10">
                    <p className="text-xs font-sans-ui text-white/60 text-left" dir="ltr">
                      Persian Translation
                    </p>
                    <p
                      className="font-arabic text-white/95 text-right"
                      style={{ fontSize: `${fontSize}px` }}
                    >
                      {para.fa}
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {/* Previous / Next Navigation */}
          <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/15">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrev}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-sm font-medium text-white hover:bg-white/18 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous Discourse
            </button>

            <button
              type="button"
              disabled={!hasNext}
              onClick={onNext}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-sm font-medium text-white hover:bg-white/18 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Next Discourse
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Margin Study & Reflection Sidebar */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* Study Status Card */}
          <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-white">
              Study Progress
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              Track your personal study status for this discourse across devices.
            </p>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: 'unread', label: 'Unread', icon: Circle },
                  { id: 'reading', label: 'In Progress', icon: Clock },
                  { id: 'completed', label: 'Completed Study', icon: CheckCircle2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = studyStatus === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeStatus(entry.id, id)}
                    className={`flex items-center gap-3 px-4 py-2.5 min-h-[44px] rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#F5C451] bg-[#F5C451] text-[#071124]'
                        : 'border-white/15 bg-[#0E3A7E] dark:bg-[#071124] text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personal Encrypted Study Notes */}
          <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-editorial text-xl font-semibold text-white">
                Personal Reflections
              </h3>
              {isEncryptedSyncActive && (
                <span className="inline-flex items-center gap-1 text-xs text-[#F5C451]">
                  <Lock className="w-3.5 h-3.5" />
                  E2E Encrypted
                </span>
              )}
            </div>

            <textarea
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              rows={6}
              maxLength={4000}
              placeholder="Write your reflections, vocabulary notes, or study takeaways here..."
              className="w-full rounded-lg border border-white/20 bg-[#0E3A7E] dark:bg-[#071124] p-3.5 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#F5C451] leading-relaxed"
            />

            <button
              type="button"
              onClick={handleSaveNoteClick}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors cursor-pointer"
            >
              {noteSavedFlash ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {noteSavedFlash ? 'Note Saved' : 'Save Reflection'}
            </button>
          </div>

          {/* Urdu Historical Context Card */}
          <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 space-y-2">
            <h3 className="text-xs font-semibold text-[#F5C451]">
              Historical Context (تاریخی پس منظر)
            </h3>
            <p dir="rtl" lang="ur" className={`${urduFontClass} text-base text-white/90`}>
              {entry.contextUr}
            </p>
          </div>
        </aside>
      </div>
    </article>
  );
};
