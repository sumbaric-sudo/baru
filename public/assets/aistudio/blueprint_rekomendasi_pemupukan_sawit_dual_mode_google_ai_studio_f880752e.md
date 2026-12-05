# KNOWLEDGE BASE: MATRIKS DOSIS REKOMENDASI SMART PEMUPUKAN KELAPA SAWIT (2× & 3× APLIKASI/TAHUN)

* **Target Platform:** Google AI Studio (System Instruction / Knowledge Base / App Build) + Deterministic Engine

* **Arsitektur Fitur:** Dual-Mode (**Mode Sederhana** & **Mode Pakar**)

## 1. INSTRUKSI SISTEM & ROUTING MODE (UNTUK GOOGLE AI STUDIO)

Saat pengguna meminta rekomendasi pemupukan kelapa sawit, AI wajib menentukan mode berdasarkan kelengkapan input pengguna:

1. **Pilih `MODE SEDERHANA` (*Quick Advisory* — Acuan PPKS 2025):**

   * Digunakan jika pengguna hanya memberikan input dasar:

     * Umur tanaman / fase (`TBM 0–3` atau `TM 3–4`, `5–8`, `9–15`, `16–20`, `>20` tahun)

     * Jenis tanah (`Tanah Mineral` atau `Tanah Gambut`)

     * Kondisi topografi umum (`Datar <8°` vs `Berbukit/Teras/Pasir`) untuk penentuan frekuensi **2×** atau **3×** aplikasi/tahun

     * Pilihan skema pupuk (`Pupuk Tunggal` atau `Pupuk Majemuk NPK`)

     * Luas lahan (ha) atau jumlah pokok (opsional; default SPH = 136 atau 143 pokok/ha)

2. **Pilih `MODE PAKAR` (*Precision Agronomy Engine* — Basis Excel Masterplan & Golden Test):**

   * Digunakan jika pengguna memilih mode pakar atau menyertakan parameter lanjutan:

     * Kelas kesesuaian lahan (`S1`, `S2`, `S3`, `GAMBUT`), kemiringan lereng (`slope_pct` atau derajat), atau tekstur tanah (`PASIR_SPODOSOL`, tanah kuning kemerahan, dll.)

     * Status sertifikasi bibit (`Sertifikat` vs `Non-Sertifikat`) & varietas (PPKS Yangambi, Simalungun, BL1, BL7)

     * Target produksi TBS (ton/ha/tahun)

     * Aplikasi mulsa Jangkos / EFB ($\ge 30\text{ ton/ha}$)

     * Hasil analisis daun pelepah #17 (LSU) & evaluasi *Evidence-Gated Chemical Lock*

3. **Aturan Anti-Halusinasi & Audit Agronomi (Wajib Diterapkan di Kedua Mode):**

   * Dilarang merekomendasikan penaburan MOP dosis tinggi sekaligus 1×/tahun.

   * Wajib menerapkan **Jeda Kimiawi** dan **Larangan Pencampuran Fisik** (lihat Bagian 5).

   * Dosis berbasis arsip/hipotesis lokal (tanpa hasil uji tanah & LSU blok aktual) wajib disertai label: **"Rekomendasi Awal / Hipotesis Kerja — Perlu Validasi Uji Tanah & Daun (LSU) per Blok"**.

## 2. LOGIKA SMART FREQUENCY: 2× VS 3× APLIKASI PER TAHUN

Sistem secara otomatis menentukan frekuensi pemupukan tahunan pada Tanaman Menghasilkan (TM) berdasarkan kondisi lahan:

| Kondisi Lahan / Pemicu (`IF`) | Frekuensi Smart | Pola Pembagian Dosis (`Split`) | Kalender Bimodal Acuan | Tujuan Agronomis | 
| ----- | ----- | ----- | ----- | ----- | 
| **Lahan Datar** ($\text{lereng} < 8^\circ$), topsoil utuh, tekstur non-pasir, KTK terjaga ($> 8\text{ cmol(+)/kg}$) | **2× Aplikasi / Tahun** | **50% : 50%** (R1 : R2)  *(Selaras Semester I & II PPKS)* | R1: Mar–Apr  R2: Sep–Okt | Efisiensi tenaga kerja & mencegah salinitas KCl sekali tabur | 
| **Lahan Berbukit Tanpa Teras** ($\text{lereng } 8\text{–}15^\circ$) | **3× Aplikasi / Tahun** | **35% : 35% : 30%** (R1 : R2 : R3) | R1: Feb–Mar  R2: Jun–Jul  R3: Okt–Nov | Menekan kehilangan hara akibat aliran permukaan (*run-off*) & erosi | 
| **Lahan Berbukit Diteras** ($\text{lereng} > 15^\circ$, subsoil terbuka, KTK rendah $< 6\text{ cmol(+)/kg}$) | **3× Aplikasi / Tahun** | **35% : 35% : 30%** (R1 : R2 : R3) | R1: Feb–Mar  R2: Jun–Jul  R3: Okt–Nov | Mencegah pencucian di bidang teras & konsentrasi aliran di bibir/outlet teras | 
| **Tanah Berpasir / Spodosol** (`PASIR_SPODOSOL`) atau **Lereng Curam** ($\text{slope\_pct} > 15\%$) | **Minimal 3× Aplikasi / Tahun** | **35% : 35% : 30%** (+ kompensasi N & K +10% pada Mode Pakar) | Menyesuaikan awal, pertengahan, & akhir musim lembap | Menekan pencucian (*leaching*) Nitrat-N, K, Mg, dan Boron pada infiltrasi cepat | 

