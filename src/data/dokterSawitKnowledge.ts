// Knowledge base extracted faithfully from Buku Pintar Kelapa Sawit v1.9 (3 Dokter Sawit modules only)

export type HaraNutrientId = "N" | "P" | "K" | "Mg" | "B" | "CuZn" | "Cu" | "Zn" | "Fe" | "S";

export type OptConditionId =
  | "pestalotiopsis"
  | "ganoderma"
  | "oryctes"
  | "busuk_pucuk"
  | "ulat_api"
  | "ulat_kantong"
  | "rayap"
  | "marasmius"
  | "curvularia"
  | "anthracnose"
  | "tirathaba"
  | "tikus"
  | "rhabdocelus"
  | "layu_fusarium"
  | "penyakit_tajuk";

export interface DefVisualCard {
  tag: string;
  cls: string;
  title: string;
  img: string;
  fieldImg: string;
  fieldNote: string;
  symptom: string;
  caveat: string;
  action: string;
}

export interface HaraChecklistItem {
  q: string;
  w: number;
  sign: string;
  red?: boolean;
  expert?: boolean;
  confirm?: boolean;
}

export interface HaraDiagnosisProtocol {
  name: string;
  short: string;
  position: string;
  mobility: string;
  specificity: string;
  visualConfidence: string;
  differential: string;
  expert: string;
  materials: string;
  safeAction: string;
  monitor: string;
  checks: HaraChecklistItem[];
  simpleHidden?: boolean;
  screeningConfirmationRequired: boolean;
  treatmentConfirmationRequired: boolean;
  evidence: string;
}

export interface HamaVisualCard {
  title: string;
  img: string;
  imgNote?: string;
  badge: string;
  gejala: string;
  cek: string;
}

export interface OptChecklistItem {
  q: string;
  sign: string;
  w: number;
  expert: boolean;
}

export interface OptDiagnosisProtocol {
  name: string;
  minSimple: number;
  minExpert: number;
  requiredAny: number[];
  mainAction: string;
  expertNote: string;
  checks: OptChecklistItem[];
}

export type PesticideClassTier = 'konservatif' | 'moderat' | 'tinggi';

export interface PesticideBrandRecommendation {
  tier: PesticideClassTier;
  tierLabel: 'Konservatif' | 'Moderat' | 'Tinggi';
  brandName: string;
  activeIngredient: string;
  moaCode: string;
  dose: string;
  practicalDose: string;
  applicationMethod: string;
}

export interface HamaTreatmentCard {
  optId: OptConditionId;
  title: string;
  type: string;
  confirm: string;
  quick: string;
  bio: string;
  mech: string;
  chem: string;
  chemicalStatus: string;
  irac: string;
  prevent: string;
  bioDetail?: string;
  chemContact?: string;
  chemSystemic?: string;
  contactBrands: PesticideBrandRecommendation[];
  systemicBrands: PesticideBrandRecommendation[];
  chemCaution?: string;
  moa?: string;
  evidence?: string;
  sources?: string;
}

export type HaraSpecificRow = [string, string, string, string, string, string, string, boolean];
export type HamaComparisonRow = [string, string, string, string];

export const DEF_CARD_DATA: DefVisualCard[] = [
  {
    "tag": "N",
    "cls": "tag-n",
    "title": "Nitrogen",
    "img": "/assets/dokter/visual-defN.jpg",
    "fieldImg": "/assets/dokter/field-N.jpg",
    "fieldNote": "Gambar tambahan pengguna untuk kategori Nitrogen. Gunakan sebagai pembanding visual bersama posisi pelepah, pola sebaran blok, dan verifikasi lapangan.",
    "symptom": "Pelepah tua memucat kuning-hijau relatif merata, sering disertai penurunan vigor.",
    "caveat": "Tidak spesifik terhadap N. Singkirkan genangan, kerusakan akar, kekeringan, dan kompetisi gulma.",
    "action": "Gunakan riwayat pemupukan dan analisis daun bila tersedia. Foto saja tidak mengubah dosis."
  },
  {
    "tag": "P",
    "cls": "tag-p",
    "title": "Fosfor",
    "img": "/assets/aistudio/Gemini_Generated_Image_ny4igkny4igkny4i_ab1403e2.jpeg",
    "fieldImg": "/assets/dokter/field-P.jpg",
    "fieldNote": "Foto lapangan pengguna: perbedaan vigor/ukuran antartanaman hanya kompatibel dengan growth depression. Ini tidak spesifik untuk P dan tidak boleh dipakai sebagai diagnosis P tanpa data blok, akar, tanah, serta analisis.",
    "symptom": "Tidak ada gejala daun yang khas. Petunjuk utama adalah pertumbuhan tertahan, tajuk/batang kurang berkembang, dan performa blok tertinggal.",
    "caveat": "Akar rusak, pemadatan, genangan, bibit lemah, penyakit, atau kompetisi dapat memberi tampilan sama.",
    "action": "Bandingkan tanaman/blok seumur dan verifikasi pH, tanah, riwayat P, akar, serta analisis daun/tanah."
  },
  {
    "tag": "K",
    "cls": "tag-k",
    "title": "Kalium",
    "img": "/assets/dokter/visual-defK.jpg",
    "fieldImg": "/assets/dokter/field_k_tm_1796808006847.jpg",
    "fieldNote": "Foto lapangan pembanding pada sawit menghasilkan (TM) yang menampilkan bercak kuning-oranye tidak beraturan (orange spotting) pada pinnae pelepah tua bawah sementara tajuk atas masih hijau. Tetap bedakan dari bercak daun patogenik, stres air, atau CCCVd-associated orange spotting menggunakan riwayat K, pola blok, dan analisis daun.",
    "symptom": "Orange spotting pada pinnae pelepah tua: bercak pucat kemudian kuning-oranye tidak beraturan yang dapat membesar/bergabung dan diikuti nekrosis pada kondisi berat.",
    "caveat": "Spesifisitas visual hanya sedang. Bedakan dari leaf spot, senesens, stres air/luka, variasi fisiologis, serta CCCVd-associated orange spotting pada konteks epidemiologis relevan.",
    "action": "Gunakan visual untuk skrining. Tahan keputusan koreksi sampai riwayat K, pola blok, pembeda penyakit, dan data analitik/SOP mendukung."
  },
  {
    "tag": "Mg",
    "cls": "tag-mg",
    "title": "Magnesium",
    "img": "/assets/dokter/visual-defMg.jpg",
    "fieldImg": "/assets/dokter/field-Mg.jpg",
    "fieldNote": "Foto lapangan pengguna menunjukkan pola yang relatif representatif untuk skrining Mg: pinnae tua yang lebih terpapar cahaya menguning-oranye sementara bagian ternaungi relatif lebih hijau. Tetap verifikasi kondisi blok dan status K:Mg.",
    "symptom": "Pinnae pada pelepah tua berubah kuning terang hingga oranye, lebih jelas pada bagian terpapar matahari, sementara bagian ternaungi dapat tetap hijau.",
    "caveat": "Relatif khas untuk skrining bila efek cahaya–naungan jelas, tetapi tetap singkirkan senesens, stres air, gangguan akar, dan ketidakseimbangan K:Mg.",
    "action": "Verifikasi pH, riwayat K/Mg, dan analisis daun. Pilih sumber Mg sesuai kondisi pH dan SOP."
  },
  {
    "tag": "B",
    "cls": "tag-b",
    "title": "Boron",
    "img": "/assets/dokter/visual-defB.jpg",
    "fieldImg": "/assets/dokter/field-B.jpg",
    "fieldNote": "Deformasi daun muda pada foto sangat kompatibel dengan gangguan B untuk tujuan skrining, tetapi tidak cukup untuk membuka tindakan koreksi. Wajib singkirkan Oryctes, spear rot, trauma growing point, dan penyebab deformasi pucuk lain.",
    "symptom": "Jaringan muda terdistorsi: hook leaf, crinkle leaf, fishbone leaf, daun baru pendek/kecil, atau rapuh.",
    "caveat": "Visual dapat cukup khas untuk skrining, tetapi diagnosis tindakan berbeda dari diagnosis visual. Kerusakan titik tumbuh dapat menyerupai B dan rentang aman B sempit.",
    "action": "Skrining visual boleh membangun dugaan; sebelum aplikasi B, verifikasi riwayat, pembeda biotik, SOP, dan bila relevan analisis/interpretasi agronom."
  },
  {
    "tag": "Cu/Zn",
    "cls": "tag",
    "title": "Gangguan mikronutrien pada gambut",
    "img": "/assets/dokter/visual_cu_gambut_1796808004676.jpg",
    "fieldImg": "/assets/dokter/field-Cu.jpg",
    "fieldNote": "Foto lapangan pengguna kompatibel dengan gangguan mikronutrien pada pertumbuhan muda, terutama dalam konteks gambut, tetapi tidak boleh dilabel sebagai Cu terkonfirmasi. Pada tahap visual, perlakukan Cu dan Zn sebagai satu sindrom diferensial sampai data analitik memisahkannya.",
    "symptom": "Pada gambut, daun/pelepah muda dapat menunjukkan klorosis dari bagian ujung, nekrosis progresif, dan pertumbuhan baru memendek. Pola Cu dan Zn dapat saling tumpang tindih.",
    "caveat": "Bedakan dari Fe/B, akar dan drainase terganggu, penyakit pucuk, serta stres gambut. Istilah peat-yellows tidak diikat eksklusif pada satu unsur.",
    "action": "Gunakan label sementara Cu/Zn suspected micronutrient disorder. Konfirmasi analisis daun/tanah dan konteks blok sebelum menetapkan Cu atau Zn."
  },
  {
    "tag": "Cu/Zn",
    "cls": "tag",
    "title": "Diferensial Cu/Zn",
    "img": "/assets/dokter/visual_cu_zn_diff_1796808006233.jpg",
    "fieldImg": "/assets/dokter/field-Zn.jpg",
    "fieldNote": "Foto ini tidak cukup spesifik untuk disebut defisiensi Zn. Gunakan sebagai pembanding Cu/Zn/Fe dan gangguan akar/drainase pada daun muda. Identitas unsur baru ditetapkan setelah analisis dan konteks agronomi konsisten.",
    "symptom": "Klorosis atau kematian ujung daun muda dan pemendekan pertumbuhan baru dapat masuk pola gangguan Cu/Zn, tetapi visual tidak dapat memisahkan kedua unsur secara andal.",
    "caveat": "Cu, Zn, Fe, B, akar, drainase, dan penyakit pucuk dapat tumpang tindih. Jangan memakai rosette/spear rapat sebagai bukti tunggal Zn.",
    "action": "Pada visual, berhenti di kategori Cu/Zn suspected micronutrient disorder; pisahkan Cu atau Zn hanya setelah data analitik dan evaluasi program N-P-K/pH/akar."
  }
];

