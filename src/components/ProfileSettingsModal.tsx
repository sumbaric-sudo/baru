import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  CloudRain,
  Compass,
  HardDriveDownload,
  HardDriveUpload,
  Loader2,
  LogOut,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sprout,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { BlockProfileUpdates, UserCoordinates } from '../store/useFarmStore';
import type {
  BlockProfile,
  SeedStatus,
  SoilType,
  Topography,
  TreatmentCohort,
  UserRole,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import { GardenLocationPicker } from './GardenLocationPicker';
import { IdentityPresetChips } from './IdentityPresetChips';
import { PWAInstallButton } from './PWAInstallButton';
import {
  PRESET_FARMER_GROUP_OPTIONS,
  PRESET_VILLAGE_OPTIONS,
} from '../utils/approvalUtils';
import { parseLocaleNumber, round2 } from '../utils/formHelpers';
import {
  analyzeOpenMeteoDailySeries,
  classifyWeatherForecast,
} from '../utils/weatherEngine';

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: BlockProfile[];
  activeBlockId: string;
  userDisplayName: string;
  userEmail: string;
  role: UserRole;
  weather: WeatherState;
  userCoords: UserCoordinates | null;
  pendingOutboxCount: number;
  isOffline: boolean;
  lastSyncedAt: string;
  cloudSyncing: boolean;
  accountActionBusy?: boolean;
  onSaveBlockProfile: (blockId: string, updates: BlockProfileUpdates) => void;
  onUpdateWeather: (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number,
    coords?: UserCoordinates | null
  ) => void;
  onResetLocationOnboarding: () => void;
  onSyncNow: () => void;
  onSwitchAccount: () => void;
  onSignOutAccount: () => void;
  onDownloadLocalBackup?: () => void;
  onOpenRestoreBackup?: () => void;
  onDeleteBlock?: (blockId: string) => void;
}