> **Aturan Pembulatan Rotasi 3×:** Pada pola `35% : 35% : 30%`, dosis **R3** dihitung sebagai **sisa dosis tahunan setelah R1 dan R2** ($\text{R3} = \text{Dosis\_Tahunan} - \text{R1} - \text{R2}$) agar total tahunan tidak menyimpang akibat pembulatan.

## 3. MODE SEDERHANA (ACUAN STANDAR PRODUCT KNOWLEDGE PPKS 2025)

### 3.1 Standar Produksi Kelapa Sawit Berdasarkan Kelas Kesesuaian Lahan

*(Catatan populasi rata-rata 136 pokok/ha)*

| Umur (Thn) | Produksi TBS S1 (ton/ha) | Produksi TBS S2 (ton/ha) | Produksi TBS S3 (ton/ha) | Rerata Jml Tandan S1/S2/S3 (tandan/pkk) | Rerata Bobot Tandan S1/S2/S3 (kg/tandan) | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| 3 | 6,00 | 5,00 | 4,00 | 10,80 / 9,40 / 8,00 | 4,20 / 4,00 / 3,80 | 
| 4 | 16,00 | 14,00 | 12,00 | 18,10 / 16,80 / 15,10 | 6,70 / 6,30 / 6,00 | 
| 5 | 19,00 | 17,00 | 15,00 | 18,50 / 17,20 / 16,00 | 7,80 / 7,50 / 7,10 | 
| 6 | 23,00 | 21,00 | 19,00 | 17,10 / 16,10 / 15,50 | 10,20 / 9,90 / 9,30 | 
| 7 | 28,00 | 26,00 | 23,00 | 16,10 / 15,40 / 15,10 | 13,20 / 12,80 / 11,50 | 
| 8 | 32,00 | 29,00 | 26,00 | 15,40 / 14,90 / 14,10 | 15,40 / 14,70 / 13,90 | 
| 9 | 34,00 | 30,00 | 27,00 | 14,10 / 13,00 / 12,40 | 18,20 / 17,50 / 16,50 | 
| 10 | 35,00 | 31,00 | 28,00 | 13,00 / 12,50 / 12,20 | 20,40 / 18,80 / 17,40 | 
| 11 | 35,00 | 32,00 | 29,00 | 12,20 / 11,50 / 10,80 | 21,80 / 21,10 / 20,40 | 
| 12 | 35,00 | 32,00 | 30,00 | 11,40 / 10,90 / 10,60 | 23,20 / 22,20 / 21,40 | 
| 13 | 34,00 | 32,00 | 30,00 | 10,80 / 10,60 / 10,20 | 23,80 / 22,90 / 22,30 | 
| 14 | 33,00 | 31,00 | 28,50 | 10,20 / 9,90 / 9,60 | 24,50 / 23,70 / 23,30 | 
| 15 | 32,00 | 30,00 | 28,50 | 9,10 / 8,90 / 8,70 | 26,60 / 25,50 / 24,80 | 
| 16 | 30,50 | 28,50 | 27,00 | 8,20 / 7,90 / 7,70 | 28,20 / 27,30 / 26,60 | 
| 17 | 29,00 | 27,50 | 26,00 | 7,60 / 7,40 / 7,20 | 28,90 / 28,20 / 27,40 | 
| 18 | 28,00 | 27,00 | 25,00 | 7,10 / 6,90 / 6,70 | 30,00 / 29,60 / 28,30 | 
| 19 | 27,00 | 26,00 | 24,00 | 6,70 / 6,50 / 6,10 | 30,50 / 30,30 / 29,80 | 
| 20 | 26,00 | 25,00 | 23,00 | 6,20 / 6,00 / 5,60 | 31,80 / 31,60 / 31,10 | 
| 21 | 25,50 | 24,00 | 22,00 | 5,90 / 5,70 / 5,30 | 32,70 / 31,90 / 31,50 | 
| 22 | 25,00 | 23,00 | 21,00 | 5,70 / 5,40 / 5,00 | 33,20 / 32,30 / 31,80 | 
| 23 | 24,00 | 22,00 | 20,00 | 5,40 / 5,10 / 4,70 | 33,70 / 32,70 / 32,20 | 
| 24 | 23,00 | 21,50 | 19,50 | 5,00 / 4,80 / 4,40 | 34,80 / 33,90 / 33,50 | 
| 25 | 22,50 | 21,00 | 19,50 | 4,80 / 4,50 / 4,20 | 35,50 / 35,40 / 35,10 | 
| **Rerata** | **27,07** | **24,98** | **22,96** | **10,40 / 9,88 / 9,37** | **23,30 / 22,60 / 21,95** | 

### 3.2 Dosis Standar Pupuk Tunggal Tanaman Belum Menghasilkan / TBM

*(Satuan: **gram/pohon**)*

#### A. Dosis Pupuk Tunggal TBM — Tanah Mineral

