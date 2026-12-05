import React from 'react';
import { BookOpen, ClipboardCheck, Microscope } from 'lucide-react';
import {
  SCIENTIFIC_AUDIT_SUMMARY,
  VALIDASI_AUDIT_FOOTER,
  VALIDASI_CHECKPOINTS,
  VALIDASI_REFERENCES,
  VALIDASI_WIDE_IMAGE,
} from '../../data/dokterSawitKnowledge';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';

export const ValidasiLapanganModule: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Card 1: Kapan diagnosis visual tidak cukup */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        <div className="flex items-center gap-2.5 text-[#0F172A]">
          <ClipboardCheck className="w-6 h-6 text-[#1B4332] shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-extrabold">
            Kapan Diagnosis Visual Tidak Cukup
          </h2>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] overflow-hidden">
          <DiagnosticImage
            src={VALIDASI_WIDE_IMAGE}
            alt="Infografik 5 validasi lapangan kelapa sawit"
            className="w-full max-h-[420px] object-contain bg-white"
          />
          <div className="px-4 py-3 border-t border-slate-200 text-xs sm:text-sm font-medium text-slate-700">
            Panduan visual ringkas: cek titik tumbuh, pangkal batang, pola daun, akar dan drainase, lalu catat dan monitor ulang.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {VALIDASI_CHECKPOINTS.map((cp, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-[#FDF6E7]/70 space-y-1.5"
            >
              <div className="text-xs font-extrabold text-[#B58328] tabular-nums">
                Cek Validasi 0{idx + 1}
              </div>
              <h3 className="text-sm font-extrabold text-[#0F172A] leading-snug">
                {cp.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <FormattedRichText text={cp.detail} />
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Card 2: Ringkasan audit ilmiah */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2.5 text-[#0F172A]">
          <Microscope className="w-6 h-6 text-[#1B4332] shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-extrabold">Ringkasan Audit Ilmiah v1.6 – v1.9</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {SCIENTIFIC_AUDIT_SUMMARY.map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-xl bg-[#F8FAFC] space-y-1"
            >
              <h3 className="text-sm font-extrabold text-[#0F172A]">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Card 3: Dasar pembaruan konten (28 Scientific References) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2.5 text-[#0F172A]">
          <BookOpen className="w-6 h-6 text-[#1B4332] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-extrabold">Dasar Pembaruan Konten Ilmiah</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Versi ini memperbaiki isi aplikasi berdasarkan laporan evaluasi ilmiah yang menekankan pendekatan spesifik lokasi, penurunan kepastian diagnosis visual, dan kebutuhan verifikasi lapangan.
            </p>
          </div>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-700">
          {VALIDASI_REFERENCES.map((ref, idx) => (
            <li key={idx} className="leading-relaxed">
              <FormattedRichText text={ref} />
            </li>
          ))}
        </ol>

        <div className="p-3.5 rounded-xl bg-[#F8FAFC] text-xs text-slate-600 leading-relaxed">
          {VALIDASI_AUDIT_FOOTER}
        </div>
      </section>
    </div>
  );
};
