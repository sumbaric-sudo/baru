import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Crosshair,
  Loader2,
  Map as MapIcon,
  MapPin,
  Satellite,
} from 'lucide-react';

export interface GardenCoordinates {
  lat: number;
  lng: number;
}

interface GardenLocationPickerProps {
  coords: GardenCoordinates | null;
  onChangeCoords: (coords: GardenCoordinates | null) => void;
  helperText?: string;
}

type LocationOptionMode = 'none' | 'map' | 'manual';

const DEFAULT_PALM_BELT_CENTER: GardenCoordinates = { lat: 0.5071, lng: 101.4478 };
const MAPS_API_KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || '';

function roundCoord(value: number): number {
  return Math.round(value * 100000) / 100000;
}

function parseCoordInput(latRaw: string, lngRaw: string): {
  valid: boolean;
  coords: GardenCoordinates | null;
  error: string;
} {
  const latTrim = latRaw.trim().replace(',', '.');
  const lngTrim = lngRaw.trim().replace(',', '.');

  if (!latTrim && !lngTrim) {
    return { valid: false, coords: null, error: '' };
  }
  if (!latTrim || !lngTrim) {
    return {
      valid: false,
      coords: null,
      error: 'Lengkapi kedua nilai Latitude (Lintang) dan Longitude (Bujur).',
    };
  }
  // Ignore incomplete intermediate typing like "-", "0.", "-1."
  if (/^[-+]?\.?$/.test(latTrim) || /^[-+]?\.?$/.test(lngTrim) || latTrim.endsWith('.') || lngTrim.endsWith('.')) {
    return { valid: false, coords: null, error: '' };
  }

  const lat = Number(latTrim);
  const lng = Number(lngTrim);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      coords: null,
      error: 'Format koordinat harus berupa angka desimal, mis. 0.46342 dan 100.81574.',
    };
  }
  if (lat < -90 || lat > 90) {
    return {
      valid: false,
      coords: null,
      error: 'Latitude harus berada di antara -90 sampai 90.',
    };
  }
  if (lng < -180 || lng > 180) {
    return {
      valid: false,
      coords: null,
      error: 'Longitude harus berada di antara -180 sampai 180.',
    };
  }

  return {
    valid: true,
    coords: { lat: roundCoord(lat), lng: roundCoord(lng) },
    error: '',
  };
}

interface MapCameraSyncProps {
  target: GardenCoordinates | null;
  panTrigger: number;
}

const MapCameraSync: React.FC<MapCameraSyncProps> = ({ target, panTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 14) {
      map.setZoom(15);
    }
  }, [map, target, panTrigger]);

  return null;
};

interface InteractiveGardenMapProps {
  coords: GardenCoordinates | null;
  panTrigger: number;
  mapTypeId: 'roadmap' | 'hybrid';
  onPickCoords: (coords: GardenCoordinates) => void;
}