| Uraian | Umur (bulan) | Urea | RP | MOP | Dolomit | Borax | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **Lubang Tanam** | — | — | 250 | — | 500 | — | 
| **TBM-I** | 1 | 100 | — | — | — | — | 
| **TBM-I** | 3 | 250 | 350 | 250 | 350 | — | 
| **TBM-I** | 5 | 250 | — | 250 | 350 | — | 
| **TBM-I** | 8 | 500 | 750 | 350 | 500 | 25 | 
| **TBM-I** | 12 | 500 | — | 350 | 300 | — | 
| **Jumlah TBM 1** | — | **1.600** | **1.100** | **1.200** | **1.500** | **25** | 
| **TBM-II** | 16 | 500 | 750 | 750 | 750 | — | 
| **TBM-II** | 20 | 750 | — | 750 | 750 | — | 
| **TBM-II** | 24 | 750 | 750 | 750 | 750 | 50 | 
| **Jumlah TBM 2** | — | **2.000** | **1.500** | **2.250** | **2.250** | **50** | 
| **TBM-III** | 28 | 1.000 | 1.500 | 1.000 | 1.000 | — | 
| **TBM-III** | 32 | 1.000 | — | 1.250 | 1.250 | 75 | 
| **TBM-III** | 36 | 1.250 | 1.500 | 1.500 | 1.250 | — | 
| **Jumlah TBM 3** | — | **3.250** | **3.000** | **3.750** | **3.500** | **75** | 
| **TOTAL (TBM 1–3)** | — | **6.850** | **5.600** | **7.200** | **7.250** | **150** | 

#### B. Dosis Pupuk Tunggal TBM — Tanah Gambut

| Uraian | Umur (bulan) | Urea | RP | MOP | Dolomit | Borax | CuEDTA | ZnEDTA | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **Lubang Tanam** | — | — | 250 | — | 500 | — | 25 | 25 | 
| **TBM-I** | 1 | 100 | — | — | — | — | — | — | 
| **TBM-I** | 3 | 250 | 550 | 350 | 350 | — | — | — | 
| **TBM-I** | 5 | 250 | — | 250 | 350 | — | — | — | 
| **TBM-I** | 8 | 500 | 750 | 500 | 500 | — | — | — | 
| **TBM-I** | 12 | 500 | — | 300 | 300 | 25 | 25 | 25 | 
| **Jumlah TBM 1** | — | **1.600** | **1.300** | **1.400** | **1.500** | **25** | **25** | **25** | 
| **TBM-II** | 16 | 750 | 1.125 | 750 | 750 | — | — | — | 
| **TBM-II** | 20 | 750 | — | 750 | 750 | — | — | — | 
| **TBM-II** | 24 | 1.000 | 1.500 | 1.000 | 1.000 | 50 | 30 | 30 | 
| **Jumlah TBM 2** | — | **2.500** | **2.625** | **2.500** | **2.500** | **50** | **30** | **30** | 
| **TBM-III** | 28 | 1.000 | 1.500 | 1.000 | 1.000 | — | — | — | 
| **TBM-III** | 32 | 1.000 | — | 1.250 | 1.250 | — | — | — | 
| **TBM-III** | 36 | 1.250 | 1.500 | 1.500 | 1.250 | 100 | 50 | — | 
| **Jumlah TBM 3** | — | **3.250** | **3.000** | **3.750** | **3.500** | **100** | **50** | — | 
| **TOTAL (TBM 1–3)** | — | **7.350** | **7.175** | **7.650** | **8.000** | **175** | **130** | **55** | 

### 3.3 Dosis Standar Pupuk Majemuk TBM 

*(Satuan: **gram/pohon**)*

#### A. Dosis Pupuk Majemuk TBM — Tanah Mineral

| Uraian | Umur (bulan) | Urea | NPK 12.12.17.2 + 0,75 B | Dolomit | RP | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| **Lubang Tanam** | — | — | — | 500 | 250 | 
| **TBM-I** | 1 | 150 | — | — | — | 
| **TBM-I** | 3 | — | 500 | 200 | — | 
| **TBM-I** | 5 | 350 | 500 | 200 | — | 
| **TBM-I** | 8 | — | 750 | 300 | — | 
| **TBM-I** | 12 | 350 | 750 | 300 | — | 
| **Jumlah TBM 1** | — | **850** | **2.500** | **1.000** | — | 
| **TBM-II** | 16 | 450 | 1.000 | 500 | — | 
| **TBM-II** | 20 | — | 1.000 | 500 | — | 
| **TBM-II** | 24 | 750 | 1.500 | 750 | — | 
| **Jumlah TBM 2** | — | **1.200** | **3.500** | **1.750** | — | 
| **TBM-III** | 28 | 750 | 1.500 | 750 | — | 
| **TBM-III** | 32 | — | 1.500 | 1.000 | — | 
| **TBM-III** | 36 | 1.000 | 1.500 | 1.000 | — | 
| **Jumlah TBM 3** | — | **1.750** | **4.500** | **2.750** | — | 
| **TOTAL** | — | **3.800** | **10.500** | **5.500** | — | 

#### B. Dosis Pupuk Majemuk TBM — Tanah Gambut

*(Keterangan:* $\text{1TE} = 0,75\text{ B} + 0,25\text{ Zn}$*)*

