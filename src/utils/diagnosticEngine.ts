import type {
  DiagnosticGateTier,
  DiagnosticInput,
  DiagnosticReport,
  FrondZone,
  SpreadPattern,
  VisualSymptomId,
} from '../types/agronomy';
import {
  HAMA_TREATMENT_DATA,
  HARA_DIAGNOSIS_DATA,
  OPT_DIAGNOSIS_DATA,
  type HamaTreatmentCard,
  type HaraDiagnosisProtocol,
  type HaraNutrientId,
  type OptConditionId,
  type OptDiagnosisProtocol,
} from '../data/dokterSawitKnowledge';

export interface SymptomProtocol {
  id: VisualSymptomId;
  title: string;
  category: 'Hara' | 'Hama' | 'Penyakit';
  recommendedZone: FrondZone;
  visualDescription: string;
  differentialChecks: Array<{ id: string; label: string }>;
  differentialComparison: string;
  safeObservationSteps: string[];
  provisionalSanitationSteps: string[];
  verifiedProtocolSteps: string[];
  severityLevel: 'critical' | 'moderate';
}

export const ZONE_OPTIONS: Array<{ id: FrondZone; label: string; hint: string }> = [
  {
    id: 'lower_old_fronds',
    label: 'Pelepah Bawah / Tua',
    hint: 'Pelepah nomor 25 ke bawah (indikasi hara mobil: K, Mg, atau ulat pemakan daun tua)',
  },
  {
    id: 'middle_fronds',
    label: 'Pelepah Tengah',
    hint: 'Pelepah produktif nomor 9–24 (indikasi hama pemakan daun atau gejala transisi)',
  },
  {
    id: 'spear_young_fronds',
    label: 'Pucuk / Daun Tombak',
    hint: 'Daun muda & titik tumbuh (indikasi defisiensi Boron atau serangan Kumbang Tanduk)',
  },
  {
    id: 'trunk_base_roots',
    label: 'Pangkal Batang & Akar',
    hint: 'Leher akar hingga 1 m pangkal batang (indikasi busuk pangkal batang Ganoderma)',
  },
];

export const SPREAD_OPTIONS: Array<{ id: SpreadPattern; label: string; hint: string }> = [
  { id: 'single_random', label: '1 Pokok Acak', hint: 'Hanya terlihat pada individu terpisah' },
  { id: 'clustered', label: 'Berkelompok (Spot)', hint: 'Beberapa pokok berdekatan membentuk klaster' },
  { id: 'uniform', label: 'Merata di Blok', hint: 'Menyerang hampir seluruh hamparan blok' },
];

