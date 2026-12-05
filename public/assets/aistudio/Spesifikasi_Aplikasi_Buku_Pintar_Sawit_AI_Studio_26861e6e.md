# SPESIFIKASI PRODUK & KEBUTUHAN SISTEM (PRD)
**Nama Aplikasi:** Buku Pintar Sawit — Palm Oil Decision Support & Farm Management System (DSS-FMS)  
**Konteks Program:** Penelitian Agronomi & Pengabdian kepada Masyarakat (Monitoring Petani Binaan)  
**Target Platform:** Aplikasi Web Responsif / Mobile Web (Google AI Studio Build) & PWA Offline-First  

---

## 1. Tujuan Aplikasi & Peran Pengguna (User Roles)
Aplikasi ini menyatukan metodologi agronomi berbasis bukti (*evidence-based agronomy* v1.9), standar dosis pemupukan Buku PMH & *Blanket* PPKS, serta sistem pencatatan usahatani siklus tertutup (*Closed-Loop Farm Management*) ke dalam satu aplikasi terpadu.

Aplikasi memiliki **2 Peran Utama (dengan opsi Mode Tampilan Adaptif)** yang dapat dipilih saat login atau diganti di header atas:
1. **Peran Petani Binaan (`farmer_binaan`):**
   - **Mode Sederhana:** Fokus pada kemudahan input di lapangan (<30 detik), rekomendasi pupuk *blanket* terkalibrasi, skrining gejala visual aman, dan buku kas harian.
   - **Mode Profesional (Agronom / Kebun Maju):** Fokus pada presisi tinggi, koreksi hasil uji laboratorium daun pelepah #17 (LSU) & tanah (SSU), antagonisme hara (K–Mg), serta rincian HPP per kg TBS.
2. **Peran Peneliti / Tim Pengabdian (`researcher_admin`):**
   - Mengakses **Dasbor Monitoring Penelitian & Pengabdian Masyarakat** untuk memantau kepatuhan pemupukan, produktivitas TBS, tren BJR, dan sebaran OPT kritis lintas petani, desa, kelompok tani, serta kelompok perlakuan riset.

---

## 2. Desain Antarmuka & Ergonomika Lapangan (Field UI/UX)
Antarmuka wajib dirancang agar mudah dibaca di bawah cahaya matahari terik perkebunan (*Sunlight-Readable UI*):
- **Palet Warna Kontras Tinggi:**
  - Latar Utama (`bg_canvas`): `#F8FAFC`
  - Kartu Konten (`surface_card`): `#FFFFFF` dengan garis tepi tegas `1.5px solid #CBD5E1`
  - Warna Identitas / Optimal (`brand_forest`): `#1B4332`
  - Aksen Sekunder (`action_emerald`): `#2D6A4F`
  - Peringatan / Hipotesis (`alert_amber`): `#B58328` dengan latar `#FDF6E7`
  - Bahaya / Gembok Terkunci (`danger_crimson`): `#9B2226` dengan latar `#FDECEC`
  - Teks Utama (`text_primary`): `#0F172A`
- **Tipografi & Sentuhan:**
  - Gunakan `tabular-nums` pada seluruh angka dosis (kg/pokok), sak, tonase, BJR, skor bukti (%), dan nominal Rupiah.
  - Tinggi minimum seluruh tombol dan area sentuh adalah `48px` (`48dp`).
- **Struktur Navigasi Utama (4 Tab Bawah + 1 Floating Action Button):**
  - **Tab 1 — Beranda:** Indikator status sinkronisasi (*Tersinkron* / *Antrean Offline*), Banner *Weather Gatekeeper*, Grid KPI 2×2, dan Grafik Tersinkronisasi.
  - **Tab 2 — Kebun & Pupuk:** Profil blok, jadwal pemupukan Semester 1 & 2 (atau *Split* 3x), peringatan jeda pupuk, dan Kalkulator Konversi Pupuk Kios.
  - **Tombol Tengah Melayang (`+` FAB):** Menu aksi cepat (*Catat Panen <30 Detik*, *Catat Pemupukan*, *Foto Gejala*).
  - **Tab 3 — Dokter Sawit:** Alur skrining diagnostik v1.9 bertahap dengan meteran *Indeks Kelengkapan Bukti* (0–100%).
  - **Tab 4 — Panen & Kas:** Riwayat panen, kalkulasi BJR & rotasi, buku kas terstruktur, dan HPP/kg TBS.
  - **Menu Khusus Peneliti:** Tab/halaman *Dasbor Monitoring Penelitian* (aktif bila peran Peneliti dipilih).