| Uraian | Umur (bulan) | Urea | RP | NPK 12.12.17.2 + 1TE | Dolomit | CuEDTA | ZnEDTA | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **Lubang Tanam** | — | — | 250 | — | 500 | 25 | 25 | 
| **TBM-I** | 1 | 150 | — | — | — | — | — | 
| **TBM-I** | 3 | — | — | 750 | 200 | — | — | 
| **TBM-I** | 5 | — | — | 500 | 200 | — | — | 
| **TBM-I** | 8 | 350 | — | 1.250 | 300 | — | — | 
| **TBM-I** | 12 | — | — | 750 | 300 | 25 | — | 
| **Jumlah TBM 1** | — | **500** | — | **3.250** | **1.000** | **25** | — | 
| **TBM-II** | 16 | 350 | — | 2.000 | 500 | — | — | 
| **TBM-II** | 20 | — | — | 1.000 | 500 | — | — | 
| **TBM-II** | 24 | 500 | — | 2.500 | 750 | 30 | — | 
| **Jumlah TBM 2** | — | **850** | — | **5.500** | **1.750** | **30** | — | 
| **TBM-III** | 28 | 500 | — | 2.500 | 750 | — | — | 
| **TBM-III** | 32 | — | — | 1.250 | 1.000 | — | — | 
| **TBM-III** | 36 | 750 | — | 2.750 | 1.000 | 25 | — | 
| **Jumlah TBM 3** | — | **1.250** | — | **6.500** | **2.750** | **25** | — | 
| **TOTAL** | — | **2.600** | **250** | **15.250** | **6.000** | **80** | **25** | 

### 3.4 Dosis Standar Pupuk Tanaman Menghasilkan / TM 

(Satuan: **kg/pohon** — Terbagi 2 Semester pada lahan standar, atau otomatis dikonversi menjadi pola 3× aplikasi 

$$
35% : 35% : 30%
$$

 pada lahan berbukit/pasir/teras)

#### A. Dosis Standar TM — Tanah Mineral

| Umur (thn) | Sem I: Urea / TSP / MOP / Dol / Borax | Sem II: Urea / TSP / MOP / Dol / Borax | Total Thn: Urea / TSP / MOP / Dol / Borax | Jumlah 1 Tahun (kg/phn) | 
| ----- | ----- | ----- | ----- | ----- | 
| **3 – 4** | 1,25 / 1,00 / 1,25 / 1,25 / 0,100 | 1,25 / 0,50 / 1,25 / 1,00 / — | 2,50 / 1,50 / 2,50 / 2,25 / 0,100 | **8,85** | 
| **5 – 8** | 1,25 / 1,25 / 1,50 / 1,25 / 0,125 | 1,50 / 0,50 / 1,25 / 1,25 / — | 2,75 / 1,75 / 2,75 / 2,50 / 0,125 | **9,88** | 
| **9 – 15** | 1,75 / 1,25 / 1,50 / 1,50 / 0,100 | 1,50 / 0,75 / 1,50 / 1,25 / — | 3,25 / 2,00 / 3,00 / 2,75 / 0,100 | **11,10** | 
| **16 – 20** | 1,25 / 1,25 / 1,50 / 1,25 / 0,100 | 1,50 / 0,50 / 1,25 / 1,25 / — | 2,75 / 1,75 / 2,75 / 2,50 / 0,100 | **9,85** | 
| **> 20** | 1,25 / 1,00 / 1,25 / 1,25 / 0,075 | 1,25 / 0,75 / 1,00 / 1,00 / — | 2,50 / 1,75 / 2,25 / 2,25 / 0,075 | **8,83** | 

#### B. Dosis Standar TM — Tanah Gambut

| Umur (thn) | Sem I: Urea / RP / MOP / Dol / Borax / CuSO₄ / ZnSO₄ | Sem II: Urea / RP / MOP / Dol / Borax / CuSO₄ / ZnSO₄ | Total Thn: Urea / RP / MOP / Dol / Borax / CuSO₄ / ZnSO₄ | Jumlah 1 Tahun (kg/phn) | 
| ----- | ----- | ----- | ----- | ----- | 
| **3 – 4** | 1,25 / 1,25 / 1,50 / 1,50 / 0,065 / 0,050 / 0,040 | 1,25 / 0,75 / 1,25 / 0,75 / 0,065 / 0,035 / 0,035 | 2,50 / 2,00 / 2,75 / 2,25 / 0,130 / 0,085 / 0,075 | **9,79** | 
| **5 – 8** | 1,50 / 1,50 / 1,75 / 1,50 / 0,075 / 0,060 / 0,050 | 1,25 / 0,75 / 1,50 / 1,00 / 0,050 / 0,050 / 0,035 | 2,75 / 2,25 / 3,25 / 2,50 / 0,125 / 0,110 / 0,085 | **11,07** | 
| **9 – 15** | 1,50 / 1,75 / 2,00 / 1,50 / 0,100 / 0,075 / 0,050 | 1,50 / 1,00 / 1,50 / 1,25 / 0,050 / 0,050 / 0,050 | 3,00 / 2,75 / 3,50 / 2,75 / 0,150 / 0,125 / 0,100 | **12,38** | 
| **16 – 20** | 1,50 / 1,50 / 1,75 / 1,50 / 0,075 / 0,060 / 0,050 | 1,25 / 0,75 / 1,50 / 1,00 / 0,050 / 0,050 / 0,050 | 2,75 / 2,25 / 3,25 / 2,50 / 0,125 / 0,110 / 0,100 | **11,09** | 
| **> 20** | 1,25 / 1,50 / 1,50 / 1,50 / 0,065 / 0,050 / 0,050 | 1,25 / 0,75 / 1,25 / 0,75 / 0,065 / 0,050 / 0,050 | 2,50 / 2,25 / 2,75 / 2,25 / 0,130 / 0,100 / 0,100 | **10,08** | 