type ModalTab = 'garden' | 'account_weather';

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  isOpen,
  onClose,
  blocks,
  activeBlockId,
  userDisplayName,
  userEmail,
  role,
  weather,
  userCoords,
  pendingOutboxCount,
  isOffline,
  lastSyncedAt,
  cloudSyncing,
  accountActionBusy = false,
  onSaveBlockProfile,
  onUpdateWeather,
  onResetLocationOnboarding,
  onSyncNow,
  onSwitchAccount,
  onSignOutAccount,
  onDownloadLocalBackup,
  onOpenRestoreBackup,
  onDeleteBlock,
}) => {
  const [tab, setTab] = useState<ModalTab>('garden');
  const [editBlockId, setEditBlockId] = useState<string>(activeBlockId || blocks[0]?.id || '');
  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState<string | null>(null);

  // Garden profile form fields
  const [farmerName, setFarmerName] = useState('');
  const [blockName, setBlockName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [cohort, setCohort] = useState<TreatmentCohort>('PERLAKUAN_PMH_UTAMA');
  const [areaHa, setAreaHa] = useState('');
  const [totalPalms, setTotalPalms] = useState('');
  const [plantingYear, setPlantingYear] = useState('');
  const [plantingMonth, setPlantingMonth] = useState('');
  const [soilType, setSoilType] = useState<SoilType>('pmk');
  const [topography, setTopography] = useState<Topography>('flat');
  const [seedStatus, setSeedStatus] = useState<SeedStatus>('certified');
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [formError, setFormError] = useState('');

  // Location & weather re-detection state
  const [weatherCoords, setWeatherCoords] = useState<UserCoordinates | null>(userCoords);
  const [syncWeatherCoordsToBlock, setSyncWeatherCoordsToBlock] = useState(true);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [locNotice, setLocNotice] = useState('');
  const [locError, setLocError] = useState('');

  const selectedBlock = blocks.find((b) => b.id === editBlockId) ?? blocks[0];
  const wasOpenRef = React.useRef(false);
  const populatedBlockIdRef = React.useRef<string>('');
  const isMountedRef = React.useRef(true);
  const isOpenRef = React.useRef(isOpen);
  isOpenRef.current = isOpen;
  const weatherAbortRef = React.useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      weatherAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      weatherAbortRef.current?.abort();
      weatherAbortRef.current = null;
      setDetectingLoc(false);
    }
  }, [isOpen]);

  // Sync active block ONLY when modal opens (closed -> open transition)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTab('garden');
      const targetId = activeBlockId || blocks[0]?.id || '';
      setEditBlockId(targetId);
      const targetBlk = blocks.find((b) => b.id === targetId) ?? blocks[0];
      const fallbackBlockCoords =
        targetBlk && targetBlk.center_lat !== null && targetBlk.center_lng !== null
          ? { lat: targetBlk.center_lat, lng: targetBlk.center_lng }
          : null;
      setWeatherCoords(userCoords ?? fallbackBlockCoords);
      setDetectingLoc(false);
      setFormError('');
      setLocError('');
      setLocNotice('');
      setConfirmDeleteBlockId(null);
      populatedBlockIdRef.current = '';
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, activeBlockId, blocks, userCoords]);

  // Populate form fields on open or when switching selected block inside the modal
  useEffect(() => {
    if (!isOpen || !selectedBlock) return;
    if (populatedBlockIdRef.current === selectedBlock.id) return;
    populatedBlockIdRef.current = selectedBlock.id;
    setFarmerName(selectedBlock.farmer_name);
    setBlockName(selectedBlock.block_name);
    setVillageName(selectedBlock.village_name);
    setGroupCode(selectedBlock.farmer_group_code);
    setCohort(selectedBlock.treatment_cohort);
    setAreaHa(String(selectedBlock.area_ha));
    setTotalPalms(String(selectedBlock.total_palms));
    setPlantingYear(String(selectedBlock.planting_year));
    setPlantingMonth(selectedBlock.planting_month ? String(selectedBlock.planting_month) : '');
    setSoilType(selectedBlock.soil_type);
    setTopography(selectedBlock.topography);
    setSeedStatus(selectedBlock.seed_status);
    setCoords(
      selectedBlock.center_lat !== null && selectedBlock.center_lng !== null
        ? { lat: selectedBlock.center_lat, lng: selectedBlock.center_lng }
        : null
    );
    setFormError('');
  }, [isOpen, selectedBlock]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSaveGarden = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlock) return;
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
      setFormError('Nama petani / pemilik kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanBlock || cleanBlock.length > 120) {
      setFormError('Nama blok / kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanVillage || cleanVillage.length > 120) {
      setFormError('Desa / kecamatan kebun wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanGroup || cleanGroup.length > 64) {
      setFormError('Kelompok tani / KUD wajib diisi (maksimal 64 karakter).');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum < 0.01 || areaNum > 10000) {
      setFormError('Luas lahan wajib berada di antara 0,01 sampai 10.000 hektar.');
      return;
    }
    if (!Number.isFinite(palmsRaw) || palmsNum < 1 || palmsNum > 1000000) {
      setFormError('Jumlah pokok sawit wajib berada di antara 1 sampai 1.000.000 pohon.');
      return;
    }
    if (!Number.isFinite(yearRaw) || yearNum < 1970 || yearNum > 2100) {
      setFormError('Tahun tanam wajib berada di rentang 1970–2100.');
      return;
    }

    onSaveBlockProfile(selectedBlock.id, {
      farmer_name: cleanFarmer,
      village_name: cleanVillage,
      farmer_group_code: cleanGroup,
      treatment_cohort: cohort,
      block_name: cleanBlock,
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
    onClose();
  };

  const applyCoordsAndFetchWeather = async (
    targetCoords: UserCoordinates,
    alsoSyncBlock: boolean
  ) => {
    setLocError('');
    setLocNotice('');
    setDetectingLoc(true);
    const lat = Number(targetCoords.lat.toFixed(5));
    const lng = Number(targetCoords.lng.toFixed(5));
    const resolvedCoords = { lat, lng };
    setWeatherCoords(resolvedCoords);

    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    try {
      const url = `/api/weather?lat=${encodeURIComponent(lat.toFixed(5))}&lng=${encodeURIComponent(lng.toFixed(5))}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Gagal membaca curah hujan lokal');
      const data = (await res.json()) as {
        times?: string[];
        precipitation_sum?: Array<number | null>;
        precipitation_probability_max?: Array<number | null>;
      };
      if (!isMountedRef.current || !isOpenRef.current) return;
      const summary = analyzeOpenMeteoDailySeries(
        Array.isArray(data.times) ? data.times : [],
        Array.isArray(data.precipitation_sum) ? data.precipitation_sum : [],
        Array.isArray(data.precipitation_probability_max)
          ? data.precipitation_probability_max
          : []
      );
      const rainfall7d = Math.round(summary.rainfallPast7dMm);
      const dryDays = summary.dryDaysConsecutive;
      const status = classifyWeatherForecast(summary).status;
      onUpdateWeather(status, rainfall7d, dryDays, resolvedCoords);
      if (alsoSyncBlock && selectedBlock) {
        setCoords(resolvedCoords);
        onSaveBlockProfile(selectedBlock.id, {
          farmer_name: selectedBlock.farmer_name,
          village_name: selectedBlock.village_name,
          farmer_group_code: selectedBlock.farmer_group_code,
          treatment_cohort: selectedBlock.treatment_cohort,
          block_name: selectedBlock.block_name,
          area_ha: selectedBlock.area_ha,
          planting_year: selectedBlock.planting_year,
          planting_month: selectedBlock.planting_month ?? null,
          total_palms: selectedBlock.total_palms,
          soil_type: selectedBlock.soil_type,
          topography: selectedBlock.topography,
          seed_status: selectedBlock.seed_status,
          center_lat: resolvedCoords.lat,
          center_lng: resolvedCoords.lng,
        });
      }
      setLocNotice(
        `Lokasi${alsoSyncBlock && selectedBlock ? ` (${selectedBlock.block_name})` : ''} & cuaca diperbarui (${lat.toFixed(4)}, ${lng.toFixed(4)}) · Curah hujan 7 hari: ${rainfall7d} mm.`
      );
    } catch {
      if (!isMountedRef.current || !isOpenRef.current) return;
      onUpdateWeather('UNKNOWN', 0, 0, resolvedCoords);
      if (alsoSyncBlock && selectedBlock) {
        setCoords(resolvedCoords);
        onSaveBlockProfile(selectedBlock.id, {
          farmer_name: selectedBlock.farmer_name,
          village_name: selectedBlock.village_name,
          farmer_group_code: selectedBlock.farmer_group_code,
          treatment_cohort: selectedBlock.treatment_cohort,
          block_name: selectedBlock.block_name,
          area_ha: selectedBlock.area_ha,
          planting_year: selectedBlock.planting_year,
          planting_month: selectedBlock.planting_month ?? null,
          total_palms: selectedBlock.total_palms,
          soil_type: selectedBlock.soil_type,
          topography: selectedBlock.topography,
          seed_status: selectedBlock.seed_status,
          center_lat: resolvedCoords.lat,
          center_lng: resolvedCoords.lng,
        });
      }
      setLocError(
        `Koordinat lokasi disimpan (${lat.toFixed(4)}, ${lng.toFixed(4)}), tetapi data cuaca gagal diambil (offline/timeout). Status disetel Belum Terverifikasi — pilih kondisi cuaca lapangan secara manual di bawah.`
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (weatherAbortRef.current === controller) {
        weatherAbortRef.current = null;
      }
      if (isMountedRef.current) {
        setDetectingLoc(false);
      }
    }
  };

  const handleRedetectWeather = () => {
    setLocError('');
    setLocNotice('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocError(
        'Browser Anda tidak mendukung GPS otomatis. Silakan pilih di Peta Google Maps atau masukkan koordinat kebun/lahan di bawah.'
      );
      return;
    }

    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isMountedRef.current || !isOpenRef.current) return;
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        void applyCoordsAndFetchWeather({ lat, lng }, syncWeatherCoordsToBlock);
      },
      () => {
        if (!isMountedRef.current || !isOpenRef.current) return;
        setDetectingLoc(false);
        setLocError(
          'Izin GPS ditolak atau tidak tersedia. Silakan pilih titik di Peta Google Maps atau masukkan koordinat lahan di bawah.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white w-full max-w-2xl max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 id="profile-modal-title" className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
              Profil &amp; Data Kebun / Lahan
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Perbaiki data petani, informasi lahan, koordinat peta, atau kondisi lokasi awal jika ada kesalahan input.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela profil"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200 bg-[#F8FAFC] flex items-center gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('garden')}
            className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
              tab === 'garden'
                ? 'bg-[#1B4332] border-[#1B4332] text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Data Kebun &amp; Lahan</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('account_weather')}
            className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
              tab === 'account_weather'
                ? 'bg-[#1B4332] border-[#1B4332] text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Akun &amp; Lokasi Cuaca</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {tab === 'garden' ? (
            !selectedBlock ? (
              <div className="p-6 rounded-xl border border-slate-200 bg-[#F8FAFC] text-center text-sm text-slate-600">
                Belum ada blok kebun yang dapat diedit.
              </div>
            ) : (
              <form onSubmit={handleSaveGarden} className="space-y-4">
                {blocks.length > 1 && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-[#2D6A4F]/30 space-y-1.5">
                    <label
                      htmlFor="profile-block-select"
                      className="block text-xs font-extrabold uppercase tracking-wide text-[#1B4332]"
                    >
                      Pilih Blok Kebun yang Ingin Diubah
                    </label>
                    <select
                      id="profile-block-select"
                      value={selectedBlock.id}
                      onChange={(e) => setEditBlockId(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-bold text-[#0F172A]"
                    >
                      {blocks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.farmer_name} — {b.block_name} ({b.village_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="prof-farmer" className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Petani / Pemilik Kebun
                    </label>
                    <input
                      id="prof-farmer"
                      type="text"
                      maxLength={120}
                      required
                      value={farmerName}
                      onChange={(e) => setFarmerName(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-block" className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Blok / Kebun
                    </label>
                    <input
                      id="prof-block"
                      type="text"
                      maxLength={120}
                      required
                      value={blockName}
                      onChange={(e) => setBlockName(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="prof-village" className="block text-xs font-bold text-slate-700 mb-1">
                      Asal Desa / Kecamatan Kebun
                    </label>
                    <input
                      id="prof-village"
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
                    <label htmlFor="prof-group" className="block text-xs font-bold text-slate-700 mb-1">
                      Kelompok Tani / KUD
                    </label>
                    <input
                      id="prof-group"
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
                    <label htmlFor="prof-area" className="block text-xs font-bold text-slate-700 mb-1">
                      Luas Lahan (Hektar)
                    </label>
                    <input
                      id="prof-area"
                      type="number"
                      min="0.01"
                      max="10000"
                      step="any"
                      required
                      value={areaHa}
                      onChange={(e) => setAreaHa(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-palms" className="block text-xs font-bold text-slate-700 mb-1">
                      Jumlah Pokok Sawit (Pohon)
                    </label>
                    <input
                      id="prof-palms"
                      type="number"
                      min="1"
                      max="1000000"
                      step={1}
                      required
                      value={totalPalms}
                      onChange={(e) => setTotalPalms(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-year" className="block text-xs font-bold text-slate-700 mb-1">
                      Tahun Tanam
                    </label>
                    <input
                      id="prof-year"
                      type="number"
                      min="1970"
                      max="2100"
                      step={1}
                      required
                      value={plantingYear}
                      onChange={(e) => setPlantingYear(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-month" className="block text-xs font-bold text-slate-700 mb-1">
                      Bulan Tanam <span className="font-normal text-slate-500">(opsional, TBM)</span>
                    </label>
                    <select
                      id="prof-month"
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
                    <label htmlFor="prof-soil" className="block text-xs font-bold text-slate-700 mb-1">
                      Jenis Tanah
                    </label>
                    <select
                      id="prof-soil"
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
                    <label htmlFor="prof-topo" className="block text-xs font-bold text-slate-700 mb-1">
                      Topografi Lahan (°)
                    </label>
                    <select
                      id="prof-topo"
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
                    <label htmlFor="prof-seed" className="block text-xs font-bold text-slate-700 mb-1">
                      Asal Bibit
                    </label>
                    <select
                      id="prof-seed"
                      value={seedStatus}
                      onChange={(e) => setSeedStatus(e.target.value as SeedStatus)}
                      className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                    >
                      <option value="certified">Bibit Unggul Bersertifikat (DxP)</option>
                      <option value="non_certified">Bibit Non-Sertifikat / Asal Tidak Diketahui</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="prof-cohort" className="block text-xs font-bold text-slate-700 mb-1">
                      Program Pendampingan
                    </label>
                    <select
                      id="prof-cohort"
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
                  key={selectedBlock.id}
                  coords={coords}
                  onChangeCoords={setCoords}
                  helperText="Ubah titik lokasi kebun dengan GPS, klik di Google Maps, atau ketik koordinat lintang & bujur."
                />

                {coords && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCoords(null)}
                      className="text-xs font-semibold text-slate-600 hover:text-[#9B2226] underline"
                    >
                      Kosongkan koordinat blok ini
                    </button>
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]"
                  >
                    {formError}
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Simpan Perubahan Kebun</span>
                  </button>
                </div>

                {onDeleteBlock && selectedBlock && (
                  <div className="pt-4 border-t border-slate-200">
                    {confirmDeleteBlockId === selectedBlock.id ? (
                      <div className="p-3.5 rounded-xl border border-[#9B2226]/50 bg-[#FDECEC] space-y-2.5">
                        <p className="text-xs font-bold text-[#9B2226]">
                          Hapus blok &ldquo;{selectedBlock.block_name}&rdquo; beserta seluruh catatan panen, pemupukan, kas, dan laporan Dokter Sawit di dalamnya? Jika sedang offline, penghapusan akan masuk antrean sinkronisasi.
                        </p>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBlockId(null)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            data-testid="confirm-delete-block-btn"
                            onClick={() => {
                              onDeleteBlock(selectedBlock.id);
                              setConfirmDeleteBlockId(null);
                              onClose();
                            }}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ya, Hapus Blok Permanen</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-xs text-slate-600">
                          Ingin menghapus blok ini dari daftar kebun Anda?
                        </span>
                        <button
                          type="button"
                          data-testid="delete-block-trigger-btn"
                          onClick={() => setConfirmDeleteBlockId(selectedBlock.id)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#9B2226]/40 bg-white hover:bg-[#FDECEC] text-xs font-bold text-[#9B2226] inline-flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus Blok Ini</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </form>
            )
          ) : (
            /* Tab 2: Account & Location / Weather */
            <div className="space-y-5">
              {/* Google Account Summary */}
              <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#1B4332]">
                    <User className="w-4 h-4" aria-hidden="true" />
                    <span>Akun Google Terdaftar</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700">
                    {role === 'researcher_admin' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                    )}
                    {role === 'researcher_admin' ? 'Peneliti / Owner' : 'Petani Binaan'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Nama Akun Google</div>
                    <div className="font-bold text-[#0F172A] break-words">
                      {userDisplayName || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Email</div>
                    <div className="font-semibold text-[#0F172A] break-all">
                      {userEmail || '—'}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  Nama petani pada laporan agronomi dapat diubah bebas pada tab{' '}
                  <button
                    type="button"
                    onClick={() => setTab('garden')}
                    className="font-bold text-[#1B4332] underline"
                  >
                    Data Kebun &amp; Lahan
                  </button>
                  .
                </p>

                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#0F172A]">
                        {isOffline
                          ? `Mode Offline Aktif · ${pendingOutboxCount} perubahan menunggu sinkron`
                          : pendingOutboxCount > 0
                          ? `Ada ${pendingOutboxCount} perubahan lokal belum tersinkron`
                          : 'Semua data kebun tersinkron ke cloud'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Sinkron terakhir:{' '}
                        {(() => {
                          const d = new Date(lastSyncedAt);
                          return Number.isNaN(d.getTime())
                            ? 'Baru saja'
                            : d.toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              });
                        })()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSyncNow}
                      disabled={cloudSyncing || accountActionBusy}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#2D6A4F]/40 bg-white hover:bg-emerald-50 disabled:opacity-60 text-xs font-bold text-[#1B4332] flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>
                        {isOffline || pendingOutboxCount > 0
                          ? 'Sinkronkan Data Sekarang'
                          : 'Segarkan Data Cloud'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      disabled={cloudSyncing || accountActionBusy}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#2D6A4F] bg-emerald-50/70 hover:bg-emerald-100/80 disabled:opacity-60 text-xs sm:text-sm font-bold text-[#1B4332] flex items-center justify-center gap-2 transition-colors"
                    >
                      {accountActionBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>Ganti Akun Google</span>
                    </button>

                    <button
                      type="button"
                      onClick={onSignOutAccount}
                      disabled={cloudSyncing || accountActionBusy}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#9B2226]/50 bg-[#FDECEC]/80 hover:bg-[#FDECEC] disabled:opacity-60 text-xs sm:text-sm font-bold text-[#9B2226] flex items-center justify-center gap-2 transition-colors"
                    >
                      {accountActionBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>Keluar Akun</span>
                    </button>
                  </div>

                  {(onDownloadLocalBackup || onOpenRestoreBackup) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onDownloadLocalBackup && (
                        <button
                          type="button"
                          onClick={onDownloadLocalBackup}
                          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-[#0F172A] flex items-center justify-center gap-2 transition-colors"
                        >
                          <HardDriveDownload
                            className="w-4 h-4 shrink-0 text-[#1B4332]"
                            aria-hidden="true"
                          />
                          <span>Unduh Cadangan (.json)</span>
                        </button>
                      )}
                      {onOpenRestoreBackup && (
                        <button
                          type="button"
                          onClick={onOpenRestoreBackup}
                          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#1B4332]/40 bg-emerald-50/70 hover:bg-emerald-50 text-xs sm:text-sm font-bold text-[#1B4332] flex items-center justify-center gap-2 transition-colors"
                        >
                          <HardDriveUpload
                            className="w-4 h-4 shrink-0 text-[#1B4332]"
                            aria-hidden="true"
                          />
                          <span>Pulihkan Cadangan (.json)</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <PWAInstallButton variant="panel" />

              {/* Weather & Location Settings */}
              <div className="p-4 rounded-xl border-[1.5px] border-slate-200 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1B4332]">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                      <span>Lokasi &amp; Cuaca Setempat Saat Ini</span>
                    </div>
                    <div className="text-sm font-bold text-[#0F172A] mt-1">
                      {weather.status === 'OPTIMAL'
                        ? 'Lembap / Optimal untuk Pemupukan'
                        : weather.status === 'DELAY_HEAVY_RAIN'
                        ? 'Hujan Lebat (>120 mm) — Tunda Pemupukan'
                        : weather.status === 'UNKNOWN'
                        ? 'Belum Terverifikasi (Cuaca Gagal Dimuat)'
                        : 'Kemarau / Kering — Tunda Pemupukan'}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      {weather.status === 'UNKNOWN' ? (
                        <span>
                          Periksa kondisi cuaca langsung di kebun atau deteksi ulang saat sinyal kembali.
                        </span>
                      ) : (
                        <>
                          Curah hujan 7 hari: <strong>{weather.rainfall_7d_mm} mm</strong> · Hari kering:{' '}
                          <strong>{weather.dry_days_consecutive} hari</strong>
                        </>
                      )}
                      {userCoords && (
                        <>
                          {' · '}GPS:{' '}
                          <span className="font-mono">
                            {userCoords.lat.toFixed(4)}, {userCoords.lng.toFixed(4)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRedetectWeather}
                  disabled={detectingLoc}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  {detectingLoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mendeteksi Lokasi &amp; Curah Hujan...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-4 h-4" aria-hidden="true" />
                      <span>Deteksi Ulang Lokasi GPS &amp; Cuaca Setempat</span>
                    </>
                  )}
                </button>

                <div className="space-y-3 pt-1">
                  <GardenLocationPicker
                    coords={weatherCoords}
                    onChangeCoords={setWeatherCoords}
                    helperText="Pilih titik lokasi kebun/lahan melalui GPS, pilih langsung di Google Maps, atau masukkan koordinat Latitude & Longitude secara manual."
                  />

                  {selectedBlock && (
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncWeatherCoordsToBlock}
                        onChange={(e) => setSyncWeatherCoordsToBlock(e.target.checked)}
                        className="w-4 h-4 accent-[#1B4332] rounded"
                      />
                      <span>
                        Sekaligus perbarui titik koordinat blok aktif ({selectedBlock.block_name})
                      </span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={detectingLoc || !weatherCoords}
                    onClick={() => {
                      if (!weatherCoords) return;
                      void applyCoordsAndFetchWeather(weatherCoords, syncWeatherCoordsToBlock);
                    }}
                    className="w-full min-h-[46px] px-4 py-2 rounded-xl border-[1.5px] border-[#1B4332] bg-emerald-50 hover:bg-emerald-100/80 disabled:opacity-50 disabled:cursor-not-allowed text-[#1B4332] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Terapkan Koordinat Lokasi &amp; Perbarui Cuaca</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-600">
                    Atau pilih kondisi cuaca setempat secara manual:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('OPTIMAL', 54, 2);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Lembap / Optimal (54 mm).');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border-[1.5px] text-xs font-bold flex items-center justify-center gap-1.5 ${
                        weather.status === 'OPTIMAL'
                          ? 'bg-[#1B4332] border-[#1B4332] text-white'
                          : 'bg-emerald-50/70 border-[#2D6A4F] text-[#1B4332]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lembap / Optimal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('DELAY_HEAVY_RAIN', 148, 0);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Hujan Lebat (>120 mm).');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border-[1.5px] text-xs font-bold flex items-center justify-center gap-1.5 ${
                        weather.status === 'DELAY_HEAVY_RAIN'
                          ? 'bg-[#9B2226] border-[#9B2226] text-white'
                          : 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                      }`}
                    >
                      <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hujan Lebat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('DELAY_DROUGHT', 4, 16);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Kemarau / Kering.');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border-[1.5px] text-xs font-bold flex items-center justify-center gap-1.5 ${
                        weather.status === 'DELAY_DROUGHT'
                          ? 'bg-[#B58328] border-[#B58328] text-white'
                          : 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                      }`}
                    >
                      <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kemarau / Kering</span>
                    </button>
                  </div>
                </div>

                {locNotice && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 text-xs font-semibold text-[#1B4332]">
                    {locNotice}
                  </div>
                )}

                {locError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#FDF6E7] border border-[#B58328] text-xs font-semibold text-[#7A5512]"
                  >
                    {locError}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <p className="text-xs text-slate-600">
                    Ingin mengulang layar pengaturan lokasi awal saat login?
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onResetLocationOnboarding();
                      onClose();
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ulangi Pengisian Lokasi Awal</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