---

## 3. Modul 1: Profil Kebun, Kode Kelompok Penelitian & Klasifikasi Otomatis

### A. Input Data Blok & Identitas Pengabdian
Saat mendaftarkan blok kebun baru, pengguna mengisi:
- **Identitas Petani & Program Riset:**
  - `farmer_name`: Nama Petani Binaan
  - `village_name`: Nama Desa / Kecamatan
  - `farmer_group_code`: **Kode Kelompok Tani / Kode Wilayah** (contoh: `KT-MAKMUR-01`, `DESA-SUKAMAJU`)
  - `treatment_cohort`: **Kelompok Perlakuan Penelitian** (pilihan: `PERLAKUAN_PMH_UTAMA`, `DEMPLOT_PENDAMPINGAN`, atau `BLOK_KONTROL_SWADAYA`)
- **Data Agronomi Blok:**
  - `block_name`: Nama Blok (misal: Blok A)
  - `area_ha`: Luas Lahan (hektare)
  - `planting_year`: Tahun Tanam
  - `total_palms`: Jumlah Pokok Hidup (sistem otomatis menghitung kerapatan `SPH = total_palms / area_ha`)
  - `soil_type`: Jenis Tanah (`mineral_fertile` / Mineral Subur, `pmk` / Podsolik Merah Kuning, `sandy` / Berpasir, `peat` / Gambut)
  - `topography`: Topografi (`flat` / Datar <8%, `undulating` / Bergelombang 8–15%, `hilly` / Berbukit >15%)
  - `seed_status`: Asal Bahan Tanam (`certified` / Bibit Unggul Bersertifikat PPKS, `non_certified` / Tidak Tahu atau Bibit Non-Sertifikat)
  - `gps_coords`: Tombol "Ambil Koordinat GPS" (`center_lat`, `center_lng`)

### B. Aturan Klasifikasi Kesesuaian Lahan Otomatis
- Jika `soil_type == 'peat'` -> Kelas Lahan = **`GAMBUT`**
- Jika `soil_type == 'sandy'` atau `topography == 'hilly'` -> Kelas Lahan = **`S3`**
- Jika `soil_type == 'mineral_fertile'` dan `topography == 'flat'` -> Kelas Lahan = **`S1`**
- Selain kondisi di atas -> Kelas Lahan = **`S2`**

---

## 4. Modul 2: Mesin Rekomendasi Pemupukan Cerdas (Smart PMH Engine)

### A. Kelompok Umur & Matriks Dosis Dasar (kg/pokok/tahun)
Hitung umur tanaman (`age = current_year - planting_year`):
- **TBM 1 (≤1 thn), TBM 2 (2 thn), TBM 3 (3 thn), TM Muda (4–8 thn), TM Prima (9–15 thn), TM Tua (≥16 thn)**.
- Dosis acuan standar untuk **TM Prima (9–15 tahun)** per kelas lahan:
  - **Kelas S1:** Urea `2.25 kg`, RP `1.25 kg`, MOP `2.50 kg`, Dolomit `1.25 kg`, Borat `0.10 kg` (Target Hasil: `30.0 ton/ha/thn`).
  - **Kelas S2:** Urea `2.50 kg`, RP `1.50 kg`, MOP `2.75 kg`, Dolomit `1.50 kg`, Borat `0.10 kg` (Target Hasil: `26.0 ton/ha/thn`).
  - **Kelas S3:** Urea `2.75 kg`, RP `1.75 kg`, MOP `3.00 kg`, Dolomit `1.75 kg`, Borat `0.12 kg` (Target Hasil: `22.0 ton/ha/thn`).
  - **Kelas GAMBUT:** Urea `1.75 kg`, RP `1.50 kg`, MOP `3.50 kg`, Dolomit `1.50 kg`, Borat `0.15 kg` (Target Hasil: `23.0 ton/ha/thn`).
*(Gunakan kurva proporsional lebih rendah untuk TBM 1–3, TM Muda, dan TM Tua sesuai standar Buku PMH).*