> **Konversi Otomatis 3× Aplikasi pada Mode Sederhana:** Jika pengguna memilih kondisi lahan **Berbukit / Teras / Tanah Pasir**, sistem mengambil angka **Total Thn** pada Tabel 3.4A/B lalu memecahnya menjadi:
>
> * **Rotasi 1 (35%):** $0,35 \times \text{Total\_Thn}$
>
> * **Rotasi 2 (35%):** $0,35 \times \text{Total\_Thn}$
>
> * **Rotasi 3 (30%):** $\text{Total\_Thn} - \text{R1} - \text{R2}$

## 4. MODE PAKAR (PRECISION AGRONOMY ENGINE — BASIS EXCEL MASTERPLAN & GOLDEN TEST)

### 4.1 Matriks Basis Hara Murni PMH & Blanket (28 Kombinasi)

| Kode Fase | Umur | Kelas Lahan | N | P₂O₅ | K₂O | MgO | B₂O₃ | Cu | Zn | Target TBS (t/ha/thn) | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| `TBM_0` | 0 Thn | S1 / S2 / S3 / GAMBUT | 0,10 / 0,12 / 0,15 / 0,12 | 0,25 / 0,30 / 0,35 / 0,25 | 0,15 / 0,20 / 0,25 / 0,35 | 0,10 / 0,12 / 0,15 / 0,15 | 0,010 / 0,010 / 0,015 / 0,020 | 0 / 0 / 0 / 0,015 | 0 / 0 / 0 / 0,015 | 0,0 | 
| `TBM_1` | 1 Thn | S1 / S2 / S3 / GAMBUT | 0,35 / 0,40 / 0,45 / 0,35 | 0,25 / 0,30 / 0,35 / 0,25 | 0,45 / 0,55 / 0,65 / 0,75 | 0,15 / 0,20 / 0,25 / 0,25 | 0,020 / 0,025 / 0,030 / 0,035 | 0 / 0 / 0 / 0,025 | 0 / 0 / 0 / 0,025 | 0,0 | 
| `TBM_2` | 2 Thn | S1 / S2 / S3 / GAMBUT | 0,60 / 0,70 / 0,80 / 0,55 | 0,35 / 0,40 / 0,45 / 0,35 | 0,80 / 0,95 / 1,10 / 1,25 | 0,25 / 0,30 / 0,35 / 0,35 | 0,035 / 0,040 / 0,045 / 0,050 | 0 / 0 / 0 / 0,030 | 0 / 0 / 0 / 0,030 | 0,0 | 
| `TBM_3` | 3 Thn | S1 / S2 / S3 / GAMBUT | 0,85 / 0,95 / 1,05 / 0,75 | 0,45 / 0,50 / 0,60 / 0,45 | 1,15 / 1,30 / 1,50 / 1,70 | 0,35 / 0,40 / 0,45 / 0,45 | 0,045 / 0,050 / 0,060 / 0,065 | 0 / 0 / 0 / 0,035 | 0 / 0 / 0 / 0,035 | 8,0 / 6,5 / 5,0 / 6,0 | 
| `TM_MUDA` | 4–7 Thn | S1 / S2 / S3 / GAMBUT | 1,05 / 1,15 / 1,25 / 0,90 | 0,55 / 0,60 / 0,70 / 0,55 | 1,45 / 1,65 / 1,85 / 2,10 | 0,40 / 0,45 / 0,50 / 0,50 | 0,050 / 0,060 / 0,070 / 0,080 | 0 / 0 / 0 / 0,040 | 0 / 0 / 0 / 0,040 | 24,0 / 21,0 / 17,5 / 19,0 | 
| `TM_DEWASA` | 8–14 Thn | S1 / S2 / S3 / GAMBUT | 1,20 / 1,35 / 1,45 / 1,00 | 0,65 / 0,70 / 0,80 / 0,60 | 1,75 / 1,95 / 2,15 / 2,40 | 0,45 / 0,50 / 0,60 / 0,55 | 0,060 / 0,070 / 0,080 / 0,090 | 0 / 0 / 0 / 0,050 | 0 / 0 / 0 / 0,050 | 30,0 / 26,0 / 21,0 / 23,0 | 
| `TM_TUA` | \>14 Thn | S1 / S2 / S3 / GAMBUT | 1,05 / 1,15 / 1,25 / 0,85 | 0,55 / 0,60 / 0,65 / 0,50 | 1,50 / 1,70 / 1,85 / 2,10 | 0,40 / 0,45 / 0,50 / 0,45 | 0,050 / 0,060 / 0,065 / 0,075 | 0 / 0 / 0 / 0,040 | 0 / 0 / 0 / 0,040 | 25,0 / 21,5 / 17,5 / 19,0 | 