export const HARA_DIAGNOSIS_DATA: Record<HaraNutrientId, HaraDiagnosisProtocol> = {
  "N": {
    "name": "Nitrogen (N)",
    "short": "Pelepah tua pucat-kuning relatif merata dan vigor menurun.",
    "position": "Pelepah tua",
    "mobility": "Mobile",
    "specificity": "Sedang",
    "visualConfidence": "Sedang bila pola bertahap dan penyebab akar/air tersingkir.",
    "differential": "Genangan, akar rusak, kekeringan, naungan berat, kompetisi gulma, penyakit akar.",
    "expert": "N mobile sehingga kekurangan cenderung tampak lebih dahulu pada jaringan tua. Interpretasi harus dikaitkan dengan pola blok, produksi, riwayat pupuk, drainase, dan analisis daun.",
    "materials": "Urea atau sumber N lain sesuai program kebun; bentuk dan dosis mengikuti SOP lokal.",
    "safeAction": "Perbaiki faktor pembatas seperti gulma/drainase. Jangan menaikkan N hanya dari warna daun. Gunakan riwayat aplikasi dan analisis daun bila tersedia.",
    "monitor": "Pantau perkembangan pelepah baru pada periode pertumbuhan berikutnya dan evaluasi ulang status hara mengikuti jadwal leaf sampling kebun; jangan memakai 6–8 minggu sebagai interval biologis universal.",
    "checks": [
      {
        "q": "Gejala terutama dimulai pada pelepah tua/bawah.",
        "w": 2,
        "sign": "Posisi sesuai unsur mobile."
      },
      {
        "q": "Warna pucat-kuning relatif merata, bukan lesi terlokalisasi.",
        "w": 2,
        "sign": "Pola mendukung N."
      },
      {
        "q": "Riwayat pemupukan/produksi membuat pasokan N rendah masuk akal.",
        "w": 1,
        "sign": "Konteks agronomi."
      },
      {
        "q": "Drainase dan akar tidak menunjukkan gangguan berat.",
        "w": 1,
        "sign": "Menyingkirkan penyebab non-hara."
      },
      {
        "q": "Ada genangan berat, akar busuk, lubang gerekan, busuk pucuk, atau penyakit sistemik.",
        "w": 4,
        "sign": "Red flag non-hara.",
        "red": true
      },
      {
        "q": "Analisis daun dan interpretasi SOP/lab mendukung N rendah.",
        "w": 4,
        "sign": "Konfirmasi analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": false,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Woittiez et al. 2016 (WUR/SNV)"
  },
  "P": {
    "name": "Fosfor (P)",
    "short": "Tidak mempunyai gejala daun yang spesifik; dugaan berasal dari pertumbuhan tertahan dan performa blok.",
    "position": "Seluruh tanaman/blok",
    "mobility": "Mobile, tetapi diagnosis visual tidak khas",
    "specificity": "Rendah",
    "visualConfidence": "Rendah secara visual; konfirmasi tanah/daun sangat penting.",
    "differential": "Akar rusak, pemadatan, genangan, bibit lemah, kompetisi, penyakit, pH/kemasaman.",
    "expert": "Literatur kelapa sawit menekankan bahwa P tidak menghasilkan gejala foliar yang diagnostik. Pertumbuhan lambat atau batang/tajuk kurang berkembang hanya petunjuk konteks.",
    "materials": "Rock phosphate, TSP, SP-36, atau sumber P lain sesuai pH, tanah, dan SOP setempat.",
    "safeAction": "Bandingkan dengan blok seumur. Periksa akar, pemadatan, drainase, dan pH. Koreksi P hanya setelah konteks tanah, riwayat pupuk, dan data analitik mendukung.",
    "monitor": "Evaluasi pertumbuhan beberapa bulan dan gunakan tren analisis daun/tanah, bukan perubahan warna sesaat.",
    "checks": [
      {
        "q": "Tanaman/blok tertinggal pertumbuhannya dibanding blok seumur dengan manajemen serupa.",
        "w": 2,
        "sign": "Growth depression sebagai petunjuk, bukan gejala spesifik."
      },
      {
        "q": "Batang/tajuk tampak kurang berkembang tanpa pola lesi daun diagnostik.",
        "w": 1,
        "sign": "Konteks morfologi."
      },
      {
        "q": "Riwayat tanah/pupuk membuat ketersediaan P rendah masuk akal.",
        "w": 2,
        "sign": "Konteks tanah."
      },
      {
        "q": "Akar, drainase, pemadatan, dan penyakit tidak lebih menjelaskan pertumbuhan tertahan.",
        "w": 2,
        "sign": "Diagnosis eksklusi."
      },
      {
        "q": "Akar rusak, genangan, pemadatan, penyakit, atau masalah establishment jelas.",
        "w": 4,
        "sign": "Red flag non-P.",
        "red": true
      },
      {
        "q": "Analisis daun/tanah dan interpretasi setempat mendukung P rendah.",
        "w": 5,
        "sign": "Konfirmasi analitik diperlukan.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": true,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Woittiez et al. 2016 (WUR/SNV)"
  },
  "K": {
    "name": "Kalium (K)",
    "short": "Orange spotting pada pinnae pelepah tua, dapat berkembang menjadi nekrosis/pengeringan ujung.",
    "position": "Pelepah tua",
    "mobility": "Mobile",
    "specificity": "Sedang",
    "visualConfidence": "Sedang untuk skrining; rendah untuk keputusan koreksi tanpa data pendukung.",
    "differential": "Kompleks bercak daun, CCCVd-associated orange spotting pada wilayah/material berisiko, kekeringan, luka mekanis, senesens, dan variasi fisiologis/genetik.",
    "expert": "K mobile dan gejala klasik berawal pada pelepah tua. Orange spotting K harus dibedakan dari lesi penyakit dan penyebab orange spotting lain. MPOB mendokumentasikan CCCVd sebagai penyebab orange spotting disease di perkebunan komersial Malaysia; karena bukti tersebut tidak otomatis menunjukkan prevalensi di Indonesia, gunakan sebagai diferensial kontekstual, bukan diagnosis default.",
    "materials": "KCl/MOP atau sumber K lain sesuai SOP; jangkos matang dapat berkontribusi K tetapi kandungannya bervariasi.",
    "safeAction": "Validasi posisi pelepah, morfologi orange spotting, pola blok, riwayat K/hasil panen, leaf spot, dan bila relevan risiko CCCVd. Koreksi K hanya setelah data analitik/SOP mendukung; jangan memakai orange spotting sebagai bukti tunggal.",
    "monitor": "Pantau perkembangan pada pelepah baru dan gunakan analisis daun untuk respons status hara.",
    "checks": [
      {
        "q": "Bercak dominan pada pelepah tua/bawah-tengah.",
        "w": 2,
        "sign": "Posisi sesuai K mobile."
      },
      {
        "q": "Bintik pucat berkembang menjadi kuning-oranye/orange spotting.",
        "w": 3,
        "sign": "Pola klasik K."
      },
      {
        "q": "Lesi tidak mempunyai pusat abu-abu/nekrotik berbatas tajam atau tanda patogen yang jelas.",
        "w": 2,
        "sign": "Menyingkirkan leaf spot."
      },
      {
        "q": "Riwayat hasil tinggi, tanah ringan/pencucian, atau K rendah mendukung.",
        "w": 1,
        "sign": "Konteks agronomi."
      },
      {
        "q": "Bercak berupa lesi aktif yang berbatas jelas, cepat menyebar, atau disertai tanda penyakit.",
        "w": 4,
        "sign": "Red flag penyakit daun.",
        "red": true
      },
      {
        "q": "Analisis daun dan interpretasi setempat mendukung K rendah.",
        "w": 4,
        "sign": "Konfirmasi analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": false,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Woittiez et al. 2016 (WUR/SNV); Ahmad Zairun Madihah et al. 2020 (MPOB/JOPR, CCCVd differential)"
  },
  "Mg": {
    "name": "Magnesium (Mg)",
    "short": "Pinnae pelepah tua kuning terang hingga oranye, lebih jelas pada bagian terpapar cahaya; bagian ternaungi dapat tetap hijau.",
    "position": "Pelepah tua",
    "mobility": "Mobile",
    "specificity": "Relatif khas untuk skrining bila efek paparan cahaya–naungan jelas",
    "visualConfidence": "Sedang-cukup kuat untuk skrining; tetap bukan diagnosis tunggal.",
    "differential": "Senesens, stres air, gangguan akar, penyakit sistemik, ketidakseimbangan K:Mg.",
    "expert": "Pola khas Mg pada kelapa sawit bukan sekadar “interveinal chlorosis”. Perbedaan antara pinnae terpapar cahaya dan ternaungi pada pelepah tua adalah pembeda lapang penting. K tinggi dapat menekan status Mg.",
    "materials": "Kieserit atau dolomit sesuai kebutuhan Mg, pH tanah, dan SOP setempat.",
    "safeAction": "Cek pH, riwayat K/Mg, pola paparan cahaya, dan analisis daun. Hindari menaikkan K tanpa mengevaluasi Mg.",
    "monitor": "Amati pelepah yang berkembang setelah koreksi dan evaluasi status daun pada siklus sampling berikut.",
    "checks": [
      {
        "q": "Gejala dimulai pada pelepah tua.",
        "w": 2,
        "sign": "Posisi sesuai Mg mobile."
      },
      {
        "q": "Pinnae terpapar cahaya lebih kuning/oranye daripada pinnae ternaungi.",
        "w": 3,
        "sign": "Pembeda lapang khas Mg."
      },
      {
        "q": "Bagian ternaungi atau pelepah lebih muda relatif lebih hijau.",
        "w": 2,
        "sign": "Pola mendukung Mg."
      },
      {
        "q": "Riwayat K tinggi atau status Mg tanah/daun rendah masuk akal.",
        "w": 1,
        "sign": "Konteks antagonisme K:Mg."
      },
      {
        "q": "Ada tajuk kolaps, pangkal membusuk, akar rusak berat, atau tanda penyakit sistemik.",
        "w": 4,
        "sign": "Red flag non-hara.",
        "red": true
      },
      {
        "q": "Analisis daun/pH dan interpretasi K:Mg setempat mendukung Mg rendah.",
        "w": 4,
        "sign": "Konfirmasi analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": false,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Woittiez et al. 2016 (WUR/SNV)"
  },
  "B": {
    "name": "Boron (B)",
    "short": "Daun muda terdistorsi: hook leaf, crinkle leaf, fishbone leaf, daun baru pendek/rapuh, atau little-leaf-like.",
    "position": "Daun muda/pucuk",
    "mobility": "Relatif tidak mobile",
    "specificity": "Sedang",
    "visualConfidence": "Sedang bila pola khas dan kerusakan titik tumbuh tersingkir.",
    "differential": "Oryctes rhinoceros, spear rot, trauma titik tumbuh, gangguan perkembangan pucuk.",
    "expert": "B berperan pada jaringan tumbuh sehingga defisiensi tampak pada daun muda. Beberapa pola “little leaf” dapat tumpang tindih dengan kerusakan growing point, sehingga pemeriksaan pucuk wajib.",
    "materials": "Borate/borax/boric source sesuai SOP dan produk; rentang aman sempit sehingga dosis harus konservatif dan tervalidasi.",
    "safeAction": "Periksa titik tumbuh, bekas gerekan, potongan V, bau/busuk spear, dan riwayat aplikasi B. Visual dapat cukup untuk skrining, tetapi tindakan koreksi B ditahan sampai pembeda biotik disingkirkan dan rekomendasi teknis/SOP mendukung.",
    "monitor": "Pantau pelepah baru yang terbentuk, bukan daun lama yang sudah terdistorsi.",
    "checks": [
      {
        "q": "Gejala dominan pada daun muda/pucuk.",
        "w": 2,
        "sign": "Posisi sesuai B."
      },
      {
        "q": "Ada hook/crinkle/fishbone atau deformasi leaflet baru yang khas.",
        "w": 3,
        "sign": "Pola mendukung B."
      },
      {
        "q": "Tidak ada bekas gerekan Oryctes atau potongan V khas pada daun muda.",
        "w": 2,
        "sign": "Menyingkirkan hama."
      },
      {
        "q": "Spear tidak busuk/berbau dan tidak mudah dicabut.",
        "w": 2,
        "sign": "Menyingkirkan spear rot."
      },
      {
        "q": "Ada gerekan/potongan V atau spear busuk, berbau, mudah dicabut.",
        "w": 5,
        "sign": "Red flag kerusakan titik tumbuh.",
        "red": true
      },
      {
        "q": "Analisis daun/riwayat aplikasi dan rekomendasi agronom mendukung B rendah.",
        "w": 4,
        "sign": "Konfirmasi teknis/analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": false,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Ginting & Pane 2023 (PPKS/IOPRI)"
  },
  "CuZn": {
    "name": "Gangguan mikronutrien Cu/Zn pada gambut",
    "short": "Klorosis/nekrosis pada pertumbuhan muda dan pelepah baru memendek dapat kompatibel dengan gangguan Cu/Zn pada gambut, tetapi unsur tidak dapat dipisahkan aman dari visual saja.",
    "position": "Daun muda/pelepah muda",
    "mobility": "Cu/Zn relatif tidak mobile pada pola lapang",
    "specificity": "Rendah untuk sindrom; sangat rendah untuk memisahkan Cu dari Zn",
    "visualConfidence": "Rendah untuk skrining gangguan mikronutrien; sangat rendah untuk identifikasi unsur.",
    "differential": "Fe atau B rendah, gangguan akar/drainase, penyakit pucuk, stres gambut, serta ketidakseimbangan program N-P-K.",
    "expert": "Pada tahap visual, Cu dan Zn diperlakukan sebagai satu sindrom diferensial terutama pada gambut. Setelah analisis jaringan/tanah dan konteks agronomi tersedia, barulah klasifikasikan Cu rendah, Zn rendah, kombinasi keduanya, atau penyebab non-Cu/Zn. Tohiruddin et al. menunjukkan program N/P/K dapat memengaruhi konsentrasi Cu/Zn daun sehingga seluruh profil hara harus dibaca bersama.",
    "materials": "Tidak ada bahan koreksi default pada tahap sindrom. CuSO₄, ZnSO₄, atau formulasi lain hanya dipertimbangkan setelah unsur penyebab teridentifikasi dan SOP/agronom mendukung.",
    "safeAction": "Jangan memilih Cu atau Zn dari foto. Periksa gambut/jenis tanah, akar, drainase, pH, program N-P-K, dan lakukan analisis daun/tanah sebelum koreksi mikronutrien.",
    "monitor": "Pantau pelepah muda baru setelah tindakan berbasis data dan ulangi analisis sesuai SOP; jangan menilai perbaikan dari jaringan lama yang sudah nekrotik.",
    "checks": [
      {
        "q": "Gejala dominan mengenai daun atau pelepah muda.",
        "w": 2,
        "sign": "Posisi kompatibel dengan gangguan mikronutrien."
      },
      {
        "q": "Ada klorosis dari bagian ujung, nekrosis progresif, atau pertumbuhan pelepah baru memendek.",
        "w": 2,
        "sign": "Pola kompatibel tetapi tidak spesifik."
      },
      {
        "q": "Blok gambut/organik atau riwayat hara mikro membuat Cu/Zn rendah masuk akal.",
        "w": 2,
        "sign": "Konteks lokasi mendukung."
      },
      {
        "q": "Akar, drainase, Fe/B, dan penyakit pucuk sudah dievaluasi.",
        "w": 2,
        "sign": "Diagnosis diferensial diperlukan."
      },
      {
        "q": "Ada akar rusak berat, genangan, rayap, busuk pucuk, atau penyakit aktif yang dapat berdampingan/lebih dominan.",
        "w": 4,
        "sign": "Faktor pembeda atau koeksis.",
        "red": true
      },
      {
        "q": "Analisis daun/tanah dan interpretasi setempat mendukung Cu dan/atau Zn rendah.",
        "w": 5,
        "sign": "Konfirmasi analitik untuk memisahkan unsur.",
        "expert": true,
        "confirm": true
      }
    ],
    "screeningConfirmationRequired": false,
    "treatmentConfirmationRequired": true,
    "evidence": "Woittiez et al. 2016 (WUR/SNV); Tohiruddin et al. 2010 (MPOB/JOPR); Fairhurst et al. 2005 (Cu)"
  },
  "Cu": {
    "name": "Tembaga (Cu)",
    "short": "Daun muda dapat menunjukkan klorosis/bercak klorotik, lalu nekrosis ujung/margin pada kasus berat; pelepah baru dapat memendek, terutama pada gambut.",
    "position": "Daun muda/pelepah muda",
    "mobility": "Relatif tidak mobile",
    "specificity": "Rendah",
    "visualConfidence": "Rendah; konfirmasi analitik sangat dianjurkan.",
    "differential": "Zn/Fe rendah, gangguan akar, drainase buruk, rayap, penyakit pucuk, stres gambut.",
    "expert": "Cu rendah dikenal penting pada gambut. Gejala visualnya tumpang tindih dengan hara mikro lain sehingga aplikasi Cu tanpa analisis berisiko salah diagnosis.",
    "materials": "CuSO₄ atau formulasi Cu lain hanya sesuai rekomendasi agronom/SOP dan hasil analisis.",
    "safeAction": "Prioritaskan analisis daun/tanah, kondisi gambut, akar, dan drainase. Jangan memakai foto tunggal untuk memutuskan aplikasi Cu.",
    "monitor": "Pantau pertumbuhan pelepah baru setelah tindakan yang berbasis rekomendasi, serta ulangi analisis sesuai SOP.",
    "checks": [
      {
        "q": "Gejala terutama mengenai daun/pelepah yang lebih muda.",
        "w": 2,
        "sign": "Posisi mendukung Cu."
      },
      {
        "q": "Ada klorosis/bercak klorotik atau nekrosis ujung/margin pada daun muda.",
        "w": 2,
        "sign": "Pola kompatibel tetapi tidak spesifik."
      },
      {
        "q": "Blok berada di gambut/organik atau punya riwayat masalah Cu.",
        "w": 2,
        "sign": "Konteks kuat."
      },
      {
        "q": "Akar dan drainase tidak lebih menjelaskan gejala.",
        "w": 1,
        "sign": "Menyingkirkan faktor non-hara."
      },
      {
        "q": "Ada akar rusak berat, genangan, rayap, busuk pucuk, atau penyakit aktif.",
        "w": 4,
        "sign": "Red flag non-Cu.",
        "red": true
      },
      {
        "q": "Analisis daun/tanah secara spesifik mendukung Cu rendah.",
        "w": 5,
        "sign": "Konfirmasi analitik wajib untuk status kuat.",
        "expert": true,
        "confirm": true
      }
    ],
    "simpleHidden": true,
    "screeningConfirmationRequired": true,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI); Woittiez et al. 2016 (WUR/SNV); Tohiruddin et al. 2010 (MPOB/JOPR)"
  },
  "Zn": {
    "name": "Seng (Zn)",
    "short": "Gangguan daun muda pada gambut dapat berupa klorosis/kematian ujung dan pemendekan pertumbuhan baru, tetapi pola visual sangat tumpang tindih dengan Cu.",
    "position": "Daun muda/pelepah muda",
    "mobility": "Relatif tidak mobile",
    "specificity": "Sangat rendah",
    "visualConfidence": "Sangat rendah secara visual; jangan diagnosis dari foto tunggal.",
    "differential": "Cu rendah, Fe rendah, B rendah, P tidak seimbang, gangguan akar/drainase, penyakit pucuk.",
    "expert": "Literatur lapang menempatkan Zn sebagai diagnosis yang perlu kehati-hatian. Pada gambut, pola “peat yellows” dapat melibatkan Cu dan Zn, sehingga pemisahan visual saja tidak andal.",
    "materials": "ZnSO₄ atau formulasi Zn hanya bila hasil analisis dan SOP lokal mendukung.",
    "safeAction": "Jangan memakai “rosette/spear rapat” sebagai bukti tunggal Zn. Verifikasi analisis daun/tanah, Cu, P, pH, akar, dan drainase.",
    "monitor": "Pantau daun muda baru setelah koreksi berbasis data, bukan perubahan pada jaringan lama.",
    "checks": [
      {
        "q": "Gejala mengenai daun/pelepah muda.",
        "w": 1,
        "sign": "Posisi kompatibel."
      },
      {
        "q": "Ada klorosis atau kematian ujung pada leaflet muda dengan pertumbuhan baru memendek.",
        "w": 2,
        "sign": "Pola kompatibel, tidak diagnostik."
      },
      {
        "q": "Konteks gambut atau riwayat hara mikro membuat Zn rendah masuk akal.",
        "w": 2,
        "sign": "Konteks lokasi."
      },
      {
        "q": "Cu, Fe, B, akar, dan drainase sudah dievaluasi.",
        "w": 2,
        "sign": "Diagnosis eksklusi."
      },
      {
        "q": "Ada penyakit pucuk, akar rusak berat, atau penyebab lain yang lebih kuat.",
        "w": 4,
        "sign": "Red flag non-Zn.",
        "red": true
      },
      {
        "q": "Analisis daun/tanah secara spesifik mendukung Zn rendah.",
        "w": 6,
        "sign": "Konfirmasi analitik wajib.",
        "expert": true,
        "confirm": true
      }
    ],
    "simpleHidden": true,
    "screeningConfirmationRequired": true,
    "treatmentConfirmationRequired": true,
    "evidence": "Woittiez et al. 2016 (WUR/SNV); Tohiruddin et al. 2010 (MPOB/JOPR)"
  },
  "Fe": {
    "name": "Besi (Fe)",
    "short": "Klorosis pada daun termuda, sering interveinal, tetapi defisiensi Fe pada sawit relatif jarang dan sangat dipengaruhi pH/akar.",
    "position": "Daun termuda",
    "mobility": "Tidak mobile",
    "specificity": "Rendah",
    "visualConfidence": "Rendah; perlu pH, akar, dan analisis.",
    "differential": "Zn/Mn/Cu rendah, pH tinggi, tanah berkapur, gangguan akar, genangan.",
    "expert": "Fe termasuk gangguan hara yang didokumentasikan pada sawit, namun kondisi akar dan pH sangat menentukan ketersediaannya.",
    "materials": "Sumber Fe/kelat Fe hanya setelah penyebab pH/akar dinilai dan SOP mendukung.",
    "safeAction": "Periksa pH, akar, dan genangan terlebih dahulu. Jangan mengobati klorosis daun muda dengan Fe tanpa konfirmasi.",
    "monitor": "Pantau daun termuda yang terbentuk setelah perbaikan faktor penyebab.",
    "checks": [
      {
        "q": "Klorosis paling jelas pada daun termuda.",
        "w": 2,
        "sign": "Posisi sesuai Fe tidak mobile."
      },
      {
        "q": "Klorosis cenderung interveinal tanpa lesi penyakit yang jelas.",
        "w": 2,
        "sign": "Pola kompatibel Fe."
      },
      {
        "q": "pH tinggi/berkapur atau masalah ketersediaan Fe masuk akal.",
        "w": 1,
        "sign": "Konteks kimia tanah."
      },
      {
        "q": "Akar dan drainase sudah dinilai.",
        "w": 1,
        "sign": "Faktor akar penting."
      },
      {
        "q": "Akar tergenang/rusak atau penyakit pucuk lebih kuat menjelaskan gejala.",
        "w": 4,
        "sign": "Red flag non-Fe.",
        "red": true
      },
      {
        "q": "Analisis daun/tanah dan konteks pH mendukung Fe rendah.",
        "w": 5,
        "sign": "Konfirmasi analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "simpleHidden": true,
    "screeningConfirmationRequired": true,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI)"
  },
  "S": {
    "name": "Sulfur (S)",
    "short": "Klorosis relatif seragam pada daun muda dapat terjadi, tetapi gejalanya tidak spesifik dan lebih jarang digunakan sebagai diagnosis visual lapang.",
    "position": "Daun muda",
    "mobility": "Relatif kurang mobile pada gejala lapang",
    "specificity": "Rendah",
    "visualConfidence": "Rendah; perlu analisis dan riwayat sumber S.",
    "differential": "N rendah, Fe rendah, gangguan akar, pencucian, penyakit/stres umum.",
    "expert": "S termasuk gangguan hara yang didokumentasikan, tetapi diagnosis visual tunggal lemah. Perbandingan dengan N penting karena N umumnya lebih dahulu tampak pada pelepah tua.",
    "materials": "Sumber pupuk mengandung S sesuai program kebun dan rekomendasi analitik.",
    "safeAction": "Evaluasi N, akar, riwayat sumber pupuk, dan analisis jaringan sebelum koreksi S.",
    "monitor": "Pantau daun muda baru dan gunakan analisis daun bila tindakan dilakukan.",
    "checks": [
      {
        "q": "Klorosis relatif seragam lebih nyata pada daun muda.",
        "w": 2,
        "sign": "Posisi kompatibel S."
      },
      {
        "q": "Daun tua tidak menunjukkan pola N yang lebih kuat.",
        "w": 1,
        "sign": "Pembeda dari N."
      },
      {
        "q": "Riwayat sumber pupuk/pencucian membuat S rendah masuk akal.",
        "w": 1,
        "sign": "Konteks agronomi."
      },
      {
        "q": "Tidak ada lesi/pucuk busuk/akar terganggu berat.",
        "w": 1,
        "sign": "Menyingkirkan non-hara."
      },
      {
        "q": "Ada penyakit aktif, genangan, atau kerusakan akar berat.",
        "w": 4,
        "sign": "Red flag non-S.",
        "red": true
      },
      {
        "q": "Analisis jaringan/tanah mendukung status S rendah.",
        "w": 5,
        "sign": "Konfirmasi analitik.",
        "expert": true,
        "confirm": true
      }
    ],
    "simpleHidden": true,
    "screeningConfirmationRequired": true,
    "treatmentConfirmationRequired": true,
    "evidence": "Fairhurst et al. 2005 (CIRAD/PPI)"
  }
};

export const HARA_SPECIFIC_ROWS: HaraSpecificRow[] = [
  [
    "N",
    "Klorosis pucat-kuning relatif merata",
    "Pelepah tua",
    "Pola bertahap; bukan lesi lokal",
    "Genangan, akar rusak, kekeringan, gulma/naungan",
    "Sedang",
    "Sedang",
    false
  ],
  [
    "P",
    "Tidak ada gejala daun spesifik; pertumbuhan tertahan hanya petunjuk",
    "Seluruh tanaman/blok",
    "Harus didukung data blok, akar, tanah/daun, dan riwayat pupuk",
    "Akar rusak, pemadatan, genangan, bibit lemah, penyakit",
    "Rendah",
    "Rendah",
    false
  ],
  [
    "K",
    "Orange spotting/bercak kuning-oranye tidak beraturan pada daun tua",
    "Pelepah tua",
    "Gunakan sebagai skrining; cek morfologi lesi, pola blok, dan konteks epidemiologis",
    "Leaf spot, CCCVd-associated orange spotting pada konteks relevan, kekeringan, senesens/luka",
    "Sedang",
    "Sedang untuk skrining",
    false
  ],
  [
    "Mg",
    "Kuning terang hingga oranye pada pinnae tua yang terpapar cahaya",
    "Pelepah tua",
    "Pinnae ternaungi/pelepah muda relatif lebih hijau",
    "Senesens, stres air, gangguan akar, ketidakseimbangan K:Mg",
    "Relatif khas bila efek naungan jelas",
    "Sedang-cukup kuat untuk skrining",
    false
  ],
  [
    "B",
    "Hook/crinkle/fishbone; daun muda pendek, rapuh, atau little-leaf-like",
    "Daun muda/pucuk",
    "Skrining visual dapat kuat setelah kerusakan growing point disingkirkan; tindakan tetap perlu verifikasi",
    "Oryctes, spear rot, trauma mekanis",
    "Sedang",
    "Skrining sedang; koreksi wajib tervalidasi",
    false
  ],
  [
    "Cu/Zn",
    "Klorosis/nekrosis daun muda dan pertumbuhan baru memendek pada gambut",
    "Daun muda/pelepah muda",
    "Visual hanya untuk sindrom Cu/Zn; analisis diperlukan untuk memisahkan unsur",
    "Fe/B, akar, drainase, penyakit pucuk, stres gambut",
    "Rendah untuk sindrom; sangat rendah untuk unsur",
    "Rendah",
    false
  ],
  [
    "Cu (Mode Pakar)",
    "Klorosis/bercak klorotik daun muda, nekrosis ujung/margin pada kasus berat",
    "Daun muda",
    "Konteks gambut + konfirmasi analitik spesifik Cu",
    "Zn/Fe, akar, drainase, rayap",
    "Rendah",
    "Rendah tanpa analisis",
    true
  ],
  [
    "Zn (Mode Pakar)",
    "Klorosis/kematian ujung daun muda dan pertumbuhan baru memendek pada konteks tertentu",
    "Daun muda",
    "Visual tidak cukup memisahkan Zn dari Cu; analisis wajib untuk status kuat",
    "Cu/Fe/B, akar, drainase, penyakit pucuk",
    "Sangat rendah",
    "Sangat rendah tanpa analisis",
    true
  ],
  [
    "Fe (Mode Pakar)",
    "Klorosis daun termuda, sering interveinal",
    "Daun termuda",
    "Kaitkan dengan pH/akar dan analisis",
    "Zn/Mn/Cu, pH tinggi, akar terganggu",
    "Rendah",
    "Rendah tanpa analisis",
    true
  ],
  [
    "S (Mode Pakar)",
    "Klorosis relatif seragam pada daun muda",
    "Daun muda",
    "Bandingkan dengan N dan gunakan riwayat sumber S/analisis",
    "N rendah, Fe rendah, akar/stres umum",
    "Rendah",
    "Rendah tanpa analisis",
    true
  ]
];

export const LEAF_SAMPLING_STEPS = [
  {
    step: 1,
    title: "Frond referensi",
    body: "Untuk tanaman menghasilkan, frond #17 lazim digunakan sebagai frond referensi. WUR menekankan bahwa pengenalan frond 0/1/17 membutuhkan pelatihan lapangan dari personel berpengalaman.",
  },
  {
    step: 2,
    title: "Cegah kontaminasi",
    body: "Gunakan alat bersih. Setelah dipotong, frond jangan diletakkan di tanah terbuka karena tanah atau residu pupuk dapat mengontaminasi sampel. Bersihkan leaflet sesuai metode laboratorium/SOP yang digunakan.",
  },
  {
    step: 3,
    title: "Jumlah leaflet bukan angka universal",
    body: "WUR memberi contoh rutin 12 leaflet per frond, enam di tiap sisi rachis pada posisi standar. Sugianto et al. (2023) memakai 30 leaflet/frond saat pengembangan metode untuk menjamin massa analitik, lalu enam leaflet dari frond #17 per palma pada survei 973 kebun dan membuat satu sampel komposit per kebun. Ikuti protokol yang dipilih, jangan mencampur metode.",
  },
  {
    step: 4,
    title: "Representasi blok",
    body: "Pilih palma sampel sesuai rancangan sampling, hindari kontaminasi, dan catat blok, umur tanaman, tanggal, kondisi abnormal, serta riwayat pemupukan. Jumlah palma sampel dan cara komposit mengikuti SOP estate atau rancangan penelitian, bukan angka tunggal untuk semua kebun.",
  },
];

export const HARA_REFERENCES: Array<{ citation: string; url?: string; linkLabel?: string }> = [
  {
    "citation": "Backbone diagnosis: Fairhurst, T., Caliman, J.-P., Härdter, R., & Witt, C. (2005). <em>Oil Palm: Nutrient Disorders and Nutrient Management: Diagnosis, Causes, Prevention, Treatment</em>. PPI & CIRAD-CP, 124 p.",
    "url": "https://publications.cirad.fr/une_notice.php?dk=528110",
    "linkLabel": "CIRAD Publications"
  },
  {
    "citation": "Pedoman lapang & sampling: Woittiez, L. S., Haryono, S., Turhina, S., Dani, H., Dukan, T. P., & Smit, H. H. (2016). <em>Smallholder Oil Palm Handbook, Module 4: Fertiliser Application</em>, 3rd ed. Wageningen University & Research and SNV.",
    "url": "https://perennialcrops.wur.nl/system/files/Module%204%20-%203rd%20edition%20-%202016-08.pdf",
    "linkLabel": "WUR handbook"
  },
  {
    "citation": "Validasi Indonesia & leaf sampling: Sugianto, H., Monzon, J. P., Pradiko, I., et al. (2023). First things first: Widespread nutrient deficiencies limit yields in smallholder oil palm fields. <em>Agricultural Systems</em>, 210, 103709. DOI: 10.1016/j.agsy.2023.103709.",
    "url": "https://doi.org/10.1016/j.agsy.2023.103709",
    "linkLabel": "DOI"
  },
  {
    "citation": "Interaksi makro–mikro: Tohiruddin, L., Tandiono, J., Silalahi, A. J., Prabowo, N. E., & Foster, H. L. (2010). Effects of N, P and K fertilizers on leaf trace element levels of oil palm in Sumatra. <em>Journal of Oil Palm Research</em>, 22(3), 869–877.",
    "url": "https://jopr.mpob.gov.my/effects-of-n-p-and-k-fertilizers-on-leaf-trace-element-levels-of-oil-palm-in-sumatra/",
    "linkLabel": "MPOB JOPR"
  },
  {
    "citation": "Boron, sumber Indonesia: Ginting, E. N., & Pane, R. D. P. (2023). Boron – hara mikro esensial untuk tanaman kelapa sawit. <em>Warta PPKS</em>, 28(2), 71–84. DOI: 10.22302/iopri.war.warta.v28i2.105.",
    "url": "https://warta.iopri.org/index.php/Warta/article/view/105",
    "linkLabel": "PPKS/IOPRI"
  },
  {
    "citation": "Diferensial orange spotting K: Ahmad Zairun Madihah, Mohamed Maizatul-Suriza, & Abu Seman Idris. (2020). Reverse transcription loop-mediated isothermal amplification (RT-LAMP) for detection of coconut cadang-cadang viroid (CCCVd) variants in oil palm. <em>Journal of Oil Palm Research</em>, 32(3), 453–463. DOI: 10.21894/jopr.2020.0049.",
    "url": "https://jopr.mpob.gov.my/reverse-transcription-loop-mediated-isothermal-amplification-rt-lamp-for-detection-of-coconut-cadang-cadang-viroid-cccvd-variants-in-oil-palm/",
    "linkLabel": "MPOB JOPR"
  },
  {
    "citation": "Norma hara spesifik lokasi: Manorama, K., Behera, S. K., & Suresh, K. (2021). Establishing optimal nutrient norms in leaf and soil for oil palm in India. <em>Industrial Crops and Products</em>, 174, 114223. DOI: 10.1016/j.indcrop.2021.114223.",
    "url": "https://doi.org/10.1016/j.indcrop.2021.114223",
    "linkLabel": "DOI"
  }
];

export const HAMA_VISUAL_DATA: HamaVisualCard[] = [
  {
    "title": "Bercak daun (termasuk Pestalotiopsis/kompleks bercak daun)",
    "img": "/assets/dokter/visual-pestalotiopsis.jpg",
    "badge": "Penyakit daun",
    "gejala": "Bercak oval cokelat oranye, lesi gelap, pusat abu-abu, atau titik hitam.",
    "cek": "Bedakan dari dugaan K rendah. Cek luka daun, kelembapan tinggi, dan penyebaran cepat."
  },
  {
    "title": "Ganoderma",
    "img": "/assets/dokter/visual-ganoderma.jpg",
    "badge": "Penyakit pangkal",
    "gejala": "Tajuk turun, pelepah sengkleh, pangkal melunak, akar membusuk, atau tubuh buah jamur.",
    "cek": "Daun kuning saja tidak cukup. Periksa pangkal batang dan akar."
  },
  {
    "title": "Oryctes rhinoceros",
    "img": "/assets/dokter/visual-oryctes.jpg",
    "badge": "Hama titik tumbuh",
    "gejala": "Daun muda rusak, potongan V atau segitiga, lubang gerekan di pucuk.",
    "cek": "Jangan langsung dibaca sebagai boron rendah. Cek titik tumbuh dan bahan organik lapuk."
  },
  {
    "title": "Busuk pucuk",
    "img": "/assets/dokter/visual-busukPucuk.jpg",
    "badge": "Penyakit pucuk",
    "gejala": "Pucuk berlendir, bau, jaringan hitam membusuk, atau daun tombak mudah dicabut.",
    "cek": "Prioritaskan tindakan cepat karena titik tumbuh sangat menentukan keselamatan tanaman."
  },
  {
    "title": "Ulat api",
    "img": "/assets/dokter/visual-ulatApi.jpg",
    "badge": "Hama pemakan daun",
    "gejala": "Daun berlubang, rumpang, atau tinggal lidi, sering ditemukan larva pada pelepah.",
    "cek": "Cek bawah pelepah, kotoran larva, dan intensitas serangan sebelum tindakan."
  },
  {
    "title": "Ulat kantong",
    "img": "/assets/dokter/visual-ulatKantong.jpg",
    "badge": "Hama pemakan daun",
    "gejala": "Kantong menempel pada daun atau pelepah, daun rusak tidak beraturan.",
    "cek": "Monitoring populasi penting. Jangan hanya koreksi pupuk bila ada kantong dan larva."
  },
  {
    "title": "Rayap",
    "img": "/assets/dokter/visual-rayap.jpg",
    "badge": "Hama pangkal dan akar",
    "gejala": "Lorong tanah, serbuk, kerusakan pangkal, tanaman lemah, miring, atau kerdil.",
    "cek": "Bedakan dari dugaan Cu rendah pada gambut. Periksa pangkal dan akar."
  },
  {
    "title": "Marasmius atau penyakit tandan",
    "img": "/assets/dokter/visual-marasmius.jpg",
    "badge": "Penyakit tandan",
    "gejala": "Tandan busuk, miselium putih seperti benang atau kapas, buah kempes atau membusuk.",
    "cek": "Buah kosong juga bisa terkait B, K, penyerbukan, atau stres. Jangan simpulkan hanya dari buah kempes."
  },
  {
    "title": "Curvularia / bercak daun pembibitan",
    "img": "/assets/dokter/visual-curvularia.jpg",
    "imgNote": "Ilustrasi realistik untuk mengenali pola bercak daun pembibitan. Konfirmasi Curvularia tetap memerlukan evaluasi epidemiologi dan/atau laboratorium.",
    "badge": "Penyakit pembibitan",
    "gejala": "Bercak daun cokelat-kehitaman yang dapat meluas dan menyatu, terutama pada bibit; epidemi berat berkaitan dengan kondisi lembap dan sistem penyiraman yang mempertahankan kebasahan daun.",
    "cek": "Prioritaskan umur tanaman, pola di nursery, kebasahan daun, dan perkembangan lesi. Konfirmasi patogen bila serangan berat."
  },
  {
    "title": "Antraknosa pembibitan",
    "img": "/assets/dokter/visual-anthracnose.jpg",
    "imgNote": "Ilustrasi realistik lesi nekrotik pembibitan. Antraknosa tidak boleh ditetapkan hanya dari foto karena tumpang tindih dengan Curvularia, scorch, dan luka kimia.",
    "badge": "Penyakit pembibitan",
    "gejala": "Lesi nekrotik pada daun bibit yang dapat berkembang bersama penyakit bercak daun. Gejala visual tidak cukup untuk menetapkan spesies patogen.",
    "cek": "Bedakan dari Curvularia, luka semprot, sun scorch, dan defisiensi. Sampel laboratorium dianjurkan bila mortalitas meningkat."
  },
  {
    "title": "Tirathaba spp. / ulat penggerek tandan",
    "img": "/assets/dokter/visual-tirathaba.jpg",
    "imgNote": "Ilustrasi realistik kerusakan larva, frass, dan webbing pada organ generatif. Konfirmasi larva/frass di bunga atau tandan tetap menjadi pembeda utama.",
    "badge": "Hama bunga & tandan",
    "gejala": "Larva dan frass pada bunga atau tandan berkembang, buah rusak atau membusuk; penting terutama pada tanaman muda menghasilkan dan dapat berat di lahan gambut.",
    "cek": "Buka beberapa spikelet/tandan sampel dan pastikan keberadaan larva/frass. Bedakan dari Marasmius dan penggerek tandan lain."
  },
  {
    "title": "Tikus",
    "img": "/assets/dokter/visual-tikus.jpg",
    "imgNote": "Ilustrasi realistik keratan buah oleh rodensia. Diagnosis lapang perlu didukung pola gigitan, jejak, kotoran, atau aktivitas tikus.",
    "badge": "Hama mamalia",
    "gejala": "Bekas keratan pada buah dan spikelet bunga jantan; luka baru tampak segar dan dapat mengurangi hasil secara langsung maupun mengganggu bunga jantan.",
    "cek": "Cari bekas gigitan/keratan khas dan jejak aktivitas. Monitoring populasi perlu dilakukan sebelum pengendalian."
  },
  {
    "title": "Rhabdocelus obscurus / penggerek tandan",
    "img": "/assets/dokter/visual-rhabdocelus.jpg",
    "imgNote": "Ilustrasi realistik penggerek tandan. Bentuk serangga pada ilustrasi bukan pengganti identifikasi entomologi; cek gerekan buah, spikelet, dan tangkai serta koleksi spesimen.",
    "badge": "Hama tandan",
    "gejala": "Gerekan larva pada buah, spikelet, dan tangkai tandan; luka dapat diikuti infeksi sekunder dan busuk buah.",
    "cek": "Pembeda penting dari Tirathaba: R. obscurus dapat menggerek buah, spikelet, dan tangkai tandan. Konfirmasi larva/dewasa dan pola gerekan."
  },
  {
    "title": "Layu Fusarium (Fusarium oxysporum f. sp. elaeidis)",
    "img": "/assets/dokter/visual_fusarium_wilt_1796721503737.jpg",
    "imgNote": "Ilustrasi realistik gejala layu Fusarium (klorosis/pengeringan asimetris serta penampang diskolorasi cokelat-kemerahan berkas pembuluh/xilem). Di Indonesia patogen ini berstatus OPT Karantina A1 (belum dilaporkan menetap secara resmi), sehingga dugaan lapang wajib dikonfirmasi uji laboratorium resmi.",
    "badge": "Penyakit pembuluh (OPTK A1)",
    "gejala": "Klorosis kuning-oranye dan pengeringan pelepah bawah/tengah sering asimetris (satu sisi tajuk), pelepah tua patah menggantung, disertai garis/cincin diskolorasi cokelat-kemerahan pada berkas pembuluh (xilem) saat tangkai atau batang dibelah.",
    "cek": "Bedakan dari Ganoderma (ada tubuh buah atau pangkal batang membusuk lunak) serta defisiensi N/Mg. Potong pangkal rachis untuk melihat kecokelatan berkas xilem; segera laporkan ke petugas karantina/PPL bila mencurigai."
  },
  {
    "title": "Penyakit Tajuk (Crown Disease)",
    "img": "/assets/dokter/visual_crown_disease_1796721504621.jpg",
    "imgNote": "Ilustrasi realistik gejala Penyakit Tajuk pada TBM: pelepah muda/tombak membengkok tajam di bagian tengah rachis disertai anak daun kerdil, terpilin, dan nekrosis sekunder. Penyebab utamanya predisposisi genetik/fisiologis, bukan infeksi primer.",
    "badge": "Kelainan genetik & tajuk TBM",
    "gejala": "Umum pada bibit tua hingga TBM 1–3 tahun: pelepah muda membengkok ke bawah di tengah rachis, anak daun kerdil/robek/terpilin, dan jaringan tikungan dapat membusuk basah akibat kolonisasi jamur sekunder.",
    "cek": "Bedakan dari defisiensi Boron (hook/crinkle tanpa patah lengkung khas rachis), Oryctes (potongan V/lubang gerekan), dan busuk pucuk primer. Sebagian besar kasus ringan pulih alami setelah umur >3–4 tahun."
  }
];

export const OPT_DIAGNOSIS_DATA: Record<OptConditionId, OptDiagnosisProtocol> = {
  "pestalotiopsis": {
    "name": "Pestalotiopsis / bercak daun",
    "minSimple": 6,
    "minExpert": 5,
    "requiredAny": [
      0
    ],
    "mainAction": "Lakukan sanitasi daun sakit, foto close-up lesi, cek kelembapan dan luka daun. Kimiawi hanya bila lesi aktif dan label fungisida sah tersedia.",
    "expertNote": "Diferensial utama: defisiensi K, luka mekanis, dan bercak daun lain.",
    "checks": [
      {
        "q": "Ada bercak kecil kuning-cokelat-kehitaman yang membesar atau menyatu?",
        "sign": "Lesi nekrotik berkembang dari bercak kecil.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Tepi bercak lebih gelap atau berbatas jelas?",
        "sign": "Batas lesi tegas mendukung penyakit daun.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Masalah dominan di helaian daun, bukan pangkal batang atau pucuk?",
        "sign": "Lokasi gejala membantu membedakan dari Ganoderma atau busuk pucuk.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada titik hitam, luka daun, kelembapan tinggi, atau penyebaran cepat?",
        "sign": "Faktor epidemi pendukung.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "ganoderma": {
    "name": "Ganoderma / busuk pangkal batang",
    "minSimple": 7,
    "minExpert": 6,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Tandai pohon, periksa pangkal dan akar. Jangan mengandalkan pupuk sebagai solusi. Utamakan sanitasi, isolasi sumber inokulum, dan konsultasi ahli.",
    "expertNote": "Daun kuning saja tidak cukup untuk menyatakan Ganoderma. Butuh tubuh buah, pangkal busuk, atau bukti internal.",
    "checks": [
      {
        "q": "Ada tubuh buah jamur atau bracket di pangkal batang/akar?",
        "sign": "Tanda khas paling kuat.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Pangkal batang atau akar tampak membusuk/lunak?",
        "sign": "Bukti struktural penyakit pangkal.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Tajuk turun, pelepah tua rebah/sengkleh, dan pohon melemah progresif?",
        "sign": "Gejala pendukung, bukan bukti tunggal.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Gejala muncul berulang di blok yang sama atau area bekas replanting?",
        "sign": "Riwayat blok mendukung dugaan sumber inokulum.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "oryctes": {
    "name": "Oryctes rhinoceros / kumbang tanduk",
    "minSimple": 8,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Cek titik tumbuh, ambil kumbang bila ada, bongkar sumber pembiakan, dan pasang perangkap feromon untuk monitoring.",
    "expertNote": "Kerusakan Oryctes sering tertukar dengan defisiensi B atau busuk pucuk bila hanya dilihat dari pucuk abnormal.",
    "checks": [
      {
        "q": "Daun muda yang baru membuka memiliki potongan V atau segitiga?",
        "sign": "Gejala sangat khas Oryctes.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Ada lubang gerekan, serbuk basah/kotoran, atau kumbang di pucuk?",
        "sign": "Bukti serangan aktif.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Ada kerusakan titik tumbuh pada tanaman muda?",
        "sign": "Menunjukkan tingkat keparahan.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Ada batang lapuk, tunggul, kompos basah, atau bahan organik sebagai breeding site?",
        "sign": "Sumber populasi perlu disanitasi.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "busuk_pucuk": {
    "name": "Busuk pucuk / spear rot",
    "minSimple": 8,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Segera validasi pucuk. Bila pucuk busuk aktif, isolasi pengamatan, buang jaringan busuk sesuai rekomendasi, perbaiki drainase, dan minta bantuan teknis.",
    "expertNote": "Bedakan dari Oryctes dan defisiensi B. Bukti kuat berpusat pada spear yang mudah dicabut dan jaringan busuk.",
    "checks": [
      {
        "q": "Daun tombak atau spear mudah dicabut?",
        "sign": "Tanda kuat kerusakan titik tumbuh.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Pucuk berlendir, berbau, atau cokelat-kehitaman?",
        "sign": "Bukti busuk jaringan pusat.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Gejala berpusat pada titik tumbuh, bukan merata seluruh tajuk?",
        "sign": "Membedakan dari defisiensi hara.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada genangan, hujan panjang, atau luka mekanis sebelum gejala muncul?",
        "sign": "Faktor predisposisi.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "ulat_api": {
    "name": "Ulat api",
    "minSimple": 7,
    "minExpert": 6,
    "requiredAny": [
      0
    ],
    "mainAction": "Lakukan sensus intensitas serangan, hindari kontak langsung dengan larva, dan prioritaskan Bt/hayati bila larva masih aktif dan sesuai fase.",
    "expertNote": "Pengendalian kimia harus berbasis ambang, umur larva, dan rotasi bahan aktif agar tidak merusak musuh alami.",
    "checks": [
      {
        "q": "Ada larva hidup berduri/menyengat pada pelepah atau bawah daun?",
        "sign": "Bukti aktif serangan ulat api.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Daun terskeletonisasi, terkikis, berlubang, atau tinggal lidi?",
        "sign": "Jejak makan defoliator.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Ada kotoran/frass segar di sekitar pelepah terserang?",
        "sign": "Serangan masih aktif.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Kerusakan menyebar antarpohon atau antarblok?",
        "sign": "Perlu sensus dan keputusan blok.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "ulat_kantong": {
    "name": "Ulat kantong",
    "minSimple": 8,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Hitung kepadatan kantong, cek larva hidup, petik pada tanaman rendah, dan pertimbangkan Bt/parasitoid sebelum insektisida broad spectrum.",
    "expertNote": "Kantong tanpa larva hidup belum tentu serangan aktif. Pastikan feeding aktif sebelum tindakan besar.",
    "checks": [
      {
        "q": "Ada kantong larva menempel atau menggantung pada daun/pelepah?",
        "sign": "Tanda paling khas.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Kantong berisi larva hidup atau ada feeding aktif pada daun yang sama?",
        "sign": "Bukti aktif.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Ada defoliasi, penipisan tajuk, atau banyak titik makan kecil?",
        "sign": "Pendukung tingkat kerusakan.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Populasi kantong meningkat pada sensus ulang?",
        "sign": "Mendukung keputusan pengendalian blok.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "rayap": {
    "name": "Rayap",
    "minSimple": 8,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Buka area pangkal secara hati-hati, pastikan rayap hidup, hancurkan sarang aktif bila ada, sanitasi kayu lapuk, dan perlakuan kimia hanya titik serangan sesuai label.",
    "expertNote": "Bedakan dari akar busuk, Ganoderma, dan dugaan Cu rendah pada gambut.",
    "checks": [
      {
        "q": "Ada lorong tanah atau tabung rayap di pangkal/pelepah?",
        "sign": "Tanda khas rayap.",
        "w": 5,
        "expert": false
      },
      {
        "q": "Ada rayap hidup atau koloni saat pangkal dibuka?",
        "sign": "Bukti aktif.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Jaringan pangkal/akar tergigit atau tanaman muda layu/miring?",
        "sign": "Pendukung kerusakan pangkal.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Ada kayu lapuk, tunggul, atau sisa organik dekat tanaman?",
        "sign": "Sumber habitat perlu disanitasi.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "marasmius": {
    "name": "Marasmius / penyakit tandan",
    "minSimple": 7,
    "minExpert": 6,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Buang tandan busuk, perbaiki sanitasi dan panen bersih. Bedakan dari buah kosong akibat penyerbukan, hara, atau stres air.",
    "expertNote": "Kimia tidak boleh menjadi tindakan rutin. Fokus pada sumber inokulum, kelembapan, dan bukti miselium/busuk aktif.",
    "checks": [
      {
        "q": "Ada miselium putih seperti benang atau kapas pada tandan/bunga?",
        "sign": "Tanda kuat penyakit tandan.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Tandan atau bunga busuk aktif pada kondisi lembap?",
        "sign": "Bukti lokasi dan aktivitas penyakit.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Gejala terlokalisasi di tandan/bunga, bukan pucuk atau pangkal batang?",
        "sign": "Membedakan dari busuk pucuk dan Ganoderma.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Ada sisa tandan/bunga sakit atau kelembapan tinggi di sekitar?",
        "sign": "Faktor epidemi pendukung.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "curvularia": {
    "name": "Curvularia / bercak daun pembibitan",
    "minSimple": 6,
    "minExpert": 6,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Perbaiki manajemen kebasahan daun dan sanitasi nursery. Konfirmasi patogen bila serangan berat sebelum menentukan fungisida.",
    "expertNote": "PPKS melaporkan epidemi berat bercak daun pada nursery Sumatra dan Kalimantan. Sistem penyiraman yang mempertahankan kondisi optimal bagi patogen merupakan faktor penting.",
    "checks": [
      {
        "q": "Serangan dominan pada bibit/pre-nursery atau main nursery?",
        "sign": "Fase bibit sangat relevan untuk bercak Curvularia.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada bercak cokelat-kehitaman yang membesar atau menyatu menjadi nekrosis?",
        "sign": "Mendukung penyakit bercak daun aktif.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Daun sering basah lama atau penyiraman/kelembapan tinggi?",
        "sign": "Kondisi epidemi mendukung.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Patogen dikonfirmasi melalui pemeriksaan laboratorium/mikroskopi?",
        "sign": "Meningkatkan kepastian etiologi.",
        "w": 3,
        "expert": true
      }
    ]
  },
  "anthracnose": {
    "name": "Antraknosa pembibitan",
    "minSimple": 6,
    "minExpert": 7,
    "requiredAny": [
      0
    ],
    "mainAction": "Isolasi bibit berat, perbaiki sanitasi dan ambil sampel. Jangan menyamakan semua lesi nursery sebagai antraknosa tanpa konfirmasi.",
    "expertNote": "PPKS menyebut risiko kematian bibit bercak daun meningkat ketika terjadi sinergisme dengan patogen penyebab antraknosa; identitas patogen tetap perlu konfirmasi kasus per kasus.",
    "checks": [
      {
        "q": "Lesi nekrotik progresif terjadi pada bibit dan bukan sekadar scorch/luka kimia?",
        "sign": "Mendukung penyakit biotik.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada peningkatan insidensi antarbibit dalam area nursery?",
        "sign": "Pola menular mendukung.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Kelembapan/kebasahan daun tinggi atau ada luka jaringan?",
        "sign": "Faktor predisposisi mendukung.",
        "w": 1,
        "expert": false
      },
      {
        "q": "Patogen penyebab antraknosa dikonfirmasi laboratorium?",
        "sign": "Diperlukan untuk diagnosis etiologis kuat.",
        "w": 4,
        "expert": true
      }
    ]
  },
  "tirathaba": {
    "name": "Tirathaba spp. / ulat penggerek tandan",
    "minSimple": 6,
    "minExpert": 6,
    "requiredAny": [
      0
    ],
    "mainAction": "Sensus tandan/bunga, konfirmasi larva dan frass, lalu terapkan PHT yang melindungi serangga penyerbuk.",
    "expertNote": "Studi lapang di Riau oleh tim PPKS/JOPR mendokumentasikan T. rufivena dan menunjukkan B. thuringiensis efektif tanpa penurunan populasi Elaeidobius kamerunicus seperti yang terlihat pada perlakuan fipronil dalam studi tersebut.",
    "checks": [
      {
        "q": "Ada larva hidup atau frass pada bunga/tandan?",
        "sign": "Tanda langsung paling kuat.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Buah muda/tandan menunjukkan feeding damage dan busuk sekunder?",
        "sign": "Kerusakan khas organ generatif.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Serangan dominan pada tanaman muda menghasilkan atau kondisi gambut/lembap?",
        "sign": "Konteks epidemi mendukung, bukan syarat mutlak.",
        "w": 1,
        "expert": false
      },
      {
        "q": "Spesies larva dikonfirmasi oleh petugas/entomolog?",
        "sign": "Penting untuk membedakan penggerek tandan lain.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "tikus": {
    "name": "Tikus / keratan buah dan bunga",
    "minSimple": 5,
    "minExpert": 5,
    "requiredAny": [
      0
    ],
    "mainAction": "Petakan hotspot, sensus kerusakan dan populasi, lalu gunakan IPM termasuk konservasi predator bila sesuai.",
    "expertNote": "PPKS 2024 melaporkan keratan pada tandan buah dan bunga jantan di Jambi, dengan Rattus tiomanicus sebagai salah satu spesies utama hama sawit di Indonesia.",
    "checks": [
      {
        "q": "Ada bekas keratan/gigitan pada tandan buah atau spikelet bunga jantan?",
        "sign": "Gejala utama yang dilaporkan PPKS.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Luka baru tampak segar dan pola keratan konsisten dengan aktivitas rodensia?",
        "sign": "Mendukung serangan aktif.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada jejak/kotoran/aktivitas tikus pada blok?",
        "sign": "Bukti tambahan populasi.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Sensus populasi atau indeks kerusakan tersedia?",
        "sign": "Mendukung keputusan IPM.",
        "w": 2,
        "expert": true
      }
    ]
  },
  "rhabdocelus": {
    "name": "Rhabdocelus obscurus / penggerek tandan",
    "minSimple": 6,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "Sanitasi tandan berat, konfirmasi organisme, dan benahi kultur teknis serta kelembapan mikro sebelum intervensi kimia.",
    "expertNote": "PPKS 2025 melaporkan outbreak >6.000 ha di Dharmasraya, Sumatra Barat. Pembeda dari Tirathaba adalah gerekan dapat mengenai buah, spikelet, dan tangkai tandan.",
    "checks": [
      {
        "q": "Ada gerekan larva pada buah, spikelet, atau tangkai tandan?",
        "sign": "Tanda kerusakan utama.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Kerusakan tidak hanya pada buah tetapi juga spikelet/tangkai?",
        "sign": "Pembeda lapang penting dari Tirathaba.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Kondisi blok lembap, elevasi relatif tinggi, atau sanitasi/kastrasi kurang baik?",
        "sign": "Faktor predisposisi yang dilaporkan PPKS.",
        "w": 1,
        "expert": false
      },
      {
        "q": "Larva/dewasa dikonfirmasi sebagai R. obscurus?",
        "sign": "Diperlukan untuk diagnosis kuat.",
        "w": 3,
        "expert": true
      }
    ]
  },
  "layu_fusarium": {
    "name": "Layu Fusarium (Fusarium oxysporum f. sp. elaeidis)",
    "minSimple": 7,
    "minExpert": 7,
    "requiredAny": [
      0,
      1
    ],
    "mainAction": "JANGAN hanya menambah pupuk dan JANGAN memindahkan jaringan sakit atau alat tanpa disinfeksi. Tandai pohon suspek, foto penampang rachis/batang ber-GPS, dan segera lapor ke petugas karantina/PPL/PPKS untuk uji PCR atau isolasi.",
    "expertNote": "Di Indonesia, F. oxysporum f. sp. elaeidis berstatus OPT Karantina Golongan A1. Bedakan dari Ganoderma (tidak ada basidiokarp maupun pangkal batang busuk lunak) serta stres kekeringan.",
    "checks": [
      {
        "q": "Tampak diskolorasi cokelat tua hingga kemerahan memanjang pada berkas pembuluh (xilem) saat tangkai pelepah (rachis) atau batang dibelah?",
        "sign": "Tanda internal paling khas penyakit layu pembuluh (vascular browning).",
        "w": 5,
        "expert": false
      },
      {
        "q": "Pelepah tua-tengah menguning-oranye cerah dan mengering secara asimetris (lebih berat satu sisi tajuk) lalu patah menggantung?",
        "sign": "Pola layu kronis/unilateral khas fusariosis.",
        "w": 3,
        "expert": false
      },
      {
        "q": "Tidak ditemukan tubuh buah (bracket) Ganoderma maupun pembusukan lunak pangkal batang/rayap?",
        "sign": "Menyingkirkan Ganoderma dan rayap sebagai penyebab utama.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Ada riwayat benih/material tanam non-sertifikat dari luar kawasan atau uji laboratorium (isolasi/PCR) mengonfirmasi F. oxysporum f. sp. elaeidis?",
        "sign": "Bukti epidemiologi/karantina & etiologi definitif.",
        "w": 3,
        "expert": true
      }
    ]
  },
  "penyakit_tajuk": {
    "name": "Penyakit Tajuk (Crown Disease)",
    "minSimple": 6,
    "minExpert": 6,
    "requiredAny": [
      0
    ],
    "mainAction": "Penyebab utama bersifat genetik/fisiologis: hentikan pemupukan Nitrogen (N) berlebih dan hindari fungisida rutin bila tidak ada busuk aktif. Pantau pemulihan alami TBM ringan; bersihkan hanya jaringan tombak busuk bila muncul infeksi sekunder berat.",
    "expertNote": "Breure & Soebagjo (1991) serta Corley & Tinker menunjukkan Crown Disease terkait gen resesif/epistasis yang dipicu pertumbuhan vegetatif cepat (N tinggi). Singkirkan Oryctes, defisiensi B, dan busuk pucuk primer.",
    "checks": [
      {
        "q": "Pelepah muda/tombak membengkok atau melengkung tajam di bagian tengah rachis disertai anak daun kerdil/terpilin?",
        "sign": "Morfologi lengkung rachis paling khas Penyakit Tajuk.",
        "w": 4,
        "expert": false
      },
      {
        "q": "Gejala muncul pada fase pembibitan tua atau TBM muda (1–3 tahun setelah tanam) pada individu atau famili bibit tertentu?",
        "sign": "Konteks umur TBM dan predisposisi genetik.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Tidak ada potongan simetris huruf V atau lubang gerekan kumbang Oryctes di titik tumbuh?",
        "sign": "Menyingkirkan serangan mekanis Oryctes.",
        "w": 2,
        "expert": false
      },
      {
        "q": "Terdapat pembusukan basah cokelat-kemerahan sekunder di tikungan daun tombak atau riwayat pemupukan Nitrogen (N) tinggi?",
        "sign": "Menilai komplikasi infeksi jamur sekunder & pemicu agronomi.",
        "w": 2,
        "expert": true
      }
    ]
  }
};

export const HAMA_TREATMENT_DATA: HamaTreatmentCard[] = [
  {
    "optId": "pestalotiopsis",
    "title": "Bercak daun (termasuk Pestalotiopsis/kompleks bercak daun)",
    "type": "Penyakit",
    "confirm": "Bercak cokelat oranye berkembang menjadi lesi nekrotik, tepi lesi gelap, pusat keabu-abuan, titik hitam, dan dominan pada daun saat kondisi lembap.",
    "quick": "Foto lesi dekat dan jauh, kurangi sumber infeksi, perbaiki sirkulasi tajuk, dan hindari pelukaan daun.",
    "bio": "Dukung kebugaran tanaman dan mikroba antagonis. Formulasi hayati hanya digunakan bila tersedia dan sesuai petunjuk teknis.",
    "mech": "Bersihkan pelepah sangat parah bila diperlukan, perbaiki sanitasi blok, dan bedakan dari bercak akibat dugaan K rendah.",
    "chem": "",
    "chemicalStatus": "Opsi berjenjang (Konservatif → Moderat → Tinggi) · cek label produk",
    "irac": "FRAC M01 / M03 / M05 / 1 / 3 / 11",
    "prevent": "Jaga sanitasi pelepah, drainase, kelembapan tajuk, keseimbangan hara, dan monitoring setelah hujan panjang.",
    "bioDetail": "Jika Pestalotiopsis/Neopestalotiopsis sudah terkonfirmasi, <em>Trichoderma asperellum</em> memiliki antagonisme kuat pada studi penyakit bercak daun palma; <em>T. viride</em>, <em>T. harzianum</em>, <em>Bacillus amyloliquefaciens</em>, dan <em>B. subtilis</em> juga menunjukkan aktivitas antagonistik.",
    "chemContact": "Protektan multi-site membentuk lapisan pelindung permukaan daun agar spora tidak berkecambah; tambahkan bahan perekat karena kutikula daun sawit berlilin.",
    "chemSystemic": "Fungisida sistemik/penetran menembus jaringan daun untuk menekan hifa yang sudah masuk; wajib dirotasi dengan fungisida kontak agar patogen tidak kebal.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Kocide 77 WP / Nordox 56 WP",
        "activeIngredient": "Tembaga hidroksida 77% / Tembaga oksida 56%",
        "moaCode": "FRAC M01",
        "dose": "2 – 3 g/L air (30 – 45 g per tangki 16 L)",
        "practicalDose": "2,5 – 4 sdm peres (7 – 11 sdt peres) per tangki 16 L (tepung padat; kemasan kantong/botol tanpa tutup takar seragam, pakai sendok khusus).",
        "applicationMethod": "Semprot protektif merata pada helaian daun & tajuk saat awal bercak (interval 10–14 hari)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Antracol 70 WP",
        "activeIngredient": "Propineb 70%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (30 – 60 g per tangki 16 L)",
        "practicalDose": "3 – 6 sdm peres (9 – 18 sdt peres) per tangki 16 L (tepung kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Semprot merata permukaan atas-bawah daun + perekat; menyuplai unsur mikro Zn tambahan."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Dithane M-45 80 WP / Daconil 75 WP",
        "activeIngredient": "Mankozeb 80% / Klorotalonil 75%",
        "moaCode": "FRAC M03 / M05",
        "dose": "2 – 3 g/L (Dithane M-45) atau 1,5 – 2 g/L air (Daconil 75 WP)",
        "practicalDose": "Dithane M-45: 3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L. Daconil 75 WP: 2,5 – 3,5 sdm peres (7 – 10 sdt peres) per tangki 16 L (kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot volume tinggi pada musim hujan dengan penularan cepat (interval 7 hari, tambah perekat)."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP",
        "activeIngredient": "Metil tiofanat 70%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (15 – 30 g per tangki 16 L)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L (tepung kemasan saset/botol; bila kemasan botol kecil pakai ±2–3 tutup takar sesuai berat).",
        "applicationMethod": "Semprot awal pada daun terinfeksi ringan; batasi maksimal 2 kali berturut-turut lalu rotasi."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Score 250 EC / Anvil 50 SC",
        "activeIngredient": "Difenokonazol 250 g/L / Heksakonazol 50 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "0,5 – 1 ml/L (Score 250 EC) atau 1 – 2 ml/L air (Anvil 50 SC)",
        "practicalDose": "Score: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (100–250 ml, ±10 ml/tutup) per tangki 16 L. Anvil: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot kuratif-sistemik untuk menghentikan perluasan lesi; rotasikan dengan kontak FRAC M03."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Amistar Top 325 SC",
        "activeIngredient": "Azoksistrobin 200 g/L + Difenokonazol 125 g/L",
        "moaCode": "FRAC 11 + 3",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi serangan progresif berat; efek translaminar + sistemik (maks. 2 aplikasi berurutan per siklus)."
      }
    ],
    "chemCaution": "PPKS menekankan bahwa epidemi bercak daun tidak selesai hanya dengan fungisida. Durasi kebasahan daun, penyiraman, sanitasi, dan aerasi nursery harus dikoreksi bersamaan.",
    "moa": "FRAC M01/M03/M05, 1, 3, dan 11 sesuai patogen serta label; rotasi antarkelompok, bukan sekadar ganti merek.",
    "evidence": "Sedang. Bukti spesifik Pestalotiopsis pada kelapa sawit masih lebih terbatas daripada bukti pada palma lain, sehingga identifikasi etiologi tetap wajib.",
    "sources": "Priwiratama et al., Warta PPKS 28(1), 2023, DOI 10.22302/iopri.war.warta.v28i1.101; Latif et al., Plant Disease 109, 2025, DOI 10.1094/PDIS-09-24-1888-RE."
  },
  {
    "optId": "ganoderma",
    "title": "Ganoderma atau busuk pangkal batang",
    "type": "Penyakit",
    "confirm": "Status kuat bila ada tubuh buah jamur di pangkal, pangkal atau akar membusuk, jaringan internal rusak, tajuk turun progresif, dan pelepah sengkleh.",
    "quick": "Tandai pohon sakit, inspeksi pangkal dan akar, pisahkan kasus berat, dan jangan hanya menambah pupuk.",
    "bio": "Trichoderma spp. lebih tepat sebagai pencegahan dan penekanan inokulum, bukan klaim obat kuratif untuk pohon yang sudah berat.",
    "mech": "Sanitasi replanting, bongkar sumber inokulum, kurangi kontak akar sehat dengan sumber busuk, dan musnahkan jaringan sangat terinfeksi sesuai prosedur kebun.",
    "chem": "Fungisida tidak dapat menyembuhkan pohon terinfeksi berat yang pangkalnya sudah lapuk. Perlakuan kontak (protektan luka pembedahan/bibit) dan injeksi sistemik hanya untuk memperpanjang umur produktif pohon bergejala awal dalam protokol teknis.",
    "chemicalStatus": "Terbatas untuk proteksi pangkal & injeksi batang awal · sanitasi utama",
    "irac": "FRAC M01 / M03 / M05 / 1 / 3",
    "prevent": "Bibit sehat, sanitasi tunggul dan akar lama, drainase baik, monitoring pangkal, serta catat blok berulang.",
    "bioDetail": "Prioritaskan formulasi <em>Trichoderma asperellum</em>, <em>T. virens</em>, dan <em>T. harzianum</em> (100–500 g/lubang tanam). Posisi terbaiknya adalah pencegahan, perlindungan zona akar, dan penekanan inokulum di tanah.",
    "chemContact": "Fungisida kontak digunakan untuk melindungi luka pascapembedahan pangkal batang (*surgery*), disinfeksi alat, dan pencegahan permukaan di pembibitan—bukan untuk membunuh miselium dalam kayu.",
    "chemSystemic": "Fungisida sistemik triazol (khususnya Heksakonazol injeksi batang) digunakan untuk menekan laju infeksi internal pada gejala awal/upper stem rot.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Nordox 56 WP / Kocide 77 WP",
        "activeIngredient": "Tembaga oksida 56% / Tembaga hidroksida 77%",
        "moaCode": "FRAC M01",
        "dose": "3 – 4 g/L air (kocor/semprot) atau pasta 50 – 100 g/L air (oles luka)",
        "practicalDose": "Larutan kocor/semprot: 3,5 – 5 sdm peres (10 – 14 sdt peres) per tangki 16 L, atau ±1 sdt peres per 1 L air (disinfeksi alat). Pasta oles luka: 4 – 8 sdm peres per 1 L air hingga kental.",
        "applicationMethod": "Oleskan pada luka pangkal pascapembedahan (*surgery*) & disinfeksi parang/dodos agar tidak menular."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (2 – 4 L larutan per piringan bibit/TBM)",
        "practicalDose": "Per ember 5 L (1–2 bibit/TBM): 1 – 2 sdm peres (3 – 6 sdt peres). Per tangki/gembor 16 L (±4–8 pokok): 3 – 6 sdm peres (kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Kocor piringan sekitar pangkal bibit atau TBM di zona rawan sekitar pohon sakit setelah parit isolasi."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Daconil 75 WP + Penutup Luka (Terban / TB 192)",
        "activeIngredient": "Klorotalonil 75% / Fungisida kontak penutup luka",
        "moaCode": "FRAC M05",
        "dose": "2 g/L air (kocor pangkal 3–5 L/pokok) + oles pasta penutup luka merata",
        "practicalDose": "Per ember 5 L (1 pokok): 1 sdm peres (±3 sdt peres) Daconil WP. Per tangki/drum 16 L (3–5 pokok): 3 – 3,5 sdm peres (kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot/kocor zona pangkal pascasanitasi jaringan busuk lalu tutup bekas pembedahan dengan penutup luka."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Bavistin 50 WP / Derosal 500 SC",
        "activeIngredient": "Karbendazim 50% / 500 g/L",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air atau 1 – 2 ml/L air (200 – 300 ml per polybag/pangkal TBM)",
        "practicalDose": "Bavistin WP: 1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L. Derosal 500 SC: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Siram zona akar pembibitan atau TBM berisiko tinggi sebagai penekanan sekunder (tidak untuk tunggal rutin)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Folicur 250 EW / Bayfidan 250 EC",
        "activeIngredient": "Tebukonazol 250 g/L / Triadimenol 250 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "1 – 2 ml/L air (kocor 3 – 5 L larutan/pokok di pangkal akar)",
        "practicalDose": "Per ember 5 L (1 pokok): ⅓ – ⅔ sdm (1 – 2 sdt) atau ±½ – 1 tutup botol (±10 ml/tutup). Per tangki/drum 16 L (3–5 pokok): 1 – 2 sdm atau ±1,5 – 3 tutup botol (100–250 ml).",
        "applicationMethod": "Siram (*drenching*) pada piringan akar pohon tetangga/gejala sangat awal untuk menekan perluasan hifa."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Anvil 50 SC",
        "activeIngredient": "Heksakonazol 50 g/L",
        "moaCode": "FRAC 3 (DMI · Terdaftar Sawit)",
        "dose": "13,5 – 15 ml dalam 1 L air/pohon (135 – 150 ml per 10 L air untuk 10 pohon)",
        "practicalDose": "Per 1 L air (1 pohon): ±1 sdm (3 sdt) atau ±1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup). Per 10 L air (10 pohon): 9 – 10 sdm atau ±13,5 – 15 tutup botol kecil (±7 tutup botol 500 ml).",
        "applicationMethod": "Injeksi batang: bor miring 45° ke bawah setinggi 50 cm (dalam 15–25 cm), masukkan larutan, tutup lubang dengan pasak kayu."
      }
    ],
    "chemCaution": "Sanitasi tunggul/akar, pembuatan parit isolasi (2×2 m di sekitar pohon tumbang/berat) dan pembongkaran tetap fondasi utama. Pohon stadium lanjut (>50% pangkal busuk) tidak lagi responsif terhadap injeksi.",
    "moa": "FRAC 3 bila protokol/label membenarkan; hindari mengandalkan satu cara kerja secara terus-menerus.",
    "evidence": "Kuat untuk potensi Trichoderma pada fase bibit/preventif; sedang untuk heksakonazol injeksi batang pada kasus stem rot awal.",
    "sources": "Musa et al., JOPR 30(3), 2018; Asis et al., JOPR 38(2), 2026; Nur-Rashyeda et al., JOPR 35(2), 2023."
  },
  {
    "optId": "oryctes",
    "title": "Oryctes rhinoceros atau kumbang tanduk",
    "type": "Hama",
    "confirm": "Potongan V atau segitiga pada daun muda yang baru membuka, lubang gerekan, serbuk aktif, kumbang dewasa, atau kerusakan titik tumbuh.",
    "quick": "Periksa titik tumbuh, ambil kumbang bila terlihat, dan cari sumber pembiakan seperti batang lapuk, tunggul, dan bahan organik busuk.",
    "bio": "Oryctes rhinoceros nudivirus dan Metarhizium spp. diprioritaskan pada lokasi pembiakan bila tersedia dalam program kebun.",
    "mech": "Sanitasi replanting, cincang atau tutup batang lapuk, kurangi tumpukan yang menjadi sarang, dan pasang perangkap feromon (1 per 2 ha).",
    "chem": "Insektisida terarah pada pucuk/tombak TBM hanya bila serangan aktif melebihi ambang teknis. Mulai dari opsi Konservatif (semprot titik tombak rendah residu) sebelum naik ke kelas Moderat atau Tinggi (butiran ketiak pelepah).",
    "chemicalStatus": "Opsi berjenjang (Konservatif → Moderat → Tinggi) · spot treatment pucuk TBM",
    "irac": "IRAC 3A / 4A / 2B / 1A",
    "prevent": "Kelola batang bekas, jangkos, kompos, dan gulma sejak replanting agar tidak menjadi habitat larva.",
    "bioDetail": "Gunakan <em>Metarhizium anisopliae</em> pada tumpukan bahan organik lapuk dan <em>Oryctes rhinoceros nudivirus</em> (OrNV) dalam program IPM terpadu, dikombinasikan dengan perangkap feromon.",
    "chemContact": "Insektisida kontak/butiran diarahkan khusus ke pucuk tombak dan 3–4 ketiak pelepah muda (*point/spot treatment*), bukan penyemprotan merata satu blok.",
    "chemSystemic": "Insektisida sistemik/penetran digunakan terbatas pada TBM yang belum berbunga untuk melindungi jaringan titik tumbuh tanpa membahayakan *Elaeidobius kamerunicus*.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Decis 25 EC",
        "activeIngredient": "Deltametrin 25 g/L",
        "moaCode": "IRAC 3A",
        "dose": "0,5 – 1 ml/L air (semprot ±150 – 200 ml larutan ke pucuk/tombak)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L (cukup untuk ±80–100 pucuk TBM).",
        "applicationMethod": "Semprot terarah ke pangkal daun tombak TBM (memberi efek *repellent* & cepat terurai)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Ripcord 50 EC / Cyperin 250 EC",
        "activeIngredient": "Alfa-sipermetrin 50 g/L / Sipermetrin 250 g/L",
        "moaCode": "IRAC 3A",
        "dose": "1 – 2 ml/L (Ripcord 50 EC) atau 0,5 – 1 ml/L air (Cyperin 250 EC)",
        "practicalDose": "Ripcord: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L. Cyperin: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Spot spraying terarah ke mahkota/tombak TBM pada interval 14 hari saat serangan tinggi."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Marshal 5 G / Curater 3 G",
        "activeIngredient": "Karbosulfan 5% / Karbofuran 3% (terbatas)",
        "moaCode": "IRAC 1A",
        "dose": "10 – 15 g per pokok (dibagi ke 3 – 4 ketiak pelepah pucuk)",
        "practicalDose": "±1 sdm peres (2,5 – 3,5 sdt peres) butiran per pokok, dibagi rata ke 3–4 ketiak pelepah pucuk (jika kemasan botol/ember, gunakan sendok takar atau tutup takar setara 10–15 g).",
        "applicationMethod": "Tabur langsung di ketiak pelepah muda sekitar titik tumbuh tiap 2–4 minggu; wajib APD penuh & hindari pencucian hujan deras."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Confidor 200 SL",
        "activeIngredient": "Imidakloprid 200 g/L",
        "moaCode": "IRAC 4A",
        "dose": "0,5 – 1 ml/L air (±200 ml larutan semprot terarah ke pucuk TBM)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Khusus TBM belum berbunga untuk melindungi jaringan tombak; DILARANG disemprotkan ke bunga TM."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Regent 50 SC",
        "activeIngredient": "Fipronil 50 g/L",
        "moaCode": "IRAC 2B",
        "dose": "1,5 – 2 ml/L air (200 – 300 ml larutan/pokok)",
        "practicalDose": "1,5 – 2 sdm (5 – 6 sdt) atau ±2,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L (±1–1,5 tutup botol besar 500 ml).",
        "applicationMethod": "Semprot atau kocor terarah ke pangkal tombak TBM; jaga jarak dari bunga jantan penyerbuk."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Marshal 200 EC",
        "activeIngredient": "Karbosulfan 200 g/L",
        "moaCode": "IRAC 1A",
        "dose": "1,5 – 2 ml/L air (semprot terarah ±200 – 250 ml larutan ke pucuk TBM)",
        "practicalDose": "1,5 – 2 sdm (5 – 6 sdt) atau ±2,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi serangan berat pada titik tumbuh TBM setelah pembersihan sarang larva di batang lapuk."
      }
    ],
    "chemCaution": "Kurangi tempat berkembang biak lebih dahulu. Insektisida tanpa pengelolaan tunggul, batang lapuk, dan tumpukan jangkos hanya memberi tekanan sementara.",
    "moa": "IRAC 3A, 4A, 2B, 1A untuk perlakuan pucuk TBM terarah; rotasi golongan & patuhi pembatasan karbamat.",
    "evidence": "Kuat untuk Metarhizium/OrNV + feromon dalam IPM; kuat untuk aplikasi terarah pada sawit muda.",
    "sources": "Bedford, JOPR 26(3), 2014, 183–194; Ahmad Rafie & Amit, JOPR, 2025, DOI 10.21894/jopr.2025.0046."
  },
  {
    "optId": "busuk_pucuk",
    "title": "Busuk pucuk atau spear rot",
    "type": "Penyakit",
    "confirm": "Daun tombak mudah dicabut, pucuk berlendir atau bau, jaringan muda cokelat-kehitaman, dan kerusakan terpusat pada titik tumbuh.",
    "quick": "Prioritaskan sanitasi dengan menarik daun tombak busuk, bersihkan rongga pucuk, dan minta pemeriksaan teknis karena titik tumbuh sangat kritis.",
    "bio": "Mikroba antagonis dapat mendukung pencegahan, tetapi kasus aktif harus dibersihkan dulu jaringan busuknya sebelum kocor fungisida.",
    "mech": "Cabut daun tombak yang busuk, perbaiki drainase/genangan, hindari luka mekanis pada pucuk, serta tangani Oryctes dan kekurangan Boron pemicunya.",
    "chem": "Terapkan hanya setelah sanitasi jaringan busuk. Gunakan berurutan dari Konservatif (protektan ringan/oomycete) menuju Moderat dan Tinggi (tembaga bakterisida + fungisida atau anti-Phytophthora ganda).",
    "chemicalStatus": "Opsi berjenjang pascasanitasi pucuk · cek drainase & Oryctes",
    "irac": "FRAC M03 / M01 / 28 / P07 / 4",
    "prevent": "Bibit sehat, hindari genangan pembibitan dan TBM, kurangi luka mekanis, cukupi hara Boron, dan monitor pucuk setelah hujan panjang.",
    "bioDetail": "<em>Trichoderma</em> spp. atau <em>Bacillus</em> spp. dapat dipertimbangkan sebagai pendukung preventif di pembibitan/zona perakaran setelah perbaikan drainase dan konfirmasi penyebab.",
    "chemContact": "Fungisida kontak (terutama berbasis tembaga) dikocorkan langsung ke rongga pangkal pucuk setelah tombak busuk dicabut untuk menekan jamur maupun bakteri sekunder.",
    "chemSystemic": "Fungisida sistemik anti-oomycete (*Propamocarb, Fosetyl-Al, Mefenoxam*) diserap jaringan meristem untuk menghentikan busuk *Phytophthora* dari dalam.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Antracol 70 WP",
        "activeIngredient": "Propineb 70%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (20 g per 10 L air di pembibitan)",
        "practicalDose": "3 – 6 sdm peres (9 – 18 sdt peres) per tangki 16 L, atau 2 sdm peres (6 sdt peres) per gembor 10 L (kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Semprot/kocor pencegahan rutin pada pucuk bibit & TBM saat awal musim hujan (tidak cukup tunggal bila sudah berlendir)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Kocide 77 WP / Kocide 54 WDG",
        "activeIngredient": "Tembaga hidroksida 77% / 54%",
        "moaCode": "FRAC M01",
        "dose": "2 – 4 g/L air (kocor 200 – 300 ml larutan ke pangkal pucuk)",
        "practicalDose": "2,5 – 5 sdm peres (7 – 14 sdt peres) per tangki 16 L, atau ±½ – 1 sdt peres per 1 L air untuk 3–5 pucuk (kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Dikocorkan ke ketiak tombak setelah jaringan busuk dibersihkan; menekan jamur sekaligus bakteri *Erwinia*."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Nordox 56 WP",
        "activeIngredient": "Tembaga oksida 56% (setara Cu 50%)",
        "moaCode": "FRAC M01",
        "dose": "3 – 5 g/L air atau konsentrasi 0,3 – 0,5% (kocor 200 – 500 ml/pokok)",
        "practicalDose": "3,5 – 6 sdm peres (10 – 18 sdt peres) per tangki 16 L, atau ±1 sdt peres per 1 L air untuk 2–5 pucuk (tepung padat; gunakan sendok takar khusus).",
        "applicationMethod": "Cabut daun tombak yang membusuk lalu kucurkan larutan langsung ke lubang pangkal pucuk terinfeksi aktif."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Previcur N",
        "activeIngredient": "Propamokarb hidroklorida 722 g/L",
        "moaCode": "FRAC 28",
        "dose": "1,5 – 3 ml/L air (kocor 200 – 300 ml per bibit/pucuk TBM)",
        "practicalDose": "1,5 – 3 sdm (5 – 9,5 sdt) atau ±2,5 – 5 tutup botol kecil (±10 ml/tutup) per tangki 16 L, atau ±½ sdt per 1 L air untuk 3–5 pucuk.",
        "applicationMethod": "Siramkan ke titik tumbuh & pangkal bibit/TBM untuk menahan infeksi awal oomycete (*Pythium/Phytophthora*)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Aliette 80 WG",
        "activeIngredient": "Fosetil-Al 80%",
        "moaCode": "FRAC P07",
        "dose": "2 – 3 g/L air (kocor/semprot tajuk & akar 300 – 500 ml/pokok)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L, atau ±1 sdt peres per 1 L air untuk 2–3 pokok (butiran WG kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Sistemik dua arah ke meristem dan akar; efektif bila diduga kuat serangan *Phytophthora*."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Ridomil Gold MZ 4/64 WG",
        "activeIngredient": "Mefenoksam 4% + Mankozeb 64%",
        "moaCode": "FRAC 4 + M03",
        "dose": "2,5 – 5 g/L air (kocor/semprot 250 – 500 ml larutan ke pucuk)",
        "practicalDose": "4 – 8 sdm peres (12 – 22 sdt peres) per tangki 16 L, atau ±1 sdt peres per 1 L air untuk 2–4 pucuk (kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Aksi ganda sistemik-kontak pada busuk pucuk progresif; wajib rotasi FRAC & koreksi drainase/Boron."
      }
    ],
    "chemCaution": "Titik tumbuh yang busuk adalah kondisi berisiko tinggi. Prioritaskan pencabutan tombak busuk, perbaikan genangan, dan pemeriksaan kumbang *Oryctes* atau defisiensi Boron.",
    "moa": "FRAC M01/M03 untuk proteksi kombinasi bakteri-jamur; FRAC 28/P07/4 bila terkonfirmasi oomycete.",
    "evidence": "Terbatas–sedang dan sangat bergantung etiologi; sanitasi mekanis pucuk + tembaga/anti-oomycete adalah praktik umum kebun.",
    "sources": "PPKS SOP Penanganan Busuk Pucuk Kelapa Sawit; MPOB SawitSecure 2.0 (2022)."
  },
  {
    "optId": "ulat_api",
    "title": "Ulat api",
    "type": "Hama",
    "confirm": "Larva hidup terlihat pada pelepah atau bawah daun, daun terskeletonisasi, ada kotoran segar, dan kerusakan menyebar pada kanopi.",
    "quick": "Sensus intensitas serangan per blok (>5–10 ulat/pelepah), tandai titik berat, dan hindari kontak langsung dengan larva karena dapat menyengat.",
    "bio": "Pertahankan parasitoid dan predator melalui bunga refugia (*Turnera*, *Antigonon*). *Bacillus thuringiensis* diprioritaskan pada fase larva muda.",
    "mech": "Ambil larva pada tanaman rendah, pangkas pelepah sangat parah bila perlu, musnahkan larva, dan monitoring ulang cepat.",
    "chem": "Utamakan sensus populasi dan mulai dari kelas Konservatif (*Bt* ramah musuh alami). Naik ke kelas Moderat (diamida/oksadiazin selektif) atau Tinggi (piretroid/sistemik injeksi batang) hanya bila ambang kritis terlampaui.",
    "chemicalStatus": "Opsi berjenjang (Konservatif → Moderat → Tinggi) · lindungi penyerbuk",
    "irac": "IRAC 11A / 28 / 22A / 6 / 3A / 1B",
    "prevent": "Tanam refugia atau bunga pendukung musuh alami, lakukan sensus rutin, dan hindari semprot luas tanpa dasar populasi.",
    "bioDetail": "<em>Bacillus thuringiensis</em> subsp. <em>kurstaki</em> paling efektif pada instar 1–3 dengan cakupan semprot bawah daun yang baik; pertahankan musuh alami dengan *Turnera subulata* dan *Antigonon leptopus*.",
    "chemContact": "Insektisida kontak/ingesti dimulai dari agen mikroba selektif (*Bt*), diamida/oksadiazin selektif ulat, hingga piretroid *knockdown* cepat pada ledakan populasi berat.",
    "chemSystemic": "Insektisida translaminar/penetran (*Abamectin, Emamectin*) untuk ulat di balik daun TBM/TM rendah, serta sistemik *Acephate* (injeksi batang) khusus TM tinggi yang tidak terjangkau alat semprot.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "DiPel SC / Turing 80 WP",
        "activeIngredient": "Bacillus thuringiensis subsp. kurstaki",
        "moaCode": "IRAC 11A",
        "dose": "1 – 2 ml/L air atau 1 – 1,5 L/ha (Turing: 1 – 2 g/L air)",
        "practicalDose": "DiPel SC: 1 – 2 sdm (3 – 6 sdt) atau ±1 – 2 tutup botol kemasan 500 ml–1 L (±15–20 ml/tutup; ±1,5–3 tutup bila botol 100 ml) per tangki 16 L. Turing WP: 1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L.",
        "applicationMethod": "Semprot sore hari ke bawah helaian daun saat larva masih kecil (instar 1–3); aman bagi musuh alami & *E. kamerunicus*."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Prevathon 50 SC / Steward 150 EC",
        "activeIngredient": "Klorantraniliprol 50 g/L / Indoksakarb 150 g/L",
        "moaCode": "IRAC 28 / 22A",
        "dose": "0,5 – 1 ml/L (Prevathon) atau 1 – 2 ml/L air (Steward)",
        "practicalDose": "Prevathon: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L. Steward: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot volume tinggi ke kanopi terserang; racun ingesti/kontak selektif Lepidoptera dengan residu rendah pada penyerbuk."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Decis 25 EC / Cyperin 250 EC",
        "activeIngredient": "Deltametrin 25 g/L / Sipermetrin 250 g/L",
        "moaCode": "IRAC 3A",
        "dose": "0,5 – 1 ml/L air (250 – 300 ml/ha semprot atau 250 – 500 cc/ha fogging + solar)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi darurat saat *outbreak* berat; lakukan malam/dini hari terarah & jauhi bunga jantan agar tidak membunuh *E. kamerunicus*."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Agrimec 18 EC",
        "activeIngredient": "Abamektin 18 g/L",
        "moaCode": "IRAC 6 (Translaminar)",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot bawah pelepah TBM/TM rendah; menembus jaringan epidermis untuk larva yang berlindung di balik daun."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Proclaim 5 SG",
        "activeIngredient": "Emamektin benzoat 5%",
        "moaCode": "IRAC 6 (Sistemik akropetal)",
        "dose": "0,5 – 1 g/L air (8 – 15 g per tangki 16 L)",
        "practicalDose": "±1 sdm peres (2,5 – 4 sdt peres) per tangki 16 L (butiran larut kemasan saset, tanpa tutup botol).",
        "applicationMethod": "Menghentikan nafsu makan ulat secara cepat di lapisan daun; cocok untuk instar 2–4 pada TBM/TM."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Orthene 75 SP / Lancer 75 SP",
        "activeIngredient": "Asefat 75%",
        "moaCode": "IRAC 1B (Sistemik)",
        "dose": "Injeksi batang 10 – 15 g/pokok (TM >6 thn) atau 0,25 – 0,5 g/L (500 g/ha mist blower)",
        "practicalDose": "Injeksi batang: 1 – 1,5 sdm peres (3 – 4,5 sdt peres) dilarutkan ke ±100–200 ml air per pokok. Mist blower: ±½ – ¾ sdm peres (1,5 – 2,5 sdt peres) per tangki 16 L.",
        "applicationMethod": "Injeksi batang paling aman bagi penyerbuk pada pohon tinggi karena racun tersirkulasi ke daun saja, bukan di udara."
      }
    ],
    "chemCaution": "PPKS menunjukkan penyemprotan deltamethrin, lambda-cyhalothrin, acephate, atau fipronil secara terbuka dapat mematikan *Elaeidobius kamerunicus*. Untuk pohon TM tinggi, injeksi batang sistemik lebih menjaga penyerbuk daripada fogging luas.",
    "moa": "Rotasi IRAC 11A → IRAC 28/22A/6 → IRAC 3A atau 1B injeksi batang; jangan mengulang bahan aktif sama.",
    "evidence": "Kuat untuk Bt pada instar awal, deltamethrin PPKS pada N. rosipuncta, dan acephate injeksi batang pada TM tinggi.",
    "sources": "Warta PPKS 25(2), 2020; Prasetyo & Susanto, JPKS 27(1), 2019, DOI 10.22302/iopri.jur.jpks.v27i1.66."
  },
  {
    "optId": "ulat_kantong",
    "title": "Ulat kantong",
    "type": "Hama",
    "confirm": "Kantong larva menempel pada daun atau pelepah, kantong berisi larva hidup, feeding aktif, dan defoliasi terlihat per blok.",
    "quick": "Hitung kepadatan kantong per pelepah (ambang umumnya >10 ekor/pelepah untuk Metisa plana), pisahkan blok ringan dan berat.",
    "bio": "Bacillus thuringiensis, parasitoid, predator, dan jamur entomopatogen membantu bila diaplikasikan pada fase larva muda yang aktif makan.",
    "mech": "Petik kantong pada tanaman rendah, pangkas pelepah sangat berat secara selektif, kumpulkan dan musnahkan kantong agar larva tidak menyebar.",
    "chem": "Mulai dengan kelas Konservatif (*Bt*) saat larva baru menetas. Gunakan diamida (Moderat) atau translaminar/sistemik injeksi batang (Tinggi) agar bahan aktif tetap masuk ke ulat yang terlindung dalam kantong.",
    "chemicalStatus": "Opsi berjenjang (Konservatif → Moderat → Tinggi) · cegah resurgence",
    "irac": "IRAC 11A / 28 / 6 / 3A / 1B",
    "prevent": "Sensus berkala setiap generasi ulat, tanam *Cassia cobanensis*/*Turnera*, dan tangani spot awal sebelum outbreak.",
    "bioDetail": "<em>Bacillus thuringiensis</em> (Bt) mempunyai bukti lapang sangat kuat pada <em>Metisa plana</em> dengan tetap melestarikan parasitoid; <em>Beauveria bassiana</em> juga patogenik terhadap *M. plana*.",
    "chemContact": "Ulat berada di dalam kantong, sehingga insektisida kontak/ingesti hanya efektif saat ulat keluar merayap/makan atau dengan volume semprot memadai yang membasahi daun.",
    "chemSystemic": "Karena tubuh ulat terlindung kantong, formulasi translaminar dan sistemik injeksi batang sangat efektif meracuni jaringan daun yang dimakan ulat dari dalam.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "DiPel SC",
        "activeIngredient": "Bacillus thuringiensis subsp. kurstaki",
        "moaCode": "IRAC 11A",
        "dose": "1 – 2 ml/L air atau 1 – 1,5 L/ha (mist blower / drone)",
        "practicalDose": "1 – 2 sdm (3 – 6 sdt) atau ±1 – 2 tutup botol kemasan 500 ml–1 L (±15–20 ml/tutup; ±1,5–3 tutup bila botol 100 ml) per tangki 16 L.",
        "applicationMethod": "Aplikasikan tepat saat generasi baru menetas & mulai memakan epidermis daun; tidak membunuh parasitoid."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Prevathon 50 SC / Belt 480 SC",
        "activeIngredient": "Klorantraniliprol 50 g/L / Flubendiamid 480 g/L",
        "moaCode": "IRAC 28",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot merata pada daun sasaran; selektif terhadap Lepidoptera dan lebih aman bagi *Elaeidobius kamerunicus*."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Decis 25 EC / Matador 25 CS",
        "activeIngredient": "Deltametrin 25 g/L / Lambda-sihalotrin 25 g/L",
        "moaCode": "IRAC 3A",
        "dose": "0,5 – 1 ml/L air (atau 250 – 300 ml/ha)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi darurat spot berat saat ulat aktif berpindah; hindari semprot rutin karena mudah memicu ledakan ulang (*resurgence*)."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Agrimec 18 EC",
        "activeIngredient": "Abamektin 18 g/L",
        "moaCode": "IRAC 6 (Translaminar)",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Masuk ke jaringan mesofil daun sehingga ulat yang memakan permukaan daun tetap teracuni walau bersembunyi di kantong."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Proclaim 5 SG",
        "activeIngredient": "Emamektin benzoat 5%",
        "moaCode": "IRAC 6 (Translaminar kuat)",
        "dose": "0,5 – 1 g/L air (8 – 15 g per tangki 16 L)",
        "practicalDose": "±1 sdm peres (2,5 – 4 sdt peres) per tangki 16 L (butiran larut kemasan saset, tanpa tutup botol).",
        "applicationMethod": "Semprot kanopi bawah/TBM; menghentikan aktivitas makan ulat dalam 24 jam tanpa mengganggu penyerbuk secara langsung."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Orthene 75 SP / Starfat 80 SP",
        "activeIngredient": "Asefat 75% / 80%",
        "moaCode": "IRAC 1B (Sistemik)",
        "dose": "Injeksi batang 10 – 15 g/pokok (TM >6 thn) atau 500 g/ha (TBM mist blower)",
        "practicalDose": "Injeksi batang: 1 – 1,5 sdm peres (3 – 4,5 sdt peres) dilarutkan ke ±100–200 ml air per pokok (kemasan kantong/botol tanpa tutup cair).",
        "applicationMethod": "Standar kebun TM tinggi: bor batang 1 lubang miring 45° (±15 cm), tuang larutan asefat agar diangkut ke daun pemakan ulat kantong."
      }
    ],
    "chemCaution": "Jangan mengulang satu bahan aktif untuk setiap generasi. Sensus fase kepompong vs larva muda sangat menentukan keberhasilan.",
    "moa": "Bt IRAC 11A → Diamida IRAC 28 / Avermektin IRAC 6 → Injeksi batang IRAC 1B bila TM tinggi.",
    "evidence": "Kuat untuk Bt pada M. plana di lapang; kuat untuk injeksi batang asefat & diamida selektif.",
    "sources": "Kamarudin et al., JOPR 29(1), 2017; Masri et al., JOPR 34(2), 2022; Moslim et al., JOPR 16(2), 2004."
  },
  {
    "optId": "rayap",
    "title": "Rayap",
    "type": "Hama",
    "confirm": "Lorong tanah atau tabung rayap di pangkal, rayap hidup saat dibuka, jaringan pangkal/akar rusak, tanaman muda lemah, miring, atau kerdil.",
    "quick": "Buka sedikit lorong tanah di pangkal untuk memastikan koloni hidup, tandai tanaman terserang, dan bedakan dari akar busuk atau defisiensi Cu pada gambut.",
    "bio": "Metarhizium atau Beauveria dapat menjadi opsi hayati pada jangka panjang, meski kerjanya lebih lambat dari fipronil.",
    "mech": "Hancurkan lorong/sarang aktif, buang kayu lapuk dan sisa organik di dekat pangkal, dan perbaiki tinggi muka air (*water table*) pada gambut.",
    "chem": "Terapkan perlakuan kocor terarah pada pangkal dan jalur rayap aktif saja (bukan blanket spraying). Mulai dari Konservatif sebelum Moderat (Fipronil standar MPOB) atau Tinggi (organofosfat/karbamat berat).",
    "chemicalStatus": "Kocor terarah pangkal & jalur aktif (Konservatif → Moderat → Tinggi)",
    "irac": "IRAC 28 / 6 / 4A / 2B / 1B / 1A",
    "prevent": "Sanitasi tunggul dan kayu lapuk, jaga tinggi muka air gambut, hindari stres bibit, dan cek pangkal rutin pada TBM atau lahan bukaan.",
    "bioDetail": "<em>Beauveria bassiana</em> dan <em>Metarhizium major</em> telah diuji MPOB pada <em>Coptotermes curvignathus</em>; berguna menekan reinfestasi setelah kocor terarah pada koloni aktif.",
    "chemContact": "Insektisida kocor kontak/ingesti diarahkan ke tabung tanah aktif, celah pelepah bawah, dan leher akar agar memutus jalur makan rayap.",
    "chemSystemic": "Insektisida sistemik/penetran tanah bertahan di zona akar dan ikut terbawa rayap pekerja kembali ke sarang utama (efek transfer koloni).",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Prevathon 50 SC",
        "activeIngredient": "Klorantraniliprol 50 g/L",
        "moaCode": "IRAC 28",
        "dose": "1 – 2 ml/L air (kocor 3 – 5 L larutan per pokok)",
        "practicalDose": "Per ember 5 L (1 pokok): ⅓ – ⅔ sdm (1 – 2 sdt) atau ±½ – 1 tutup botol (±10 ml/tutup). Per tangki/drum 16 L (3–5 pokok): 1 – 2 sdm atau ±1,5 – 3 tutup botol (100–250 ml).",
        "applicationMethod": "Kocorkan merata ke lorong tanah aktif & pangkal batang; profil keamanan lingkungan tinggi (terutama dekat aliran parit gambut)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Regent 50 SC / Kozima 50 SC",
        "activeIngredient": "Fipronil 50 g/L",
        "moaCode": "IRAC 2B (Standar MPOB)",
        "dose": "2 – 2,5 ml/L air (atau 10 – 12,5 ml dalam 5 L air per pokok)",
        "practicalDose": "Per ember 5 L (1 pokok): ±⅔ – ¾ sdm (2 – 2,5 sdt) atau ±1 – 1,25 tutup botol (±10 ml/tutup). Per tangki/drum 16 L (3–5 pokok): 2 – 2,5 sdm atau ±3 – 4 tutup botol kecil.",
        "applicationMethod": "Kocor pangkal batang & lubang lorong rayap; bersifat non-repellent sehingga rayap menyebarkan racun ke seluruh koloni."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Termiban 400 EC / Dursban 200 EC",
        "activeIngredient": "Klorpirifos 400 g/L / 200 g/L",
        "moaCode": "IRAC 1B",
        "dose": "2 – 4 ml/L (Termiban 400 EC) atau 4 – 5 ml/L air (Dursban 200 EC)",
        "practicalDose": "Per ember 5 L (1 pokok): Termiban ¾ – 1⅓ sdm (2 – 4 sdt / ±1 tutup botol 500 ml–1 L); Dursban ±1,5 sdm (4 – 5 sdt / ±1–1,5 tutup botol 500 ml–1 L). Per tangki 16 L: Termiban 2 – 4 sdm; Dursban 4 – 5 sdm.",
        "applicationMethod": "Kocor 3–5 L/pokok khusus pada lubang tanam sulaman atau koloni berat; opsi terakhir karena bau tajam & regulasi lingkungan ketat."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Agrimec 18 EC",
        "activeIngredient": "Abamektin 18 g/L",
        "moaCode": "IRAC 6 (Penetran)",
        "dose": "1,5 – 3 ml/L air (kocor 3 – 5 L larutan per pokok)",
        "practicalDose": "Per ember 5 L (1 pokok): ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup). Per tangki/drum 16 L (3–5 pokok): 1,5 – 3 sdm atau ±2,5 – 5 tutup botol kecil.",
        "applicationMethod": "Kocorkan di pangkal batang & tanah sekeliling leher akar untuk membasmi rayap pekerja yang menggerek jaringan lunak."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Cruiser 350 FS / Confidor 200 SL",
        "activeIngredient": "Tiametoksam 350 g/L / Imidakloprid 200 g/L",
        "moaCode": "IRAC 4A (Sistemik)",
        "dose": "1 – 2 ml/L air (kocor 2 – 5 L larutan/pokok atau perendaman media sulam)",
        "practicalDose": "Per ember 5 L (1 pokok): ⅓ – ⅔ sdm (1 – 2 sdt) atau ±½ – 1 tutup botol (±10 ml/tutup). Per tangki/drum 16 L: 1 – 2 sdm atau ±1,5 – 3 tutup botol kemasan 100–250 ml.",
        "applicationMethod": "Diserap akar bibit/TBM sekaligus menembus lorong tanah; membuat rayap pekerja menularkan efek lumpuh ke ratu sarang."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Marshal 200 EC / Marshal 5 G",
        "activeIngredient": "Karbosulfan 200 g/L / 5%",
        "moaCode": "IRAC 1A (Sistemik tanah)",
        "dose": "2 – 3 ml/L air kocor (3 – 5 L/pokok) atau tabur 15 – 25 g/lubang tanam",
        "practicalDose": "Marshal 200 EC (kocor 5 L/pokok): ⅔ – 1 sdm (2 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per ember 5 L (2–3 sdm per 16 L). Marshal 5 G: 1,5 – 2 sdm peres butiran per lubang tanam.",
        "applicationMethod": "Opsi serangan akut pada tanah bukaan/gambut; aplikasikan hanya di lubang tanam atau pangkal TBM yang belum berbunga."
      }
    ],
    "chemCaution": "Pada lahan gambut, menjaga muka air tanah (*water table*) dan membersihkan kayu lapuk sangat menentukan agar rayap tidak datang kembali. Pohon berongga berat tetap rawan tumbang.",
    "moa": "IRAC 28 (Klorantraniliprol) → IRAC 2B (Fipronil) → IRAC 4A / 1B / 1A sesuai SOP & regulasi berlaku.",
    "evidence": "Kuat untuk fipronil terarah pada uji lapang MPOB; sedang-kuat untuk klorantraniliprol & neonikotinoid sistemik jalur tanah.",
    "sources": "MPOB Oil Palm Bulletin 74 (2017); MPOB TT No. 485 (Water-Table Management for Termites in Peat)."
  },
  {
    "optId": "marasmius",
    "title": "Marasmius atau penyakit tandan",
    "type": "Penyakit",
    "confirm": "Tandan atau bunga busuk, buah membusuk atau kempes, ada miselium putih seperti benang atau kapas, terutama pada kondisi lembap.",
    "quick": "Buang tandan busuk (*aborted bunch*), kurangi sumber inokulum, dan bedakan dari buah kosong akibat penyerbukan, B, K, atau stres air.",
    "bio": "Dukung mikroba antagonis dan sanitasi biologis. Sanitasi kebun dan penunasan pelepah jauh lebih menentukan daripada penyemprotan rutin.",
    "mech": "Sanitasi tandan sakit (kubur/musnahkan), panen tepat rotasi, buang tandan tidak menyerbuk/busuk, dan tunas pelepah penahan lembap.",
    "chem": "Fungisida disemprotkan langsung ke pangkal pelepah & tandan HANYA setelah sanitasi selesai. Mulai dari Konservatif (protektan tembaga/mancozeb) ke Moderat atau Tinggi (triazol/azoksistrobin).",
    "chemicalStatus": "Opsi berjenjang pascasanitasi tandan · jangan semprot rutin",
    "irac": "FRAC M01 / M03 / M05 / 1 / 3 / 11",
    "prevent": "Jaga rotasi panen 7–10 hari, sanitasi tandan dan pelepah, kastrasi tepat waktu pada TBM, serta jaga kelembapan blok.",
    "bioDetail": "Uji laboratorium menunjukkan <em>Trichoderma harzianum</em> dan <em>Gliocladium fimbriatum</em> mampu menghambat <em>Marasmius palmivorus</em>; kombinasikan dengan pemangkasan sanitasi untuk menurunkan kelembapan tajuk.",
    "chemContact": "Fungisida kontak melindungi permukaan gagang tandan dan ketiak pelepah dari penyebaran benang miselium putih di musim hujan.",
    "chemSystemic": "Fungisida sistemik menghentikan infeksi *Marasmius* yang sudah menempel pada sela buah dan tangkai tandan muda.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Kocide 77 WP / Nordox 56 WP",
        "activeIngredient": "Tembaga hidroksida 77% / Tembaga oksida 56%",
        "moaCode": "FRAC M01",
        "dose": "2 – 4 g/L air (30 – 60 g per tangki 16 L)",
        "practicalDose": "2,5 – 5 sdm peres (7 – 14 sdt peres) per tangki 16 L (tepung padat kemasan kantong/kaleng; gunakan sendok takar khusus).",
        "applicationMethod": "Semprot preventif ke ketiak pelepah & gagang tandan pada awal musim hujan setelah tandan busuk dibuang."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 3 g/L air (30 – 45 g per tangki 16 L + perekat)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot terarah ke tandan rentan & pangkal pelepah pada blok dengan riwayat serangan ringan–sedang."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Daconil 75 WP",
        "activeIngredient": "Klorotalonil 75%",
        "moaCode": "FRAC M05",
        "dose": "1,5 – 2 g/L air (25 – 30 g per tangki 16 L)",
        "practicalDose": "2,5 – 3,5 sdm peres (7 – 10 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Protektan daya lekat kuat saat curah hujan tinggi berkepanjangan agar spora/miselium tidak menjalar ke tandan atas."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP",
        "activeIngredient": "Metil tiofanat 70%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (15 – 30 g per tangki 16 L)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L (tepung kemasan saset/kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot terarah ke tandan terinfeksi awal setelah sanitasi (hindari penggunaan tunggal berulang)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Score 250 EC / Anvil 50 SC",
        "activeIngredient": "Difenokonazol 250 g/L / Heksakonazol 50 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "0,5 – 1 ml/L (Score) atau 1 – 2 ml/L air (Anvil)",
        "practicalDose": "Score: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L. Anvil: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot tepat ke tandan & ketiak pelepah di pagi hari setelah embun kering untuk menghentikan miselium aktif."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Amistar Top 325 SC",
        "activeIngredient": "Azoksistrobin 200 g/L + Difenokonazol 125 g/L",
        "moaCode": "FRAC 11 + 3",
        "dose": "1 – 1,5 ml/L air (16 – 24 ml per tangki 16 L)",
        "practicalDose": "1 – 1,5 sdm (3 – 5 sdt) atau ±1,5 – 2,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi serangan berat yang mengancam beberapa tingkatan tandan sekaligus; tetap wajib panen bersih & potong bunga busuk."
      }
    ],
    "chemCaution": "Penyemprotan fungisida akan gagal apabila tandan busuk tidak dibuang dari ketiak pelepah dan kebun terlalu rimbun/lembap.",
    "moa": "Rotasikan FRAC M01/M03/M05 (kontak) dengan FRAC 1 atau 3/11 (sistemik) bila aplikasi kimia diperlukan.",
    "evidence": "Sedang untuk kombinasi sanitasi + triazol/mancozeb/tembaga; sangat kuat untuk peran sanitasi tandan & kastrasi.",
    "sources": "MPOB TT No. 670 (2020); Sitompul & Sinaga, IPB Repository (2013); SOP Perkebunan Kelapa Sawit Indonesia."
  },
  {
    "optId": "curvularia",
    "title": "Curvularia / bercak daun pembibitan",
    "type": "Penyakit",
    "confirm": "Bercak daun aktif dominan pada bibit, berkembang dari bercak kecil tembus cahaya menjadi nekrosis cokelat-kehitaman, terutama saat kebasahan daun tinggi.",
    "quick": "Pisahkan bibit berat, hentikan penyiraman sore agar daun kering sebelum malam, dan atur jarak polybag agar sirkulasi udara lancar.",
    "bio": "Pendekatan hayati (*Trichoderma* sp. V76-12 / *T. harzianum*) sangat membantu bila diaplikasikan sejak awal pembibitan.",
    "mech": "Sanitasi daun/bibit sangat sakit, perbaiki aerasi *nursery*, dan hindari memindah-mindah bibit sakit ke blok sehat.",
    "chem": "Fungisida diterapkan bergantian antara kontak dan sistemik dengan penambahan perekat. Mulai dari kelas Konservatif sebelum ke Moderat atau Tinggi (*Amistar Top*).",
    "chemicalStatus": "Program rotasi pembibitan (Konservatif → Moderat → Tinggi)",
    "irac": "FRAC M01 / M03 / 1 / 3 / 11",
    "prevent": "Atur jadwal penyiraman pagi hari agar daun tidak basah lama, jaga jarak polybag standar, dan seleksi bibit rutin.",
    "bioDetail": "Pilihan dengan bukti spesifik pada bibit sawit: endofit <em>Trichoderma</em> sp. V76-12, <em>T. harzianum</em>, dan <em>Streptomyces</em> spp. Aplikasi hayati efektif sebagai pencegahan sebelum bercak menyatu.",
    "chemContact": "Fungisida kontak membentuk selaput pelindung di daun muda pembibitan agar spora *Curvularia* yang terbawa percikan air tidak menginfeksi daun baru.",
    "chemSystemic": "Fungisida sistemik menghentikan perkembangan bercak dari dalam jaringan daun dan melindungi tunas daun tombak yang baru membuka.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Kocide 77 WP",
        "activeIngredient": "Tembaga hidroksida 77%",
        "moaCode": "FRAC M01",
        "dose": "2 – 3 g/L air (30 – 45 g per tangki 16 L)",
        "practicalDose": "2,5 – 4 sdm peres (7 – 11 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot protektif tipis saat bercak awal ditemukan di *pre-nursery* atau *main-nursery*."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Antracol 70 WP",
        "activeIngredient": "Propineb 70%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (20 g per 10 L air di pembibitan)",
        "practicalDose": "3 – 6 sdm peres (9 – 18 sdt peres) per tangki 16 L, atau 2 sdm peres (6 sdt peres) per gembor 10 L (kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Semprot rutin tiap 7 hari di pembibitan (tambah perekat) untuk mencegah penularan antardaun."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 3 g/L air (30 – 45 g per tangki 16 L + perekat)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Standar multi-site paling efektif menekan sporulasi *Curvularia* di *main-nursery* saat intensitas hujan tinggi."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP",
        "activeIngredient": "Metil tiofanat 70%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (15 – 30 g per tangki 16 L)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L (tepung kemasan saset/kantong, tanpa tutup botol).",
        "applicationMethod": "Rotasi sistemik awal pada bercak ringan-sedang; jangan dipakai terus-menerus tanpa selingan kontak."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Tilt 250 EC / Score 250 EC",
        "activeIngredient": "Propikonazol 250 g/L / Difenokonazol 250 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot merata permukaan atas & bawah daun; efektif menghambat jamur *Curvularia* yang resisten kontak."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Amistar Top 325 SC",
        "activeIngredient": "Azoksistrobin 200 g/L + Difenokonazol 125 g/L",
        "moaCode": "FRAC 11 + 3 (Terdaftar Sawit)",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi serangan berat; terdaftar untuk *Curvularia maculans* pembibitan sawit (interval 7–14 hari, rotasi dengan Mankozeb)."
      }
    ],
    "chemCaution": "PPKS menekankan rotasi antarkelompok FRAC (jangan hanya ganti merek) serta memperbaiki cara penyiraman agar daun tidak basah semalaman.",
    "moa": "FRAC M01/M03 + rotasi FRAC 1, FRAC 3, atau FRAC 11+3.",
    "evidence": "Kuat untuk agen hayati spesifik & program rotasi mankozeb + triazol/azoksistrobin di pembibitan sawit.",
    "sources": "Sunpapao et al., Biological Control 123 (2018); Priwiratama et al., Warta PPKS 28(1), 2023; Amrutha Lakshmi et al., JHS 20(2), 2025."
  },
  {
    "optId": "anthracnose",
    "title": "Antraknosa pembibitan",
    "type": "Penyakit",
    "confirm": "Lesi nekrotik progresif berwarna cokelat-hitam dengan tepi kuning pada bibit yang menyebar cepat saat kelembapan tinggi.",
    "quick": "Isolasi bibit berat, kurangi kepadatan polybag, periksa kadar air penyiraman, dan jangan melukai daun muda.",
    "bio": "Gunakan agens hayati (*Trichoderma/Bacillus*) sebagai pendamping pencegahan bila kualitas formulasi jelas.",
    "mech": "Sanitasi daun sakit, isolasi bibit mati pucuk, sterilkan gunting/alat pangkas, dan perbaiki naungan/aerasi.",
    "chem": "Lakukan rotasi ketat antara protektan kontak dan fungisida sistemik mulai dari tingkat Konservatif, Moderat, hingga Tinggi agar *Colletotrichum* tidak menjadi kebal.",
    "chemicalStatus": "Program rotasi pembibitan (Konservatif → Moderat → Tinggi)",
    "irac": "FRAC M03 / M05 / 1 / 3 / 11",
    "prevent": "Bibit sehat, sanitasi, pengaturan naungan *pre-nursery*, dan penyiraman pagi hari agar daun cepat kering.",
    "bioDetail": "<em>Trichoderma</em> spp. dan <em>Bacillus</em> spp. dapat digunakan sebagai antagonis pencegah di media tanam dan daun sebelum infeksi meluas.",
    "chemContact": "Fungisida kontak menjaga permukaan daun bibit sehat di sekitar bibit terinfeksi agar konidia *Colletotrichum* dari percikan air tidak berkecambah.",
    "chemSystemic": "Fungisida sistemik menghentikan perluasan lesi antraknosa dari dalam jaringan dan menurunkan kematian bibit akibat infeksi gabungan.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Antracol 70 WP",
        "activeIngredient": "Propineb 70%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (20 g per 10 L air di pembibitan)",
        "practicalDose": "3 – 6 sdm peres (9 – 18 sdt peres) per tangki 16 L, atau 2 sdm peres (6 sdt peres) per gembor 10 L (kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Semprot protektif rutin pada seluruh bedengan pembibitan + perekat sebelum penyebaran lesi meluas."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 3 g/L air (30 – 45 g per tangki 16 L)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Semprot merata permukaan atas & bawah daun setiap 7 hari saat curah hujan tinggi."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Daconil 75 WP",
        "activeIngredient": "Klorotalonil 75%",
        "moaCode": "FRAC M05",
        "dose": "1,5 – 2 g/L air (25 – 30 g per tangki 16 L)",
        "practicalDose": "2,5 – 3,5 sdm peres (7 – 10 sdt peres) per tangki 16 L (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Protektan kontak berdaya tahan hujan tinggi untuk menahan ledakan konidia *Colletotrichum*."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP / Bavistin 50 WP",
        "activeIngredient": "Metil tiofanat 70% / Karbendazim 50%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (15 – 30 g per tangki 16 L)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L (tepung kemasan saset/kantong, tanpa tutup botol).",
        "applicationMethod": "Sistemik awal; WAJIB dirotasi karena *Colletotrichum* cepat membentuk resistensi terhadap FRAC 1."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Folicur 250 EW / Score 250 EC",
        "activeIngredient": "Tebukonazol 250 g/L / Difenokonazol 250 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "1 – 1,5 ml/L (Folicur) atau 0,5 – 1 ml/L air (Score)",
        "practicalDose": "Folicur: 1 – 1,5 sdm (3 – 5 sdt) atau ±1,5 – 2,5 tutup botol (±10 ml/tutup) per tangki 16 L. Score: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot pada bibit dengan lesi aktif; bergantian dengan mankozeb/klorotalonil antarminggu."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Amistar Top 325 SC / Cabrio Top 60 WG",
        "activeIngredient": "Azoksistrobin 200 g/L + Difenokonazol 125 g/L / Piraklostrobin 5% + Metiram 55%",
        "moaCode": "FRAC 11 + 3 / M03",
        "dose": "0,5 – 1 ml/L (Amistar Top) atau 1,5 – 2 g/L air (Cabrio Top)",
        "practicalDose": "Amistar Top: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L. Cabrio Top WG: 2,5 – 3,5 sdm peres (7 – 10 sdt peres) per tangki 16 L (kemasan saset).",
        "applicationMethod": "Opsi serangan progresif berat untuk menekan kematian bibit (maks. 2 kali berurutan lalu kembali ke kontak)."
      }
    ],
    "chemCaution": "Jangan menyemprot saat daun masih basah oleh air siraman dan jangan gunakan satu jenis fungisida sistemik berturut-turut lebih dari 2 siklus.",
    "moa": "FRAC M03/M05 sebagai protektan; rotasi dengan FRAC 1, FRAC 3, atau FRAC 11.",
    "evidence": "Kuat untuk kerentanan *Colletotrichum* sawit terhadap triazol (tebukonazol/difenokonazol), strobilurin (azoksistrobin/piraklostrobin), dan protektan multi-site.",
    "sources": "Li et al., Agronomy 15(6), 2025, 1331; Priwiratama et al., Warta PPKS 28(1), 2023."
  },
  {
    "optId": "tirathaba",
    "title": "Tirathaba spp. / ulat penggerek tandan",
    "type": "Hama",
    "confirm": "Larva hidup dan frass (serbuk kotoran kasar kecokelatan) ditemukan pada bunga/tandan serta ada kerusakan buah muda.",
    "quick": "Sensus bunga dan tandan per blok, tandai fokus serangan, lakukan sanitasi tandan busuk/partenokarpi sebelum menyemprot.",
    "bio": "Bacillus thuringiensis (DiPel SC) memiliki bukti lapang kuat di Riau dan aman penuh bagi penyerbuk Elaeidobius kamerunicus.",
    "mech": "Sanitasi tandan terserang berat dan buah tidak jadi (*aborted*), kastrasi TBM disiplin, serta kurangi kelembapan mikro.",
    "chem": "Mulai dari kelas Konservatif (*Bt*) agar serangga penyerbuk *Elaeidobius kamerunicus* selamat. Kelas Moderat & Tinggi hanya disemprotkan sangat terarah ke tandan bermasalah dan DILARANG mengenai bunga jantan mekar.",
    "chemicalStatus": "Opsi berjenjang (Konservatif → Moderat → Tinggi) · lindungi penyerbuk",
    "irac": "IRAC 11A / 28 / 6 / 3A / 2B",
    "prevent": "Sensus rutin sejak awal menghasilkan (TBM 3 – TM muda), sanitasi tandan afkir, dan pengendalian kelembapan blok gambut.",
    "bioDetail": "<em>Bacillus thuringiensis</em> subsp. <em>kurstaki</em> (Btk) terbukti menekan <em>T. rufivena</em> tanpa menurunkan populasi <em>Elaeidobius kamerunicus</em> dalam riset jangka panjang PPKS di Riau.",
    "chemContact": "Insektisida kontak/ingesti diarahkan tepat ke tandan buah yang menunjukkan kotoran basah/*frass* larva (*point spraying* tandan).",
    "chemSystemic": "Insektisida penetran/sistemik lokal digunakan saat larva sudah masuk ke celah sela spikelet tandan yang sulit dijangkau semprotan kontak permukaan.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "DiPel SC",
        "activeIngredient": "Bacillus thuringiensis subsp. kurstaki",
        "moaCode": "IRAC 11A (Rekomendasi PPKS)",
        "dose": "1 – 2 ml/L air atau 1 – 1,5 L/ha",
        "practicalDose": "1 – 2 sdm (3 – 6 sdt) atau ±1 – 2 tutup botol kemasan 500 ml–1 L (±15–20 ml/tutup; ±1,5–3 tutup bila botol 100 ml) per tangki 16 L.",
        "applicationMethod": "Semprot terarah ke bunga betina & tandan terserang; aman 100% terhadap kumbang penyerbuk *E. kamerunicus*."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Prevathon 50 SC",
        "activeIngredient": "Klorantraniliprol 50 g/L",
        "moaCode": "IRAC 28",
        "dose": "1 – 2 ml/L air (atau 600 ml/ha)",
        "practicalDose": "1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot volume tinggi langsung ke tandan berlarva aktif; jauh lebih selektif terhadap penyerbuk dibanding piretroid."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Decis 25 EC / Cyperin 250 EC",
        "activeIngredient": "Deltametrin 25 g/L / Sipermetrin 250 g/L",
        "moaCode": "IRAC 3A",
        "dose": "1 – 2 ml/L (Decis 25 EC) atau 0,5 – 1 ml/L air (Cyperin 250 EC)",
        "practicalDose": "Decis: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L. Cyperin: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Hanya spot spraying terarah ke tandan terinfeksi berat; hindari menyemprot ke arah bunga jantan."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Agrimec 18 EC",
        "activeIngredient": "Abamektin 18 g/L",
        "moaCode": "IRAC 6 (Translaminar)",
        "dose": "0,5 – 1 ml/L air (8 – 16 ml per tangki 16 L)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot terarah ke sela spikelet tandan agar menembus jaringan permukaan brondolan tempat ulat muda berlindung."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Proclaim 5 SG",
        "activeIngredient": "Emamektin benzoat 5%",
        "moaCode": "IRAC 6 (Penetran kuat)",
        "dose": "0,5 – 1 g/L air (8 – 15 g per tangki 16 L)",
        "practicalDose": "±1 sdm peres (2,5 – 4 sdt peres) per tangki 16 L (butiran larut kemasan saset, tanpa tutup botol).",
        "applicationMethod": "Efektif menghentikan aktivitas makan ulat di sela tandan rapat setelah tandan busuk dibersihkan."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Regent 50 SC",
        "activeIngredient": "Fipronil 50 g/L",
        "moaCode": "IRAC 2B (Sistemik lokal)",
        "dose": "1 – 2 ml/L air (semprot khusus tandan sakit / tumpukan buah busuk sanitasi)",
        "practicalDose": "1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L (±1–1,5 tutup botol besar 500 ml).",
        "applicationMethod": "Opsi terakhir hanya untuk tandan/tumpukan sanitasi; SANGAT TOKSIK bagi *Elaeidobius kamerunicus* jika mengenai bunga jantan."
      }
    ],
    "chemCaution": "Lindungi bunga jantan dan aktivitas penyerbuk (*Elaeidobius kamerunicus*). Jangan menyemprot sebelum melakukan sanitasi tandan busuk.",
    "moa": "Bt IRAC 11A → Chlorantraniliprole 28 / Abamectin-Emamectin 6 → Cypermethrin 3A / Fipronil 2B terarah.",
    "evidence": "Kuat, termasuk studi lapang PPKS Riau dan MPOB.",
    "sources": "Prasetyo et al., JOPR 30(1), 2018; Mohamad et al., JOPR 29(3), 2017; Prasetyo & Susanto, JPKS 27(1), 2019."
  },
  {
    "optId": "tikus",
    "title": "Tikus",
    "type": "Hama",
    "confirm": "Bekas keratan khas ditemukan pada tandan buah atau bunga jantan disertai indikator aktivitas/jejak tikus (>5% pokok terserang).",
    "quick": "Sensus kerusakan dan aktivitas per blok, petakan hotspot serta optimalkan pagupon burung hantu Tyto alba.",
    "bio": "Konservasi burung hantu Tyto alba (1 pagupon per 25–30 ha) dan opsi biorodentisida Sarcocystis singaporensis menjadi tulang punggung IPM sawit.",
    "mech": "Bersihkan semak belukar tempat bersarang, pasang pembatas pada bibit di pembibitan, dan pantau konsumsi umpan tiap 3–7 hari.",
    "chem": "Pengendalian kimia tikus berbentuk **Umpan Oral Antikoagulan** (bukan semprot kontak daun). Bagian Ingesti mengurutkan umpan generasi I (*Konservatif*, aman bagi *Tyto alba*) hingga generasi II (*Tinggi*); bagian Sistemik Darah/Penetralan menjelaskan strategi dosis & rotasi antikoagulan di tingkat blok.",
    "chemicalStatus": "Umpan oral berjenjang + integrasi predator Tyto alba",
    "irac": "Antikoagulan Generasi I → II (Non-IRAC)",
    "prevent": "Monitoring keratan buah/bunga rutin, pemeliharaan kotak sarang *Tyto alba*, dan hentikan pengumpanan segera saat konsumsi umpan <20%.",
    "bioDetail": "Konservasi <em>Tyto alba</em> efektif menekan <em>Rattus tiomanicus</em> secara berkelanjutan; PPKS juga menguji biorodentisida <em>Sarcocystis singaporensis</em> untuk blok yang membutuhkan keamanan nontarget tinggi.",
    "chemContact": "Umpan ingestif berjenjang diletakkan di piringan atau ketiak pelepah bawah dengan sarung tangan agar bau manusia tidak membuat tikus jera umpan.",
    "chemSystemic": "Mekanisme penetralan antikoagulan bekerja secara sistemik di darah tikus (menghambat Vitamin K epoxide reductase): mulai dari multi-feed generasi I yang rendah keracunan sekunder, hingga single-feed generasi II untuk kasus resistensi.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Racumin 0.75 TP / Racumin Wax Block",
        "activeIngredient": "Kumatetralil 0,75% (Antikoagulan Gen. I · multi-feed)",
        "moaCode": "Antikoagulan Gen. I",
        "dose": "Campur 1 : 19 umpan (20 g + 380 g beras/jagung + 4 ml minyak); pasang 20 – 40 g umpan/titik (5 – 10 titik/ha atau 0,5 – 1 kg/ha)",
        "practicalDose": "Serbuk TP: ±2 sdm peres (6 sdt peres) serbuk dicampur ±2 gelas (380 g) beras/jagung + ±1 sdt minyak goreng; letakkan 1,5 – 3 sdm umpan per titik (bila Wax Block: 1–2 blok/pokok).",
        "applicationMethod": "Letakkan di piringan/pasar pikul; lebih aman risiko keracunan sekunder terhadap burung hantu *Tyto alba*."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Ramortal 0.005 BB / Kovinplus 0.005 BB",
        "activeIngredient": "Bromadiolon 0,005% (Antikoagulan Gen. II)",
        "moaCode": "Antikoagulan Gen. II",
        "dose": "1 – 2 blok (15 – 30 g) per pokok terserang (total 0,8 – 1,5 kg/ha)",
        "practicalDose": "Umpan blok siap pakai (±15 g/blok): langsung pasang 1–2 blok per pokok tanpa takaran sendok, tangki air, atau tutup botol (pakai sarung tangan).",
        "applicationMethod": "Pasang 1 blok per titik bergejala, periksa dan ganti umpan habis setiap 3–5 hari selama maksimal 3 rotasi."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Klerat 0.005 BB / Petrokum 0.005 BB",
        "activeIngredient": "Brodifakum 0,005% (Antikoagulan Gen. II · single-feed)",
        "moaCode": "Antikoagulan Gen. II (Poten)",
        "dose": "1 blok per pokok bergejala: 0,6 – 1 kg/ha (Klerat) atau 1 – 2 kg/ha (Petrokum)",
        "practicalDose": "Umpan blok siap pakai (±10–15 g/blok): langsung pasang 1 blok per pokok bergejala di piringan tanpa perlu dilarutkan atau ditakar sendok.",
        "applicationMethod": "Gunakan saat serangan >5% pokok/ha; wajib sarung tangan, hentikan bila makan umpan <20% & kumpulkan bangkai tikus."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Racumin 0.75 TP (Kumatetralil) + Tyto alba",
        "activeIngredient": "Kumatetralil (eliminasi cepat di hati, rendah residu predator)",
        "moaCode": "Penetralan Gen. I",
        "dose": "0,5 – 1 kg umpan jadi/ha (evaluasi tiap 3 hari selama 2 – 3 minggu)",
        "practicalDose": "Untuk 1 kg umpan jadi: ±5 sdm peres (50 g) serbuk TP dicampur ±950 g beras/jagung + ±2 sdm minyak; pasang ±2 sdm (20–30 g) per titik (25–35 titik/ha).",
        "applicationMethod": "Pilihan penetralan blok yang ramah *Tyto alba*; membutuhkan makan berulang namun risiko racun sekunder paling rendah."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Ramortal 0.005 BB (Bromadiolon)",
        "activeIngredient": "Bromadiolon 0,005% (kerja sistemik pembekuan 4 – 7 hari)",
        "moaCode": "Penetralan Gen. II",
        "dose": "1 kg/ha (1 – 2 blok di piringan tiap pokok terindikasi, ulang hari ke-4 & ke-8)",
        "practicalDose": "Umpan blok siap pakai: ±65–70 blok/ha (pasang 1–2 blok per pokok terindikasi, tidak perlu dilarutkan dalam tangki air).",
        "applicationMethod": "Rotasikan ke Bromadiolon jika blok mengalami penurunan respons terhadap umpan kumatetralil."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Storm 0.005 BB / Klerat 0.005 RMB",
        "activeIngredient": "Flokumafen 0,005% / Brodifakum 0,005%",
        "moaCode": "Penetralan Gen. II (Single-Feed)",
        "dose": "0,5 – 1 kg/ha (1 blok per titik di jalur pasar pikul & pangkal pelepah)",
        "practicalDose": "Umpan blok siap pakai (±4 g Storm atau ±10–15 g Klerat per blok): pasang langsung 1–2 blok per titik aktif dengan sarung tangan.",
        "applicationMethod": "Penuntasan blok merah dengan tikus resisten (*single-feed*); siapkan Vitamin K1 sebagai antidot darurat medis & wajib sapu bangkai."
      }
    ],
    "chemCaution": "Semua rodentisida memiliki risiko *secondary poisoning* pada burung hantu *Tyto alba* dan ternak. Gunakan sarung tangan saat memegang umpan, hentikan aplikasi bila konsumsi <20%, dan kumpulkan bangkai.",
    "moa": "Rotasi antikoagulan Generasi I (Kumatetralil) sebelum Generasi II (Bromadiolon / Brodifakum / Flokumafen).",
    "evidence": "Kuat untuk kumatetralil, brodifakum, dan flokumafen pada uji lapang kebun sawit PPKS.",
    "sources": "Pradana et al., JPKS 29(3), 2021; Gunawan et al., Warta PPKS 29(1), 2024."
  },
  {
    "optId": "rhabdocelus",
    "title": "Rhabdocelus obscurus / penggerek tandan",
    "type": "Hama",
    "confirm": "Ditemukan gerekan larva pada buah, spikelet, dan tangkai tandan; pola ini menjadi pembeda utama dari kerusakan Tirathaba yang lebih terfokus pada buah.",
    "quick": "Sanitasi tandan terserang berat (potong & musnahkan/kubur), koleksi larva/kumbang moncong untuk konfirmasi, dan pangkas gulma lembap.",
    "bio": "Belum ada agen hayati standar spesifik *R. obscurus*; fokus utama adalah menurunkan kelembapan mikro dan sanitasi sumber berkembang biak.",
    "mech": "Perbaiki penunasan, pengendalian gulma, kastrasi sesuai fase, dan sanitasi tandan busuk karena PPKS menempatkan sanitasi sebagai prioritas sebelum penyemprotan.",
    "chem": "Sesuai panduan PPKS 2025, pengendalian kimia adalah langkah reaktif **setelah** sanitasi tandan terserang berat selesai. Terapkan secara terarah ke tandan & tumpukan buah sanitasi mulai dari kelas Konservatif menuju Moderat atau Tinggi sesuai SOP kebun.",
    "chemicalStatus": "Reaktif pascasanitasi tandan (Konservatif → Moderat → Tinggi) · cek SOP kebun",
    "irac": "IRAC 3A / 4A / 2B / 1B / 1A",
    "prevent": "Kultur teknis disiplin (pruning bersih, kastrasi TBM), sanitasi tandan lewat matang/busuk, dan surveilans terutama di dataran agak tinggi/lembap.",
    "bioDetail": "Belum ditetapkan agen mikroba tunggal baku untuk <em>R. obscurus</em> pada sawit; pastikan kondisi kebun tidak lembap berlebih dengan penunasan teratur dan pembuangan buah busuk.",
    "chemContact": "Insektisida kontak/reaktif disemprotkan secara terarah ke tandan muda dengan gejala awal gerekan serta tumpukan tandan afkir hasil sanitasi.",
    "chemSystemic": "Insektisida penetran/sistemik digunakan khusus sesuai SOP pengendalian kumbang penggerek tangkai apabila larva sudah menggerek ke bagian dalam tangkai tandan.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Decis 25 EC",
        "activeIngredient": "Deltametrin 25 g/L",
        "moaCode": "IRAC 3A",
        "dose": "0,5 – 1 ml/L air (semprot terarah ke tandan & tangkai terindikasi)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprot terarah ke tandan yang baru menunjukkan gerekan awal pascasanitasi; hindari mengenai bunga jantan mekar."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Cyperin 250 EC / Ripcord 50 EC",
        "activeIngredient": "Sipermetrin 250 g/L / Alfa-sipermetrin 50 g/L",
        "moaCode": "IRAC 3A",
        "dose": "1 – 2 ml/L (Ripcord 50 EC) atau 0,5 – 1 ml/L air (Cyperin 250 EC)",
        "practicalDose": "Ripcord: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L. Cyperin: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Semprotkan langsung ke celah spikelet tandan & tangkai yang bergejala kotoran basah/*frass* kumbang moncong."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Dursban 200 EC / Starban 585 EC",
        "activeIngredient": "Klorpirifos 200 g/L / Klorpirifos 530 g/L + Sipermetrin 55 g/L",
        "moaCode": "IRAC 1B + 3A",
        "dose": "1,5 – 2 ml/L air (25 – 32 ml per tangki 16 L)",
        "practicalDose": "1,5 – 2 sdm (5 – 6 sdt) atau ±1,5 – 2 tutup botol kemasan 500 ml–1 L (±15–20 ml/tutup; ±2,5–3 tutup bila botol 100–250 ml) per tangki 16 L.",
        "applicationMethod": "Opsi reaktif keras hanya pada spot tandan berat & penyemprotan tumpukan buah busuk sanitasi; jauhkan dari bunga jantan & wajib APD."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Confidor 200 SL",
        "activeIngredient": "Imidakloprid 200 g/L",
        "moaCode": "IRAC 4A (Sistemik)",
        "dose": "0,5 – 1 ml/L air (semprot terarah ke tangkai & pangkal tandan)",
        "practicalDose": "½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Aplikasi terarah khusus pada tangkai tandan TBM/TM muda terserang; hindari bunga jantan mekar untuk menjaga *E. kamerunicus*."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Regent 50 SC",
        "activeIngredient": "Fipronil 50 g/L",
        "moaCode": "IRAC 2B (Sistemik lokal)",
        "dose": "1 – 2 ml/L air (semprot terarah ke tandan sakit & sarang tandan afkir)",
        "practicalDose": "1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Menembus jaringan tangkai tandan dan mematikan imago/larva di tumpukan sanitasi buah busuk."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Marshal 200 EC",
        "activeIngredient": "Karbosulfan 200 g/L",
        "moaCode": "IRAC 1A (Sistemik kuat)",
        "dose": "1,5 – 2 ml/L air (semprot terarah pangkal tandan & tangkai)",
        "practicalDose": "1,5 – 2 sdm (5 – 6 sdt) atau ±2,5 – 3 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Hanya untuk serangan tangkai tandan berat dalam SOP kebun resmi berlabel; wajib patuhi interval panen (PHI) & rotasi IRAC."
      }
    ],
    "chemCaution": "Prioritas utama tetap sanitasi tandan rusak, penunasan standar, pengendalian gulma, kastrasi rutin, dan penurunan kelembapan mikro sebelum aplikasi kimia.",
    "moa": "Rotasikan IRAC 3A, 4A, 2B, atau 1A/1B pada spot reaktif sesuai SOP kebun & verifikasi label lokal.",
    "evidence": "Kuat untuk gejala, faktor predisposisi, dan strategi sanitasi dari PPKS 2025; acuan insektisida kumbang penggerek tandan mengikuti praktik SOP perkebunan.",
    "sources": "Prasetyo & Pradana, Warta PPKS 30(2), 2025, 82–97, DOI 10.22302/iopri.war.warta.v30i2.207."
  },
  {
    "optId": "layu_fusarium",
    "title": "Layu Fusarium (Fusarium oxysporum f. sp. elaeidis)",
    "type": "Penyakit",
    "confirm": "Ditemukan diskolorasi cokelat-kemerahan pada berkas pembuluh (xilem) di pangkal pelepah/batang disertai klorosis dan pengeringan pelepah asimetris (kronis) atau layu mendadak (akut), serta bebas dari tanda utama Ganoderma.",
    "quick": "Karantina pohon atau blok suspek, jangan memindahkan tanah maupun memakai alat panen ke pohon sehat tanpa disinfeksi, ambil foto penampang berkas pembuluh ber-GPS, dan segera lapor ke Badan Karantina / PPL / PPKS.",
    "bio": "Gunakan bahan tanam DxP toleran/resisten bersertifikat serta aplikasi agen antagonis *Trichoderma* spp. di zona perakaran secara preventif (bukan kuratif bagi pohon sudah terinfeksi xilem).",
    "mech": "Eradikasi tuntas pohon terkonfirmasi positif (bongkar bonggol & musnahkan/bakar terisolasi sesuai protokol karantina), sterilkan alat potong dengan disinfektan, cegah aliran air permukaan antarpiringan, dan hindari pelukaan akar.",
    "chem": "**Peringatan tegas:** Fungisida **tidak dapat menyembuhkan** pohon sawit yang pembuluh xilemnya sudah terinfeksi *F. oxysporum* f. sp. *elaeidis*. Kandidat kimia di bawah BUKAN pengobatan pohon kebun dewasa, melainkan terbatas pada protokol fitosanitasi benih/kecambah, sterilisasi alat/lubang bongkar, dan proteksi preventif media nursery resmi.",
    "chemicalStatus": "TIDAK ADA obat kuratif xilem · Terbatas pada sanitasi karantina & perlakuan benih",
    "irac": "FRAC M01 / M03 / M05 / 1 / 3",
    "prevent": "Gunakan hanya benih/kecambah bersertifikat bebas OPTK A1, patuhi ketat karantina masuknya serbuk sari/plasma nutfah asing, jaga keseimbangan kalium (K), dan hindari pemindahan tanah antarblok.",
    "bioDetail": "Riset CIRAD, MPOB, dan PPKS menempatkan ketahanan genetik material tanam sebagai pertahanan utama di kawasan endemik. Aplikasi preventif <em>Trichoderma harzianum</em>, <em>T. asperellum</em>, dan mikoriza membantu menekan populasi inokulum di tanah nursery/lubang tanam.",
    "chemContact": "Fungisida kontak berbasis tembaga/ditiokarbamat digunakan terbatas untuk disinfeksi permukaan alat, penutupan luka potong, atau protektan permukaan media nursery—tidak menembus pembuluh xilem kayu.",
    "chemSystemic": "Fungisida sistemik golongan benzimidazol atau triazol dalam literatur sawit terbatas pada perlakuan perendaman/infiltrasi benih karantina atau kocor preventif media polybag, bukan kuratif pada pohon sakit di lapangan.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Nordox 56 WP / Kocide 77 WP",
        "activeIngredient": "Tembaga oksida 56% / Tembaga hidroksida 77%",
        "moaCode": "FRAC M01",
        "dose": "3 – 4 g/L air (disinfeksi alat/permukaan bekas bongkar atau kocor media lokal)",
        "practicalDose": "Per ember/tangki 16 L: 3,5 – 5 sdm peres (10 – 14 sdt peres). Per 1 L air (disinfeksi alat): ±1 sdt peres (tepung padat; pakai sendok takar khusus).",
        "applicationMethod": "Untuk sterilisasi permukaan alat kerja, luka pangkal, dan sanitasi zona lubang bekas pembongkaran (bukan semprot tajuk kuratif)."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 3 g/L air (kocor atau campur media proteksi benih/nursery)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki/gembor 16 L, atau ±¾ sdt peres per 1 L air (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Protektan permukaan media pembibitan/benih dalam protokol sanitasi preventif."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Daconil 75 WP",
        "activeIngredient": "Klorotalonil 75%",
        "moaCode": "FRAC M05",
        "dose": "2 g/L air (aplikasi terbatas media pembibitan sesuai SOP)",
        "practicalDose": "3 – 3,5 sdm peres (9 – 10 sdt peres) per tangki 16 L, atau ±½ – ¾ sdt peres per 1 L air (kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Protektan multi-site spektrum luas khusus pencegahan permukaan di area karantina/nursery."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP",
        "activeIngredient": "Metil tiofanat 70%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (kocor media pembibitan sesuai SOP karantina)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L, atau ±⅓ – ½ sdt peres per 1 L air (tepung kemasan saset/kantong, tanpa tutup botol).",
        "applicationMethod": "Aplikasi preventif terbatas pada media polybag/kecambah di bawah pengawasan petugas teknis."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Bavistin 50 WP / Derosal 500 SC",
        "activeIngredient": "Karbendazim 50% / 500 g/L",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L atau 1 – 2 ml/L air (perlakuan benih/kocor media polybag)",
        "practicalDose": "Bavistin WP: 1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L. Derosal SC: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Digunakan pada protokol fitosanitasi benih/media nursery; tidak menyembuhkan infeksi vaskular pohon dewasa."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Folicur 250 EW / Score 250 EC",
        "activeIngredient": "Tebukonazol 250 g/L / Difenokonazol 250 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "1 ml/L air (khusus protokol perlakuan benih/sanitasi nursery resmi)",
        "practicalDose": "±1 sdm (3 sdt) atau ±1,5 tutup botol kemasan 100–250 ml (±10 ml/tutup) per tangki 16 L (untuk 1 L air rendam benih: ±⅕ sdt / 20 tetes).",
        "applicationMethod": "Hanya sesuai SOP karantina/perlakuan benih berlabel; wajib disertai pemusnahan pohon positif lapang."
      }
    ],
    "chemCaution": "*F. oxysporum* f. sp. *elaeidis* adalah OPT Karantina Golongan A1 di Indonesia. Dilarang melakukan pengobatan mandiri tanpa uji lab resmi karena spora istirahat (*chlamydospore*) bertahan sangat lama di tanah.",
    "moa": "FRAC M01/M03/M05 dan FRAC 1/3 hanya untuk fitosanitasi benih, media, atau alat sesuai SOP karantina.",
    "evidence": "Kuat secara global (Flood 2006; Corley & Tinker; CIRAD/MPOB) bahwa ketahanan genetik dan biosekuriti karantina adalah kunci utama.",
    "sources": "Flood, Phytopathology 96(6), 2006, 660–662, DOI 10.1094/PHYTO-96-0660; Corley & Tinker, The Oil Palm."
  },
  {
    "optId": "penyakit_tajuk",
    "title": "Penyakit Tajuk (Crown Disease)",
    "type": "Penyakit",
    "confirm": "Pelepah muda/tombak membengkok tajam di tengah rachis disertai anak daun kerdil atau terpilin pada bibit tua atau TBM 1–3 tahun, tanpa potongan V maupun lubang gerekan Oryctes.",
    "quick": "Tandai pohon TBM bergejala, periksa ada tidaknya pembusukan basah sekunder pada lipatan tombak, dan hentikan pemupukan Nitrogen (N) dosis berlebih pada blok tersebut.",
    "bio": "Tidak dibutuhkan agens hayati khusus untuk kelainan genetik ringan karena mayoritas pohon pulih sendiri; *Trichoderma* spp. di piringan mendukung kesehatan akar TBM.",
    "mech": "Seleksi ketat (culling) bibit abnormal di pembibitan sebelum tanam lapang. Di kebun TBM: pertahankan pelepah bengkok yang masih hijau agar fotosintesis berlanjut, bersihkan hanya jaringan tombak busuk akibat infeksi sekunder berat, dan sisip ulang hanya untuk pohon kerdil kronis (>3–4 tahun tetap gagal pulih).",
    "chem": "**Fungisida tidak mengoreksi penyebab genetik.** Opsi kimia di bawah HANYA dipakai bila terjadi **pembusukan basah/infeksi jamur sekunder** yang mengancam titik tumbuh di tikungan pelepah muda.",
    "chemicalStatus": "Hanya untuk infeksi jamur sekunder pada lipatan tombak · kurangi N berlebih",
    "irac": "FRAC M01 / M03 / 1 / 3",
    "prevent": "Gunakan kecambah bersertifikat dari tetua DxP yang lolos seleksi bebas Crown Disease (PPKS/produsen benih resmi), sortir ketat di main nursery, dan terapkan pemupukan N berimbang pada TBM.",
    "bioDetail": "Studi genetika dan agronomi (Blaak 1970; Breure & Soebagjo 1991) menunjukkan predisposisi diwariskan secara genetik (gen resesif/epistasis). Pengendalian utama adalah pemuliaan tetua toleran dan manajemen hara N berimbang, bukan agens hayati kuratif.",
    "chemContact": "Fungisida kontak (Tembaga/Propineb/Mankozeb) melindungi jaringan muda yang terlipat agar cendawan saprofit/sekunder tidak memperparah kebusukan saat musim hujan.",
    "chemSystemic": "Fungisida sistemik benzimidazol (Metil tiofanat/Karbendazim) atau triazol digunakan terarah ke pangkal tombak hanya bila pembusukan sekunder sudah masuk ke sela jaringan muda.",
    "contactBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Kocide 77 WP / Nordox 56 WP",
        "activeIngredient": "Tembaga hidroksida 77% / Tembaga oksida 56%",
        "moaCode": "FRAC M01",
        "dose": "2 – 3 g/L air (semprot/kocor ringan ke lipatan tombak berbusuk sekunder)",
        "practicalDose": "2,5 – 4 sdm peres (7 – 11 sdt peres) per tangki 16 L, atau ±½ – ¾ sdt peres per 1 L air untuk beberapa pucuk (tepung padat; pakai sendok takar khusus).",
        "applicationMethod": "Melindungi lipatan daun muda dari pembusukan jamur maupun bakteri sekunder saat curah hujan tinggi."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Antracol 70 WP",
        "activeIngredient": "Propineb 70%",
        "moaCode": "FRAC M03",
        "dose": "2 – 3 g/L air + perekat (interval 10 – 14 hari bila gejala busuk aktif)",
        "practicalDose": "3 – 5 sdm peres (9 – 14 sdt peres) per tangki 16 L (tepung kemasan kantong/saset, tanpa tutup botol).",
        "applicationMethod": "Semprot terarah ke tajuk TBM yang mengalami nekrosis sekunder pada pelepah membengkok."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Dithane M-45 80 WP",
        "activeIngredient": "Mankozeb 80%",
        "moaCode": "FRAC M03",
        "dose": "2 – 4 g/L air (semprot/kocor terarah ke pangkal tombak)",
        "practicalDose": "3 – 6 sdm peres (9 – 18 sdt peres) per tangki 16 L, atau ±1 sdt peres per 1 L air (tepung kemasan kantong, tanpa tutup botol).",
        "applicationMethod": "Aplikasi terarah bila terjadi infeksi sekunder *Curvularia/Fusarium* saprofitik pada jaringan muda yang rusak."
      }
    ],
    "systemicBrands": [
      {
        "tier": "konservatif",
        "tierLabel": "Konservatif",
        "brandName": "Topsin-M 70 WP",
        "activeIngredient": "Metil tiofanat 70%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 g/L air (kocor/semprot terarah ke mahkota muda bergejala busuk)",
        "practicalDose": "1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L (tepung kemasan saset/kantong, tanpa tutup botol).",
        "applicationMethod": "Menekan perkembangan jamur sekunder di dalam lipatan daun muda yang belum terbuka penuh."
      },
      {
        "tier": "moderat",
        "tierLabel": "Moderat",
        "brandName": "Derosal 500 SC / Bavistin 50 WP",
        "activeIngredient": "Karbendazim 500 g/L / 50%",
        "moaCode": "FRAC 1",
        "dose": "1 – 2 ml/L atau 1 – 2 g/L air (spot pucuk TBM · maks. 2 kali berurutan)",
        "practicalDose": "Derosal SC: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L. Bavistin WP: 1,5 – 3 sdm peres (5 – 9 sdt peres) per tangki 16 L.",
        "applicationMethod": "Standar kebun untuk menahan perluasan busuk sekunder pada lipatan pelepah muda sebelum mengering."
      },
      {
        "tier": "tinggi",
        "tierLabel": "Tinggi",
        "brandName": "Score 250 EC / Anvil 50 SC",
        "activeIngredient": "Difenokonazol 250 g/L / Heksakonazol 50 g/L",
        "moaCode": "FRAC 3 (DMI)",
        "dose": "0,5 – 1 ml/L (Score) atau 1 – 2 ml/L air (Anvil)",
        "practicalDose": "Score: ½ – 1 sdm (1,5 – 3 sdt) atau ±1 – 1,5 tutup botol (±10 ml/tutup) per tangki 16 L. Anvil: 1 – 2 sdm (3 – 6 sdt) atau ±1,5 – 3 tutup botol (±10 ml/tutup) per tangki 16 L.",
        "applicationMethod": "Opsi lanjutan hanya pada kasus nekrosis sekunder progresif yang mengancam titik tumbuh; rotasikan dengan kontak FRAC M03."
      }
    ],
    "chemCaution": "Sebagian besar pohon bergejala Crown Disease ringan–sedang akan sembuh sendiri setelah umur >3–4 tahun. Hindari penyemprotan fungisida rutin tanpa tanda busuk aktif dan pastikan dosis Nitrogen tidak berlebihan.",
    "moa": "Rotasi kontak FRAC M01/M03 dengan sistemik FRAC 1 atau FRAC 3 hanya saat infeksi sekunder aktif.",
    "evidence": "Kuat untuk etiologi genetik-fisiologis & pemulihan alami (Blaak 1970; Breure & Soebagjo 1991; Corley & Tinker; PPKS).",
    "sources": "Blaak, Euphytica 19(1), 1970, DOI 10.1007/BF01904661; Breure & Soebagjo, Euphytica 54(1), 1991, DOI 10.1007/BF00037526; Corley & Tinker, The Oil Palm."
  }
];

