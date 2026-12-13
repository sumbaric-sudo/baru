import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  BlockProfile,
  SeedStatus,
  SoilType,
  Topography,
  TreatmentCohort,
} from '../../types/agronomy';
import { parseLocaleNumber, round2 } from '../../utils/formHelpers';
import {
  PRESET_FARMER_GROUP_OPTIONS,
  PRESET_VILLAGE_OPTIONS,
} from '../../utils/approvalUtils';
import { GardenLocationPicker } from '../GardenLocationPicker';
import { IdentityPresetChips } from '../IdentityPresetChips';

interface AddBlockModalProps {
  onClose: () => void;
  onAddBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
}

export const AddBlockModal: React.FC<AddBlockModalProps> = ({ onClose, onAddBlock }) => {
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newVillageName, setNewVillageName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');
  const [newCohort, setNewCohort] = useState<TreatmentCohort>('PERLAKUAN_PMH_UTAMA');
  const [newBlockName, setNewBlockName] = useState('');
  const [newAreaHa, setNewAreaHa] = useState('');
  const [newPlantingYear, setNewPlantingYear] = useState('');
  const [newPlantingMonth, setNewPlantingMonth] = useState('');
  const [newTotalPalms, setNewTotalPalms] = useState('');
  const [newSoilType, setNewSoilType] = useState<SoilType>('pmk');
  const [newTopography, setNewTopography] = useState<Topography>('flat');
  const [newSeedStatus, setNewSeedStatus] = useState<SeedStatus>('certified');
  const [newLat, setNewLat] = useState<number | null>(null);
  const [newLng, setNewLng] = useState<number | null>(null);
  const [blockError, setBlockError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const areaNumRaw = parseLocaleNumber(newAreaHa);
    const areaNum = Number.isFinite(areaNumRaw) ? round2(areaNumRaw) : Number.NaN;
    const palmsRaw = parseLocaleNumber(newTotalPalms);
    const palmsNum = Math.round(palmsRaw);
    const yearRaw = parseLocaleNumber(newPlantingYear);
    const yearNum = Math.round(yearRaw);

    const cleanFarmer = newFarmerName.trim();
    const cleanVillage = newVillageName.trim();
    const cleanGroup = newGroupCode.trim();
    const cleanBlock = newBlockName.trim();

    if (!cleanFarmer || !cleanVillage || !cleanGroup || !cleanBlock) {
      setBlockError('Lengkapi nama petani, desa, kode kelompok, dan nama blok.');
      return;
    }
    if (cleanFarmer.length > 120 || cleanVillage.length > 120 || cleanBlock.length > 120) {
      setBlockError('Nama petani, desa, dan nama blok masing-masing maksimal 120 karakter.');
      return;
    }
    if (cleanGroup.length > 64) {
      setBlockError('Kode kelompok tani maksimal 64 karakter.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum < 0.01 || areaNum > 10000) {
      setBlockError('Luas lahan wajib antara 0,01 sampai 10.000 ha.');
      return;
    }
    if (!Number.isFinite(palmsRaw) || palmsNum < 1 || palmsNum > 1000000) {
      setBlockError('Jumlah pokok hidup wajib antara 1 sampai 1.000.000 pokok.');
      return;
    }
    if (!Number.isFinite(yearRaw) || yearNum < 1970 || yearNum > 2100) {
      setBlockError('Tahun tanam wajib berada di rentang 1970–2100.');
      return;
    }

    onAddBlock({
      farmer_name: cleanFarmer.slice(0, 120),
      village_name: cleanVillage.slice(0, 120),
      farmer_group_code: cleanGroup.slice(0, 64),
      treatment_cohort: newCohort,
      block_name: cleanBlock.slice(0, 120),
      area_ha: areaNum,
      planting_year: yearNum,
      planting_month: newPlantingMonth ? Number(newPlantingMonth) : null,
      total_palms: palmsNum,
      soil_type: newSoilType,
      topography: newTopography,
      seed_status: newSeedStatus,
      center_lat: newLat,
      center_lng: newLng,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-block-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-white w-full md:max-w-2xl rounded-t-2xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="add-block-title" className="text-lg font-bold text-[#0F172A]">
            Daftarkan Blok Kebun &amp; Identitas Pengabdian Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form tambah blok"
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreateBlock} className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-farmer" className="block text-xs font-bold text-slate-700 mb-1">
                Nama Petani Binaan
              </label>
              <input
                id="nb-farmer"
                type="text"
                maxLength={120}
                placeholder="Contoh: Agus Santoso"
                value={newFarmerName}
                onChange={(e) => setNewFarmerName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="nb-village" className="block text-xs font-bold text-slate-700 mb-1">
                Asal Desa / Kecamatan Kebun
              </label>
              <input
                id="nb-village"
                type="text"
                maxLength={120}
                placeholder="Pilih di bawah atau ketik manual"
                value={newVillageName}
                onChange={(e) => setNewVillageName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
              <IdentityPresetChips
                options={PRESET_VILLAGE_OPTIONS}
                value={newVillageName}
                onSelect={setNewVillageName}
                groupLabel="Pilihan cepat asal desa atau kecamatan kebun"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="nb-group" className="block text-xs font-bold text-slate-700 mb-1">
                Kelompok Tani / KUD
              </label>
              <input
                id="nb-group"
                type="text"
                maxLength={64}
                placeholder="Pilih di bawah atau ketik manual"
                value={newGroupCode}
                onChange={(e) => setNewGroupCode(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
              />
              <IdentityPresetChips
                options={PRESET_FARMER_GROUP_OPTIONS}
                value={newGroupCode}
                onSelect={setNewGroupCode}
                groupLabel="Pilihan cepat kelompok tani atau KUD"
              />
            </div>
            <div>
              <label htmlFor="nb-cohort" className="block text-xs font-bold text-slate-700 mb-1">
                Kelompok Perlakuan Riset
              </label>
              <select
                id="nb-cohort"
                value={newCohort}
                onChange={(e) => setNewCohort(e.target.value as TreatmentCohort)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
              >
                <option value="PERLAKUAN_PMH_UTAMA">Dosis Presisi Utama</option>
                <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan</option>
                <option value="BLOK_KONTROL_SWADAYA">Blok Kontrol Swadaya</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="nb-block" className="block text-xs font-bold text-slate-700 mb-1">
                Nama Blok
              </label>
              <input
                id="nb-block"
                type="text"
                maxLength={120}
                placeholder="Contoh: Blok E - Sungai Jernih"
                value={newBlockName}
                onChange={(e) => setNewBlockName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="nb-area" className="block text-xs font-bold text-slate-700 mb-1">
                Luas (ha)
              </label>
              <input
                id="nb-area"
                type="number"
                step="any"
                min="0.01"
                max="10000"
                placeholder="Contoh: 2,0"
                value={newAreaHa}
                onChange={(e) => setNewAreaHa(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nb-palms" className="block text-xs font-bold text-slate-700 mb-1">
                Pokok Hidup
              </label>
              <input
                id="nb-palms"
                type="number"
                min="1"
                max="1000000"
                step={1}
                placeholder="Contoh: 272"
                value={newTotalPalms}
                onChange={(e) => setNewTotalPalms(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="nb-year" className="block text-xs font-bold text-slate-700 mb-1">
                Tahun Tanam
              </label>
              <input
                id="nb-year"
                type="number"
                min={1970}
                max={2100}
                step={1}
                placeholder="Contoh: 2018"
                value={newPlantingYear}
                onChange={(e) => setNewPlantingYear(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nb-month" className="block text-xs font-bold text-slate-700 mb-1">
                Bulan Tanam <span className="font-normal text-slate-500">(ops.)</span>
              </label>
              <select
                id="nb-month"
                value={newPlantingMonth}
                onChange={(e) => setNewPlantingMonth(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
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
              <label htmlFor="nb-soil" className="block text-xs font-bold text-slate-700 mb-1">
                Jenis Tanah
              </label>
              <select
                id="nb-soil"
                value={newSoilType}
                onChange={(e) => setNewSoilType(e.target.value as SoilType)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
              >
                <option value="mineral_fertile">Mineral Subur</option>
                <option value="pmk">PMK (Podsolik)</option>
                <option value="sandy">Berpasir</option>
                <option value="peat">Gambut</option>
              </select>
            </div>
            <div>
              <label htmlFor="nb-topo" className="block text-xs font-bold text-slate-700 mb-1">
                Topografi (°)
              </label>
              <select
                id="nb-topo"
                value={newTopography}
                onChange={(e) => setNewTopography(e.target.value as Topography)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
              >
                <option value="flat">Datar (&lt;8°)</option>
                <option value="undulating">Bergelombang (8–15°)</option>
                <option value="hilly">Berbukit (&gt;15°)</option>
              </select>
            </div>
            <div>
              <label htmlFor="nb-seed" className="block text-xs font-bold text-slate-700 mb-1">
                Status Bibit
              </label>
              <select
                id="nb-seed"
                value={newSeedStatus}
                onChange={(e) => setNewSeedStatus(e.target.value as SeedStatus)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
              >
                <option value="certified">Bersertifikat PPKS</option>
                <option value="non_certified">Non-Sertifikat (75%)</option>
              </select>
            </div>
          </div>

          <GardenLocationPicker
            coords={newLat !== null && newLng !== null ? { lat: newLat, lng: newLng } : null}
            onChangeCoords={(picked) => {
              setNewLat(picked?.lat ?? null);
              setNewLng(picked?.lng ?? null);
            }}
            helperText="Pilih titik blok kebun melalui GPS, Google Maps, atau masukkan koordinat lahan langsung."
          />

          {blockError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
              {blockError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
            >
              Simpan Blok &amp; Hitung Dosis Presisi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
