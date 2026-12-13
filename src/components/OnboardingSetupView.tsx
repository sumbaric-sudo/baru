import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  CloudRain,
  Compass,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  ShieldCheck,
  Sprout,
  Sun,
  X,
} from 'lucide-react';
import type { UserCoordinates } from '../store/useFarmStore';
import { GardenLocationPicker } from './GardenLocationPicker';
import { IdentityPresetChips } from './IdentityPresetChips';
import {
  PRESET_FARMER_GROUP_OPTIONS,
  PRESET_VILLAGE_OPTIONS,
} from '../utils/approvalUtils';
import { parseLocaleNumber, round2 } from '../utils/formHelpers';
import {
  analyzeOpenMeteoDailySeries,
  classifyWeatherForecast,
} from '../utils/weatherEngine';
import type {
  BlockProfile,
  SeedStatus,
  SoilType,
  Topography,
  TreatmentCohort,
  WeatherWindowStatus,
} from '../types/agronomy';

interface OnboardingSetupViewProps {
  initialCloudLoaded: boolean;
  locationConfigured: boolean;
  hasBlocks: boolean;
  userDisplayName: string;
  userEmail: string;
  initialFullName?: string;
  initialVillageName?: string;
  initialFarmerGroup?: string;
  isFirebaseAdmin: boolean;
  initialCoords: UserCoordinates | null;
  syncErrorMessage?: string;
  onClearSyncError?: () => void;
  onCompleteLocation: (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number,
    coords: UserCoordinates | null
  ) => void;
  onCreateBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
  onBackToLocation?: () => void;
  onOpenResearcherAuth: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  accountActionBusy?: boolean;
}

interface WeatherPreview {
  status: WeatherWindowStatus;
  rainfall7d: number;
  dryDays: number;
  coords: UserCoordinates | null;
  sourceLabel: string;
}