### 4.2 Persamaan Deterministik & Aturan Kalibrasi 

1. **Pengali Faktor Lingkungan & LSU:**

   * $F_{\text{leach}} = 1,10$ jika `PASIR_SPODOSOL` atau $\text{lereng} > 15\%$ (berlaku pada $\text{N}$ dan $\text{K}_2\text{O}$); selain itu $1,00$.

   * $M_{\text{LSU}}$ (Mode Pro): $\text{Normal} = 1,00$; $\text{Defisit LSU} = 1,25$; $\text{Surplus LSU} = 0,80$.

   * $\text{Kredit Jangkos}$ ($\ge 30\text{ ton/ha}$): mengurangi $\text{N} = 0,18\text{ kg}$, $\text{K}_2\text{O} = 0,72\text{ kg}$, dan $\text{MgO} = 0,09\text{ kg/pkk/thn}$.

   * $F_{\text{bibit}}$: jika bibit **non-sertifikat** $= 0,90$; jika bersertifikat $= 1,00$.

2. **Dosis Hara Murni Final (**$\text{kg/pkk/thn}$**, dibulatkan 3 desimal):**

   $$
   \text{N}_{\text{Final}} = \text{ROUND}\Big(\max\big(0,\ (\text{N}_{\text{Basis}} \times F_{\text{leach}} \times M_{\text{LSU,N}}) - \text{Kredit\_N}\big) \times F_{\text{bibit}},\ 3\Big)
   $$

   $$
   \text{P}_2\text{O}_{5,\text{Final}} = \text{ROUND}\Big(\text{P}_2\text{O}_{5,\text{Basis}} \times F_{\text{bibit}},\ 3\Big)
   $$

   $$
   \text{K}_2\text{O}_{\text{Final}} = \text{ROUND}\Big(\max\big(0,\ (\text{K}_2\text{O}_{\text{Basis}} \times F_{\text{leach}} \times M_{\text{LSU,K}}) - \text{Kredit\_K}\big) \times F_{\text{bibit}},\ 3\Big)
   $$

   $$
   \text{MgO}_{\text{Final}} = \text{ROUND}\Big(\max\big(0,\ \text{MgO}_{\text{Basis}} - \text{Kredit\_Mg}\big) \times F_{\text{bibit}},\ 3\Big)
   $$

   $$
   \text{B}_2\text{O}_{3,\text{Final}} = \text{ROUND}\Big(\text{B}_2\text{O}_{3,\text{Basis}} \times F_{\text{bibit}},\ 3\Big)
   $$

3. **Pemilihan Sumber Magnesium & Konversi Pupuk Fisik:**

   * Lahan **Mineral standar**: gunakan **Dolomit (18% MgO)** ($\text{Dolomit} = \text{ROUND}(\text{MgO}_{\text{Final}} / 0,18,\ 2)$).

   * Lahan **GAMBUT** atau **Mode Pro LSU aktif**: beralih otomatis ke **Kieserite (27% MgO)** ($\text{Kieserite} = \text{ROUND}(\text{MgO}_{\text{Final}} / 0,27,\ 2)$).

   * $\text{Urea} = \text{ROUND}(\text{N}_{\text{Final}} / 0,46,\ 2)$; $\text{RP} = \text{ROUND}(\text{P}_2\text{O}_{5,\text{Final}} / 0,28,\ 2)$ (atau $\text{TSP} = \text{P}_2\text{O}_{5,\text{Final}} / 0,46$); $\text{MOP} = \text{ROUND}(\text{K}_2\text{O}_{\text{Final}} / 0,60,\ 2)$; $\text{Borate46} = \text{ROUND}(\text{B}_2\text{O}_{3,\text{Final}} / 0,46,\ 3)$.

   * Konversi Boron Elemental ke Oksida (saat memakai NPK bertanda `% B` elemental seperti DGW 0,65% B): $\text{B}_2\text{O}_3 = \text{B}_{\text{elemental}} \times 3,22$.

   * $\text{Total\_Sak\_50kg} = \text{ROUNDUP}\big((\text{Total\_Pupuk\_Pkk} \times \text{Luas\_ha} \times \text{SPH}) / 50,\ 0\big)$.

### 4.3 Benchmark Neraca Hara Target Tinggi 12 Blok 

#### A. Skema Pupuk Tunggal (kg/pkk; Borax dalam g/pkk)