const InteractiveGardenMap: React.FC<InteractiveGardenMapProps> = ({
  coords,
  panTrigger,
  mapTypeId,
  onPickCoords,
}) => {
  const status = useApiLoadingStatus();

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail?.latLng;
      if (!latLng) return;
      onPickCoords({
        lat: roundCoord(latLng.lat),
        lng: roundCoord(latLng.lng),
      });
    },
    [onPickCoords]
  );

  const handleMarkerDragEnd = useCallback(
    (ev: { latLng?: { lat: () => number; lng: () => number } | null }) => {
      if (!ev.latLng) return;
      onPickCoords({
        lat: roundCoord(ev.latLng.lat()),
        lng: roundCoord(ev.latLng.lng()),
      });
    },
    [onPickCoords]
  );

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="p-4 rounded-xl bg-[#FDF6E7] border border-[#B58328] text-xs text-[#7A5512] flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          Peta Google Maps gagal dimuat. Anda tetap dapat memasukkan koordinat lintang/bujur secara langsung atau memakai GPS perangkat.
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border-[1.5px] border-[#CBD5E1] bg-slate-100">
      {status === APILoadingStatus.LOADING && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/90 text-xs font-semibold text-slate-600 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Memuat Google Maps...</span>
        </div>
      )}
      <GoogleMap
        defaultCenter={coords ?? DEFAULT_PALM_BELT_CENTER}
        defaultZoom={coords ? 15 : 6}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync target={coords} panTrigger={panTrigger} />
        {coords && (
          <AdvancedMarker
            position={coords}
            draggable
            onDragEnd={handleMarkerDragEnd}
            title="Lokasi Kebun Sawit (geser untuk menyesuaikan)"
          >
            <Pin background="#1B4332" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};

export const GardenLocationPicker: React.FC<GardenLocationPickerProps> = ({
  coords,
  onChangeCoords,
  helperText,
}) => {
  const [activeOption, setActiveOption] = useState<LocationOptionMode>('none');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [manualError, setManualError] = useState('');
  const [latInput, setLatInput] = useState(coords ? String(coords.lat) : '');
  const [lngInput, setLngInput] = useState(coords ? String(coords.lng) : '');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('hybrid');
  const [panTrigger, setPanTrigger] = useState(0);

  const prevCoordsRef = React.useRef<GardenCoordinates | null>(coords);

  // Sync text inputs when coords change externally (GPS, map click, external clear, initial state)
  useEffect(() => {
    const hadCoords = prevCoordsRef.current !== null;
    prevCoordsRef.current = coords;

    if (!coords) {
      if (hadCoords) {
        setLatInput('');
        setLngInput('');
        setManualError('');
        setStatusNotice('');
      }
      return;
    }

    const parsedLat = Number(latInput.replace(',', '.'));
    const parsedLng = Number(lngInput.replace(',', '.'));
    if (
      !Number.isFinite(parsedLat) ||
      Math.abs(parsedLat - coords.lat) > 0.00001 ||
      !Number.isFinite(parsedLng) ||
      Math.abs(parsedLng - coords.lng) > 0.00001
    ) {
      setLatInput(String(coords.lat));
      setLngInput(String(coords.lng));
    }
  }, [coords]); // eslint-disable-line react-hooks/exhaustive-deps

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleGetGps = () => {
    setManualError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusNotice('Browser tidak mendukung deteksi GPS otomatis. Silakan pilih di peta atau masukkan koordinat.');
      return;
    }

    setGpsLoading(true);
    setStatusNotice('Mendeteksi posisi GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!isMountedRef.current) return;
        const nextCoords = {
          lat: roundCoord(pos.coords.latitude),
          lng: roundCoord(pos.coords.longitude),
        };
        onChangeCoords(nextCoords);
        setLatInput(String(nextCoords.lat));
        setLngInput(String(nextCoords.lng));
        setPanTrigger((n) => n + 1);
        setStatusNotice(
          `Koordinat GPS aktif: ${nextCoords.lat.toFixed(5)}, ${nextCoords.lng.toFixed(5)}`
        );
        setGpsLoading(false);
      },
      () => {
        if (!isMountedRef.current) return;
        setGpsLoading(false);
        setStatusNotice(
          'Izin GPS tidak tersedia. Silakan gunakan "Pilih di Peta" atau "Masukkan Koordinat Kebun/Lahan".'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handlePickFromMap = useCallback(
    (picked: GardenCoordinates) => {
      setManualError('');
      onChangeCoords(picked);
      setLatInput(String(picked.lat));
      setLngInput(String(picked.lng));
      setStatusNotice(
        `Titik peta dipilih: ${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)}`
      );
    },
    [onChangeCoords]
  );

  const handleCoordTextChange = (nextLat: string, nextLng: string) => {
    setLatInput(nextLat);
    setLngInput(nextLng);
    const parsed = parseCoordInput(nextLat, nextLng);
    setManualError(parsed.error);
    if (parsed.valid && parsed.coords) {
      onChangeCoords(parsed.coords);
      setPanTrigger((n) => n + 1);
      setStatusNotice(
        `Lokasi disesuaikan ke koordinat: ${parsed.coords.lat.toFixed(5)}, ${parsed.coords.lng.toFixed(5)}`
      );
    } else if (!nextLat.trim() && !nextLng.trim()) {
      onChangeCoords(null);
      setStatusNotice('');
    }
  };

  const handlePasteQuickCoord = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    if (parts.length === 2) {
      const parsed = parseCoordInput(parts[0], parts[1]);
      if (parsed.valid && parsed.coords) {
        handleCoordTextChange(parts[0], parts[1]);
        return;
      }
    }
    handleCoordTextChange(raw, lngInput);
  };

  const showMapSurface = activeOption === 'map' || activeOption === 'manual';

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#F8FAFC] border-[1.5px] border-slate-200 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-[#1B4332]">
            Lokasi &amp; Koordinat Kebun / Lahan
          </div>
          <p className="text-xs text-slate-600 mt-0.5 break-words">
            {helperText ||
              'Pilih titik lokasi kebun menggunakan GPS, Google Maps, atau masukkan koordinat lahan langsung.'}
          </p>
        </div>
        {coords && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-[#2D6A4F]/30 text-xs font-bold text-[#1B4332] tabular-nums self-start sm:self-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          </div>
        )}
      </div>

      {/* 3 Location Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleGetGps}
          disabled={gpsLoading}
          className="min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] border-slate-300 bg-white hover:bg-emerald-50 text-xs font-bold text-[#1B4332] flex items-center justify-center gap-1.5 text-center disabled:opacity-60"
        >
          {gpsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{gpsLoading ? 'Mencari GPS...' : 'Ambil Koordinat GPS'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveOption((prev) => (prev === 'map' ? 'none' : 'map'))}
          aria-pressed={activeOption === 'map'}
          className={`min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] text-xs font-bold flex items-center justify-center gap-1.5 text-center transition-colors ${
            activeOption === 'map'
              ? 'bg-[#1B4332] border-[#1B4332] text-white'
              : 'bg-white border-[#1B4332]/50 text-[#1B4332] hover:bg-emerald-50'
          }`}
        >
          <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pilih di Peta (Google Maps)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveOption((prev) => (prev === 'manual' ? 'none' : 'manual'))}
          aria-pressed={activeOption === 'manual'}
          className={`min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] text-xs font-bold flex items-center justify-center gap-1.5 text-center transition-colors ${
            activeOption === 'manual'
              ? 'bg-[#1B4332] border-[#1B4332] text-white'
              : 'bg-white border-[#1B4332]/50 text-[#1B4332] hover:bg-emerald-50'
          }`}
        >
          <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Masukkan Koordinat Kebun/Lahan</span>
        </button>
      </div>

      {/* Option 3: Direct Coordinate Input */}
      {activeOption === 'manual' && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F172A]">
              Masukkan Koordinat Kebun/Lahan (Desimal)
            </span>
            <span className="text-[11px] text-slate-500">
              Lokasi peta otomatis mengikuti angka yang dimasukkan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="coord-lat" className="block text-xs font-bold text-slate-700 mb-1">
                Latitude (Lintang)
              </label>
              <input
                id="coord-lat"
                type="text"
                inputMode="decimal"
                value={latInput}
                onChange={(e) => handlePasteQuickCoord(e.target.value)}
                placeholder="Contoh: 0.46342"
                className="w-full min-h-[44px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-mono font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="coord-lng" className="block text-xs font-bold text-slate-700 mb-1">
                Longitude (Bujur)
              </label>
              <input
                id="coord-lng"
                type="text"
                inputMode="decimal"
                value={lngInput}
                onChange={(e) => handleCoordTextChange(latInput, e.target.value)}
                placeholder="Contoh: 100.81574"
                className="w-full min-h-[44px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-mono font-semibold tabular-nums"
              />
            </div>
          </div>

          {manualError && (
            <div role="alert" className="text-xs font-semibold text-[#9B2226]">
              {manualError}
            </div>
          )}
        </div>
      )}

      {/* Option 2 (+ live map preview for Option 3): Google Maps Interactive Picker */}
      {showMapSurface && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-700 font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1B4332] shrink-0" aria-hidden="true" />
              <span>
                Ketuk area kebun pada peta atau geser pin hijau untuk menetapkan lokasi tepat.
              </span>
            </div>

            <div className="inline-flex bg-white border border-slate-300 rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setMapTypeId('hybrid')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                  mapTypeId === 'hybrid'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Satellite className="w-3 h-3" aria-hidden="true" />
                <span>Satelit</span>
              </button>
              <button
                type="button"
                onClick={() => setMapTypeId('roadmap')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                  mapTypeId === 'roadmap'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Peta Jalan
              </button>
            </div>
          </div>

          {MAPS_API_KEY ? (
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['marker']}
              language="id"
              region="ID"
            >
              <InteractiveGardenMap
                coords={coords}
                panTrigger={panTrigger}
                mapTypeId={mapTypeId}
                onPickCoords={handlePickFromMap}
              />
            </APIProvider>
          ) : (
            <div className="p-4 rounded-xl bg-[#FDF6E7] border border-[#B58328] text-xs text-[#7A5512]">
              Kunci Google Maps belum aktif di lingkungan ini. Gunakan opsi <strong>Ambil Koordinat GPS</strong> atau <strong>Masukkan Koordinat Kebun/Lahan</strong> di atas.
            </div>
          )}
        </div>
      )}

      {statusNotice && (
        <div className="text-xs font-medium text-slate-700 break-words">
          {statusNotice}
        </div>
      )}
    </div>
  );
};
