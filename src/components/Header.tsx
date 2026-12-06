import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView } from '../types/nahj';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'library', label: 'Library' },
  { id: 'study', label: 'Study Mode' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'sync', label: 'Sync & Vault' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  user,
  onPrimaryAction,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const userFirstName = user?.displayName
    ? user.displayName.split(' ')[0].slice(0, 14)
    : 'Account';

  return (
    <header className="sticky top-0 z-40 border-b border-white/15 bg-[#0E3A7E]/95 dark:bg-[#071124]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('library')}
          className="font-editorial text-2xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#F5C451] transition-colors cursor-pointer"
        >
          Nahj al-Balaghah
        </button>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F5C451]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#F5C451]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-lg bg-[#F5C451] text-[#071124] text-xs font-semibold hover:bg-[#f7cf6d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? userFirstName : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/15 bg-[#0C336F] dark:bg-[#0A162E] px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-4 py-3 min-h-[44px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/15 text-[#F5C451]'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-3 border-t border-white/15">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onPrimaryAction();
              }}
              className="w-full py-3 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors cursor-pointer"
            >
              {user ? `Account (${userFirstName})` : 'Sign In to Sync'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
