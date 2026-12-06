import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#F5C451] text-[#071124] font-semibold transition-colors hover:bg-[#f7cf6d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C451] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-2 text-xs min-h-[40px]' : 'px-5 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        Install Offline App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 text-white font-medium transition-colors hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C451] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-2 text-xs min-h-[40px]' : 'px-5 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        {isIOS ? 'Install on iOS' : 'Offline App Guide'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#144694] dark:bg-[#0C1A36] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h3 id="pwa-guide-title" className="text-xl font-editorial font-semibold">
                Install Nahj al-Balaghah for Offline Reading
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close installation guide"
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-3 text-sm text-white/85 leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <span className="inline-flex items-center gap-1 font-semibold text-[#F5C451]"><Share className="w-3.5 h-3.5" /> Share</span> button in Safari’s toolbar.
                </li>
                <li>Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.</li>
                <li>Tap <strong className="text-white">Add</strong> to open NahjHub anytime without internet.</li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-white/85 leading-relaxed list-decimal list-inside">
                <li>Open your browser menu or look for the install icon in the address bar.</li>
                <li>Select <strong className="text-white">Install NahjHub</strong> or <strong className="text-white">Add to Home Screen</strong>.</li>
                <li>All sermons, letters, sayings, Urdu fonts, and audio recitation remain available offline.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