export const OnboardingSetupView: React.FC<OnboardingSetupViewProps> = ({
  initialCloudLoaded,
  locationConfigured,
  hasBlocks,
  userDisplayName,
  userEmail,
  initialFullName,
  initialVillageName,
  initialFarmerGroup,
  isFirebaseAdmin,
  initialCoords,
  syncErrorMessage,
  onClearSyncError,
  onCompleteLocation,
  onCreateBlock,
  onBackToLocation,
  onOpenResearcherAuth,
  onSwitchAccount,
  onSignOut,
  accountActionBusy = false,
}) => {
  // Step 1: Location & Weather state
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [locError, setLocError] = useState('');
  const [weatherPreview, setWeatherPreview] = useState<WeatherPreview | null>(null);
  const [showManualWeather, setShowManualWeather] = useState(false);

  // Step 2: Garden Info state
  const [farmerName, setFarmerName] = useState(initialFullName || userDisplayName || '');
  const [blockName, setBlockName] = useState('');
  const [villageName, setVillageName] = useState(initialVillageName || '');
  const [groupCode, setGroupCode] = useState(initialFarmerGroup || '');
  const [cohort, setCohort] = useState<TreatmentCohort>('PERLAKUAN_PMH_UTAMA');
  const [areaHa, setAreaHa] = useState('');
  const [totalPalms, setTotalPalms] = useState('');
  const [plantingYear, setPlantingYear] = useState('');
  const [plantingMonth, setPlantingMonth] = useState('');
  const [soilType, setSoilType] = useState<SoilType>('pmk');
  const [topography, setTopography] = useState<Topography>('flat');
  const [seedStatus, setSeedStatus] = useState<SeedStatus>('certified');
  const [coords, setCoords] = useState<UserCoordinates | null>(initialCoords);
  const [formError, setFormError] = useState('');

  const isMountedRef = useRef(true);
  const weatherAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      weatherAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (initialCoords) {
      setCoords((prev) => prev ?? initialCoords);
    }
  }, [initialCoords]);

  useEffect(() => {
    if (initialFullName) {
      setFarmerName((prev) => (!prev || prev === userDisplayName ? initialFullName : prev));
    }
    if (initialVillageName) {
      setVillageName((prev) => prev || initialVillageName);
    }
    if (initialFarmerGroup) {
      setGroupCode((prev) => (!prev ? initialFarmerGroup : prev));
    }
  }, [initialFullName, initialVillageName, initialFarmerGroup, userDisplayName]);

  if (!initialCloudLoaded) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#1B4332] text-white flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-extrabold text-[#0F172A]">Buku Pakar Sawit</h1>
          <p className="text-sm text-slate-600">
            Menyiapkan data kebun dan profil akun Google Anda...
          </p>
        </div>
      </div>
    );
  }

  const handleActivateLocation = () => {
    setLocError('');
    if (!navigator.geolocation) {
      setLocError(
        'Browser Anda tidak mendukung GPS otomatis. Silakan pilih kondisi cuaca setempat secara manual di bawah.'
      );
      setShowManualWeather(true);
      return;
    }

    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (!isMountedRef.current) return;
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        const resolvedCoords = { lat, lng };
        setCoords(resolvedCoords);

        weatherAbortRef.current?.abort();
        const controller = new AbortController();
        weatherAbortRef.current = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 7000);

        try {
          const url = `/api/weather?lat=${encodeURIComponent(lat.toFixed(5))}&lng=${encodeURIComponent(lng.toFixed(5))}`;
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) throw new Error('Gagal mengambil data curah hujan');
          const data = (await res.json()) as {
            times?: string[];
            precipitation_sum?: Array<number | null>;
            precipitation_probability_max?: Array<number | null>;
          };
          if (!isMountedRef.current) return;
          const summary = analyzeOpenMeteoDailySeries(
            Array.isArray(data.times) ? data.times : [],
            Array.isArray(data.precipitation_sum) ? data.precipitation_sum : [],
            Array.isArray(data.precipitation_probability_max)
              ? data.precipitation_probability_max
              : []
          );
          const classified = classifyWeatherForecast(summary);
          setWeatherPreview({
            status: classified.status,
            rainfall7d: Math.round(summary.rainfallPast7dMm),
            dryDays: summary.dryDaysConsecutive,
            coords: resolvedCoords,
            sourceLabel: `Deteksi otomatis cuaca setempat (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          });
        } catch {
          if (!isMountedRef.current) return;
          // GPS succeeded, weather API unreachable or timed out -> never fake OPTIMAL
          setWeatherPreview({
            status: 'UNKNOWN',
            rainfall7d: 0,
            dryDays: 0,
            coords: resolvedCoords,
            sourceLabel: `Lokasi GPS aktif (${lat.toFixed(4)}, ${lng.toFixed(4)}) — cuaca gagal diambil`,
          });
          setLocError(
            'Koneksi ke layanan cuaca gagal atau timeout. Aplikasi tidak menggunakan nilai perkiraan aman palsu. Silakan coba muat ulang cuaca atau pilih kondisi cuaca lapangan secara manual di bawah.'
          );
          setShowManualWeather(true);
        } finally {
          window.clearTimeout(timeoutId);
          if (weatherAbortRef.current === controller) {
            weatherAbortRef.current = null;
          }
          if (isMountedRef.current) {
            setDetectingLoc(false);
          }
        }
      },
      () => {
        if (!isMountedRef.current) return;
        setDetectingLoc(false);
        setLocError(
          'Izin lokasi ditolak atau GPS tidak tersedia. Anda dapat memilih kondisi cuaca kebun saat ini secara manual.'
        );
        setShowManualWeather(true);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleConfirmWeather = () => {
    if (!weatherPreview) return;
    onCompleteLocation(
      weatherPreview.status,
      weatherPreview.rainfall7d,
      weatherPreview.dryDays,
      weatherPreview.coords
    );
  };

  const handleSelectManualWeather = (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number
  ) => {
    onCompleteLocation(status, rainfall7d, dryDays, coords);
  };

  const handleSubmitGarden = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanFarmer = farmerName.trim();
    const cleanBlock = blockName.trim();
    const cleanVillage = villageName.trim();
    const cleanGroup = groupCode.trim();
    const areaNumRaw = parseLocaleNumber(areaHa);
    const areaNum = Number.isFinite(areaNumRaw) ? round2(areaNumRaw) : Number.NaN;
    const palmsRaw = parseLocaleNumber(totalPalms);
    const palmsNum = Math.round(palmsRaw);
    const yearRaw = parseLocaleNumber(plantingYear);
    const yearNum = Math.round(yearRaw);

    if (!cleanFarmer || cleanFarmer.length > 120) {
      setFormError('Nama pemilik kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanBlock || cleanBlock.length > 120) {
      setFormError('Nama blok / kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanVillage || cleanVillage.length > 120) {
      setFormError('Nama desa / kecamatan kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanGroup || cleanGroup.length > 64) {
      setFormError('Kelompok tani / KUD wajib diisi (maksimal 64 karakter).');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum < 0.01 || areaNum > 10000) {
      setFormError('Luas lahan (Ha) harus antara 0,01 sampai 10.000 ha.');
      return;
    }
    if (!Number.isFinite(palmsRaw) || palmsNum < 1 || palmsNum > 1000000) {
      setFormError('Jumlah pokok sawit wajib antara 1 sampai 1.000.000 pohon.');
      return;
    }
    if (!Number.isFinite(yearRaw) || yearNum < 1970 || yearNum > 2100) {
      setFormError('Tahun tanam harus antara 1970 hingga 2100.');
      return;
    }

    onCreateBlock({
      farmer_name: cleanFarmer.slice(0, 120),
      village_name: cleanVillage.slice(0, 120),
      farmer_group_code: cleanGroup.slice(0, 64),
      treatment_cohort: cohort,
      block_name: cleanBlock.slice(0, 120),
      area_ha: areaNum,
      planting_year: yearNum,
      planting_month: plantingMonth ? Number(plantingMonth) : null,
      total_palms: palmsNum,
      soil_type: soilType,
      topography,
      seed_status: seedStatus,
      center_lat: coords?.lat ?? null,
      center_lng: coords?.lng ?? null,
    });
  };

  const stepNumber = !locationConfigured ? 1 : 2;
  const totalSteps = hasBlocks ? 1 : 2;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between px-4 md:px-8 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] md:pt-[calc(2rem+env(safe-area-inset-top))] md:pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="max-w-2xl w-full mx-auto space-y-5 my-auto">
        {/* Top account bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2 font-semibold min-w-0">
            <img
              src="/app-mark.png"
              alt=""
              width={24}
              height={24}
              className="w-6 h-6 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shrink-0"
            />
            <span className="text-[#1B4332] font-extrabold shrink-0">Buku Pakar Sawit</span>
            <span aria-hidden="true">·</span>
            <span className="break-all">{userEmail || userDisplayName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFirebaseAdmin && (
              <button
                type="button"
                onClick={onOpenResearcherAuth}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-bold flex items-center gap-1.5 text-left"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pemantauan Peneliti / Owner</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchAccount}
              disabled={accountActionBusy}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#2D6A4F]/35 bg-emerald-50/70 hover:bg-emerald-100/80 disabled:opacity-60 font-semibold text-[#1B4332] flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ganti Akun</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              disabled={accountActionBusy}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-60 font-semibold text-slate-700 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {syncErrorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#9B2226]"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="break-words whitespace-normal">{syncErrorMessage}</span>
            </div>
            {onClearSyncError && (
              <button
                type="button"
                onClick={onClearSyncError}
                aria-label="Tutup pemberitahuan galat"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-red-100 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Progress indicator */}
        <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#2D6A4F]">
                Langkah {stepNumber} dari {totalSteps}
              </div>
              <h1 className="text-xl md:text-2xl font-extrabold text-[#0F172A] mt-0.5">
                {!locationConfigured
                  ? 'Aktifkan Lokasi & Kondisi Cuaca Setempat'
                  : 'Lengkapi Data Informasi Kebun Anda'}
              </h1>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-[#2D6A4F]/30 text-[#1B4332] flex items-center justify-center shrink-0">
              {!locationConfigured ? (
                <MapPin className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Sprout className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
          </div>

          {!locationConfigured ? (
            /* STEP 1: LOCATION & WEATHER */
            <div className="space-y-5">
              <p className="text-sm text-slate-700 leading-relaxed">
                Izinkan akses lokasi agar aplikasi otomatis membaca curah hujan 7 hari terakhir di wilayah kebun Anda dan menyesuaikan jendela waktu pemupukan (<em>Weather Gatekeeper</em>).
              </p>

              {!weatherPreview ? (
                <button
                  type="button"
                  onClick={handleActivateLocation}
                  disabled={detectingLoc}
                  className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors"
                >
                  {detectingLoc ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>Mendeteksi Lokasi &amp; Cuaca Setempat...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-5 h-5" aria-hidden="true" />
                      <span>Aktifkan Lokasi &amp; Cek Cuaca Setempat</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border-[1.5px] p-4 space-y-2 ${
                      weatherPreview.status === 'OPTIMAL'
                        ? 'bg-emerald-50 border-[#2D6A4F] text-[#1B4332]'
                        : weatherPreview.status === 'DELAY_HEAVY_RAIN'
                        ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                        : weatherPreview.status === 'UNKNOWN'
                        ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                        : 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase">
                      {weatherPreview.sourceLabel}
                    </div>
                    <div className="text-base font-extrabold">
                      {weatherPreview.status === 'OPTIMAL'
                        ? 'Cuaca Optimal untuk Pemupukan'
                        : weatherPreview.status === 'DELAY_HEAVY_RAIN'
                        ? 'Peringatan Hujan Lebat — Tunda Pemupukan'
                        : weatherPreview.status === 'UNKNOWN'
                        ? 'Status Cuaca Belum Terverifikasi (Offline / Timeout)'
                        : 'Peringatan Lahan Kering — Tunda Pemupukan'}
                    </div>
                    <div className="text-sm tabular-nums">
                      {weatherPreview.status === 'UNKNOWN' ? (
                        <span>
                          Data curah hujan 7 hari terakhir belum berhasil diambil. Cek kondisi lahan secara langsung sebelum menabur pupuk atau menyemprot.
                        </span>
                      ) : (
                        <>
                          Curah hujan 7 hari terakhir: <strong>{weatherPreview.rainfall7d} mm</strong> · Hari kering berturut-turut: <strong>{weatherPreview.dryDays} hari</strong>
                        </>
                      )}
                    </div>
                  </div>

                  {weatherPreview.status === 'UNKNOWN' && (
                    <button
                      type="button"
                      onClick={handleActivateLocation}
                      disabled={detectingLoc}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#1B4332] bg-emerald-50 hover:bg-emerald-100/80 disabled:opacity-60 text-[#1B4332] text-sm font-bold flex items-center justify-center gap-2"
                    >
                      {detectingLoc ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Compass className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Coba Muat Ulang Cuaca</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleConfirmWeather}
                    className={`w-full min-h-[52px] px-5 py-3 rounded-xl text-sm sm:text-base font-bold flex items-center justify-center gap-2 ${
                      weatherPreview.status === 'UNKNOWN'
                        ? 'border-[1.5px] border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A]'
                        : 'bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>
                      {weatherPreview.status === 'UNKNOWN'
                        ? 'Lanjut dengan Status Belum Terverifikasi'
                        : hasBlocks
                        ? 'Gunakan Cuaca Ini & Masuk ke Aplikasi'
                        : 'Lanjut Isi Informasi Kebun'}
                    </span>
                  </button>
                </div>
              )}

              {locError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#B58328] text-xs sm:text-sm font-medium text-[#7A5512]"
                >
                  {locError}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowManualWeather((v) => !v)}
                  className="text-xs font-bold text-[#1B4332] underline"
                >
                  {showManualWeather
                    ? 'Sembunyikan pilihan cuaca manual'
                    : 'Atau pilih kondisi cuaca setempat secara manual'}
                </button>

                {showManualWeather && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('OPTIMAL', 54, 2)}
                      className="min-h-[52px] p-3 rounded-xl border-[1.5px] border-[#2D6A4F] bg-emerald-50/70 hover:bg-emerald-100/70 text-[#1B4332] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lembap / Optimal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('DELAY_HEAVY_RAIN', 148, 0)}
                      className="min-h-[52px] p-3 rounded-xl border-[1.5px] border-[#9B2226] bg-[#FDECEC] hover:bg-red-100 text-[#9B2226] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hujan Lebat (&gt;120 mm)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('DELAY_DROUGHT', 4, 14)}
                      className="min-h-[52px] p-3 rounded-xl border-[1.5px] border-[#B58328] bg-[#FDF6E7] hover:bg-amber-100 text-[#7A5512] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kemarau / Kering</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* STEP 2: GARDEN INFO */
            <form onSubmit={handleSubmitGarden} className="space-y-4">
              {onBackToLocation && (
                <button
                  type="button"
                  onClick={onBackToLocation}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#1B4332] inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ubah Lokasi &amp; Cuaca Setempat</span>
                </button>
              )}
              <p className="text-sm text-slate-700 leading-relaxed">
                Isi data kebun sawit Anda sendiri. Seluruh perhitungan pupuk Dosis Presisi, catatan panen, buku kas, dan Field Log Dokter Sawit akan otomatis menyesuaikan dengan data kebun ini.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="onb-farmer" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Petani / Pemilik Kebun
                  </label>
                  <input
                    id="onb-farmer"
                    type="text"
                    maxLength={120}
                    required
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label htmlFor="onb-block" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Blok / Kebun
                  </label>
                  <input
                    id="onb-block"
                    type="text"
                    maxLength={120}
                    required
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder="Contoh: Blok A - Kebun Utama"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-village" className="block text-xs font-bold text-slate-700 mb-1">
                    Asal Desa / Kecamatan Kebun
                  </label>
                  <input
                    id="onb-village"
                    type="text"
                    maxLength={120}
                    required
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                    placeholder="Pilih di bawah atau ketik manual"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                  />
                  <IdentityPresetChips
                    options={PRESET_VILLAGE_OPTIONS}
                    value={villageName}
                    onSelect={setVillageName}
                    groupLabel="Pilihan cepat asal desa atau kecamatan kebun"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-group" className="block text-xs font-bold text-slate-700 mb-1">
                    Kelompok Tani / KUD
                  </label>
                  <input
                    id="onb-group"
                    type="text"
                    maxLength={64}
                    required
                    value={groupCode}
                    onChange={(e) => setGroupCode(e.target.value)}
                    placeholder="Pilih di bawah atau ketik manual"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                  />
                  <IdentityPresetChips
                    options={PRESET_FARMER_GROUP_OPTIONS}
                    value={groupCode}
                    onSelect={setGroupCode}
                    groupLabel="Pilihan cepat kelompok tani atau KUD"
                  />
                </div>

                <div>
                  <label htmlFor="onb-area" className="block text-xs font-bold text-slate-700 mb-1">
                    Luas Lahan (Hektar)
                  </label>
                  <input
                    id="onb-area"
                    type="number"
                    min="0.01"
                    max="10000"
                    step="any"
                    required
                    value={areaHa}
                    onChange={(e) => setAreaHa(e.target.value)}
                    placeholder="Contoh: 2.0"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="onb-palms" className="block text-xs font-bold text-slate-700 mb-1">
                    Jumlah Pokok Sawit (Pohon)
                  </label>
                  <input
                    id="onb-palms"
                    type="number"
                    min="1"
                    max="1000000"
                    step={1}
                    required
                    value={totalPalms}
                    onChange={(e) => setTotalPalms(e.target.value)}
                    placeholder="Contoh: 272"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="onb-year" className="block text-xs font-bold text-slate-700 mb-1">
                    Tahun Tanam
                  </label>
                  <input
                    id="onb-year"
                    type="number"
                    min="1970"
                    max="2100"
                    step={1}
                    required
                    value={plantingYear}
                    onChange={(e) => setPlantingYear(e.target.value)}
                    placeholder="Contoh: 2018"
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="onb-month" className="block text-xs font-bold text-slate-700 mb-1">
                    Bulan Tanam <span className="font-normal text-slate-500">(ops.)</span>
                  </label>
                  <select
                    id="onb-month"
                    value={plantingMonth}
                    onChange={(e) => setPlantingMonth(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="">Tidak dicatat</option>
                    <option value="1">Januari</option>
                    <option value="2">Februari</option>
                    <option value="3">Maret</option>
                    <option value="4">April</option>
                    <option value="5">Mei</option>
                    <option value="6">Juni</option>
                    <option value="7">Juli</option>
                    <option value="8">Agustus</option>
                    <option value="9">September</option>
                    <option value="10">Oktober</option>
                    <option value="11">November</option>
                    <option value="12">Desember</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-soil" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis Tanah
                  </label>
                  <select
                    id="onb-soil"
                    value={soilType}
                    onChange={(e) => setSoilType(e.target.value as SoilType)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="pmk">PMK / Podsolik Merah Kuning</option>
                    <option value="mineral_fertile">Mineral Subur (Aluvial)</option>
                    <option value="sandy">Tanah Berpasir</option>
                    <option value="peat">Lahan Gambut</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-topo" className="block text-xs font-bold text-slate-700 mb-1">
                    Topografi (°)
                  </label>
                  <select
                    id="onb-topo"
                    value={topography}
                    onChange={(e) => setTopography(e.target.value as Topography)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="flat">Datar (&lt;8°)</option>
                    <option value="undulating">Bergelombang (8–15°)</option>
                    <option value="hilly">Berbukit (&gt;15°)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-seed" className="block text-xs font-bold text-slate-700 mb-1">
                    Asal Bibit
                  </label>
                  <select
                    id="onb-seed"
                    value={seedStatus}
                    onChange={(e) => setSeedStatus(e.target.value as SeedStatus)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="certified">Bibit Unggul Bersertifikat (DxP)</option>
                    <option value="non_certified">Bibit Non-Sertifikat / Asal Tidak Diketahui (75%)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-cohort" className="block text-xs font-bold text-slate-700 mb-1">
                    Program Pendampingan
                  </label>
                  <select
                    id="onb-cohort"
                    value={cohort}
                    onChange={(e) => setCohort(e.target.value as TreatmentCohort)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="PERLAKUAN_PMH_UTAMA">Pemupukan Dosis Presisi</option>
                    <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan</option>
                    <option value="BLOK_KONTROL_SWADAYA">Kebun Swadaya / Mandiri</option>
                  </select>
                </div>
              </div>

              <GardenLocationPicker
                coords={coords}
                onChangeCoords={setCoords}
                helperText="Opsional, namun sangat membantu untuk menandai letak kebun di Google Maps atau memasukkan koordinat lahan secara langsung."
              />

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>Simpan Informasi Kebun &amp; Mulai Aplikasi</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-xs text-slate-500 space-y-1">
          <div className="flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Data kebun Anda tersimpan pribadi pada akun Google Anda sendiri.</span>
          </div>
          <div className="font-medium">
            Created and developed by Pebri Adrianto Prasetia
          </div>
        </div>
      </div>
    </div>
  );
};