export const SYMPTOM_PROTOCOLS: Record<VisualSymptomId, SymptomProtocol> = {
  k_deficiency_orange_spots: {
    id: 'k_deficiency_orange_spots',
    title: 'Defisiensi Kalium (K)',
    category: 'Hara',
    recommendedZone: 'lower_old_fronds',
    visualDescription: 'Bercak oranye pada anak daun tua yang meluas dari ujung daun.',
    differentialChecks: [
      {
        id: 'k_translucent',
        label: 'Bercak oranye tembus cahaya saat anak daun diterawang ke arah langit',
      },
      {
        id: 'k_old_fronds_first',
        label: 'Gejala muncul paling parah di pelepah tua/bawah sebelum naik ke tengah',
      },
    ],
    differentialComparison:
      'Bandingkan dengan Genetic Orange Spotting (bercak tidak tembus cahaya dan tidak mengering di ujung daun) serta Cercospora (ada halo kuning pucat).',
    safeObservationSteps: [
      'Tandai 5 pokok sampel dengan pita berwarna dan catat nomor blok.',
      'Ambil foto anak daun pelepah bawah dengan cahaya matahari di belakang daun (backlight).',
      'Jangan menebas pelepah sehat atau memberi pupuk MOP tambahan sebelum skor bukti ≥ 75%.',
    ],
    provisionalSanitationSteps: [
      'Lakukan penyiangan piringan manual agar kompetisi gulma terhadap kalium berkurang.',
      'Kumpulkan janjang kosong (jika tersedia) sebagai mulsa organik di sekitar piringan.',
      'Verifikasi ulang cek diferensial tembus cahaya & riwayat pemupukan MOP 12 bulan terakhir.',
    ],
    verifiedProtocolSteps: [
      'Berikan koreksi MOP / KCl terkalibrasi (+0,50 kg/pokok di atas dosis dasar atau sesuai LSU #17) pada piringan bersih.',
      'Jika kondisi tanah gambut/berpasir, bagi koreksi menjadi 2 kali tabur berjarak 2 bulan.',
      'Periksa kadar Mg (Dolomit) sebelum menambah MOP tinggi untuk mencegah antagonisme K–Mg.',
    ],
    severityLevel: 'moderate',
  },
  mg_deficiency_ochre_yellow: {
    id: 'mg_deficiency_ochre_yellow',
    title: 'Defisiensi Magnesium (Mg)',
    category: 'Hara',
    recommendedZone: 'lower_old_fronds',
    visualDescription: 'Daun tua berwarna kuning oker cerah terutama pada sisi yang terpapar sinar matahari.',
    differentialChecks: [
      {
        id: 'mg_shaded_green',
        label: 'Anak daun yang ternaungi pelepah di atasnya tetap berwarna hijau segar',
      },
      {
        id: 'mg_sun_exposed',
        label: 'Kuning oker paling kontras di sisi pelepah yang menghadap matahari langsung',
      },
    ],
    differentialComparison:
      'Bandingkan dengan Defisiensi N (kuning pucat merata termasuk daun muda & ternaungi) atau kekeringan parah (mengering cokelat kusam).',
    safeObservationSteps: [
      'Periksa apakah bagian anak daun yang saling tumpang tindih masih hijau.',
      'Catat jumlah pokok dengan gejala serupa per baris tanam.',
      'Tunda aplikasi pupuk N (Urea/ZA) dan P (SP-36) sementara sampai diagnosis Mg terkonfirmasi.',
    ],
    provisionalSanitationSteps: [
      'Bersihkan piringan radius 1,5–2 m dari gulma berkayu dan anak kayu.',
      'Cek riwayat pemberian Dolomit & MOP dalam 12 bulan terakhir (waspada antagonisme K–Mg).',
    ],
    verifiedProtocolSteps: [
      'Aplikasikan Dolomit / Kieserit terkalibrasi 1,0–1,5 kg/pokok merata di piringan.',
      'WAJIB beri jeda minimal 14 hari sebelum/sesudah aplikasi Urea, ZA, atau SP-36.',
      'Jadwalkan evaluasi visual pelepah baru pada bulan ke-3 setelah aplikasi.',
    ],
    severityLevel: 'moderate',
  },
  b_deficiency_hook_leaf: {
    id: 'b_deficiency_hook_leaf',
    title: 'Defisiensi Boron (B)',
    category: 'Hara',
    recommendedZone: 'spear_young_fronds',
    visualDescription: 'Ujung anak daun pucuk melipat seperti kait (Hook Leaf) atau mengerut (Crinkle Leaf).',
    differentialChecks: [
      {
        id: 'b_hook_shape',
        label: 'Ujung anak daun kaku dan membengkok tajam menyerupai mata kail',
      },
      {
        id: 'b_no_chewing',
        label: 'Tidak ada bekas gigitan atau lubang serangga di pangkal pucuk',
      },
    ],
    differentialComparison:
      'Bandingkan dengan serangan Kumbang Tanduk (terpotong simetris berbentuk huruf V) atau kerusakan herbisida hormon (daun melintir lunak).',
    safeObservationSteps: [
      'Periksa pucuk tanpa memotong daun tombak.',
      'Ambil foto makro ujung anak daun berbentuk kait dan catat koordinat GPS pokok.',
      'JANGAN aplikasikan Borat melebihi dosis karena rentan keracunan (boron toxicity).',
    ],
    provisionalSanitationSteps: [
      'Catat sebaran gejala di seluruh blok apakah terpusat di area berpasir atau merata.',
      'Pastikan tidak ada semprotan herbisida berlebih mengenai pucuk tanaman muda.',
    ],
    verifiedProtocolSteps: [
      'Aplikasikan Borat (HGFB 46% B₂O₃) tepat takaran 50–100 gram/pokok di pangkal ketiak pelepah atau piringan dalam.',
      'Gunakan takaran sendok kalibrasi khusus (dilarang menabur kira-kira) karena margin aman Boron sempit.',
      'Pantau pertumbuhan 2 daun tombak berikutnya dalam 3 bulan ke depan.',
    ],
    severityLevel: 'moderate',
  },
  oryctes_v_cut: {
    id: 'oryctes_v_cut',
    title: 'Serangan Kumbang Tanduk (Oryctes rhinoceros)',
    category: 'Hama',
    recommendedZone: 'spear_young_fronds',
    visualDescription: 'Pelepah muda terpotong simetris membentuk huruf "V" saat daun tombak membuka.',
    differentialChecks: [
      {
        id: 'oryctes_symmetrical_v',
        label: 'Potongan anak daun kiri dan kanan simetris membentuk huruf V atau kipas terpotong',
      },
      {
        id: 'oryctes_bore_hole',
        label: 'Ditemukan lubang gerekan segar atau serbuk kayu di pangkal pelepah pucuk',
      },
    ],
    differentialComparison:
      'Bandingkan dengan Defisiensi Boron (ujung daun melipat utuh seperti kait, bukan terpotong) atau serangan tikus pada tanaman TBM 1.',
    safeObservationSteps: [
      'Hitung persentase pokok terserang per baris tanpa menyemprot insektisida secara acak.',
      'Periksa tumpukan batang lapuk, janjang kosong menumpuk, atau kompos sekitar kebun sebagai sarang larva.',
    ],
    provisionalSanitationSteps: [
      'Bongkar dan ratakan tumpukan janjang kosong atau kayu lapuk agar tidak menjadi sarang berkembang biak larva Oryctes.',
      'Lakukan pengutipan kumbang dewasa secara manual (hand picking) dengan kawat kait di pangkal pucuk.',
    ],
    verifiedProtocolSteps: [
      'Terapkan PHT: pasang perangkap feromon agregasi (1 unit per 2 ha) di tepi blok untuk memantau & menangkap imago.',
      'Taburkan agens hayati Metarhizium anisopliae pada tempat perkembangbiakan bahan organik lapuk.',
      'Pada TBM kritis, aplikasi butiran insektisida terukur di pucuk hanya bila intensitas serangan > 5% pokok.',
    ],
    severityLevel: 'moderate',
  },
  ganoderma_bsr: {
    id: 'ganoderma_bsr',
    title: 'Penyakit Busuk Pangkal Batang (Ganoderma)',
    category: 'Penyakit',
    recommendedZone: 'trunk_base_roots',
    visualDescription:
      'Tubuh buah jamur kipas bertepi putih di pangkal batang, >3 daun tombak menumpuk, atau pelepah bawah patah menggantung seperti rok.',
    differentialChecks: [
      {
        id: 'gano_basidiocarp',
        label: 'Terlihat tubuh buah jamur keras seperti kipas berwarna cokelat kemerahan bertepi putih di pangkal batang',
      },
      {
        id: 'gano_skirt_spear',
        label: 'Minimal 3 daun tombak tidak membuka disertai pelepah bawah patah menggantung seperti rok',
      },
    ],
    differentialComparison:
      'Bandingkan dengan kekeringan musiman (banyak tombak menumpuk tetapi tidak ada pembusukan jaringan pangkal batang maupun tubuh buah jamur).',
    safeObservationSteps: [
      'Tandai pokok suspek dengan cat silang kuning untuk pemantauan, JANGAN langsung menebang sebelum terverifikasi.',
      'Foto pangkal batang dari 2 sisi beserta koordinat GPS.',
    ],
    provisionalSanitationSteps: [
      'Bersihkan pangkal batang dari semak/pelepah kering agar bagian leher akar terlihat jelas.',
      'Buat parit isolasi sementara atau hindari perlukaan mekanis akar oleh cangkul dari pokok sakit ke pokok sehat.',
    ],
    verifiedProtocolSteps: [
      'ISOLASI & SANITASI PHT: Lakukan pembongkaran (eradikasi) bonggol akar pokok terinfeksi berat hingga tuntas (lubang sanitasi 1,5 × 1,5 × 0,8 m) dan musnahkan sumber inokulum.',
      'Jika masih stadium awal (gejala ringan), lakukan pembumbunan tanah (mounding) + aplikasi agens hayati Trichoderma sp. di sekitar perakaran.',
      'DILARANG keras menyemprot fungisida sembarangan karena tidak efektif menembus jaringan kayu terinfeksi.',
    ],
    severityLevel: 'critical',
  },
  nettle_caterpillar_ulat_api: {
    id: 'nettle_caterpillar_ulat_api',
    title: 'Serangan Ulat Api (Setothosea / Setora)',
    category: 'Hama',
    recommendedZone: 'lower_old_fronds',
    visualDescription: 'Helaian daun berlubang memanjang hingga tersisa tulang lidi (melidi) dari pelepah bawah.',
    differentialChecks: [
      {
        id: 'ulat_live_larvae',
        label: 'Ditemukan ulat berduri atau kepompong di permukaan bawah daun / piringan',
      },
      {
        id: 'ulat_skeletonized',
        label: 'Daun dimakan menyisakan lidi secara bertahap dari pelepah bawah ke tengah',
      },
    ],
    differentialComparison:
      'Bandingkan dengan Ulat Kantong (kerusakan mulai berupa jendela transparan kecil disertai kantong menggantung) atau belalang (tepi daun bergerigi acak).',
    safeObservationSteps: [
      'Hitung rata-rata jumlah ulat hidup pada 1 pelepah sampel (ambang kritis: ≥ 5–10 ekor/pelepah tergantung jenis ulat).',
      'JANGAN menyemprot insektisida kimia spektrum luas sebelum sensus populasi ulat selesai agar musuh alami tidak mati.',
    ],
    provisionalSanitationSteps: [
      'Kutip kepompong di sekitar piringan pokok terserang secara manual.',
      'Tanam tanaman inang musuh alami (Turnera subulata / Antigonon) di tepi jalan koleksi blok.',
    ],
    verifiedProtocolSteps: [
      'Terapkan PHT: jika di atas ambang kritis (≥ 5 ekor/pelepah), gunakan biopestisida Bacillus thuringiensis (Bt) atau ekstrak virus HaNPV terlebih dahulu.',
      'Pertahankan tanaman Turnera subulata sebagai habitat predator Sycanus dan parasitoid.',
      'Lakukan sensus ulang 14 hari setelah pengendalian untuk memastikan populasi turun di bawah ambang ekonomi.',
    ],
    severityLevel: 'critical',
  },
};

