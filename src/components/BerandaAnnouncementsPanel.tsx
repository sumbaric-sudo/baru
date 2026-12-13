import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, MapPin, Megaphone } from 'lucide-react';
import type { BlockProfile, CoopAnnouncement, CoopSettings } from '../types/agronomy';
import {
  ANNOUNCEMENT_CATEGORY_LABELS,
  filterActiveAnnouncementsForMember,
  formatIndonesianShortDate,
} from '../utils/announcementUtils';
import { formatIdr } from '../utils/farmMetrics';

interface BerandaAnnouncementsPanelProps {
  block: BlockProfile;
  announcements: CoopAnnouncement[];
  coopSettings: CoopSettings | null;
}

export const BerandaAnnouncementsPanel: React.FC<BerandaAnnouncementsPanelProps> = ({
  block,
  announcements,
  coopSettings,
}) => {
  const [showAll, setShowAll] = useState(false);

  const visibleAnnouncements = useMemo(
    () => filterActiveAnnouncementsForMember(announcements, block),
    [announcements, block]
  );

  if (visibleAnnouncements.length === 0) {
    return null;
  }

  const displayed = showAll ? visibleAnnouncements : visibleAnnouncements.slice(0, 2);

  return (
    <section
      data-testid="beranda-announcements-panel"
      aria-label="Papan Pengumuman dan Jadwal Kelompok Tani"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#1B4332] flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              Papan Pengumuman &amp; Jadwal Kelompok Tani
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {coopSettings?.coop_name ? `${coopSettings.coop_name} · ` : ''}
              {coopSettings
                ? `Iuran kas ${formatIdr(coopSettings.default_monthly_amount_idr)}/bln (jatuh tempo tgl ${coopSettings.due_day_of_month})`
                : 'Informasi resmi pengurus koperasi & ketua kelompok'}
            </p>
          </div>
        </div>

        {visibleAnnouncements.length > 2 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#1B4332] inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
          >
            <span>
              {showAll
                ? 'Tampilkan Ringkas'
                : `Lihat Semua (${visibleAnnouncements.length})`}
            </span>
            {showAll ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-200/80 border-t border-slate-100">
        {displayed.map((item) => {
          const eventDateLabel = formatIndonesianShortDate(item.event_date);
          const createdLabel = formatIndonesianShortDate(item.created_at) || item.created_at;
          return (
            <article key={item.id} className="py-3 first:pt-3 last:pb-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                <span
                  className={
                    item.priority === 'penting'
                      ? 'text-[#9A3412] font-extrabold'
                      : 'text-[#1B4332] font-bold'
                  }
                >
                  {item.priority === 'penting' ? 'Penting' : 'Jadwal / Info'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{ANNOUNCEMENT_CATEGORY_LABELS[item.category]}</span>
                {item.target_group && item.target_group !== 'ALL' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Kelompok {item.target_group}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{createdLabel}</span>
              </div>

              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                {item.title}
              </h3>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {item.body}
              </p>

              {(eventDateLabel || item.location) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#1B4332] pt-0.5 tabular-nums">
                  {eventDateLabel && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{eventDateLabel}</span>
                    </span>
                  )}
                  {item.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.location}</span>
                    </span>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
