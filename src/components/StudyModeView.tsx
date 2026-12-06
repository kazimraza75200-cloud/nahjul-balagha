import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  RotateCw,
  Target,
} from 'lucide-react';
import type { NahjEntry, StudyVaultData, UrduFontChoice } from '../types/nahj';

interface StudyModeViewProps {
  entries: NahjEntry[];
  vault: StudyVaultData;
  dailyGoal: number;
  urduFont: UrduFontChoice;
  onChangeDailyGoal: (goal: number) => void;
  onOpenEntry: (entry: NahjEntry) => void;
  onToggleFlashcardMastered: (entryId: string) => void;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function calculateStreak(dailyLog: Record<string, number>): number {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if ((dailyLog[key] || 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Allow checking yesterday if nothing studied yet today
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export const StudyModeView: React.FC<StudyModeViewProps> = ({
  entries,
  vault,
  dailyGoal,
  urduFont,
  onChangeDailyGoal,
  onOpenEntry,
  onToggleFlashcardMastered,
}) => {
  const sayings = useMemo(() => entries.filter((e) => e.category === 'saying'), [entries]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const urduFontClass =
    urduFont === 'jameel'
      ? 'font-urdu-jameel'
      : urduFont === 'noto'
      ? 'font-urdu-noto'
      : 'font-arabic';

  const stats = useMemo(() => {
    const byCat = {
      sermon: { total: 0, completed: 0 },
      letter: { total: 0, completed: 0 },
      saying: { total: 0, completed: 0 },
    };
    let completedTotal = 0;
    let inProgressTotal = 0;

    for (const item of entries) {
      byCat[item.category].total += 1;
      const st = vault.progress[item.id];
      if (st === 'completed') {
        byCat[item.category].completed += 1;
        completedTotal += 1;
      } else if (st === 'reading') {
        inProgressTotal += 1;
      }
    }

    const todayCompleted = vault.dailyLog[getTodayKey()] || 0;
    const streak = calculateStreak(vault.dailyLog);

    return {
      byCat,
      completedTotal,
      inProgressTotal,
      todayCompleted,
      streak,
      percent: entries.length > 0 ? Math.round((completedTotal / entries.length) * 100) : 0,
    };
  }, [entries, vault]);

  const currentCard = sayings[cardIndex % sayings.length];
  const isMastered = currentCard ? vault.flashcardMastered.includes(currentCard.id) : false;

  const notesList = useMemo(() => {
    return Object.values(vault.notes)
      .filter((n) => n.content.trim().length > 0)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [vault.notes]);

  const nextRecommended = useMemo(() => {
    return (
      entries.find((e) => vault.progress[e.id] === 'reading') ||
      entries.find((e) => !vault.progress[e.id] || vault.progress[e.id] === 'unread') ||
      entries[0]
    );
  }, [entries, vault.progress]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Editorial Study Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-white/15 pb-10">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs text-[#F5C451] font-medium">
              Personalized Study Mode · Progress &amp; Contemplation
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-white headline-balance">
              Structured Reading &amp; Reflection Dashboard
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-2xl">
              Track your reading across sermons, letters, and sayings, practice aphorisms with multilingual flashcards, and keep private reflections synchronized across your devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {nextRecommended && (
              <button
                type="button"
                onClick={() => onOpenEntry(nextRecommended)}
                className="inline-flex items-center gap-2.5 px-5 py-3 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                Continue: {nextRecommended.referenceCode}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <label className="inline-flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-xs text-white">
              <Target className="w-4 h-4 text-[#F5C451]" />
              <span>Daily Goal:</span>
              <select
                value={dailyGoal}
                onChange={(e) => onChangeDailyGoal(Number(e.target.value))}
                className="bg-transparent font-semibold text-[#F5C451] focus:outline-none cursor-pointer"
              >
                {[1, 2, 3, 5, 7, 10, 15, 20].map((n) => (
                  <option key={n} value={n} className="bg-[#0E3A7E] text-white">
                    {n} / day
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative h-full min-h-[240px] rounded-xl overflow-hidden border border-white/20 bg-[#144694] dark:bg-[#0C1A36]">
            <img
              src="/src/assets/images/archive_lapis_arch_1796025790455.jpg"
              alt="Royal lapis blue glazed tile archway in a quiet scholarly courtyard"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071B40]/90 via-[#071B40]/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs text-white/75">Overall Completion</p>
                <p className="text-3xl font-editorial font-semibold text-white tabular-nums">
                  {stats.percent}%
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-white/75">Study Streak</p>
                <p className="inline-flex items-center gap-1.5 text-2xl font-editorial font-semibold text-[#F5C451] tabular-nums">
                  <Flame className="w-5 h-5" />
                  {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Progress Breakdown Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 space-y-3">
          <p className="text-xs text-white/70">Today’s Goal</p>
          <p className="text-3xl font-editorial font-semibold text-white tabular-nums">
            {stats.todayCompleted} / {dailyGoal}
          </p>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#F5C451] transition-all"
              style={{ width: `${Math.min(100, Math.round((stats.todayCompleted / dailyGoal) * 100))}%` }}
            />
          </div>
          <p className="text-xs text-white/65">Passages completed today</p>
        </div>

        {(
          [
            { key: 'sermon', title: 'Sermons (خطبات)' },
            { key: 'letter', title: 'Letters (مکتوبات)' },
            { key: 'saying', title: 'Sayings (حکمتیں)' },
          ] as const
        ).map(({ key, title }) => {
          const d = stats.byCat[key];
          const pct = d.total > 0 ? Math.round((d.completed / d.total) * 100) : 0;
          return (
            <div key={key} className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 space-y-3">
              <p className="text-xs text-white/70">{title}</p>
              <p className="text-3xl font-editorial font-semibold text-white tabular-nums">
                {d.completed} / {d.total}
              </p>
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-[#F5C451] transition-all" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs text-white/65 tabular-nums">{pct}% studied</p>
            </div>
          );
        })}
      </section>

      {/* Interactive Sayings (Hikam) Contemplation Flashcards */}
      {currentCard && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-[#F5C451]">Active Recall · Sayings (حکمتیں)</p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-white mt-1">
                Hikam Contemplation Deck
              </h2>
            </div>
            <p className="text-xs text-white/75 tabular-nums">
              Card {(cardIndex % sayings.length) + 1} of {sayings.length} · {vault.flashcardMastered.length} mastered
            </p>
          </div>

          <div className="rounded-xl border border-white/20 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-10 space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/15">
              <span className="text-xs text-[#F5C451] font-medium">{currentCard.referenceCode}</span>
              <span className="text-xs text-white/70">
                {flipped ? 'Translation & Context' : 'Arabic & Urdu Original'}
              </span>
            </div>

            {!flipped ? (
              <div className="py-4 space-y-6 text-right" dir="rtl">
                <p lang="ar" className="font-arabic text-2xl sm:text-3xl text-white leading-[2.1]">
                  {currentCard.paragraphs[0].ar}
                </p>
                <p lang="ur" className={`${urduFontClass} text-xl sm:text-2xl text-white/95`}>
                  {currentCard.paragraphs[0].ur}
                </p>
              </div>
            ) : (
              <div className="py-4 space-y-5">
                <p className="font-editorial text-2xl sm:text-3xl text-white leading-snug">
                  &ldquo;{currentCard.paragraphs[0].en}&rdquo;
                </p>
                <p dir="rtl" lang="fa" className="font-arabic text-lg text-white/85 text-right">
                  {currentCard.paragraphs[0].fa}
                </p>
                <p className="text-sm text-white/75 leading-relaxed pt-2 border-t border-white/12">
                  {currentCard.contextEn}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => (i - 1 + sayings.length) % sayings.length);
                  }}
                  aria-label="Previous saying card"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => (i + 1) % sayings.length);
                  }}
                  aria-label="Next saying card"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                  {flipped ? 'Show Arabic & Urdu' : 'Reveal Translation'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFlashcardMastered(currentCard.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    isMastered
                      ? 'bg-[#F5C451] text-[#071124]'
                      : 'border border-[#F5C451]/60 text-[#F5C451] hover:bg-[#F5C451]/15'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isMastered ? 'Mastered' : 'Mark Mastered'}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenEntry(currentCard)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white/85 hover:text-[#F5C451] transition-colors cursor-pointer"
                >
                  Open Full Entry
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Personal Encrypted Notes Archive */}
      <section className="space-y-5 pt-4 border-t border-white/15">
        <div>
          <p className="text-xs text-[#F5C451]">Personal Notebook</p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-white mt-1">
            Saved Reflections ({notesList.length})
          </h2>
        </div>

        {notesList.length === 0 ? (
          <div className="rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-8 text-center space-y-3">
            <p className="text-sm text-white/80">
              You have not written any personal study reflections yet. Open any sermon, letter, or saying to record encrypted notes.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {notesList.map((note) => {
              const target = entries.find((e) => e.id === note.entryId);
              if (!target) return null;
              return (
                <button
                  key={note.entryId}
                  type="button"
                  onClick={() => onOpenEntry(target)}
                  className="text-left rounded-xl border border-white/15 bg-[#144694] dark:bg-[#0C1A36] p-6 hover:border-[#F5C451]/60 transition-colors space-y-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-white/65">
                    <span className="text-[#F5C451] font-medium">{target.referenceCode}</span>
                    <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-white">
                    {target.titleEn}
                  </h3>
                  <p className="text-sm text-white/80 line-clamp-3 leading-relaxed">
                    {note.content}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