export const HAMA_COMPARISON_ROWS: HamaComparisonRow[] = [
  [
    "Daun ada bercak oranye",
    "Dugaan K rendah",
    "Leaf spot complex atau CCCVd-associated orange spotting pada konteks relevan",
    "K rendah biasanya berupa spotting tidak beraturan pada pelepah tua dan mengikuti pola hara. Penyakit bercak daun lebih dicurigai bila lesi berbatas jelas/aktif atau ada tanda patogen. CCCVd hanya menjadi diferensial kontekstual pada wilayah/material berisiko, bukan diagnosis default Indonesia."
  ],
  [
    "Pelepah bawah kuning, sengkleh, tajuk menurun",
    "Dugaan Mg rendah",
    "Ganoderma atau gangguan akar",
    "Mg rendah dapat tampak pada daun tua terpapar matahari. Ganoderma perlu dicurigai bila ada tajuk turun, pelepah menggantung, pangkal melunak, akar membusuk, atau tubuh buah jamur. Daun kuning saja tidak cukup untuk diagnosis."
  ],
  [
    "Pucuk rusak, daun muda aneh",
    "Dugaan B rendah atau little leaf",
    "Oryctes atau busuk pucuk",
    "Oryctes sering meninggalkan potongan V atau segitiga pada daun muda, lubang gerekan, dan bekas serangan di titik tumbuh. Busuk pucuk lebih dicurigai bila pucuk berlendir, bau, atau daun tombak mudah dicabut."
  ],
  [
    "Seluruh pohon kuning",
    "Dugaan N rendah",
    "Genangan, akar rusak, atau stres air",
    "N rendah biasanya berkembang bertahap dan terkait riwayat pemupukan. Genangan atau akar rusak sering muncul mendadak, berkelompok, dan terkait parit atau lahan becek."
  ],
  [
    "Daun berlubang, rumpang, atau tinggal lidi",
    "Bukan gejala utama kurang pupuk",
    "Ulat api, ulat kantong, atau hama pemakan daun",
    "Cek bawah pelepah, larva, kantong, kotoran, dan intensitas serangan. Pengendalian perlu monitoring populasi dan pertimbangan musuh alami."
  ],
  [
    "Pohon miring atau kerdil",
    "Dugaan Cu pada gambut atau hara mikro",
    "Rayap, akar rusak, atau penyakit pangkal",
    "Pada rayap sering ada lorong tanah, serbuk, atau kerusakan pangkal. Pada Cu rendah di gambut perlu verifikasi teknis dan rekomendasi hara mikro."
  ],
  [
    "Tandan busuk, buah kempes, atau banyak buah kosong",
    "Dugaan B, K, penyerbukan, atau stres",
    "Marasmius dan penyakit tandan",
    "Marasmius lebih dicurigai bila ada miselium putih seperti benang atau kapas pada tandan, kelembapan tinggi, dan buah membusuk. Buah kosong juga bisa terkait penyerbukan dan stres, bukan hanya hara."
  ],
  [
    "Serangan muncul setelah replanting atau banyak batang lapuk",
    "Hara belum tentu penyebab utama",
    "Oryctes dan hama terkait bahan organik lapuk",
    "Bahan organik lapuk dan batang sawit rebah dapat menjadi habitat berkembang biak. Sanitasi dan monitoring titik tumbuh menjadi kunci."
  ],
  [
    "Bercak daun berat pada bibit",
    "Hara dapat memperberat tetapi bukan diagnosis utama",
    "Curvularia / antraknosa pembibitan",
    "Cek umur bibit, pola epidemi, kebasahan daun, dan bentuk lesi. Bila mortalitas naik, lakukan konfirmasi patogen dan evaluasi sistem penyiraman."
  ],
  [
    "Buah/tandan berlubang disertai frass",
    "Bukan gejala utama defisiensi",
    "Tirathaba spp. atau Rhabdocelus obscurus",
    "Tirathaba terutama merusak bunga/buah, sedangkan R. obscurus dapat menggerek buah, spikelet, dan tangkai tandan. Cari larva dan pola gerekan."
  ],
  [
    "Buah atau bunga jantan tampak dikerat",
    "Bukan gejala hara",
    "Tikus",
    "Bekas keratan/gigitan khas dan jejak aktivitas mendukung diagnosis. Gunakan sensus blok sebelum program pengendalian."
  ],
  [
    "Pelepah menguning-kering asimetris satu sisi + garis cokelat di xilem tangkai",
    "Bukan defisiensi N/Mg tunggal",
    "Layu Fusarium (F. oxysporum f. sp. elaeidis · OPTK A1)",
    "Belah pangkal rachis untuk mengecek diskolorasi cokelat-kemerahan pada berkas pembuluh dan pastikan tidak ada basidiokarp Ganoderma; segera lapor petugas karantina/PPL."
  ],
  [
    "Pelepah muda TBM membengkok tajam di tengah rachis + anak daun terpilin",
    "Dugaan B rendah (hook/crinkle)",
    "Penyakit Tajuk (Crown Disease)",
    "Pada Penyakit Tajuk, tengah rachis melengkung ke bawah dan kasus ringan sering pulih setelah umur >3–4 tahun; bedakan dari potongan V Oryctes."
  ]
];