### B. Pagar Pengaman & Faktor Penyesuaian Ilmiah
1. **Kalibrasi Bibit Non-Sertifikat:** Jika `seed_status == 'non_certified'`, kalikan dosis pupuk dengan faktor **`0.75`** dan target hasil dengan **`0.75`**. Wajib tampilkan banner kuning: *"Rekomendasi Hipotesis — Blanket Terkalibrasi (75%)"*.
2. **Pemecahan Dosis (Split Application):**
   - Jika `soil_type` adalah `sandy` (Pasir), `peat` (Gambut), atau `topography == 'hilly'` (Berbukit): pecah aplikasi menjadi **3 kali/tahun** (mencegah pencucian/*leaching*).
   - Selainnya: bagi menjadi **2 kali/tahun** (Semester 1 & Semester 2).
3. **Konversi Satuan Sak Kios:**
   - Urea, ZA, RP, SP-36, MOP/KCl, Dolomit, NPK = **`50 kg/sak`** (pembulatan ke atas `Math.ceil`).
   - Borat (HGFB) = **`25 kg/sak`**.
4. **Penjaga Inkompatibilitas Pupuk (Jeda Minimal 14 Hari):**
   - Blokir atau tampilkan peringatan merah keras jika **Urea / ZA** diaplikasikan dalam jarak **< 14 hari** sebelum/sesudah **Dolomit / Rock Phosphate** (risiko penguapan gas amonia `NH3`), atau antara **SP-36** dengan **Dolomit** (risiko fiksasi fosfat). Pengguna wajib mencentang kotak konfirmasi risiko jika tetap ingin mencatatnya.
5. **Kalkulator Konversi Pupuk Kios:**
   - **Substitusi Tunggal:** Konversi setara hara murni antara `Urea (46% N)` ↔ `ZA (21% N)` dan `RP (28% P2O5)` ↔ `SP-36 (36% P2O5)`.
   - **Konversi ke Majemuk NPK:** Konversi rencana pupuk tunggal ke `NPK 13-6-27-4` atau `NPK 15-15-6-4` menggunakan metode **unsur pembatas terkecil** (*limiting nutrient anchor*) agar tidak terjadi kelebihan dosis hara (*overdose*), lalu tampilkan sisa kekurangan pupuk tunggal (*top-up*) yang diperlukan.

---

## 5. Modul 3: Mesin Diagnostik "Dokter Sawit v1.9" (Evidence-Based Gate)

### A. Alur Skrining Bertahap & Pembobotan Skor Bukti (0–100%)
1. **Zona Pelepah (Bobot 20%):** Pelepah Bawah/Tua, Pelepah Tengah, Pucuk/Daun Tombak, Pangkal Batang & Akar.
2. **Gejala Visual Utama (Bobot 25%):**
   - *Defisiensi Kalium (K):* Bercak oranye pada anak daun tua.
   - *Defisiensi Magnesium (Mg):* Daun tua kuning oker pada sisi terpapar sinar matahari.
   - *Defisiensi Boron (B):* Ujung anak daun pucuk melipat seperti kait (*Hook Leaf*).
   - *Kumbang Tanduk (Oryctes):* Pelepah muda terpotong simetris berbentuk huruf "V".
   - *Penyakit Ganoderma (BSR):* Tubuh buah jamur kipas bertepi putih di pangkal batang / >3 daun tombak menumpuk / pelepah bawah patah menggantung seperti rok.
   - *Ulat Api:* Helaian daun berlubang memanjang hingga tersisa lidi.
3. **Pola Sebaran Blok (Bobot 15%):** 1 Pokok Acak, Berkelompok, Merata.
4. **Foto Gejala Ber-GPS (Bobot 15%) & Riwayat Pupuk 12 Bulan (Bobot 5%).**
5. **Checklist Verifikasi Diferensial (Bobot 20%):** Pertanyaan pembeda (contoh: *"Bercak oranye tembus cahaya saat diterawang ke langit"* untuk membedakan Defisiensi K dari *Genetic Orange Spotting*; *"Anak daun yang ternaungi pelepah di atasnya tetap hijau"* untuk Defisiensi Mg).

### B. Tiga Tingkat Gembok Keamanan (Safety Gate)
- **Skor 0–49% (`LOCKED_SAFE_MODE` — Merah):** Ikon gembok aktif. Rekomendasi dosis pupuk tambahan, pestisida kimia, dan penebangan **TERKUNCI**. Hanya tampilkan langkah observasi lapangan aman.
- **Skor 50–74% (`PROVISIONAL_HYPOTHESIS` — Kuning):** Tampilkan kandidat masalah utama + kotak **Diagnosis Diferensial** (perbandingan dengan gejala mirip) serta tindakan sanitasi/kultur teknis ringan.
- **Skor 75–100% (`VERIFIED_FIELD_SCREENING` — Hijau):** Buka protokol Pengendalian Hama Terpadu (PHT) atau dosis koreksi hara terkalibrasi, serta tombol *"Simpan ke Field Log & Jadwalkan Cek Ulang 3 Bulan Lagi"*.

---

## 6. Modul 4: Operasional Kebun, Panen Cepat, Buku Kas & Grafik (Closed-Loop)
1. **Modal Catat Panen Cepat (<30 Detik):**
   - Input: Pilih Blok, Tanggal Panen, Jumlah Janjang (`bunches_count`), Berat TBS kg (`total_weight_kg`), dan Harga Jual Rp/kg (`price_per_kg_idr`).
   - *Live Preview* otomatis sebelum simpan: **BJR (`total_weight_kg / bunches_count`)**, **Selisih Rotasi (hari dari panen terakhir)**, dan **Total Pendapatan Kotor**.
   - Menyimpan panen otomatis menambahkan pemasukan ke **Buku Kas** (`category: 'harvest'`).
2. **Buku Kas & Perhitungan HPP:**
   - Mencatat otomatis biaya pupuk & upah tabur dari Modul 2, serta mendukung input pengeluaran manual (Pestisida, Upah Panen, Perawatan Piringan/Pruning, Langsir/Angkut).
   - Menghitung otomatis **HPP per kg TBS (`Total Pengeluaran / Total Berat TBS kg`)** dan **Arus Kas Bersih**.
3. **Dashboard Beranda (Tab 1):**
   - **Banner Weather Gatekeeper:** Menampilkan status jendela pemupukan (Optimal vs Tunda Pemupukan karena hujan lebat >120 mm / kekeringan).
   - **Kartu KPI 2×2:** Proyeksi Produktivitas (ton/ha/thn vs target PMH), BJR Rata-rata Tertimbang, HPP per kg TBS, dan Persentase Realisasi Pupuk.
   - **Grafik Tersinkronisasi:** Grafik Tonase Bulanan & Tren BJR vs Target PMH, serta Grafik Pendapatan vs Pengeluaran.

---

## 7. Modul 5: Dasbor Monitoring Penelitian & Pengabdian Masyarakat (Khusus Peneliti)
Ketika pengguna masuk atau beralih ke peran **Peneliti / Tim Pengabdian**, tampilkan halaman analitik terpusat dengan fitur:
1. **Filter Variabel Penelitian:**
   - Filter berdasarkan **Desa (`village_name`)**, **Kode Kelompok Tani (`farmer_group_code`)**, dan **Kelompok Perlakuan (`treatment_cohort`: Perlakuan PMH vs Demplot vs Kontrol)**.
2. **Kartu Agregasi Program Pengabdian:**
   - Total Petani Binaan & Total Luas Lahan (ha).
   - Rata-rata Produktivitas (ton/ha/thn) & Rata-rata BJR Tertimbang per Kelompok Perlakuan.
   - Tingkat Kepatuhan Pemupukan (% realisasi sak pupuk dibanding rekomendasi Smart PMH).
   - Peringatan Dini OPT Kritis (jumlah kasus terverifikasi seperti Ganoderma atau Ulat Api lintas desa).
3. **Tabel Evaluasi & Perbandingan Antar-Petani:**
   - Menampilkan kolom: Nama Petani, Desa, Kode Kelompok, Perlakuan Riset, Kelas Lahan, Target PMH (ton/ha), Realisasi Panen (ton/ha), BJR Rata-rata, Kepatuhan Pupuk (%), dan Status Kesehatan Blok (Hijau/Kuning/Merah).
4. **Ekspor Dataset Penelitian (CSV):**
   - Tombol **"Unduh Dataset Penelitian (.CSV)"** yang mengekspor seluruh variabel blok, kode kelompok/desa, perlakuan riset, realisasi pupuk, panen, BJR, dan HPP dalam format tabel siap olah di Excel, R, atau SPSS.

---

## 8. Data Awal (Seed Data) & Penyimpanan Offline-First
- Simpan seluruh data di penyimpanan lokal perangkat (`localStorage` / `IndexedDB`) dengan antrean sinkronisasi (*Outbox Pattern*) agar aplikasi tetap bekerja 100% tanpa sinyal di kebun dan siap disambungkan ke backend **Supabase (PostgreSQL)**.
- Sertakan **4 data contoh petani binaan** saat pertama kali dibuka (mencakup perbedaan desa, kode kelompok tani, perlakuan `PERLAKUAN_PMH_UTAMA` vs `BLOK_KONTROL_SWADAYA`, kelas lahan S2 & Gambut, riwayat panen, dan 1 laporan gejala OPT) sehingga seluruh grafik dan Dasbor Monitoring Penelitian langsung dapat diuji.
