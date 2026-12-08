import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface BookedSlot {
  date: string; // YYYY-MM-DD
  packageLabel?: string;
  status?: string;
}

interface AvailabilityCalendarProps {
  bookedSlots: BookedSlot[];
  selectedDate?: string;
  onSelectDate?: (isoDate: string) => void;
  showLabels?: boolean;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export const AvailabilityCalendar: React.FC<AvailabilityCalendarProps> = ({
  bookedSlots,
  selectedDate,
  onSelectDate,
  showLabels = false,
}) => {
  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const bookedMap = useMemo(() => {
    const map = new Map<string, BookedSlot>();
    for (const slot of bookedSlots) {
      if (slot.date) {
        map.set(slot.date.slice(0, 10), slot);
      }
    }
    return map;
  }, [bookedSlots]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-ZA', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOfMonth }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-xl border border-[#e7dfd3] bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between border-b border-[#efe8dd] pb-3">
        <div>
          <h3 className="font-serif text-xl text-[#1a1a1a]">{monthLabel}</h3>
          <p className="text-xs text-[#6b6054]">
            Tap an available future date to select it for your booking
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="rounded-lg border border-[#dcd2c3] p-2 text-[#1a1a1a] hover:bg-[#faf6f0]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="rounded-lg border border-[#dcd2c3] p-2 text-[#1a1a1a] hover:bg-[#faf6f0]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#4a4238]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs border border-[#d6e6d8] bg-[#eef8ef]" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs border border-[#f0c7c7] bg-[#fdecec]" />
          Booked / Unavailable
        </span>
        {selectedDate && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#9a6b26]" />
            Selected ({selectedDate})
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#6b6054]">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} className="h-12 rounded-lg bg-[#faf8f5]/50" />;
          }

          const iso = toIsoDate(viewYear, viewMonth, day);
          const booked = bookedMap.get(iso);
          const isPast = iso < todayIso;
          const isSelected = selectedDate === iso;
          const isDisabled = Boolean(booked) || isPast || !onSelectDate;

          let stateClasses =
            'border-[#d6e6d8] bg-[#eef8ef] text-[#1f512b] hover:border-[#9a6b26] cursor-pointer';
          if (booked) {
            stateClasses =
              'border-[#f0c7c7] bg-[#fdecec] text-[#991b1b] cursor-not-allowed line-through';
          } else if (isPast) {
            stateClasses =
              'border-[#ece6dd] bg-[#f5f2ed] text-[#a09689] cursor-not-allowed';
          }
          if (isSelected) {
            stateClasses =
              'border-[#9a6b26] bg-[#9a6b26] text-white font-semibold cursor-pointer';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={isDisabled}
              onClick={() => !isDisabled && onSelectDate?.(iso)}
              title={
                booked
                  ? `Booked: ${booked.packageLabel || 'Reserved'}`
                  : isPast
                    ? 'Past date'
                    : `Available on ${iso}`
              }
              className={`flex h-12 flex-col items-center justify-center rounded-lg border text-xs transition ${stateClasses}`}
            >
              <span>{day}</span>
              {showLabels && (
                <span className="text-[9px] leading-tight opacity-85">
                  {booked ? 'Booked' : isPast ? 'Past' : 'Open'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};