export function calculateEvidenceScore(input: DiagnosticInput): {
  totalScore: number;
  breakdown: {
    zone: number;
    symptom: number;
    spread: number;
    photo: number;
    history: number;
    differential: number;
  };
} {
  const zone = input.zone ? 20 : 0;
  const symptom = input.symptom ? 25 : 0;
  const spread = input.spread_pattern ? 15 : 0;
  const photo = input.has_gps_photo ? 15 : 0;
  const history = input.has_fertilizer_history_12m ? 5 : 0;

  let differential = 0;
  if (input.symptom) {
    const totalChecks = SYMPTOM_PROTOCOLS[input.symptom].differentialChecks.length;
    if (totalChecks > 0) {
      const checkedCount = Math.min(input.differential_checks_verified.length, totalChecks);
      differential = Math.round((checkedCount / totalChecks) * 20);
    }
  }

  const totalScore = Math.min(100, zone + symptom + spread + photo + history + differential);

  return {
    totalScore,
    breakdown: { zone, symptom, spread, photo, history, differential },
  };
}

export function getSafetyGateTier(score: number): DiagnosticGateTier {
  if (score >= 75) return 'VERIFIED_FIELD_SCREENING';
  if (score >= 50) return 'PROVISIONAL_HYPOTHESIS';
  return 'LOCKED_SAFE_MODE';
}