export const HAMA_FARMER_MESSAGES: string[] = [
  "Jangan langsung menyimpulkan daun kuning sebagai kurang pupuk. Cek drainase, akar, pola sebaran, dan riwayat pemupukan.",
  "Jika gejala membaik setelah koreksi hara, tetap lanjutkan monitoring. Jika tidak membaik, menyebar, atau disertai busuk dan titik tumbuh rusak, lakukan pemeriksaan hama atau penyakit.",
  "Pelepah sengkleh, tajuk menurun, pangkal batang membusuk, atau muncul tubuh buah jamur perlu dicurigai sebagai masalah serius seperti Ganoderma. Diagnosis tidak cukup dari daun kuning saja.",
  "Kerusakan berlubang, daun tinggal lidi, potongan segitiga pada daun muda, atau adanya larva dan kantong lebih mendukung serangan hama dibanding defisiensi hara.",
];

export const VALIDASI_WIDE_IMAGE = "/assets/dokter/validasi-5-langkah.jpg";

export const VALIDASI_CHECKPOINTS = [
  {
    title: "Pucuk rusak, bau busuk, atau daun tombak mudah dicabut.",
    detail: "Prioritaskan cek <em>Oryctes</em>, busuk pucuk, atau infeksi sekunder. Jangan langsung koreksi boron saja.",
  },
  {
    title: "Tajuk turun, pelepah sengkleh, pangkal batang lunak, atau ada tubuh buah jamur.",
    detail: "Curigai Ganoderma atau gangguan akar. Perlu inspeksi teknis lebih lanjut.",
  },
  {
    title: "Gejala muncul berkelompok pada satu blok.",
    detail: "Cek pola drainase, genangan, riwayat replanting, sumber penyakit, dan sebaran hama.",
  },
  {
    title: "Daun berlubang, tinggal lidi, atau ada ulat dan kantong.",
    detail: "Itu lebih sesuai dengan hama daun seperti ulat api atau ulat kantong. Lakukan monitoring populasi sebelum tindakan.",
  },
  {
    title: "Hasil kalkulator berbeda jauh dari praktik kebun.",
    detail: "Gunakan hasil sebagai pembanding awal saja. Ikuti rekomendasi agronomis setempat bila tersedia.",
  },
];

