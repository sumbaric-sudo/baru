import React from 'react';
import { BookOpen, ExternalLink, Microscope } from 'lucide-react';
import {
  HARA_REFERENCES,
  SCIENTIFIC_AUDIT_SUMMARY,
  VALIDASI_AUDIT_FOOTER,
  VALIDASI_REFERENCES,
} from '../../data/dokterSawitKnowledge';
import { FormattedRichText } from './FormattedRichText';

export const ValidasiLapanganModule: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Card 1: Ringkasan audit ilmiah */}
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

        <div className="pt-4 border-t border-slate-200 space-y-2.5">
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#0F172A]">
              Referensi Audit Defisiensi Hara
            </h3>
            <p className="text-xs text-slate-600">
              Rujukan khusus modul Defisiensi Hara dibatasi pada literatur internasional bereputasi dan lembaga Indonesia yang kredibel.
            </p>
          </div>
          <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-700">
            {HARA_REFERENCES.map((ref, idx) => (
              <li key={idx} className="leading-relaxed">
                <FormattedRichText text={ref.citation} />
                {ref.url && (
                  <>
                    {' '}
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1B4332] font-semibold underline hover:text-[#2D6A4F]"
                    >
                      <span>{ref.linkLabel || 'Tautan'}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </>
                )}
              </li>
            ))}
          </ol>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8FAFC] text-xs text-slate-600 leading-relaxed">
          {VALIDASI_AUDIT_FOOTER}
        </div>
      </section>
    </div>
  );
};