export function addMonthsToIsoDate(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const d = new Date(`${isoDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return isoDate;
    d.setUTCMonth(d.getUTCMonth() + months);
    return d.toISOString().slice(0, 10);
  }
  const year = Number(match[1]);
  const monthZeroBased = Number(match[2]) - 1;
  const day = Number(match[3]);
  const totalMonths = year * 12 + monthZeroBased + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthZeroBased = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonthZeroBased + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  const mm = String(targetMonthZeroBased + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${String(targetYear).padStart(4, '0')}-${mm}-${dd}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  const d = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d.toISOString().slice(0, 10);
}

export function diffIsoDays(fromIso: string, toIso: string): number | null {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromIso.trim());
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toIso.trim());
  if (!m1 || !m2) return null;
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.round((t2 - t1) / 86_400_000);
}

export type FollowUpUrgency = 'overdue' | 'due_today' | 'upcoming_soon' | 'scheduled' | 'completed';

export interface DiagnosticFollowUpItem {
  report: DiagnosticReport;
  title: string;
  daysRemaining: number | null;
  urgency: FollowUpUrgency;
}

export function evaluateBlockFollowUps(
  diagnostics: DiagnosticReport[],
  blockId: string,
  todayIso: string
): DiagnosticFollowUpItem[] {
  return diagnostics
    .filter((d) => d.block_id === blockId)
    .map((report): DiagnosticFollowUpItem => {
      const disp = resolveDiagnosticDisplay(report);
      if (report.follow_up_status === 'completed') {
        return {
          report,
          title: disp.title,
          daysRemaining: null,
          urgency: 'completed',
        };
      }
      const diff = report.recheck_date ? diffIsoDays(todayIso, report.recheck_date) : null;
      let urgency: FollowUpUrgency = 'scheduled';
      if (diff !== null) {
        if (diff < 0) urgency = 'overdue';
        else if (diff === 0) urgency = 'due_today';
        else if (diff <= 3) urgency = 'upcoming_soon';
      }
      return {
        report,
        title: disp.title,
        daysRemaining: diff,
        urgency,
      };
    })
    .sort((a, b) => {
      const rank: Record<FollowUpUrgency, number> = {
        overdue: 0,
        due_today: 1,
        upcoming_soon: 2,
        scheduled: 3,
        completed: 4,
      };
      if (rank[a.urgency] !== rank[b.urgency]) {
        return rank[a.urgency] - rank[b.urgency];
      }
      return a.report.recheck_date.localeCompare(b.report.recheck_date);
    });
}

export type ScreeningMode = 'simple' | 'expert';
export type ScreeningConfidenceTier = 'low' | 'mid' | 'high';

export interface HaraScreeningResult {
  nutrientId: HaraNutrientId;
  item: HaraDiagnosisProtocol;
  mode: ScreeningMode;
  score: number;
  redScore: number;
  maxVisiblePositiveScore: number;
  threshold: number;
  confirmationChecked: boolean;
  tier: ScreeningConfidenceTier;
  status: string;
  message: string;
  treatmentUnlocked: boolean;
  gateTier: DiagnosticGateTier;
  evidencePercent: number;
}

export function evaluateHaraScreening(
  nutrientId: HaraNutrientId,
  checkedOriginalIndices: number[],
  mode: ScreeningMode
): HaraScreeningResult {
  const item = HARA_DIAGNOSIS_DATA[nutrientId] ?? HARA_DIAGNOSIS_DATA.N;
  const threshold = mode === 'expert' ? 7 : 5;
  const selectedSet = new Set(checkedOriginalIndices);

  let score = 0;
  let redScore = 0;
  let confirmationChecked = false;
  let maxVisiblePositiveScore = 0;

  item.checks.forEach((chk, idx) => {
    if (mode !== 'expert' && chk.expert) return;
    if (!chk.red) {
      maxVisiblePositiveScore += chk.w;
    }
    if (!selectedSet.has(idx)) return;
    if (chk.red) {
      redScore += chk.w;
    } else {
      score += chk.w;
    }
    if (chk.confirm) {
      confirmationChecked = true;
    }
  });

  let status = 'Bukti belum cukup';
  let tier: ScreeningConfidenceTier = 'low';
  let message =
    'Observasi belum lengkap. Tambahkan posisi pelepah, pola blok, pembeda non-hara, riwayat agronomi, dan bila relevan data analitik.';

  if (redScore > 0) {
    if (score >= threshold) {
      status = 'Pola kompatibel + faktor pembeda/koeksis';
      tier = 'mid';
      message =
        'Sebagian bukti hara cocok, tetapi ada faktor lain yang dapat berdampingan atau lebih dominan. Tahan koreksi sampai faktor tersebut dievaluasi.';
    } else {
      status = 'Faktor pembeda/koeksis terdeteksi';
      tier = 'low';
      message =
        'Data hara belum cukup dan ada penyebab lain yang perlu dievaluasi. Red flag tidak membuktikan bahwa defisiensi hara mustahil terjadi bersamaan.';
    }
  } else if (score >= threshold && confirmationChecked) {
    status = 'Didukung bukti lapang + konfirmasi';
    tier = 'high';
    message =
      'Pola lapang dan butir konfirmasi konsisten. Keputusan bahan/dosis tetap mengikuti interpretasi laboratorium, SOP setempat, umur/lokasi, dan rekomendasi agronom.';
  } else if (score >= threshold) {
    status = 'Pola kompatibel untuk skrining';
    tier = 'mid';
    message = item.treatmentConfirmationRequired
      ? 'Bukti visual/konteks cukup untuk skrining, tetapi konfirmasi teknis/analitik tetap diperlukan sebelum tindakan koreksi.'
      : 'Pola cukup kompatibel untuk skrining, tetapi belum merupakan diagnosis final.';
  } else if (score >= Math.max(3, threshold - 2)) {
    status = 'Indikasi awal';
    tier = 'mid';
    message = 'Ada sebagian kecocokan. Dokumentasikan pola blok dan lanjutkan validasi.';
  }

  const treatmentUnlocked = tier === 'high' && redScore === 0;
  const gateTier: DiagnosticGateTier = treatmentUnlocked
    ? 'VERIFIED_FIELD_SCREENING'
    : tier === 'mid'
      ? 'PROVISIONAL_HYPOTHESIS'
      : 'LOCKED_SAFE_MODE';

  const rawPct =
    maxVisiblePositiveScore > 0
      ? Math.round((score / maxVisiblePositiveScore) * 100)
      : 0;
  const evidencePercent = treatmentUnlocked
    ? Math.max(75, Math.min(100, rawPct))
    : tier === 'mid'
      ? Math.min(74, Math.max(50, rawPct))
      : Math.min(49, rawPct);

  return {
    nutrientId,
    item,
    mode,
    score,
    redScore,
    maxVisiblePositiveScore,
    threshold,
    confirmationChecked,
    tier,
    status,
    message,
    treatmentUnlocked,
    gateTier,
    evidencePercent,
  };
}

export interface OptScreeningResult {
  optId: OptConditionId;
  item: OptDiagnosisProtocol;
  mode: ScreeningMode;
  score: number;
  maxVisibleScore: number;
  threshold: number;
  hasRequired: boolean;
  tier: ScreeningConfidenceTier;
  status: string;
  message: string;
  chemicalUnlocked: boolean;
  gateTier: DiagnosticGateTier;
  evidencePercent: number;
}

export function evaluateOptScreening(
  optId: OptConditionId,
  checkedOriginalIndices: number[],
  mode: ScreeningMode
): OptScreeningResult {
  const item = OPT_DIAGNOSIS_DATA[optId] ?? OPT_DIAGNOSIS_DATA.pestalotiopsis;
  const threshold = mode === 'expert' ? item.minExpert : item.minSimple;
  const selectedSet = new Set(checkedOriginalIndices);

  let score = 0;
  let maxVisibleScore = 0;
  const selectedVisibleIndices: number[] = [];

  item.checks.forEach((chk, idx) => {
    if (mode !== 'expert' && chk.expert) return;
    maxVisibleScore += chk.w;
    if (selectedSet.has(idx)) {
      score += chk.w;
      selectedVisibleIndices.push(idx);
    }
  });

  const hasRequired = item.requiredAny.some((idx) =>
    selectedVisibleIndices.includes(idx)
  );

  let status = 'Belum cukup bukti';
  let tier: ScreeningConfidenceTier = 'low';
  let message =
    'Bukti minimum belum terpenuhi. Ambil foto tambahan dan cek ulang tanda khas sebelum tindakan.';

  if (hasRequired && score >= threshold) {
    status = 'Terbukti kuat';
    tier = 'high';
    message =
      'Bukti minimum terpenuhi. Tindakan lapangan dapat dipertimbangkan secara bertahap sesuai PHT.';
  } else if (score >= Math.max(3, threshold - 2)) {
    status = 'Terduga';
    tier = 'mid';
    message =
      'Ada indikasi, tetapi belum cukup untuk membuka tindakan kimiawi. Lanjutkan validasi lapangan.';
  }

  const chemicalUnlocked = tier === 'high';
  const gateTier: DiagnosticGateTier = chemicalUnlocked
    ? 'VERIFIED_FIELD_SCREENING'
    : tier === 'mid'
      ? 'PROVISIONAL_HYPOTHESIS'
      : 'LOCKED_SAFE_MODE';

  const rawPct =
    maxVisibleScore > 0 ? Math.round((score / maxVisibleScore) * 100) : 0;
  const evidencePercent = chemicalUnlocked
    ? Math.max(75, Math.min(100, rawPct))
    : tier === 'mid'
      ? Math.min(74, Math.max(50, rawPct))
      : Math.min(49, rawPct);

  return {
    optId,
    item,
    mode,
    score,
    maxVisibleScore,
    threshold,
    hasRequired,
    tier,
    status,
    message,
    chemicalUnlocked,
    gateTier,
    evidencePercent,
  };
}

export function mapHaraToReportBase(nutrientId: HaraNutrientId): {
  symptom: VisualSymptomId;
  zone: FrondZone;
  severity: 'critical' | 'moderate';
  title: string;
} {
  const item = HARA_DIAGNOSIS_DATA[nutrientId];
  const zone: FrondZone =
    nutrientId === 'B' ||
    nutrientId === 'CuZn' ||
    nutrientId === 'Cu' ||
    nutrientId === 'Zn' ||
    nutrientId === 'Fe' ||
    nutrientId === 'S'
      ? 'spear_young_fronds'
      : nutrientId === 'P'
        ? 'middle_fronds'
        : 'lower_old_fronds';

  const symptom: VisualSymptomId =
    nutrientId === 'Mg'
      ? 'mg_deficiency_ochre_yellow'
      : nutrientId === 'B' ||
          nutrientId === 'CuZn' ||
          nutrientId === 'Cu' ||
          nutrientId === 'Zn'
        ? 'b_deficiency_hook_leaf'
        : 'k_deficiency_orange_spots';

  return {
    symptom,
    zone,
    severity: 'moderate',
    title: `Defisiensi ${item.name}`,
  };
}

export function mapOptToReportBase(optId: OptConditionId): {
  symptom: VisualSymptomId;
  zone: FrondZone;
  severity: 'critical' | 'moderate';
  title: string;
} {
  const item = OPT_DIAGNOSIS_DATA[optId];
  const criticalOpts: OptConditionId[] = [
    'ganoderma',
    'layu_fusarium',
    'busuk_pucuk',
    'ulat_api',
    'ulat_kantong',
    'rayap',
  ];

  const zone: FrondZone =
    optId === 'ganoderma' || optId === 'rayap' || optId === 'layu_fusarium'
      ? 'trunk_base_roots'
      : optId === 'oryctes' || optId === 'busuk_pucuk' || optId === 'penyakit_tajuk'
        ? 'spear_young_fronds'
        : optId === 'marasmius' ||
            optId === 'tirathaba' ||
            optId === 'tikus' ||
            optId === 'rhabdocelus'
          ? 'middle_fronds'
          : 'lower_old_fronds';

  const symptom: VisualSymptomId =
    optId === 'ganoderma' || optId === 'rayap' || optId === 'layu_fusarium'
      ? 'ganoderma_bsr'
      : optId === 'oryctes' || optId === 'busuk_pucuk'
        ? 'oryctes_v_cut'
        : optId === 'penyakit_tajuk'
          ? 'b_deficiency_hook_leaf'
          : 'nettle_caterpillar_ulat_api';

  return {
    symptom,
    zone,
    severity: criticalOpts.includes(optId) ? 'critical' : 'moderate',
    title: item.name,
  };
}

export function resolveDiagnosticDisplay(report: DiagnosticReport): {
  title: string;
  severityLevel: 'critical' | 'moderate';
} {
  const proto = SYMPTOM_PROTOCOLS[report.symptom];
  return {
    title: report.condition_title || proto?.title || 'Skrining Lapangan',
    severityLevel: report.severity_level || proto?.severityLevel || 'moderate',
  };
}

export function getOptTreatmentCard(optId: OptConditionId): HamaTreatmentCard {
  return (
    HAMA_TREATMENT_DATA.find((card) => card.optId === optId) ??
    HAMA_TREATMENT_DATA[0]
  );
}

export interface HaraCardDiagnosisConfig {
  cardIndex: number;
  defaultNutrientId: HaraNutrientId;
  expertNutrientIds: HaraNutrientId[];
}

const HARA_CARD_PROTOCOL_MAP: HaraCardDiagnosisConfig[] = [
  { cardIndex: 0, defaultNutrientId: 'N', expertNutrientIds: ['N'] },
  { cardIndex: 1, defaultNutrientId: 'P', expertNutrientIds: ['P'] },
  { cardIndex: 2, defaultNutrientId: 'K', expertNutrientIds: ['K'] },
  { cardIndex: 3, defaultNutrientId: 'Mg', expertNutrientIds: ['Mg'] },
  { cardIndex: 4, defaultNutrientId: 'B', expertNutrientIds: ['B'] },
  { cardIndex: 5, defaultNutrientId: 'CuZn', expertNutrientIds: ['CuZn', 'Cu', 'Zn'] },
  {
    cardIndex: 6,
    defaultNutrientId: 'CuZn',
    expertNutrientIds: ['CuZn', 'Cu', 'Zn', 'Fe', 'S'],
  },
];

export function resolveHaraCardProtocol(cardIndex: number): HaraCardDiagnosisConfig {
  return (
    HARA_CARD_PROTOCOL_MAP[cardIndex] ?? {
      cardIndex: 0,
      defaultNutrientId: 'N',
      expertNutrientIds: ['N'],
    }
  );
}

export function resolveHaraTableRowTarget(rowTag: string): {
  cardIndex: number;
  nutrientId: HaraNutrientId;
} {
  const normalized = rowTag.trim().toLowerCase();
  if (normalized === 'n') return { cardIndex: 0, nutrientId: 'N' };
  if (normalized === 'p') return { cardIndex: 1, nutrientId: 'P' };
  if (normalized === 'k') return { cardIndex: 2, nutrientId: 'K' };
  if (normalized === 'mg') return { cardIndex: 3, nutrientId: 'Mg' };
  if (normalized === 'b') return { cardIndex: 4, nutrientId: 'B' };
  if (normalized === 'cu/zn') return { cardIndex: 5, nutrientId: 'CuZn' };
  if (normalized.startsWith('cu')) return { cardIndex: 5, nutrientId: 'Cu' };
  if (normalized.startsWith('zn')) return { cardIndex: 6, nutrientId: 'Zn' };
  if (normalized.startsWith('fe')) return { cardIndex: 6, nutrientId: 'Fe' };
  if (normalized.startsWith('s')) return { cardIndex: 6, nutrientId: 'S' };
  return { cardIndex: 0, nutrientId: 'N' };
}

export function resolveEffectiveHaraNutrient(
  requestedId: HaraNutrientId,
  config: HaraCardDiagnosisConfig,
  mode: ScreeningMode
): HaraNutrientId {
  if (mode === 'simple') {
    const item = HARA_DIAGNOSIS_DATA[requestedId];
    if (!item || item.simpleHidden) {
      return config.defaultNutrientId;
    }
    return config.defaultNutrientId;
  }
  return config.expertNutrientIds.includes(requestedId)
    ? requestedId
    : config.defaultNutrientId;
}

export function sanitizeHaraCheckedMapForMode(
  checkedMap: Partial<Record<HaraNutrientId, number[]>>,
  mode: ScreeningMode
): Partial<Record<HaraNutrientId, number[]>> {
  if (mode === 'expert') return checkedMap;
  const next: Partial<Record<HaraNutrientId, number[]>> = {};
  (Object.keys(checkedMap) as HaraNutrientId[]).forEach((nutrientId) => {
    const indices = checkedMap[nutrientId];
    if (!indices || indices.length === 0) return;
    const proto = HARA_DIAGNOSIS_DATA[nutrientId];
    if (!proto || proto.simpleHidden) return;
    const visible = indices.filter((idx) => Boolean(proto.checks[idx]) && !proto.checks[idx].expert);
    if (visible.length > 0) {
      next[nutrientId] = visible;
    }
  });
  return next;
}

const HAMA_CARD_OPT_ORDER: OptConditionId[] = [
  'pestalotiopsis',
  'ganoderma',
  'oryctes',
  'busuk_pucuk',
  'ulat_api',
  'ulat_kantong',
  'rayap',
  'marasmius',
  'curvularia',
  'anthracnose',
  'tirathaba',
  'tikus',
  'rhabdocelus',
  'layu_fusarium',
  'penyakit_tajuk',
];

export function resolveOptIdForHamaCard(cardIndex: number): OptConditionId {
  return HAMA_CARD_OPT_ORDER[cardIndex] ?? 'pestalotiopsis';
}

export function sanitizeOptCheckedMapForMode(
  checkedMap: Partial<Record<OptConditionId, number[]>>,
  mode: ScreeningMode
): Partial<Record<OptConditionId, number[]>> {
  if (mode === 'expert') return checkedMap;
  const next: Partial<Record<OptConditionId, number[]>> = {};
  (Object.keys(checkedMap) as OptConditionId[]).forEach((optId) => {
    const indices = checkedMap[optId];
    if (!indices || indices.length === 0) return;
    const proto = OPT_DIAGNOSIS_DATA[optId];
    if (!proto) return;
    const visible = indices.filter((idx) => Boolean(proto.checks[idx]) && !proto.checks[idx].expert);
    if (visible.length > 0) {
      next[optId] = visible;
    }
  });
  return next;
}

export function buildDiagnosticLogNotes(
  userNotes: string,
  fallbackActionText: string,
  docPhotoName?: string
): string {
  const trimmedUser = userNotes.trim();
  const baseText = trimmedUser || fallbackActionText.trim();
  if (!docPhotoName || !docPhotoName.trim()) {
    return baseText.slice(0, 1000);
  }
  const cleanFile = docPhotoName.trim().slice(0, 80);
  const docTag = `[Foto dokumentasi: ${cleanFile}]`;
  const combined = baseText ? `${baseText} ${docTag}` : docTag;
  return combined.slice(0, 1000);
}


