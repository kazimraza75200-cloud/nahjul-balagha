import React, { useState } from 'react';
import { Check, Copy, Download, Mail, MessageCircle, Share2, X } from 'lucide-react';
import type { NahjEntry, UrduFontChoice } from '../types/nahj';

interface ShareModalProps {
  entry: NahjEntry;
  urduFont: UrduFontChoice;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ entry, urduFont, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [cardDownloaded, setCardDownloaded] = useState(false);

  const firstParagraph = entry.paragraphs[0];
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/#${entry.id}` : '';
  const shareText = `${entry.titleEn} (${entry.referenceCode})\n\n${firstParagraph.ur}\n\n"${firstParagraph.en}"\n\n— Nahj al-Balaghah (Imam Ali ibn Abi Talib AS)\n${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = shareText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Nahj al-Balaghah — ${entry.titleEn}`,
          text: shareText,
          url: shareUrl,
        });
      } catch {
        // User dismissed share sheet
      }
    }
  };

  const handleDownloadQuoteCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep Royal Lapis Blue background gradient
    const grad = ctx.createLinearGradient(0, 0, 1200, 675);
    grad.addColorStop(0, '#0E3A7E');
    grad.addColorStop(1, '#08204B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 675);

    // Delicate gold inner border frame
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 1116, 591);

    // Header reference
    ctx.fillStyle = '#F5C451';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`NAHJ AL-BALAGHAH  ·  ${entry.referenceCode.toUpperCase()}`, 84, 110);

    // English title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 38px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(entry.titleEn.slice(0, 62), 84, 168);

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(84, 198);
    ctx.lineTo(1116, 198);
    ctx.stroke();

    // Wrapped English excerpt
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.font = '400 28px Georgia, serif';
    const words = `"${firstParagraph.en}"`.split(' ');
    let line = '';
    let y = 262;
    const maxWidth = 1030;
    for (const word of words) {
      const testLine = line + word + ' ';
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line.trim(), 84, y);
        line = word + ' ';
        y += 42;
        if (y > 495) {
          line = '...';
          break;
        }
      } else {
        line = testLine;
      }
    }
    if (line && y <= 520) {
      ctx.fillText(line.trim(), 84, y);
    }

    // Footer attribution
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Imam Ali ibn Abi Talib (AS)  ·  Nahj al-Balaghah Digital Archive', 84, 592);

    const link = document.createElement('a');
    link.download = `nahj-${entry.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    setCardDownloaded(true);
    window.setTimeout(() => setCardDownloaded(false), 2500);
  };

  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedSubject = encodeURIComponent(`Nahj al-Balaghah: ${entry.titleEn}`);
  const urduClass = urduFont === 'jameel' ? 'font-urdu-jameel' : urduFont === 'noto' ? 'font-urdu-noto' : 'font-arabic';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-white/20 bg-[#144694] dark:bg-[#0C1A36] p-6 sm:p-8 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/15">
          <div>
            <p className="text-xs text-[#F5C451]">{entry.referenceCode}</p>
            <h3 id="share-modal-title" className="text-2xl font-editorial font-semibold mt-1">
              Share Discourse
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quote Preview */}
        <div className="my-5 p-4 rounded-lg border border-white/15 bg-[#0E3A7E] dark:bg-[#071124] space-y-3">
          <p dir="rtl" lang="ur" className={`${urduClass} text-base text-white/95 line-clamp-2`}>
            {firstParagraph.ur}
          </p>
          <p className="text-xs text-white/80 italic line-clamp-3">
            &ldquo;{firstParagraph.en}&rdquo;
          </p>
        </div>

        {/* Social Platform Links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <a
            href={`https://wa.me/?text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            WhatsApp
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            X / Twitter
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            Facebook
          </a>
          <a
            href={`mailto:?subject=${encodedSubject}&body=${encodedText}`}
            className="flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Mail className="w-4 h-4 shrink-0" />
            Email
          </a>
        </div>

        {/* Direct Utility Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/15">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#F5C451] text-[#071124] text-sm font-semibold hover:bg-[#f7cf6d] transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Citation Copied' : 'Copy Citation'}
          </button>

          <button
            type="button"
            onClick={handleDownloadQuoteCard}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            {cardDownloaded ? <Check className="w-4 h-4 text-[#F5C451]" /> : <Download className="w-4 h-4" />}
            {cardDownloaded ? 'Quote PNG Saved' : 'Download Quote Card'}
          </button>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-white/25 text-white text-sm font-medium hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Device Share
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