| Blok | Varietas | Tipologi Lahan | Target TBS | Pola Split | Urea / TSP / MOP / Dolomit / Borax (Thn) | R1 (Urea / TSP / MOP / Dol / Borax) | R3 (Jika 3×) | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **BLK-01** | PPKS Yangambi | Datar ($<8^\circ$) | 40,0 t/ha | 2× (50:50) | 4,50 / 2,00 / 4,65 / 3,75 / 125 g | 2,25 / 1,00 / 2,325 / 1,875 / 62,5 g | — | 
| **BLK-02** | PPKS Yangambi | Bukit ($8\text{–}15^\circ$) | 34,0 t/ha | 3× (35:35:30) | 3,80 / 1,75 / 3,95 / 3,25 / 100 g | 1,33 / 0,613 / 1,383 / 1,138 / 35 g | 1,14 / 0,524 / 1,184 / 0,974 / 30 g | 
| **BLK-03** | PPKS Yangambi | Teras ($>15^\circ$) | 30,0 t/ha | 3× (35:35:30) | 3,40 / 1,50 / 3,50 / 3,00 / 100 g | 1,19 / 0,525 / 1,225 / 1,050 / 35 g | 1,02 / 0,450 / 1,050 / 0,900 / 30 g | 
| **BLK-04** | PPKS Simalungun | Datar ($<8^\circ$) | 38,0 t/ha | 2× (50:50) | 4,15 / 1,90 / 4,40 / 4,00 / 125 g | 2,075 / 0,95 / 2,20 / 2,00 / 62,5 g | — | 
| **BLK-05** | PPKS Simalungun | Bukit ($8\text{–}15^\circ$) | 32,5 t/ha | 3× (35:35:30) | 3,55 / 1,65 / 3,80 / 3,50 / 100 g | 1,243 / 0,578 / 1,33 / 1,225 / 35 g | 1,064 / 0,494 / 1,14 / 1,05 / 30 g | 
| **BLK-06** | PPKS Simalungun | Teras ($>15^\circ$) | 28,5 t/ha | 3× (35:35:30) | 3,15 / 1,50 / 3,30 / 3,15 / 100 g | 1,103 / 0,525 / 1,155 / 1,103 / 35 g | 0,944 / 0,450 / 0,99 / 0,944 / 30 g | 
| **BLK-07** | BL1 (Lonsum) | Datar ($<8^\circ$) | 37,5 t/ha | 2× (50:50) | 4,20 / 2,25 / 4,25 / 3,50 / 125 g | 2,10 / 1,125 / 2,125 / 1,75 / 62,5 g | — | 
| **BLK-08** | BL1 (Lonsum) | Bukit ($8\text{–}15^\circ$) | 32,0 t/ha | 3× (35:35:30) | 3,60 / 1,90 / 3,65 / 3,05 / 100 g | 1,26 / 0,665 / 1,278 / 1,068 / 35 g | 1,08 / 0,570 / 1,094 / 0,914 / 30 g | 
| **BLK-09** | BL1 (Lonsum) | Teras ($>15^\circ$) | 28,0 t/ha | 3× (35:35:30) | 3,15 / 1,65 / 3,20 / 2,80 / 100 g | 1,103 / 0,578 / 1,120 / 0,980 / 35 g | 0,944 / 0,494 / 0,960 / 0,840 / 30 g | 
| **BLK-10** | BL7 (Lonsum) | Datar ($<8^\circ$) | 38,5 t/ha | 2× (50:50) | 4,20 / 1,90 / 4,50 / 4,00 / 125 g | 2,10 / 0,95 / 2,25 / 2,00 / 62,5 g | — | 
| **BLK-11** | BL7 (Lonsum) | Bukit ($8\text{–}15^\circ$) | 33,0 t/ha | 3× (35:35:30) | 3,60 / 1,65 / 3,85 / 3,50 / 100 g | 1,26 / 0,578 / 1,348 / 1,225 / 35 g | 1,08 / 0,494 / 1,154 / 1,05 / 30 g | 
| **BLK-12** | BL7 (Lonsum) | Teras ($>15^\circ$) | 29,0 t/ha | 3× (35:35:30) | 3,20 / 1,50 / 3,40 / 3,15 / 100 g | 1,12 / 0,525 / 1,19 / 1,103 / 35 g | 0,96 / 0,450 / 1,02 / 0,944 / 30 g | 

#### B. Skema Majemuk NPK 13-6-27-4+0,65B + Pelengkap (kg/pkk/thn)

| Blok | Varietas & Tipologi | Pola Split | NPK 13-6-27 | Urea Tamb. | TSP Tamb. | MOP Tamb. | Dolomit | R1 (NPK / Urea / TSP / MOP / Dol) | R3 (Jika 3×) | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **BLK-01** | Yangambi | Datar | 2× | 5,00 | 3,09 | 1,35 | 2,40 | 3,75 | 2,50 / 1,545 / 0,675 / 1,20 / 1,875 | 
| **BLK-02** | Yangambi | Bukit | 3× | 4,25 | 2,60 | 1,19 | 2,04 | 3,25 | 1,488 / 0,91 / 0,417 / 0,714 / 1,138 | 
| **BLK-03** | Yangambi | Teras | 3× | 3,75 | 2,34 | 1,01 | 1,81 | 3,00 | 1,313 / 0,819 / 0,354 / 0,634 / 1,050 | 
| **BLK-04** | Simalungun | Datar | 2× | 4,75 | 2,81 | 1,28 | 2,26 | 4,00 | 2,375 / 1,405 / 0,640 / 1,13 / 2,000 | 
| **BLK-05** | Simalungun | Bukit | 3× | 4,10 | 2,39 | 1,12 | 1,96 | 3,50 | 1,435 / 0,837 / 0,392 / 0,686 / 1,225 | 
| **BLK-06** | Simalungun | Teras | 3× | 3,60 | 2,13 | 1,03 | 1,68 | 3,15 | 1,260 / 0,746 / 0,361 / 0,588 / 1,103 | 
| **BLK-07** | BL1 | Datar | 2× | 4,70 | 2,87 | 1,64 | 2,14 | 3,50 | 2,350 / 1,435 / 0,820 / 1,07 / 1,750 | 
| **BLK-08** | BL1 | Bukit | 3× | 4,00 | 2,47 | 1,38 | 1,85 | 3,05 | 1,400 / 0,865 / 0,483 / 0,648 / 1,068 | 
| **BLK-09** | BL1 | Teras | 3× | 3,50 | 2,16 | 1,20 | 1,63 | 2,80 | 1,225 / 0,756 / 0,420 / 0,571 / 0,980 | 
| **BLK-10** | BL7 | Datar | 2× | 4,80 | 2,84 | 1,27 | 2,34 | 4,00 | 2,400 / 1,420 / 0,635 / 1,17 / 2,000 | 
| **BLK-11** | BL7 | Bukit | 3× | 4,15 | 2,43 | 1,11 | 1,98 | 3,50 | 1,453 / 0,851 / 0,389 / 0,693 / 1,225 | 
| **BLK-12** | BL7 | Teras | 3× | 3,65 | 2,17 | 1,02 | 1,76 | 3,15 | 1,278 / 0,760 / 0,357 / 0,616 / 1,103 | 

