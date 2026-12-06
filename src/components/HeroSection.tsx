import React from 'react';
import { ArrowRight, BookOpen, Headphones } from 'lucide-react';
import type { NahjEntry, UrduFontChoice } from '../types/nahj';

interface HeroSectionProps {
  featuredEntry: NahjEntry;
  urduFont: UrduFontChoice;
  completedCount: number;
  totalCount: number;
  onOpenEntry: (entry: NahjEntry) => void;
  onStartStudy: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  featuredEntry,
  urduFont,
  completedCount,
  totalCount,
  onOpenEntry,
  onStartStudy,
}) => {
  const urduClass = urduFont === 'jameel' ? 'font-urdu-jameel' : urduFont === 'noto' ? 'font-urdu-noto' : 'font-arabic';

  return (
    <section className="border-b border-white/15">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs tracking-wider text-white/70">
                Compiled by Sayyid al-Radi · Arabic, Urdu, English &amp; Persian Archive
              </p>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1] tracking-tight text-white headline-balance">
                Peak of Eloquence, Preserved for Contemplative Study
              </h1>

              <p
                dir="rtl"
                lang="ur"
                className={`${urduClass} text-xl sm:text-2xl text-white/95 pt-1`}
              >
                نہج البلاغہ — خطبات، مکتوبات اور حکمتوں کا جامع، کثیراللسانی اور باآواز کتب خانہ
              </p>

              <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-2xl">
                Explore the timeless sermons, governance letters, and aphorisms of Imam Ali ibn Abi Talib (AS) with classical Arabic, literary Urdu in Jameel Noori Nastaleeq, English, and Persian translations, spoken recitation, offline reading, and end-to-end encrypted study progress.
              </p>
            </div>

            {/* Primary CTA Row */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onOpenEntry(featuredEntry)}
                className="inline-flex items-center gap-2.5 px-6 py-3 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                Read Featured Discourse
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onStartStudy}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-white text-sm font-medium hover:bg-white/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Headphones className="w-4 h-4 shrink-0" />
                Open Study Mode
              </button>
            </div>

            {/* Clean Unboxed Archival Metrics Strip */}
            <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-6">
              <div>
                <p className="text-2xl sm:text-3xl font-editorial font-semibold text-white tabular-nums">
                  {totalCount}
                </p>
                <p className="text-xs text-white/70 mt-0.5">Curated Discourses</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-editorial font-semibold text-white tabular-nums">
                  4
                </p>
                <p className="text-xs text-white/70 mt-0.5">Parallel Languages</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-editorial font-semibold text-[#F5C451] tabular-nums">
                  {completedCount}/{totalCount}
                </p>
                <p className="text-xs text-white/70 mt-0.5">Passages Studied</p>
              </div>
            </div>
          </div>

          {/* Right Manuscript Showcase Frame */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="relative flex-1 min-h-[300px] lg:min-h-full rounded-xl overflow-hidden border border-white/20 bg-[#144694] dark:bg-[#0C1A36]">
              <img
                src="/src/assets/images/hero_nahj_manuscript_1796025790105.jpg"
                alt="Illuminated lapis lazuli leather manuscript resting on a wooden lectern in a quiet library"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071B40]/95 via-[#071B40]/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 space-y-2">
                <p className="text-xs text-[#F5C451] font-medium">
                  Featured Manuscript · {featuredEntry.referenceCode}
                </p>
                <p
                  dir="rtl"
                  lang="ur"
                  className={`${urduClass} text-lg text-white line-clamp-2`}
                >
                  {featuredEntry.titleUr}
                </p>
                <p className="text-xs text-white/80 line-clamp-2">
                  {featuredEntry.titleEn}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
