import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Wallet,
} from 'lucide-react';
import type { CoopDuesRecord, CoopSettings } from '../types/agronomy';
import {
  buildMemberDuesOverview,
  DEFAULT_COOP_DUE_DAY,
  DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
  MONTH_SHORT_NAMES_ID,
} from '../utils/coopDuesUtils';
import { formatIndonesianShortDate } from '../utils/announcementUtils';
import { formatIdr } from '../utils/farmMetrics';

interface MemberDuesCardProps {
  uid: string;
  records: CoopDuesRecord[];
  year: number;
  coopSettings: CoopSettings | null;
  loading?: boolean;
  onChangeYear: (year: number) => void;
}

export const MemberDuesCard: React.FC<MemberDuesCardProps> = ({
  uid,
  records,
  year,
  coopSettings,
  loading = false,
  onChangeYear,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);

  const overview = useMemo(
    () =>
      buildMemberDuesOverview({
        uid,
        records,
        year,
        defaultAmountIdr:
          coopSettings?.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
      }),
    [uid, records, year, coopSettings?.default_monthly_amount_idr]
  );

  const activeCell = useMemo(
    () => (selectedMonth ? overview.cells.find((c) => c.month === selectedMonth) ?? null : null),
    [overview.cells, selectedMonth]
  );

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, year])).sort(
    (a, b) => a - b
  );

  const dueDay = coopSettings?.due_day_of_month ?? DEFAULT_COOP_DUE_DAY;
  const defaultNominal =
    coopSettings?.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR;

  const overdueLabel =
    overview.overdueMonths.length > 0
      ? overview.overdueMonths
          .slice(0, 4)
          .map((m) => MONTH_SHORT_NAMES_ID[Math.min(11, Math.max(0, m - 1))])
          .join(', ') +
        (overview.overdueMonths.length > 4
          ? ` (+${overview.overdueMonths.length - 4} bln)`
          : '')
      : '';

  return (
    <section
      data-testid="member-dues-card"
      aria-label="Status Iuran Kas Bulanan Saya"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#1B4332] flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              Status Iuran Kas Bulanan Saya
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {coopSettings?.coop_name ? `${coopSettings.coop_name} · ` : ''}
              Nominal standar {formatIdr(defaultNominal)}/bln · Jatuh tempo tgl {dueDay}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <label htmlFor="member-dues-year" className="sr-only">
            Pilih tahun iuran
          </label>
          <select
            id="member-dues-year"
            value={year}
            onChange={(e) => {
              setSelectedMonth(null);
              onChangeYear(Number(e.target.value));
            }}
            className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-[#F8FAFC] text-xs font-bold text-[#0F172A] tabular-nums"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#1B4332] inline-flex items-center gap-1"
          >
            <span>{expanded ? 'Ringkas' : 'Lihat Bulan'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Summary line */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm tabular-nums ${
          overview.isArrears
            ? 'bg-[#FDF6E7] border-[#B58328]/45 text-[#7A5512]'
            : 'bg-emerald-50/75 border-[#2D6A4F]/30 text-[#1B4332]'
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 font-bold">
          {overview.isArrears ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#B58328]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#2D6A4F]" aria-hidden="true" />
          )}
          <span>
            {overview.isArrears
              ? `${overview.overdueMonths.length} bulan belum lunas (${overdueLabel}). Hubungi pengurus agar akses tetap aktif.`
              : `Tidak ada tunggakan hingga bulan berjalan (${year}).`}
          </span>
        </div>

        <div className="text-xs font-bold text-slate-700 sm:text-right shrink-0">
          Lunas {overview.paidMonthsCount}/12 bln ·{' '}
          <span className="text-[#1B4332]">{formatIdr(overview.totalPaidYearIdr)}</span>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 pt-1">
          {loading && records.length === 0 ? (
            <div className="text-xs text-slate-500 py-3 text-center">
              Memuat status iuran kas Anda...
            </div>
          ) : (
            <div
              role="list"
              aria-label={`Rincian iuran bulanan tahun ${year}`}
              className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2"
            >
              {overview.cells.map((cell) => {
                const isSelected = selectedMonth === cell.month;
                const cellClass =
                  cell.state === 'paid'
                    ? 'bg-emerald-50 border-[#2D6A4F]/45 text-[#1B4332]'
                    : cell.state === 'overdue'
                    ? 'bg-[#FDECEC] border-[#9B2226]/40 text-[#9B2226]'
                    : 'bg-slate-50 border-slate-200 text-slate-600';
                const statusLabel =
                  cell.state === 'paid'
                    ? 'Lunas'
                    : cell.state === 'overdue'
                    ? 'Tunggak'
                    : 'Belum';
                return (
                  <button
                    key={cell.month}
                    type="button"
                    role="listitem"
                    onClick={() =>
                      setSelectedMonth((prev) => (prev === cell.month ? null : cell.month))
                    }
                    aria-label={`${cell.monthFullLabel} ${year}: ${statusLabel}${
                      cell.state === 'paid' ? `, ${formatIdr(cell.amountIdr)}` : ''
                    }`}
                    className={`min-h-[54px] px-2 py-2 rounded-xl border text-left transition-all flex flex-col justify-between ${cellClass} ${
                      isSelected ? 'ring-2 ring-[#1B4332] ring-offset-1' : 'hover:brightness-95'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-xs font-extrabold">{cell.monthLabel}</span>
                      {cell.state === 'paid' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : cell.state === 'overdue' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                      )}
                    </div>
                    <span className="text-[11px] font-bold tabular-nums leading-tight">
                      {statusLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {activeCell && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 tabular-nums">
              <div>
                <strong className="text-[#0F172A]">
                  {activeCell.monthFullLabel} {year}
                </strong>
                <span className="mx-1.5 text-slate-300">·</span>
                <span
                  className={
                    activeCell.state === 'paid'
                      ? 'font-bold text-[#1B4332]'
                      : activeCell.state === 'overdue'
                      ? 'font-bold text-[#9B2226]'
                      : 'font-semibold text-slate-600'
                  }
                >
                  {activeCell.state === 'paid'
                    ? 'Lunas'
                    : activeCell.state === 'overdue'
                    ? 'Belum Bayar / Menunggak'
                    : 'Belum Jatuh Tempo'}
                </span>
                {activeCell.state === 'paid' && (
                  <>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <strong className="text-[#0F172A]">{formatIdr(activeCell.amountIdr)}</strong>
                    {activeCell.paidDate && (
                      <span>
                        {' '}
                        ({formatIndonesianShortDate(activeCell.paidDate) || activeCell.paidDate})
                      </span>
                    )}
                  </>
                )}
              </div>
              {activeCell.notes && (
                <div className="text-slate-600 italic truncate max-w-md">
                  Catatan: {activeCell.notes}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