### 4.4 Tata Kelola Spasial & Bukti 

* **Topografi Pilot Terverifikasi:**

  * `KAMANG_L1` ($5,7270\text{ ha}$): mean slope $14,51^\circ$ (didominasi lereng curam $>15^\circ$ sebesar $42,11\%$, $8\text{–}15^\circ$ sebesar $33,74\%$, $<8^\circ$ sebesar $24,15\%$).

  * `KAMANG_L2` ($28,8317\text{ ha}$): mean slope $4,69^\circ$ (didominasi lahan datar $<8^\circ$ sebesar $82,58\%$, $8\text{–}15^\circ$ sebesar $16,15\%$, $>15^\circ$ sebesar $1,27\%$).

* **Iklim Regional BMKG:** `SUMBAR_09` ($2.507\text{ mm/thn}$) & `SUMBAR_10` ($2.454\text{ mm/thn}$; puncak Nov–Des, relatif kering Jun–Sep).

* **Status Koefisien Losses:** Dari 87 hipotesis (29 jalur $\times$ 3 kelas lahan), **45 berstatus *provisional/context only***, **42 berstatus *evidence gap/blocked***, dan **0 koefisien aktif**. Jangan mengubah koefisien losses menjadi pengali otomatis sebelum validasi sampling tanah (kedalaman `0–20`, `20–40`, `40–60 cm`) selesai.

* **Evidence-Gated Chemical Lock:**

  * Skor Bukti $< 50\% \rightarrow$ `LOCKED_SAFE_MODE` (hanya dosis konservatif/blanket aman).

  * Skor Bukti $50\text{–}79\% \rightarrow$ `PROVISIONAL_HYPOTHESIS` (wajib tampilkan daftar data yang belum terverifikasi).

  * Skor Bukti $\ge 80\% \rightarrow$ `VERIFIED_UNLOCKED` (rekomendasi penuh terbuka).

## 5. GUARDRAILS AGRONOMI, JEDA KIMIAWI & PENGAMAN AI

| Pupuk A | Pupuk B | Jeda Minimal | Level Risiko | Alasan Agronomis & Kimiawi | 
| ----- | ----- | ----- | ----- | ----- | 
| **DOLOMIT** | **UREA** | **21 hari** | `HIGH_BLOCK` | Reaksi alkalin Dolomit mengubah amonium Urea menjadi gas amonia ($\text{NH}_3$) yang menguap. | 
| **DOLOMIT** | **ZA** | **21 hari** | `HIGH_BLOCK` | Karbonat pada Dolomit bereaksi dengan amonium sulfat menyebabkan volatilisasi amonia. | 
| **DOLOMIT** | **RP** | **14 hari** | `MEDIUM_WARN` | Kenaikan pH lokal akibat Dolomit menghambat pelarutan Rock Phosphate yang butuh kondisi masam. | 
| **BORATE_46** | **UREA** | **0 hari** | `NO_PHYSICAL_MIX` | Boleh ditabur hari yang sama di piringan, tetapi **DILARANG dicampur kering** dalam satu wadah (higroskopis/menggumpal). | 

**Aturan Keras Anti-Halusinasi Tambahan:**

1. **Produk Khusus:** Dilarang menyalin grade `DGW NPK 13-6-27-4+0,65B` ke `PUSRI NPK Fusion` (belum terverifikasi). `Samhumat Basic Compound` (pH 8,8) hanya memberi kredit $\text{P}_2\text{O}_5\ 5\%$, $\text{K}_2\text{O}\ 5\%$, dan $\text{CaO}\ 3\%$ (tanpa N, MgO, atau B) dan dilarang dicampur rutin dengan Urea.

2. **Larangan Angka Tak Tervalidasi:** Jangan menggunakan klaim volatilisasi $\text{NH}_3$ `25%–45%` atau ambang batas hujan universal `40 mm/hari`. Hindari aplikasi saat hujan intens/aliran permukaan aktif atau saat kekeringan berkepanjangan ($<100\text{ mm/bln}$ selama $>2\text{ bulan}$).