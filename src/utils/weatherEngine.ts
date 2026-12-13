import type {
  DailyWeatherForecastPoint,
  SprayWindowStatus,
  WeatherDataSource,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import { getLocalIsoDate, round2 } from './formHelpers';

const WEATHER_CACHE_PREFIX = 'bps_block_weather_cache_v1_';
export const WEATHER_CACHE_STALE_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface CachedBlockWeatherRecord {
  blockId: string;
  lat: number;
  lng: number;
  fetchedAt: string;
  weather: WeatherState;
}

export interface OpenMeteoWeatherSummary {
  rainfallPast7dMm: number;
  dryDaysConsecutive: number;
  forecastTodayMm: number;
  forecastNext3dMm: number;
  forecastNext7dMm: number;
  todayRainProbPct: number | null;
  dailyForecast: DailyWeatherForecastPoint[];
}

export function formatCoordsLabel(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function deriveSprayWindowStatus(params: {
  fertilizationStatus: WeatherWindowStatus;
  forecastTodayMm?: number;
  forecastNext3dMm?: number;
  todayRainProbPct?: number | null;
}): SprayWindowStatus {
  if (params.fertilizationStatus === 'UNKNOWN') {
    return 'BELUM_TERVERIFIKASI';
  }
  const todayMm = params.forecastTodayMm ?? 0;
  const next3dMm = params.forecastNext3dMm ?? 0;
  const prob = params.todayRainProbPct ?? 0;

  // Heavy rain today or very high rain probability washes out foliar spray & Urea/KCl
  if (
    todayMm >= 8 ||
    prob >= 75 ||
    (params.fertilizationStatus === 'DELAY_HEAVY_RAIN' && todayMm >= 4)
  ) {
    return 'TUNDA_SEMPROT';
  }
  if (
    todayMm >= 2.5 ||
    next3dMm >= 30 ||
    prob >= 45 ||
    params.fertilizationStatus === 'DELAY_HEAVY_RAIN'
  ) {
    return 'WASPADA_HUJAN';
  }
  return 'AMAN_SEMPROT';
}

export function classifyWeatherForecast(params: {
  rainfallPast7dMm: number;
  dryDaysConsecutive: number;
  forecastTodayMm: number;
  forecastNext3dMm: number;
  forecastNext7dMm: number;
  todayRainProbPct?: number | null;
  dailyForecast?: DailyWeatherForecastPoint[];
  coordsLabel?: string;
  source?: WeatherDataSource;
  fetchedAt?: string;
}): WeatherState {
  const past7d = Math.max(0, round2(params.rainfallPast7dMm));
  const dryDays = Math.max(0, Math.round(params.dryDaysConsecutive));
  const todayMm = Math.max(0, round2(params.forecastTodayMm));
  const next3dMm = Math.max(0, round2(params.forecastNext3dMm));
  const next7dMm = Math.max(0, round2(params.forecastNext7dMm));

  // Fertilization gate considers observed 7d rainfall AND short-term deluge risk (>80 mm in next 3d or >120 mm past 7d)
  let status: WeatherWindowStatus = 'OPTIMAL';
  if (past7d > 120 || (past7d + next3dMm > 140 && next3dMm >= 40)) {
    status = 'DELAY_HEAVY_RAIN';
  } else if (dryDays >= 10 && next3dMm < 5) {
    status = 'DELAY_DROUGHT';
  }

  const spray_window_status = deriveSprayWindowStatus({
    fertilizationStatus: status,
    forecastTodayMm: todayMm,
    forecastNext3dMm: next3dMm,
    todayRainProbPct: params.todayRainProbPct,
  });

  return {
    status,
    rainfall_7d_mm: past7d,
    dry_days_consecutive: dryDays,
    source: params.source ?? 'auto_gps',
    last_fetched_at: params.fetchedAt ?? new Date().toISOString(),
    forecast_today_mm: todayMm,
    forecast_next_3d_mm: next3dMm,
    forecast_next_7d_mm: next7dMm,
    spray_window_status,
    daily_forecast: params.dailyForecast ?? [],
    coords_label: params.coordsLabel,
  };
}

export function analyzeOpenMeteoDailySeries(
  times: string[],
  precipSums: Array<number | null | undefined>,
  precipProbs: Array<number | null | undefined> = [],
  todayIso: string = getLocalIsoDate()
): OpenMeteoWeatherSummary {
  const paired = times.map((date, idx) => ({
    date,
    rainMm: Math.max(0, Number(precipSums[idx] ?? 0) || 0),
    rainProbPct:
      precipProbs[idx] !== null && precipProbs[idx] !== undefined && Number.isFinite(Number(precipProbs[idx]))
        ? Math.max(0, Math.min(100, Math.round(Number(precipProbs[idx]))))
        : null,
  }));

  const pastRows = paired.filter((r) => r.date <= todayIso).slice(-7);
  const futureRows = paired.filter((r) => r.date >= todayIso).slice(0, 7);

  const rainfallPast7dMm = round2(pastRows.reduce((s, r) => s + r.rainMm, 0));

  let dryDaysConsecutive = 0;
  for (let i = pastRows.length - 1; i >= 0; i--) {
    if (pastRows[i].rainMm < 1) {
      dryDaysConsecutive++;
    } else {
      break;
    }
  }

  const todayRow = paired.find((r) => r.date === todayIso) ?? futureRows[0];
  const forecastTodayMm = round2(todayRow?.rainMm ?? 0);
  const todayRainProbPct = todayRow?.rainProbPct ?? null;
  const forecastNext3dMm = round2(futureRows.slice(0, 3).reduce((s, r) => s + r.rainMm, 0));
  const forecastNext7dMm = round2(futureRows.slice(0, 7).reduce((s, r) => s + r.rainMm, 0));

  const dailyForecast: DailyWeatherForecastPoint[] = futureRows.map((r) => ({
    date: r.date,
    rain_mm: round2(r.rainMm),
    rain_prob_pct: r.rainProbPct,
  }));

  return {
    rainfallPast7dMm,
    dryDaysConsecutive,
    forecastTodayMm,
    forecastNext3dMm,
    forecastNext7dMm,
    todayRainProbPct,
    dailyForecast,
  };
}

export function saveCachedBlockWeather(
  blockId: string,
  lat: number,
  lng: number,
  weather: WeatherState
): void {
  if (typeof window === 'undefined' || !blockId) return;
  try {
    const record: CachedBlockWeatherRecord = {
      blockId,
      lat,
      lng,
      fetchedAt: weather.last_fetched_at ?? new Date().toISOString(),
      weather,
    };
    window.localStorage.setItem(`${WEATHER_CACHE_PREFIX}${blockId}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedBlockWeather(
  blockId: string,
  expectedLat?: number | null,
  expectedLng?: number | null
): CachedBlockWeatherRecord | null {
  if (typeof window === 'undefined' || !blockId) return null;
  try {
    const raw = window.localStorage.getItem(`${WEATHER_CACHE_PREFIX}${blockId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedBlockWeatherRecord;
    if (!parsed || !parsed.weather || typeof parsed.lat !== 'number' || typeof parsed.lng !== 'number') {
      return null;
    }
    if (
      typeof expectedLat === 'number' &&
      typeof expectedLng === 'number' &&
      (Math.abs(parsed.lat - expectedLat) > 0.05 || Math.abs(parsed.lng - expectedLng) > 0.05)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isWeatherCacheFresh(fetchedAt?: string, nowMs: number = Date.now()): boolean {
  if (!fetchedAt) return false;
  const ts = Date.parse(fetchedAt);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts < WEATHER_CACHE_STALE_MS;
}

export function formatWeatherFetchTimestamp(iso?: string): string {
  if (!iso) return 'Belum tersinkronisasi';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Belum tersinkronisasi';
  try {
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export interface AutoWeatherFetchResult {
  weather: WeatherState;
  fromCache: boolean;
  errorMessage?: string;
}

export async function fetchBlockWeatherAuto(
  blockId: string,
  lat: number,
  lng: number,
  options?: { forceNetwork?: boolean }
): Promise<AutoWeatherFetchResult> {
  const cached = loadCachedBlockWeather(blockId, lat, lng);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (offline) {
    if (cached) {
      return {
        weather: { ...cached.weather, source: 'cached_offline' },
        fromCache: true,
        errorMessage: 'Perangkat offline: memakai prakiraan cuaca tersimpan terakhir.',
      };
    }
    throw new Error('Perangkat sedang offline dan belum ada cache cuaca untuk koordinat blok ini.');
  }

  if (!options?.forceNetwork && cached && isWeatherCacheFresh(cached.fetchedAt)) {
    return {
      weather: { ...cached.weather, source: 'auto_gps' },
      fromCache: true,
    };
  }

  try {
    const res = await fetch(
      `/api/weather?lat=${encodeURIComponent(lat.toFixed(5))}&lng=${encodeURIComponent(lng.toFixed(5))}`
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      times?: string[];
      precipitation_sum?: Array<number | null>;
      precipitation_probability_max?: Array<number | null>;
      summary?: OpenMeteoWeatherSummary;
    };

    const summary =
      payload.summary ??
      analyzeOpenMeteoDailySeries(
        Array.isArray(payload.times) ? payload.times : [],
        Array.isArray(payload.precipitation_sum) ? payload.precipitation_sum : [],
        Array.isArray(payload.precipitation_probability_max)
          ? payload.precipitation_probability_max
          : []
      );

    const weather = classifyWeatherForecast({
      ...summary,
      coordsLabel: formatCoordsLabel(lat, lng),
      source: 'auto_gps',
      fetchedAt: new Date().toISOString(),
    });

    saveCachedBlockWeather(blockId, lat, lng, weather);
    return { weather, fromCache: false };
  } catch {
    if (cached) {
      return {
        weather: { ...cached.weather, source: 'cached_offline' },
        fromCache: true,
        errorMessage: 'Jaringan tidak stabil: memakai cache prakiraan cuaca terakhir.',
      };
    }
    throw new Error('Gagal mengambil prakiraan cuaca GPS dari server. Gunakan tombol mode manual sementara.');
  }
}
