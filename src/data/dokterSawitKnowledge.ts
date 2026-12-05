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
  | "rhabdocelus";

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
    "img": "/assets/dokter/visual-defP.jpg",
    "fieldImg": "/assets/dokter/field-P.jpg",
    "fieldNote": "Foto lapangan pengguna: perbedaan vigor/ukuran antar tanaman hanya kompatibel dengan growth depression. Ini tidak spesifik untuk P dan tidak boleh dipakai sebagai diagnosis P tanpa data blok, akar, tanah, serta analisis.",
    "symptom": "Tidak ada gejala daun yang khas. Petunjuk utama adalah pertumbuhan tertahan, tajuk/batang kurang berkembang, dan performa blok tertinggal.",
    "caveat": "Akar rusak, pemadatan, genangan, bibit lemah, penyakit, atau kompetisi dapat memberi tampilan sama.",
    "action": "Bandingkan tanaman/blok seumur dan verifikasi pH, tanah, riwayat P, akar, serta analisis daun/tanah."
  },
  {
    "tag": "K",
    "cls": "tag-k",
    "title": "Kalium",
    "img": "/assets/dokter/visual-defK.jpg",
    "fieldImg": "/assets/dokter/field-K.jpg",
    "fieldNote": "Foto lapangan pengguna diperlakukan sebagai kasus diferensial K versus leaf spot/orange-spotting lain, bukan sebagai exemplar K klasik. Pola lebih mendukung K bila dominan pada pelepah tua dan berupa bercak kuning-oranye tidak beraturan, tetapi penyakit bercak daun serta CCCVd-associated orange spotting pada wilayah/material berisiko dapat menyerupai pola tersebut.",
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
    "symptom": "Jaringan muda terdistorsi: hook leaf, crinkle leaf, fishbone leaf, daun baru pendek/kecil atau rapuh.",
    "caveat": "Visual dapat cukup khas untuk skrining, tetapi diagnosis tindakan berbeda dari diagnosis visual. Kerusakan titik tumbuh dapat menyerupai B dan rentang aman B sempit.",
    "action": "Skrining visual boleh membangun dugaan; sebelum aplikasi B, verifikasi riwayat, pembeda biotik, SOP, dan bila relevan analisis/interpretasi agronom."
  },
  {
    "tag": "Cu/Zn",
    "cls": "tag",
    "title": "Gangguan mikronutrien pada gambut",
    "img": "/assets/dokter/visual-defCu.jpg",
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
    "img": "/assets/dokter/visual-defZn.jpg",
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
    "materials": "Rock phosphate, TSP, SP-36 atau sumber P lain sesuai pH, tanah, dan SOP setempat.",
    "safeAction": "Bandingkan dengan blok seumur. Periksa akar, pemadatan, drainase dan pH. Koreksi P hanya setelah konteks tanah, riwayat pupuk, dan data analitik mendukung.",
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
        "q": "Akar rusak, genangan, pemadatan, penyakit atau masalah establishment jelas.",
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
    "safeAction": "Validasi posisi pelepah, morfologi orange spotting, pola blok, riwayat K/hasil panen, leaf spot dan bila relevan risiko CCCVd. Koreksi K hanya setelah data analitik/SOP mendukung; jangan memakai orange spotting sebagai bukti tunggal.",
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
    "short": "Daun muda terdistorsi: hook leaf, crinkle leaf, fishbone leaf, daun baru pendek/rapuh atau little-leaf-like.",
    "position": "Daun muda/pucuk",
    "mobility": "Relatif tidak mobile",
    "specificity": "Sedang",
    "visualConfidence": "Sedang bila pola khas dan kerusakan titik tumbuh tersingkir.",
    "differential": "Oryctes rhinoceros, spear rot, trauma titik tumbuh, gangguan perkembangan pucuk.",
    "expert": "B berperan pada jaringan tumbuh sehingga defisiensi tampak pada daun muda. Beberapa pola “little leaf” dapat tumpang tindih dengan kerusakan growing point, sehingga pemeriksaan pucuk wajib.",
    "materials": "Borate/borax/boric source sesuai SOP dan produk; rentang aman sempit sehingga dosis harus konservatif dan tervalidasi.",
    "safeAction": "Periksa titik tumbuh, bekas gerekan, potongan V, bau/busuk spear dan riwayat aplikasi B. Visual dapat cukup untuk skrining, tetapi corrective B treatment ditahan sampai pembeda biotik disingkirkan dan rekomendasi teknis/SOP mendukung.",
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
    "materials": "Tidak ada bahan koreksi default pada tahap sindrom. CuSO₄, ZnSO₄ atau formulasi lain hanya dipertimbangkan setelah unsur penyebab teridentifikasi dan SOP/agronom mendukung.",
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
        "q": "Ada akar rusak berat, genangan, rayap, busuk pucuk atau penyakit aktif yang dapat berdampingan/lebih dominan.",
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
    "safeAction": "Prioritaskan analisis daun/tanah, kondisi gambut, akar dan drainase. Jangan memakai foto tunggal untuk memutuskan aplikasi Cu.",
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
        "q": "Ada akar rusak berat, genangan, rayap, busuk pucuk atau penyakit aktif.",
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
    "safeAction": "Jangan memakai “rosette/spear rapat” sebagai bukti tunggal Zn. Verifikasi analisis daun/tanah, Cu, P, pH, akar dan drainase.",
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
        "q": "Cu, Fe, B, akar dan drainase sudah dievaluasi.",
        "w": 2,
        "sign": "Diagnosis eksklusi."
      },
      {
        "q": "Ada penyakit pucuk, akar rusak berat atau penyebab lain yang lebih kuat.",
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
    "visualConfidence": "Rendah; perlu pH, akar dan analisis.",
    "differential": "Zn/Mn/Cu rendah, pH tinggi, tanah berkapur, gangguan akar, genangan.",
    "expert": "Fe termasuk gangguan hara yang didokumentasikan pada sawit, namun kondisi akar dan pH sangat menentukan ketersediaannya.",
    "materials": "Sumber Fe/kelat Fe hanya setelah penyebab pH/akar dinilai dan SOP mendukung.",
    "safeAction": "Periksa pH, akar dan genangan terlebih dahulu. Jangan mengobati klorosis daun muda dengan Fe tanpa konfirmasi.",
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
    "safeAction": "Evaluasi N, akar, riwayat sumber pupuk dan analisis jaringan sebelum koreksi S.",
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
        "q": "Ada penyakit aktif, genangan atau kerusakan akar berat.",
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
    "Harus didukung data blok, akar, tanah/daun dan riwayat pupuk",
    "Akar rusak, pemadatan, genangan, bibit lemah, penyakit",
    "Rendah",
    "Rendah",
    false
  ],
  [
    "K",
    "Orange spotting/bercak kuning-oranye tidak beraturan pada daun tua",
    "Pelepah tua",
    "Gunakan sebagai skrining; cek morfologi lesi, pola blok dan konteks epidemiologis",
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
    "Hook/crinkle/fishbone; daun muda pendek, rapuh atau little-leaf-like",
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
    body: "Pilih palma sampel sesuai rancangan sampling, hindari kontaminasi dan catat blok, umur tanaman, tanggal, kondisi abnormal, serta riwayat pemupukan. Jumlah palma sampel dan cara komposit mengikuti SOP estate atau rancangan penelitian, bukan angka tunggal untuk semua kebun.",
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
    "cek": "Prioritaskan umur tanaman, pola di nursery, kebasahan daun dan perkembangan lesi. Konfirmasi patogen bila serangan berat."
  },
  {
    "title": "Antraknosa pembibitan",
    "img": "/assets/dokter/visual-anthracnose.jpg",
    "imgNote": "Ilustrasi realistik lesi nekrotik pembibitan. Antraknosa tidak boleh ditetapkan hanya dari foto karena tumpang tindih dengan Curvularia, scorch dan luka kimia.",
    "badge": "Penyakit pembibitan",
    "gejala": "Lesi nekrotik pada daun bibit yang dapat berkembang bersama penyakit bercak daun. Gejala visual tidak cukup untuk menetapkan spesies patogen.",
    "cek": "Bedakan dari Curvularia, luka semprot, sun scorch dan defisiensi. Sampel laboratorium dianjurkan bila mortalitas meningkat."
  },
  {
    "title": "Tirathaba spp. / ulat penggerek tandan",
    "img": "/assets/dokter/visual-tirathaba.jpg",
    "imgNote": "Ilustrasi realistik kerusakan larva, frass dan webbing pada organ generatif. Konfirmasi larva/frass di bunga atau tandan tetap menjadi pembeda utama.",
    "badge": "Hama bunga & tandan",
    "gejala": "Larva dan frass pada bunga atau tandan berkembang, buah rusak atau membusuk; penting terutama pada tanaman muda menghasilkan dan dapat berat di lahan gambut.",
    "cek": "Buka beberapa spikelet/tandan sampel dan pastikan keberadaan larva/frass. Bedakan dari Marasmius dan penggerek tandan lain."
  },
  {
    "title": "Tikus",
    "img": "/assets/dokter/visual-tikus.jpg",
    "imgNote": "Ilustrasi realistik keratan buah oleh rodensia. Diagnosis lapang perlu didukung pola gigitan, jejak, kotoran atau aktivitas tikus.",
    "badge": "Hama mamalia",
    "gejala": "Bekas keratan pada buah dan spikelet bunga jantan; luka baru tampak segar dan dapat mengurangi hasil secara langsung maupun mengganggu bunga jantan.",
    "cek": "Cari bekas gigitan/keratan khas dan jejak aktivitas. Monitoring populasi perlu dilakukan sebelum pengendalian."
  },
  {
    "title": "Rhabdocelus obscurus / penggerek tandan",
    "img": "/assets/dokter/visual-rhabdocelus.jpg",
    "imgNote": "Ilustrasi realistik penggerek tandan. Bentuk serangga pada ilustrasi bukan pengganti identifikasi entomologi; cek gerekan buah, spikelet dan tangkai serta koleksi spesimen.",
    "badge": "Hama tandan",
    "gejala": "Gerekan larva pada buah, spikelet dan tangkai tandan; luka dapat diikuti infeksi sekunder dan busuk buah.",
    "cek": "Pembeda penting dari Tirathaba: R. obscurus dapat menggerek buah, spikelet dan tangkai tandan. Konfirmasi larva/dewasa dan pola gerekan."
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
        "q": "Kerusakan menyebar antar pohon atau antar blok?",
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
        "q": "Ada peningkatan insidensi antar bibit dalam area nursery?",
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
    "expertNote": "PPKS 2025 melaporkan outbreak >6.000 ha di Dharmasraya, Sumatra Barat. Pembeda dari Tirathaba adalah gerekan dapat mengenai buah, spikelet dan tangkai tandan.",
    "checks": [
      {
        "q": "Ada gerekan larva pada buah, spikelet atau tangkai tandan?",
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
    "chem": "Jangan memilih fungisida hanya dari gejala visual. Bila penyakit aktif dan etiologi telah cukup didukung, gunakan produk yang terdaftar dengan rotasi kelompok FRAC sesuai label resmi dan evaluasi respons lapang.",
    "chemicalStatus": "Opsi literatur, label sawit Indonesia perlu verifikasi",
    "irac": "FRAC sesuai bahan aktif",
    "prevent": "Jaga sanitasi pelepah, drainase, kelembapan tajuk, keseimbangan hara, dan monitoring setelah hujan panjang.",
    "bioDetail": "Jika Pestalotiopsis/Neopestalotiopsis sudah terkonfirmasi, <em>Trichoderma asperellum</em> memiliki antagonisme kuat pada studi penyakit bercak daun palma; <em>T. viride</em>, <em>T. harzianum</em>, <em>Bacillus amyloliquefaciens</em> dan <em>B. subtilis</em> juga menunjukkan aktivitas antagonistik. Karena etiologi bercak daun sawit Indonesia bersifat kompleks, pilih formulasi bermutu dan jangan menganggap semua bercak daun merespons agen yang sama.",
    "chemContact": "Protektan multi-site yang mempunyai dukungan literatur pada Pestalotiopsis/palma meliputi mancozeb (FRAC M03), senyawa tembaga seperti copper hydroxide (M01), dan chlorothalonil (M05). Ini adalah opsi literatur, bukan konfirmasi registrasi sawit Indonesia.",
    "chemSystemic": "Setelah patogen dikonfirmasi, literatur palma melaporkan aktivitas thiophanate-methyl/carbendazim (FRAC 1), QoI seperti azoxystrobin (11), dan DMI tertentu (3). Agen satu-situs harus dirotasi dengan kelompok berbeda dan tidak dipakai berulang tanpa evaluasi respons.",
    "chemCaution": "PPKS menekankan bahwa epidemi bercak daun tidak selesai hanya dengan fungisida. Durasi kebasahan daun, penyiraman, sanitasi dan aerasi nursery harus dikoreksi bersamaan.",
    "moa": "FRAC M01/M03/M05, 1, 3 dan 11 sesuai patogen serta label; rotasi antarkelompok, bukan sekadar ganti merek.",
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
    "chem": "Tidak ada opsi kimia kuratif yang aman untuk ditampilkan sebagai obat pasti. Perlakuan kimia hanya bagian dari program teknis resmi dan tidak menggantikan sanitasi.",
    "chemicalStatus": "Kimia kuratif tidak direkomendasikan sebagai default",
    "irac": "Tidak relevan",
    "prevent": "Bibit sehat, sanitasi tunggul dan akar lama, drainase baik, monitoring pangkal, serta catat blok berulang.",
    "bioDetail": "Prioritaskan strain/formulasi <em>Trichoderma asperellum</em>, <em>T. virens</em> dan <em>T. harzianum</em> yang tervalidasi. Campuran ketiga spesies menekan perkembangan penyakit pada bibit dalam studi JOPR, sedangkan isolat lokal <em>T. asperellum</em>/<em>T. virens</em> juga menunjukkan efikasi in planta. Posisi terbaiknya adalah pencegahan, perlindungan zona akar dan penekanan inokulum, bukan klaim menyembuhkan pohon berat.",
    "chemContact": "Tidak ada fungisida kontak yang dapat diandalkan untuk 'menyembuhkan' infeksi Ganoderma yang telah berada di jaringan internal batang/akar. Protektan permukaan tidak menggantikan sanitasi sumber inokulum.",
    "chemSystemic": "Hexaconazole (DMI, FRAC 3) melalui trunk injection memiliki bukti lapang untuk memperpanjang kelangsungan hidup sawit dengan upper stem rot akibat <em>Ganoderma</em>; tetraconazole (FRAC 3) lebih lemah pada studi yang sama. Temuan ini tidak boleh diterjemahkan sebagai obat tuntas untuk semua BSR dan hanya layak dalam protokol teknis terlatih.",
    "chemCaution": "Sanitasi tunggul/akar, pemetaan pohon sakit dan strategi replanting tetap fondasi. Perlakuan sistemik dapat menekan perkembangan pada kasus tertentu, bukan mengeradikasi inokulum kebun.",
    "moa": "FRAC 3 bila protokol/label membenarkan; hindari mengandalkan satu cara kerja secara terus-menerus.",
    "evidence": "Kuat untuk potensi Trichoderma pada fase bibit/preventif; sedang untuk penggunaan fungisida sistemik pada kasus stem rot tertentu; tidak ada bukti kuratif universal.",
    "sources": "Musa et al., JOPR 30(3), 2018, DOI 10.21894/jopr.2018.0035; Asis et al., JOPR 38(2), 2026, DOI 10.21894/jopr.2025.0007; Nur-Rashyeda et al., JOPR 35(2), 2023, DOI 10.21894/jopr.2022.0037."
  },
  {
    "optId": "oryctes",
    "title": "Oryctes rhinoceros atau kumbang tanduk",
    "type": "Hama",
    "confirm": "Potongan V atau segitiga pada daun muda yang baru membuka, lubang gerekan, serbuk aktif, kumbang dewasa, atau kerusakan titik tumbuh.",
    "quick": "Periksa titik tumbuh, ambil kumbang bila terlihat, dan cari sumber pembiakan seperti batang lapuk, tunggul, dan bahan organik busuk.",
    "bio": "Oryctes rhinoceros nudivirus dan Metarhizium spp. diprioritaskan pada lokasi pembiakan bila tersedia dalam program kebun.",
    "mech": "Sanitasi replanting, cincang atau tutup batang lapuk, kurangi tumpukan yang menjadi sarang, dan pasang perangkap feromon.",
    "chem": "Insektisida terdaftar untuk pucuk atau perangkap hanya bila serangan aktif dan ambang teknis tercapai. Aplikasi tidak menampilkan dosis karena label produk harus diverifikasi di lokasi.",
    "chemicalStatus": "Produk dan dosis label perlu verifikasi",
    "irac": "IRAC sesuai label",
    "prevent": "Kelola batang bekas, jangkos, kompos, dan gulma sejak replanting agar tidak menjadi habitat larva.",
    "bioDetail": "Gunakan <em>Metarhizium anisopliae</em> terutama pada lokasi pembiakan/biomassa lapuk dan <em>Oryctes rhinoceros nudivirus</em> (OrNV) dalam program IPM yang tervalidasi. Keduanya mempunyai dukungan kuat dari MPOB/JOPR. Konservasi predator alami seperti semut <em>Myopopone castanea</em> dapat menjadi komponen tambahan, bukan pengganti sanitasi.",
    "chemContact": "Cypermethrin dan gamma-cyhalothrin (IRAC 3A) mempunyai bukti lapang sebagai semprotan terarah ke spear/crown sawit muda. Gunakan spot/point treatment jika label membenarkan, bukan blanket spraying rutin yang berisiko mengganggu keseimbangan musuh alami.",
    "chemSystemic": "Tidak ditetapkan bahan aktif sistemik sebagai default pada aplikasi ini karena sumber terverifikasi lebih kuat mendukung pengendalian habitat, OrNV/Metarhizium, feromon dan perlakuan kontak terarah.",
    "chemCaution": "Kurangi tempat berkembang biak lebih dahulu. Insektisida tanpa pengelolaan tunggul, batang lapuk dan biomassa hanya memberi tekanan sementara.",
    "moa": "IRAC 3A untuk pyrethroid kontak yang didukung studi lapang; rotasi dan pembatasan frekuensi mengikuti label.",
    "evidence": "Kuat untuk Metarhizium/OrNV dan feromon dalam IPM; kuat untuk cypermethrin terarah pada sawit muda dalam studi lapang Malaysia.",
    "sources": "Bedford, JOPR 26(3), 2014, 183–194; Ahmad Rafie & Amit, JOPR, published online 2025, DOI 10.21894/jopr.2025.0046."
  },
  {
    "optId": "busuk_pucuk",
    "title": "Busuk pucuk atau spear rot",
    "type": "Penyakit",
    "confirm": "Daun tombak mudah dicabut, pucuk berlendir atau bau, jaringan muda cokelat-kehitaman, dan kerusakan terpusat pada titik tumbuh.",
    "quick": "Prioritaskan isolasi pengamatan, buang jaringan busuk bila direkomendasikan, dan minta pemeriksaan teknis karena titik tumbuh sangat kritis.",
    "bio": "Mikroba antagonis dapat mendukung pencegahan, tetapi kasus aktif harus dikonfirmasi penyebabnya terlebih dahulu.",
    "mech": "Perbaiki drainase dan aerasi, hindari luka pada pucuk, buang bahan busuk sumber infeksi, dan dokumentasikan perubahan 1 sampai 2 minggu.",
    "chem": "Etiologi busuk pucuk harus dikonfirmasi. Jangan mengasumsikan Phytophthora hanya dari gejala. Fungisida hanya dipertimbangkan setelah diagnosis patogen dan verifikasi label resmi yang berlaku.",
    "chemicalStatus": "Opsi literatur, label sawit Indonesia perlu verifikasi",
    "irac": "FRAC anti-oomycete/protektif sesuai label",
    "prevent": "Bibit sehat, hindari genangan pembibitan dan TBM, kurangi luka mekanis, dan monitor pucuk setelah hujan panjang.",
    "bioDetail": "Belum ada satu mikroorganisme yang layak dijadikan rekomendasi baku tanpa mengetahui etiologi. <em>Trichoderma</em> spp. atau <em>Bacillus</em> spp. dapat dipertimbangkan hanya sebagai kandidat preventif setelah penyebab dikonfirmasi dan ada produk/formulasi dengan bukti lokal. Jangan menyebutnya terapi kuratif untuk gejala 'busuk pucuk' yang belum teridentifikasi.",
    "chemContact": "Tidak ada bahan aktif kontak yang di-hard-code. Luka, busuk bakteri, jamur, oomycete dan kerusakan serangga dapat tampak serupa, sedangkan pilihan protektan berbeda untuk tiap penyebab.",
    "chemSystemic": "Tidak ada bahan aktif sistemik yang di-hard-code. Bila laboratorium mengonfirmasi oomycete atau cendawan tertentu, pilih kelompok FRAC yang relevan dan hanya produk dengan label sawit yang sah.",
    "chemCaution": "Titik tumbuh yang busuk adalah kondisi berisiko tinggi. Prioritaskan diagnosis, drainase, sanitasi jaringan dan pemeriksaan Oryctes sebelum terapi kimia.",
    "moa": "Ditentukan setelah etiologi; jangan memilih FRAC hanya dari gejala visual.",
    "evidence": "Terbatas dan sangat bergantung etiologi. Menahan diri dari daftar bahan aktif adalah pilihan yang lebih aman daripada memberi terapi spekulatif.",
    "sources": "MPOB SawitSecure 2.0 (2022) dan prinsip diagnosis penyakit sawit berbasis etiologi; tidak ada bahan aktif spesifik yang ditetapkan dalam aplikasi tanpa konfirmasi patogen."
  },
  {
    "optId": "ulat_api",
    "title": "Ulat api",
    "type": "Hama",
    "confirm": "Larva hidup terlihat pada pelepah atau bawah daun, daun terskeletonisasi, ada kotoran segar, dan kerusakan menyebar pada kanopi.",
    "quick": "Sensus intensitas serangan per blok, tandai titik berat, dan hindari kontak langsung dengan larva karena dapat menyengat.",
    "bio": "Pertahankan parasitoid dan predator. Bacillus thuringiensis atau entomopatogen seperti Cordyceps dapat dipakai bila tersedia dan sesuai fase larva.",
    "mech": "Ambil larva pada tanaman rendah, pangkas pelepah sangat parah bila perlu, musnahkan larva, dan monitoring ulang cepat.",
    "chem": "Utamakan sensus populasi, konservasi musuh alami dan agen biologis yang sesuai fase larva. Bila insektisida diperlukan, pilih produk terdaftar yang paling selektif dan rotasikan kelompok cara kerja sesuai label resmi.",
    "chemicalStatus": "Opsi literatur, wajib label resmi",
    "irac": "IRAC Bt/28/3A atau sesuai label",
    "prevent": "Tanam refugia atau bunga pendukung musuh alami, lakukan sensus rutin, dan hindari semprot luas tanpa dasar populasi.",
    "bioDetail": "Pertahankan parasitoid/predator melalui refugia dan hindari insektisida spektrum luas. <em>Bacillus thuringiensis</em> dapat dipakai hanya bila strain/formulasi terbukti aktif terhadap spesies dan instar sasaran; review JOPR menunjukkan efikasinya pada nettle caterpillar tidak selalu konsisten. Jamur entomopatogen dapat dipertimbangkan bila ada isolat/formulasi lokal yang tervalidasi.",
    "chemContact": "Deltamethrin (IRAC 3A) berhasil menekan ledakan <em>Narosa rosipuncta</em> pada laporan PPKS. Lambda-cyhalothrin (3A) juga termasuk bahan yang umum digunakan untuk ulat pemakan daun, tetapi pyrethroid berspektrum luas sehingga diposisikan sebagai opsi terakhir dan aplikasi terarah.",
    "chemSystemic": "Acephate (IRAC 1B) merupakan insektisida sistemik yang tercatat digunakan untuk ulat pemakan daun sawit, tetapi berdampak pada serangga non-target dan tidak menjadi pilihan pertama. Chlorantraniliprole dan flubendiamide (IRAC 28) lebih tepat dikategorikan sebagai insektisida selektif kontak/ingesti, bukan sistemik default.",
    "chemCaution": "PPKS menunjukkan deltamethrin, lambda-cyhalothrin, acephate dan fipronil dapat mematikan <em>Elaeidobius kamerunicus</em>. Lindungi bunga jantan/penyerbuk dan utamakan bahan yang lebih selektif bila pengendalian kimia benar-benar diperlukan.",
    "moa": "IRAC 28 lebih selektif untuk Lepidoptera; 3A atau 1B hanya bila label dan ambang teknis membenarkan serta dengan rotasi MoA.",
    "evidence": "Kuat untuk deltamethrin pada N. rosipuncta PPKS; tingkat efikasi agen hayati sangat tergantung spesies/instar.",
    "sources": "Warta PPKS 25(2), 2020, DOI 10.22302/iopri.war.warta.v25i2.15; Prasetyo & Susanto, Jurnal Penelitian Kelapa Sawit 27(1), 2019, DOI 10.22302/iopri.jur.jpks.v27i1.66."
  },
  {
    "optId": "ulat_kantong",
    "title": "Ulat kantong",
    "type": "Hama",
    "confirm": "Kantong larva menempel pada daun atau pelepah, kantong berisi larva hidup, feeding aktif, dan defoliasi terlihat per blok.",
    "quick": "Hitung kepadatan kantong, pisahkan blok ringan dan berat, lalu ambil keputusan berdasarkan populasi dan kerusakan daun.",
    "bio": "Bacillus thuringiensis, parasitoid, predator, dan jamur entomopatogen membantu bila diaplikasikan pada fase larva yang tepat.",
    "mech": "Petik kantong pada tanaman rendah, pangkas pelepah sangat berat secara selektif, kumpulkan dan musnahkan kantong agar larva tidak menyebar.",
    "chem": "Utamakan sensus, konservasi musuh alami dan bahan biologis yang sesuai fase larva. Insektisida sintetis hanya dipilih dari produk yang terdaftar untuk sasaran dan komoditas terkait, dengan rotasi kelompok cara kerja sesuai label resmi.",
    "chemicalStatus": "Literatur kuat, produk/dosis label belum diverifikasi",
    "irac": "IRAC 1B/3A/28/22A/11A sesuai bahan aktif",
    "prevent": "Sensus berkala, konservasi musuh alami, hindari insektisida broad spectrum berlebihan, dan tangani spot awal sebelum outbreak.",
    "bioDetail": "<em>Bacillus thuringiensis</em> (Bt) merupakan pilihan mikroba dengan bukti lapang kuat pada <em>Metisa plana</em>; keberhasilan sangat bergantung strain, fase larva, cakupan semprot dan monitoring. <em>Beauveria bassiana</em> juga memiliki bukti patogenisitas terhadap M. plana. Konservasi parasitoid dan tanaman bermanfaat tetap penting agar outbreak tidak berulang.",
    "chemContact": "Chlorantraniliprole dan flubendiamide (IRAC 28) merupakan opsi Lepidoptera yang relatif lebih selektif dan dilaporkan lebih aman terhadap <em>E. kamerunicus</em> dibanding banyak bahan broad-spectrum. Pyrethroid 3A dapat bekerja cepat tetapi ditempatkan sebagai pilihan terakhir karena dampak non-target.",
    "chemSystemic": "Acephate (IRAC 1B) tercatat sebagai bahan sistemik yang digunakan pada ulat pemakan daun, namun broad-spectrum. Aplikasi harus dibatasi pada kondisi yang benar-benar memenuhi ambang dan hanya bila label saat ini mengizinkan.",
    "chemCaution": "Jangan mengulang satu bahan aktif untuk setiap generasi. Sensus larva per pelepah dan timing larva muda jauh lebih penting daripada menaikkan intensitas semprot.",
    "moa": "Bt IRAC 11A; diamide IRAC 28; sistemik 1B hanya sebagai opsi terakhir berlabel.",
    "evidence": "Kuat untuk Bt pada M. plana di lapang; kuat untuk B. bassiana pada uji patogenisitas, dengan keberhasilan lapang dipengaruhi lingkungan.",
    "sources": "Kamarudin et al., JOPR 29(1), 2017, DOI 10.21894/jopr.2017.2901.05; Masri et al., JOPR 34(2), 2022, DOI 10.21894/jopr.2021.0045; Moslim et al., JOPR 16(2), 2004, 78–87."
  },
  {
    "optId": "rayap",
    "title": "Rayap",
    "type": "Hama",
    "confirm": "Lorong tanah atau tabung rayap di pangkal, rayap hidup saat dibuka, jaringan pangkal/akar rusak, tanaman muda lemah, miring, atau kerdil.",
    "quick": "Buka sedikit area pangkal untuk memastikan koloni, tandai tanaman terserang, dan bedakan dari akar busuk atau defisiensi Cu pada gambut.",
    "bio": "Metarhizium atau Beauveria dapat menjadi opsi hayati bila tersedia dalam formulasi lapang yang sesuai.",
    "mech": "Hancurkan sarang aktif bila ditemukan, buang kayu lapuk dan sisa organik berlebih di dekat pangkal, dan perbaiki vigor tanaman.",
    "chem": "Umpan atau perlakuan terarah hanya dipertimbangkan pada koloni aktif dengan produk yang terdaftar dan sesuai label. Hindari perlakuan luas tanpa konfirmasi serangan.",
    "chemicalStatus": "Produk dan dosis label perlu verifikasi",
    "irac": "IRAC 2B/4A atau sesuai label",
    "prevent": "Sanitasi tunggul dan kayu lapuk, jaga drainase, hindari stres bibit, dan cek pangkal rutin pada TBM atau lahan bukaan.",
    "bioDetail": "<em>Beauveria bassiana</em> dan <em>Metarhizium</em> spp. merupakan jamur entomopatogen yang telah diuji pada rayap sawit. Studi MPOB pada <em>Coptotermes curvignathus</em> menunjukkan B. bassiana dan <em>Metarhizium major</em> dapat menekan serangan, tetapi efikasinya lebih rendah dan lebih lambat daripada fipronil. Gunakan sebagai bagian program jangka panjang, bukan untuk pohon yang sudah mengalami kerusakan struktural berat.",
    "chemContact": "Fipronil (IRAC 2B) memiliki bukti lapang pada rayap sawit dan sebaiknya diarahkan ke jalur aktif/pangkal sesuai label, bukan blanket spraying. MPOB juga mencatat chlorpyrifos sebagai bahan yang pernah luas dipakai, tetapi aplikasi ini tidak menjadikannya default karena risiko non-target dan perubahan regulasi.",
    "chemSystemic": "Tidak ditetapkan insektisida sistemik sebagai default. Tujuan utama adalah menekan koloni pada jalur aktif, memperbaiki kondisi lahan/air dan melindungi tanaman sulam sesuai SOP.",
    "chemCaution": "Pada gambut, pengelolaan water table dan deteksi fresh mud trails penting untuk mencegah reinvasi. Pohon dengan jaringan internal rusak berat tetap berisiko tumbang meskipun aktivitas rayap sudah menurun.",
    "moa": "IRAC 2B untuk fipronil bila label sah; pengendalian terarah lebih disukai daripada blanket application.",
    "evidence": "Sedang-kuat untuk fipronil pada uji lapang MPOB; sedang untuk jamur entomopatogen karena respons lebih lambat/bervariasi.",
    "sources": "MPOB Oil Palm Bulletin 74 (2017), Evaluation of Entomopathogenic Fungi and Chemical to Control Termite; MPOB TT No. 485, Water-Table Management for the Control of Termites in Peat."
  },
  {
    "optId": "marasmius",
    "title": "Marasmius atau penyakit tandan",
    "type": "Penyakit",
    "confirm": "Tandan atau bunga busuk, buah membusuk atau kempes, ada miselium putih seperti benang atau kapas, terutama pada kondisi lembap.",
    "quick": "Buang tandan busuk, kurangi sumber inokulum, dan bedakan dari buah kosong akibat penyerbukan, B, K, atau stres air.",
    "bio": "Dukung mikroba antagonis dan sanitasi biologis. Aplikasi hayati harus berdasarkan formulasi dan petunjuk teknis yang tersedia.",
    "mech": "Sanitasi tandan sakit, panen bersih, kurangi pelepah atau sampah yang menahan kelembapan berlebih, dan perbaiki drainase sekitar tanaman.",
    "chem": "Fungisida terdaftar dapat dipertimbangkan hanya bila penyakit aktif dan rekomendasi teknis mendukung. Jangan melakukan penyemprotan rutin tanpa konfirmasi.",
    "chemicalStatus": "Produk dan dosis label perlu verifikasi",
    "irac": "FRAC sesuai label",
    "prevent": "Jaga rotasi panen, sanitasi tandan dan pelepah, kelembapan blok, serta pencatatan kejadian tandan busuk per blok.",
    "bioDetail": "Bukti Indonesia yang tersedia terutama masih in vitro. <em>Trichoderma harzianum</em> TH17 dan <em>Gliocladium fimbriatum</em> G84 menghambat <em>Marasmius palmivorus</em> kuat pada uji dual culture; metabolit aktinomiset tertentu juga menunjukkan penghambatan. Karena belum merupakan standar lapang tervalidasi, gunakan hanya sebagai kandidat riset/produk yang memiliki uji mutu dan efikasi setempat.",
    "chemContact": "Tidak ada fungisida kontak modern yang di-hard-code sebagai standar. Literatur lama memuat bahan yang sebagian kini tidak layak/obsolete, sehingga sengaja tidak ditransfer ke aplikasi.",
    "chemSystemic": "Carbendazim muncul pada beberapa panduan ekstensi internasional, tetapi karena risiko resistensi, perubahan regulasi dan terbatasnya bukti lapang modern pada sawit, aplikasi ini tidak menetapkannya sebagai rekomendasi baku.",
    "chemCaution": "Sanitasi tandan busuk/aborted bunch, disiplin panen dan perbaikan penyerbukan/kelembapan merupakan prioritas. Konfirmasi <em>M. palmivorus</em> dapat dibantu PCR spesifik Mar-M dari MPOB.",
    "moa": "Tidak ditetapkan sampai patogen terkonfirmasi dan ada produk berlabel yang relevan.",
    "evidence": "Terbatas untuk agen hayati dan kimia modern; kuat untuk pentingnya sanitasi dan diagnosis etiologi.",
    "sources": "MPOB TT No. 670, PCR marker Mar-M for detection of Marasmius palmivorus; Sitompul & Sinaga, IPB Repository, 2013 (in vitro biocontrol)."
  },
  {
    "optId": "curvularia",
    "title": "Curvularia / bercak daun pembibitan",
    "type": "Penyakit",
    "confirm": "Bercak daun aktif dominan pada bibit, berkembang dari bercak kecil menjadi nekrosis lebih luas, dengan pola epidemi yang konsisten dengan kebasahan daun tinggi.",
    "quick": "Pisahkan bibit berat, dokumentasikan perkembangan lesi, kurangi durasi kebasahan daun dan evaluasi sistem penyiraman serta jarak bibit.",
    "bio": "Pendekatan hayati hanya digunakan bila formulasi dan efikasinya tervalidasi untuk kondisi setempat.",
    "mech": "Sanitasi daun/bibit sangat sakit dan perbaiki aerasi nursery. Hindari perpindahan bahan terinfeksi antar blok.",
    "chem": "Fungisida tidak dipilih hanya dari tampilan bercak. Bila diperlukan, gunakan program rotasi kelompok FRAC berdasarkan diagnosis dan label resmi yang berlaku, serta evaluasi respons untuk mencegah resistensi.",
    "chemicalStatus": "Diagnosis + label lokal wajib",
    "irac": "FRAC sesuai bahan aktif",
    "prevent": "Atur penyiraman agar daun tidak basah berkepanjangan, sanitasi nursery dan lakukan monitoring dini.",
    "bioDetail": "Pilihan dengan bukti spesifik pada bibit kelapa sawit: endofit <em>Trichoderma</em> sp. V76-12, <em>T. harzianum</em> TM2/1, dan <em>Streptomyces hygroscopicus</em> subsp. <em>angustmyceticus</em> NR8-2. Dalam studi lapang/nursery, isolat V76-12 paling konsisten menekan penyakit. Gunakan produk/strain yang jelas identitas, viabilitas dan petunjuk aplikasinya; efek antarstrain tidak dapat disamakan.",
    "chemContact": "Mancozeb (FRAC M03) merupakan protektan multi-site dengan dukungan pada Curvularia. Kombinasi azoxystrobin + mancozeb juga menunjukkan inhibisi tinggi pada studi ICAR-IIOPR, tetapi status registrasi Indonesia harus diperiksa.",
    "chemSystemic": "DMI seperti propiconazole, hexaconazole, difenoconazole dan tebuconazole (FRAC 3) menunjukkan inhibisi kuat terhadap isolat Curvularia oil palm dalam studi laboratorium; azoxystrobin (FRAC 11) bersifat penetran/translaminar pada banyak tanaman. Jangan memakai hasil in vitro sebagai resep lapang otomatis.",
    "chemCaution": "PPKS menekankan rotasi/campuran kelompok bahan aktif dan koreksi sistem penyiraman. Bila daun terus basah berkepanjangan, fungisida saja cenderung gagal menghentikan epidemi dan seleksi resistensi meningkat.",
    "moa": "FRAC M03 + rotasi 3/11 bila etiologi, label dan program resistensi membenarkan.",
    "evidence": "Kuat untuk agen hayati spesifik C. oryzae pada bibit sawit; sedang untuk bahan kimia karena sebagian bukti berupa in vitro/greenhouse dan spesies Curvularia dapat berbeda.",
    "sources": "Sunpapao et al., Biological Control 123 (2018):36–42, DOI 10.1016/j.biocontrol.2018.04.017; Priwiratama et al., Warta PPKS 28(1), 2023, DOI 10.22302/iopri.war.warta.v28i1.101; Amrutha Lakshmi et al., Journal of Horticultural Sciences 20(2), 2025, DOI 10.24154/jhs.v20i2.3877."
  },
  {
    "optId": "anthracnose",
    "title": "Antraknosa pembibitan",
    "type": "Penyakit",
    "confirm": "Lesi nekrotik progresif pada bibit dengan bukti epidemi dan, idealnya, konfirmasi laboratorium karena gejalanya tumpang tindih dengan bercak daun lain.",
    "quick": "Isolasi bibit berat, ambil sampel representatif dan periksa faktor predisposisi seperti kelembapan, luka dan kepadatan nursery.",
    "bio": "Gunakan agens hayati hanya jika mutu formulasi dan rekomendasinya jelas.",
    "mech": "Sanitasi bahan sakit, sterilkan alat yang kontak dengan jaringan terinfeksi dan perbaiki aerasi.",
    "chem": "Pemilihan fungisida harus mengikuti hasil diagnosis dan label. Hindari penggunaan berulang satu kelompok cara kerja.",
    "chemicalStatus": "Konfirmasi etiologi wajib",
    "irac": "FRAC sesuai label",
    "prevent": "Bibit sehat, sanitasi, pengaturan naungan dan penyiraman yang tidak mempertahankan kebasahan daun terlalu lama.",
    "bioDetail": "Belum ditemukan uji lapang oil-palm-specific yang cukup kuat dalam sumber terverifikasi untuk menetapkan satu mikroorganisme sebagai standar. <em>Trichoderma</em> spp. dan <em>Bacillus</em> spp. dapat dipertimbangkan sebagai kandidat antagonis terhadap <em>Colletotrichum</em> hanya setelah konfirmasi patogen, uji mutu formulasi dan bukti lokal. Aplikasi tidak mengklaim agen tersebut sebagai terapi baku.",
    "chemContact": "Pada studi <em>Colletotrichum siamense</em> dari oil palm, mancozeb (FRAC M03) menunjukkan aktivitas sedang dan chlorothalonil (M05) lebih lemah secara in vitro. Keduanya lebih tepat dipahami sebagai protektan, bukan terapi jaringan yang sudah nekrotik.",
    "chemSystemic": "Prochloraz dan tebuconazole (FRAC 3), carbendazim (FRAC 1) serta pyraclostrobin (FRAC 11, penetran/translaminar) menunjukkan sensitivitas tinggi secara in vitro pada C. siamense oil palm di China. Karena spesies <em>Colletotrichum</em> dapat berbeda antarwilayah, pilihan harus mengikuti isolasi/diagnosis dan label lokal.",
    "chemCaution": "Jangan menyatukan semua lesi nursery sebagai antraknosa. Hasil sensitivitas in vitro bukan dosis lapang dan tidak membuktikan registrasi pada sawit Indonesia.",
    "moa": "FRAC M03/M05 sebagai protektan; 1, 3 atau 11 sebagai opsi satu-situs hanya dengan rotasi dan konfirmasi patogen.",
    "evidence": "Sedang untuk fungisida in vitro pada C. siamense oil palm; terbatas untuk agen hayati spesifik oil palm anthracnose.",
    "sources": "Li et al., Agronomy 15(6), 2025, 1331, DOI 10.3390/agronomy15061331."
  },
  {
    "optId": "tirathaba",
    "title": "Tirathaba spp. / ulat penggerek tandan",
    "type": "Hama",
    "confirm": "Larva hidup dan frass ditemukan pada bunga/tandan serta ada kerusakan buah yang konsisten; identifikasi spesies dianjurkan karena T. rufivena dan T. mundella dilaporkan pada sistem sawit Asia Tenggara.",
    "quick": "Sensus bunga dan tandan per blok, tandai fokus serangan, sanitasi tandan sangat rusak dan evaluasi fase larva.",
    "bio": "Bacillus thuringiensis memiliki bukti lapang pada T. rufivena di Riau dan relatif lebih selektif terhadap serangga penyerbuk dibanding opsi broad-spectrum pada studi tersebut.",
    "mech": "Sanitasi tandan terserang berat dan praktik kultur teknis yang menurunkan sumber serta kelembapan mikro berlebih.",
    "chem": "Bila ambang teknis dan label mendukung, pilih produk terdaftar yang paling selektif dan lindungi Elaeidobius kamerunicus. Jangan menyalin bahan aktif dari studi luar tanpa verifikasi registrasi Indonesia terkini.",
    "chemicalStatus": "PHT dan perlindungan penyerbuk diprioritaskan",
    "irac": "IRAC sesuai label",
    "prevent": "Sensus rutin sejak awal menghasilkan, sanitasi dan pengelolaan blok terutama pada kondisi gambut/kelembapan tinggi.",
    "bioDetail": "<em>Bacillus thuringiensis</em> subsp. <em>kurstaki</em> (Btk) mempunyai bukti lapang jangka panjang di Riau dan tidak menekan populasi penyerbuk <em>Elaeidobius kamerunicus</em> seperti fipronil dalam studi tersebut. <em>Metarhizium anisopliae</em> juga telah diuji oleh MPOB terhadap <em>T. rufivena</em>. Aplikasi biologis paling rasional ketika larva muda masih aktif makan di permukaan bunga/tandan.",
    "chemContact": "Chlorantraniliprole (IRAC 28, kontak/ingesti) dan cypermethrin (IRAC 3A) memiliki data lapang terhadap T. rufivena. Fipronil (IRAC 2B) juga efektif, tetapi bukti Riau menunjukkan dampak negatif pada E. kamerunicus sehingga tidak menjadi pilihan pertama pada aplikasi ini.",
    "chemSystemic": "Tidak ditetapkan insektisida sistemik sebagai default. Sasaran berada di bunga/tandan dan perlindungan penyerbuk membuat pendekatan selektif, terarah dan berbasis fase larva lebih penting daripada memilih bahan sistemik broad-spectrum.",
    "chemCaution": "Lindungi bunga jantan dan aktivitas penyerbuk. Bila bahan kimia dibutuhkan, prioritaskan bahan yang paling selektif dan rotasi MoA, serta jangan menyemprot hanya karena terlihat buah busuk tanpa memastikan larva/frass.",
    "moa": "Bt IRAC 11A; chlorantraniliprole 28; cypermethrin 3A; fipronil 2B tetapi lebih berisiko bagi penyerbuk.",
    "evidence": "Kuat, termasuk studi lapang Indonesia dan Malaysia.",
    "sources": "Prasetyo et al., JOPR 30(1), 2018, DOI 10.21894/jopr.2018.0002; Mohamad et al., JOPR 29(3), 2017, DOI 10.21894/jopr.2017.2903.04; Prasetyo & Susanto, JPKS 27(1), 2019, DOI 10.22302/iopri.jur.jpks.v27i1.66."
  },
  {
    "optId": "tikus",
    "title": "Tikus",
    "type": "Hama",
    "confirm": "Bekas keratan khas ditemukan pada tandan buah atau bunga jantan disertai indikator aktivitas tikus.",
    "quick": "Sensus kerusakan dan aktivitas per blok, petakan hotspot serta nilai keberadaan predator alami sebelum intervensi.",
    "bio": "Konservasi dan penggunaan burung hantu Tyto alba merupakan komponen pengendalian biologis yang lazim dalam IPM sawit bila habitat dan tata kelola mendukung.",
    "mech": "Kelola habitat yang mendukung ledakan populasi, kurangi sumber pakan alternatif yang tidak diinginkan dan lakukan monitoring berkala.",
    "chem": "Rodentisida memiliki risiko non-target dan harus mengikuti label, SOP perusahaan serta program terpadu. Hindari penggunaan tanpa sensus populasi dan evaluasi predator.",
    "chemicalStatus": "Pengendalian terpadu wajib",
    "irac": "Tidak relevan",
    "prevent": "Monitoring keratan buah/bunga, kotak sarang predator bila sesuai, dan evaluasi populasi lintas musim.",
    "bioDetail": "Selain konservasi burung hantu <em>Tyto alba</em>, PPKS menguji biorodentisida berbasis protozoa <em>Sarcocystis singaporensis</em> terhadap <em>Rattus tiomanicus</em> di kebun sawit. Gunakan hanya formulasi legal/terstandar dalam program IPM dan tetap monitor konsumsi umpan serta kerusakan, karena respons lapang tidak selalu setinggi rodentisida kimia.",
    "chemContact": "Kategori kontak tidak relevan untuk program rodentisida sawit. Pengendalian kimia yang didukung sumber PPKS adalah umpan oral antikoagulan, bukan penyemprotan kontak.",
    "chemSystemic": "Kategori 'sistemik tanaman' juga tidak relevan. Coumatetralyl adalah antikoagulan generasi pertama yang diberikan sebagai umpan oral. Ia harus diposisikan sebagai bagian sensus–umpan–evaluasi, bukan aplikasi rutin tanpa bukti populasi.",
    "chemCaution": "Semua rodentisida memiliki risiko non-target/secondary poisoning. Integrasikan dengan Tyto alba, penempatan umpan sesuai SOP, pengumpulan bangkai bila diwajibkan, dan hentikan program ketika indikator populasi/kerusakan telah turun sesuai ambang perusahaan.",
    "moa": "Rodentisida antikoagulan; klasifikasi IRAC tidak digunakan. Ikuti label rodentisida dan SOP IPM kebun.",
    "evidence": "Kuat untuk coumatetralyl dan S. singaporensis pada uji lapang PPKS; efikasi relatif berbeda sehingga monitoring wajib.",
    "sources": "Pradana et al., Jurnal Penelitian Kelapa Sawit 29(3), 2021, DOI 10.22302/iopri.jur.jpks.v29i3.155; Gunawan et al., Warta PPKS 29(1), 2024, DOI 10.22302/iopri.war.warta.v29i1.139."
  },
  {
    "optId": "rhabdocelus",
    "title": "Rhabdocelus obscurus / penggerek tandan",
    "type": "Hama",
    "confirm": "Ditemukan gerekan larva pada buah, spikelet dan tangkai tandan; pola ini menjadi pembeda utama dari kerusakan Tirathaba yang lebih terfokus pada buah.",
    "quick": "Sanitasi tandan terserang berat, koleksi larva/dewasa untuk konfirmasi dan petakan faktor predisposisi seperti kelembapan tinggi serta kultur teknis yang tidak optimal.",
    "bio": "Belum ditampilkan agen hayati sebagai rekomendasi baku karena bukti implementasi lokal perlu diperkuat.",
    "mech": "Perbaiki penunasan, pengendalian gulma, kastrasi sesuai fase dan sanitasi buah busuk untuk menurunkan kelembapan dan sumber hama.",
    "chem": "Aplikasi insektisida hanya mengikuti rekomendasi teknis dan label resmi; data PPKS menempatkannya setelah sanitasi pada pengendalian reaktif, bukan sebagai satu-satunya strategi.",
    "chemicalStatus": "Literatur Indonesia tersedia; label produk tetap wajib",
    "irac": "IRAC sesuai label",
    "prevent": "Kultur teknis disiplin, sanitasi dan surveilans tandan terutama pada areal lembap/dataran lebih tinggi.",
    "bioDetail": "Belum ada agen mikroba yang dapat ditetapkan sebagai standar untuk <em>R. obscurus</em> pada kelapa sawit berdasarkan sumber PPKS dan literatur bereputasi yang berhasil diverifikasi. <em>Metarhizium</em> atau <em>Beauveria</em> tidak dimasukkan sebagai rekomendasi hanya karena efektif pada kumbang lain. Fokus tetap sanitasi dan koreksi faktor predisposisi sambil menunggu data efikasi spesifik.",
    "chemContact": "PPKS merekomendasikan sanitasi tandan terserang berat yang diikuti aplikasi insektisida pada pengendalian reaktif, tetapi publikasi 2025 yang diverifikasi tidak menyebut bahan aktif tertentu. Karena itu aplikasi ini sengaja tidak mengarang nama bahan aktif kontak.",
    "chemSystemic": "Belum ada bahan aktif sistemik yang dapat dipertanggungjawabkan sebagai rekomendasi spesifik <em>R. obscurus</em> pada sawit dari sumber terverifikasi. Jika kebun memiliki SOP resmi berbasis uji lokal dan produk berlabel, ikuti SOP tersebut dan rotasi IRAC.",
    "chemCaution": "Prioritas adalah sanitasi buah berat, penunasan standar, pengendalian gulma, kastrasi rutin pada fase relevan dan penurunan kelembapan mikro. Koleksi larva/dewasa diperlukan agar tidak tertukar dengan Tirathaba atau penggerek lain.",
    "moa": "Belum ditetapkan. Jangan mengekstrapolasi insektisida Oryctes/Curculionidae lain tanpa data R. obscurus.",
    "evidence": "Kuat untuk gejala, faktor predisposisi dan strategi sanitasi dari PPKS; belum cukup untuk menetapkan agen hayati atau bahan aktif kimia spesifik.",
    "sources": "Prasetyo & Pradana, Warta PPKS 30(2), 2025, 82–97, DOI 10.22302/iopri.war.warta.v30i2.207."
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
    "Cek umur bibit, pola epidemi, kebasahan daun dan bentuk lesi. Bila mortalitas naik, lakukan konfirmasi patogen dan evaluasi sistem penyiraman."
  ],
  [
    "Buah/tandan berlubang disertai frass",
    "Bukan gejala utama defisiensi",
    "Tirathaba spp. atau Rhabdocelus obscurus",
    "Tirathaba terutama merusak bunga/buah, sedangkan R. obscurus dapat menggerek buah, spikelet dan tangkai tandan. Cari larva dan pola gerekan."
  ],
  [
    "Buah atau bunga jantan tampak dikerat",
    "Bukan gejala hara",
    "Tikus",
    "Bekas keratan/gigitan khas dan jejak aktivitas mendukung diagnosis. Gunakan sensus blok sebelum program pengendalian."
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
    detail: "Gejala visual dipertahankan sebagai skrining. Fosfor dan beberapa mikronutrien memiliki spesifisitas visual rendah, sehingga tidak boleh diputuskan hanya dari warna/bentuk daun. Analisis daun, tanah, pola blok dan riwayat pemupukan tetap menjadi bukti utama.",
  },
  {
    title: "Skor diagnosis.",
    detail: "Bobot checklist pada aplikasi adalah alat bantu keputusan internal, bukan skor diagnostik tervalidasi dengan sensitivitas/spesifisitas klinis. Status “kuat” berarti bukti lapang lebih konsisten, bukan kepastian patogen atau unsur.",
  },
  {
    title: "Hama & penyakit.",
    detail: "Daftar ditambah dengan Curvularia/bercak daun nursery, antraknosa nursery, Tirathaba spp., tikus, dan Rhabdocelus obscurus berdasarkan bukti Indonesia/Asia Tenggara yang dapat ditelusuri.",
  },
  {
    title: "Pengendalian kimia.",
    detail: "Aplikasi tidak menetapkan dosis atau bahan aktif universal. Registrasi dapat berubah, sehingga label resmi Indonesia dan rekomendasi teknis lokal wajib diverifikasi pada saat penggunaan.",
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
  "Insecticide Resistance Action Committee (IRAC). <em>Mode of Action Classification</em>. Digunakan untuk klasifikasi IRAC bahan aktif insektisida dan prinsip rotasi cara kerja."
];

export const VALIDASI_AUDIT_FOOTER = "Tanggal audit lanjutan: 17 September 2026. Pembaruan v1.7 menambahkan lima visual OPT, rincian agen hayati/mikroorganisme, pemisahan kandidat kimia kontak versus sistemik/penetran, tingkat bukti, dan sumber ringkas per OPT. Gunakan aplikasi ini sebagai panduan edukasi awal, bukan sebagai pengganti rekomendasi agronom, PPL, laboratorium, atau pedoman resmi perusahaan.";
