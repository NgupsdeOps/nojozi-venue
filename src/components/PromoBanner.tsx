import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';

interface AnnouncementData {
  active: boolean;
  title: string;
  message: string;
  promoCode?: string;
  ctaLabel?: string;
  ctaLink?: string;
}

export function PromoBanner() {
  const [notice, setNotice] = useState<AnnouncementData | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/announcements')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.announcement) {
          setNotice(data.announcement);
        }
      })
      .catch(() => {
        // Silently ignore if endpoint isn't reachable yet
      });
    return () => {
      active = false;
    };
  }, []);

  if (!notice || !notice.active || !notice.message || dismissed) {
    return null;
  }

  return (
    <div className="border-b border-[#d9b26f] bg-[#1f1b16] px-4 py-2.5 text-xs text-[#faf6f0]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 leading-snug">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e0b463]" />
          {notice.title && (
            <span className="font-semibold uppercase tracking-wider text-[#e0b463]">
              {notice.title}:
            </span>
          )}
          <span>{notice.message}</span>
          {notice.promoCode && (
            <span className="rounded bg-[#342c23] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#f3cf88]">
              Code: {notice.promoCode}
            </span>
          )}
          <Link
            to={notice.ctaLink || '/quote'}
            className="ml-1 font-semibold underline decoration-[#e0b463] underline-offset-2 text-[#f3cf88] hover:text-white"
          >
            {notice.ctaLabel || 'Build Your Quote'} →
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="rounded p-1 text-[#c9beae] hover:bg-[#342c23] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}