export const SCIENTIFIC_AUDIT_SUMMARY = [
  {
    title: "Defisiensi hara.",
    detail: "Gejala visual dipertahankan sebagai skrining. Fosfor dan beberapa mikronutrien memiliki spesifisitas visual rendah, sehingga tidak boleh diputuskan hanya dari warna/bentuk daun. Analisis daun, tanah, pola blok, dan riwayat pemupukan tetap menjadi bukti utama.",
  },
  {
    title: "Skor diagnosis.",
    detail: "Bobot checklist pada aplikasi adalah alat bantu keputusan internal, bukan skor diagnostik tervalidasi dengan sensitivitas/spesifisitas klinis. Status “kuat” berarti bukti lapang lebih konsisten, bukan kepastian patogen atau unsur.",
  },
  {
    title: "Hama & penyakit.",
    detail: "Daftar mencakup 15 OPT utama termasuk Curvularia/bercak daun nursery, antraknosa nursery, Tirathaba spp., tikus, Rhabdocelus obscurus, Layu Fusarium (OPTK A1), serta Penyakit Tajuk (Crown Disease) berdasarkan bukti ilmiah yang dapat ditelusuri.",
  },
  {
    title: "Pengendalian kimia.",
    detail: "Rekomendasi kimiawi disusun sebagai opsi terakhir yang diurutkan per kelas (Konservatif, Moderat, Tinggi) beserta merek dagang dan dosis aplikasi umum untuk bagian kontak maupun sistemik. Sebelum aplikasi, petani dan petugas tetap wajib memeriksa label kemasan resmi, memakai APD, menjaga interval panen (PHI), dan melindungi penyerbuk Elaeidobius kamerunicus.",
  },
];

export const VALIDASI_REFERENCES: string[] = [
  "Fairhurst, T.H., Caliman, J.P., Härdter, R., & Witt, C. (2005). <em>Oil Palm: Nutrient Disorders and Nutrient Management: Diagnosis, Causes, Prevention, Treatment</em>. PPI/CIRAD, 124 pp. Dipertahankan sebagai dasar audit gangguan hara dan diagnosis banding non-OPT.",
  "Priwiratama, H., Eris, D.D., Pradana, M.G., & Rozziansha, T.A.P. (2023). Status terkini penyakit bercak daun kelapa sawit di Sumatera dan Kalimantan. <em>Warta PPKS, 28</em>(1), 27–38. DOI: 10.22302/iopri.war.warta.v28i1.101.",
  "Sunpapao, A., Chairin, T., & Ito, S. (2018). The biocontrol by <em>Streptomyces</em> and <em>Trichoderma</em> of leaf spot disease caused by <em>Curvularia oryzae</em> in oil palm seedlings. <em>Biological Control, 123</em>, 36–42. DOI: 10.1016/j.biocontrol.2018.04.017.",
  "Amrutha Lakshmi, M., Arutselvan, R., Indraja, M., Challa, G.K., & Ramachandrudu, K. (2025). First identification of <em>Curvularia xishuangbannaensis</em> as a causal agent of leaf spot in oil palm nurseries and evaluation of fungicidal efficacy. <em>Journal of Horticultural Sciences, 20</em>(2). DOI: 10.24154/jhs.v20i2.3877.",
  "Li, H. et al. (2025). The identification, environmental factors, and fungicide sensitivity of <em>Colletotrichum siamense</em> causing leaf disease of oil palm in China. <em>Agronomy, 15</em>(6), 1331. DOI: 10.3390/agronomy15061331.",
  "Latif, M.Z. et al. (2025). Control of Pestalotiopsis leaf spot of palms by fungicides, plant hormones, and biological agents. <em>Plant Disease, 109</em>(5), 1083–1090. DOI: 10.1094/PDIS-09-24-1888-RE.",
  "Prasetyo, A.E., Lopez, J.A., Eldridge, J.R., Zommick, D.H., & Susanto, A. (2018). Long-term study of <em>Bacillus thuringiensis</em> application to control <em>Tirathaba rufivena</em>. <em>Journal of Oil Palm Research, 30</em>(1), 71–82. DOI: 10.21894/jopr.2018.0002.",
  "Mohamad, S.A. et al. (2017). Biological agents and insecticides to control bunch moth, <em>Tirathaba rufivena</em> in oil palm estates in Sarawak, Malaysia. <em>Journal of Oil Palm Research, 29</em>(3), 323–332. DOI: 10.21894/jopr.2017.2903.04.",
  "Prasetyo, A.E. & Susanto, A. (2019). Pengaruh insektisida terhadap aktivitas dan kemunculan kumbang baru <em>Elaeidobius kamerunicus</em> pada bunga jantan kelapa sawit. <em>Jurnal Penelitian Kelapa Sawit, 27</em>(1), 13–24. DOI: 10.22302/iopri.jur.jpks.v27i1.66.",
  "Pradana, M.G., Priwiratama, H., Prasetyo, A.E., & Susanto, A. (2021). Dampak aplikasi kumatetralil dan <em>Sarcocystis singaporensis</em> terhadap serangan hama tikus di perkebunan kelapa sawit. <em>Jurnal Penelitian Kelapa Sawit, 29</em>(3), 127–136. DOI: 10.22302/iopri.jur.jpks.v29i3.155.",
  "Gunawan, T.R., Pradana, M.G., Yusup, C.A., Rozziansha, T.A.P., Priwiratama, H., & Prasetyo, A.E. (2024). Intensitas serangan tikus di perkebunan kelapa sawit: studi kasus di Kabupaten Tanjung Jabung Timur, Jambi. <em>Warta PPKS, 29</em>(1), 61–68. DOI: 10.22302/iopri.war.warta.v29i1.139.",
  "Prasetyo, A.E. & Pradana, M.G. (2025). Kumbang moncong penggerek tandan buah kelapa sawit: identifikasi, gejala serangan dan faktor predisposisi. <em>Warta PPKS, 30</em>(2), 82–97. DOI: 10.22302/iopri.war.warta.v30i2.207.",
  "Bedford, G.O. (2014). Advances in the control of rhinoceros beetle, <em>Oryctes rhinoceros</em> in oil palm. <em>Journal of Oil Palm Research, 26</em>(3), 183–194.",
  "Ahmad Rafie, M.B.S. & Amit, S. (2025). Spray coverage and effectiveness of UAV point-to-point spraying technology for control of <em>Oryctes rhinoceros</em> in immature oil palm. <em>Journal of Oil Palm Research</em>. DOI: 10.21894/jopr.2025.0046.",
  "Masri, M.M.M. et al. (2022). Effectiveness of <em>Bacillus thuringiensis</em> aerial spraying against the bagworm, <em>Metisa plana</em>, using drone. <em>Journal of Oil Palm Research, 34</em>(2), 276–288. DOI: 10.21894/jopr.2021.0045.",
  "Kamarudin, N. et al. (2017). Controlling <em>Metisa plana</em> Walker outbreak using <em>Bacillus thuringiensis</em> at an oil palm plantation in Slim River, Perak, Malaysia. <em>Journal of Oil Palm Research, 29</em>(1), 47–54. DOI: 10.21894/jopr.2017.2901.05.",
  "Moslim, R., Wahid, M.B., Ahmad Ali, S.R., & Kamarudin, N. (2004). The effects of oils on germination of <em>Beauveria bassiana</em> and its infection against the oil palm bagworm, <em>Metisa plana</em>. <em>Journal of Oil Palm Research, 16</em>(2), 78–87.",
  "Priwiratama, H., Pradana, M.G., & Susanto, A. (2020). Kemunculan kembali ulat api <em>Narosa rosipuncta</em> Holloway dan pengendaliannya di perkebunan kelapa sawit Sumatera Utara. <em>Warta PPKS, 25</em>(2), 86–91. DOI: 10.22302/iopri.war.warta.v25i2.15.",
  "Wood, B.J. & Kamarudin, N. (2019). Bagworm infestation in the centennial of the Malaysian oil palm industry: a review of causes and control. <em>Journal of Oil Palm Research, 31</em>(3), 364–380. DOI: 10.21894/jopr.2019.0032.",
  "Musa, H., Nusaibah, S.A., & Khairulmazmi, A. (2018). Assessment on <em>Trichoderma</em> spp. mixture as a potential biocontrol agent of <em>Ganoderma boninense</em> infected oil palm seedlings. <em>Journal of Oil Palm Research, 30</em>(3), 403–415. DOI: 10.21894/jopr.2018.0035.",
  "Asis, J. et al. (2026). In planta efficacy of local <em>Trichoderma</em> isolates and selected commercial biological agents against <em>Ganoderma boninense</em> in oil palm. <em>Journal of Oil Palm Research, 38</em>(2), 262–271. DOI: 10.21894/jopr.2025.0007.",
  "Nur-Rashyeda, R., Idris, A.S., Sundram, S., Zainol-Hilmi, N.H., & Su, C.M. (2023). A field evaluation on fungicides application to control upper stem rot disease in oil palm caused by <em>Ganoderma</em> spp. <em>Journal of Oil Palm Research, 35</em>(2), 320–329. DOI: 10.21894/jopr.2022.0037.",
  "MPOB Oil Palm Bulletin No. 74 (2017). Evaluation of entomopathogenic fungi and chemical to control termite, <em>Coptotermes curvignathus</em>, on mature oil palm and supply seedlings on peat.",
  "MPOB TT No. 485. <em>Water-Table Management for the Control of Termites in Peat</em>. Digunakan untuk menempatkan pengelolaan muka air sebagai komponen kultur teknis dan untuk konteks penggunaan fipronil yang terarah, bukan semprot luas.",
  "MPOB TT No. 670 (2020). <em>PCR Marker (Mar-M) for Detection of Marasmius palmivorus Causing Bunch Rot Disease of Oil Palm</em>. Digunakan untuk penguatan diagnosis etiologis penyakit tandan.",
  "Sitompul, S.K. & Sinaga, M.S. (2013). <em>Evaluasi Keefektifan Penghambatan Beberapa Agens Biokontrol terhadap Pertumbuhan Marasmius palmivorus Sharples</em>. IPB Repository. Bukti yang digunakan hanya sebagai data in vitro, bukan rekomendasi lapang baku.",
  "Fungicide Resistance Action Committee (FRAC). <em>FRAC Code List 2026</em>. Digunakan untuk klasifikasi kelompok cara kerja fungisida dan prinsip rotasi resistensi.",
  "Insecticide Resistance Action Committee (IRAC). <em>Mode of Action Classification</em>. Digunakan untuk klasifikasi IRAC bahan aktif insektisida dan prinsip rotasi cara kerja.",
  "Flood, J. (2006). A review of Fusarium wilt of oil palm caused by <em>Fusarium oxysporum</em> f. sp. <em>elaeidis</em>. <em>Phytopathology, 96</em>(6), 660–662. DOI: 10.1094/PHYTO-96-0660.",
  "Blaak, G. (1970). Epistasis for crown disease in the oil palm (<em>Elaeis guineensis</em> Jacq.). <em>Euphytica, 19</em>(1), 22–24. DOI: 10.1007/BF01904661.",
  "Breure, C.J. & Soebagjo, F.X. (1991). Factors associated with occurrence of crown disease in oil palm and its effects on growth and yield. <em>Euphytica, 54</em>(1), 55–64. DOI: 10.1007/BF00037526."
];

export const VALIDASI_AUDIT_FOOTER = "Tanggal audit lanjutan: 8 Desember 2026. Pembaruan menambahkan Layu Fusarium (OPTK A1) dan Penyakit Tajuk (Crown Disease) menjadi 15 kartu OPT lengkap dengan rincian agen hayati, sanitasi, serta kandidat kimia berjenjang. Gunakan aplikasi ini sebagai panduan edukasi awal, bukan sebagai pengganti rekomendasi agronom, PPL, laboratorium, atau pedoman resmi perusahaan.";
