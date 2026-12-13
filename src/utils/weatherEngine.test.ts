import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeOpenMeteoDailySeries,
  classifyWeatherForecast,
  deriveSprayWindowStatus,
  formatWeatherFetchTimestamp,
  isWeatherCacheFresh,
  loadCachedBlockWeather,
  saveCachedBlockWeather,
  WEATHER_CACHE_STALE_MS,
} from './weatherEngine';

test('deriveSprayWindowStatus classifies AMAN_SEMPROT, WASPADA_HUJAN, and TUNDA_SEMPROT', () => {
  assert.equal(
    deriveSprayWindowStatus({
      fertilizationStatus: 'OPTIMAL',
      forecastTodayMm: 0.4,
      forecastNext3dMm: 5,
      todayRainProbPct: 15,
    }),
    'AMAN_SEMPROT'
  );

  assert.equal(
    deriveSprayWindowStatus({
      fertilizationStatus: 'OPTIMAL',
      forecastTodayMm: 3.5,
      forecastNext3dMm: 12,
      todayRainProbPct: 50,
    }),
    'WASPADA_HUJAN'
  );

  assert.equal(
    deriveSprayWindowStatus({
      fertilizationStatus: 'OPTIMAL',
      forecastTodayMm: 12,
      forecastNext3dMm: 25,
      todayRainProbPct: 85,
    }),
    'TUNDA_SEMPROT'
  );

  assert.equal(
    deriveSprayWindowStatus({
      fertilizationStatus: 'UNKNOWN',
      forecastTodayMm: 0,
      forecastNext3dMm: 0,
      todayRainProbPct: 0,
    }),
    'BELUM_TERVERIFIKASI'
  );
});

test('analyzeOpenMeteoDailySeries computes past 7d rainfall, consecutive dry days, and 7d outlook', () => {
  const times = [
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
  ];
  const sums = [15, 20, 0.2, 0.0, 0.5, 0.1, 0.0, 12.0, 4.0, 1.0];
  const probs = [80, 75, 20, 10, 15, 10, 15, 85, 55, 25];

  const summary = analyzeOpenMeteoDailySeries(times, sums, probs, '2026-12-08');
  assert.equal(summary.rainfallPast7dMm, 32.8);
  assert.equal(summary.dryDaysConsecutive, 0); // 2026-12-08 had 12 mm
  assert.equal(summary.forecastTodayMm, 12);
  assert.equal(summary.forecastNext3dMm, 17);
  assert.equal(summary.todayRainProbPct, 85);
  assert.equal(summary.dailyForecast.length, 3);

  const weather = classifyWeatherForecast({
    ...summary,
    coordsLabel: '0.4612, 100.8145',
    fetchedAt: '2026-12-08T08:00:00.000Z',
  });
  assert.equal(weather.status, 'OPTIMAL');
  assert.equal(weather.spray_window_status, 'TUNDA_SEMPROT');
  assert.equal(weather.source, 'auto_gps');
});

test('classifyWeatherForecast detects heavy rain delay and drought delay', () => {
  const heavy = classifyWeatherForecast({
    rainfallPast7dMm: 145,
    dryDaysConsecutive: 0,
    forecastTodayMm: 18,
    forecastNext3dMm: 52,
    forecastNext7dMm: 80,
    todayRainProbPct: 90,
  });
  assert.equal(heavy.status, 'DELAY_HEAVY_RAIN');
  assert.equal(heavy.spray_window_status, 'TUNDA_SEMPROT');

  const drought = classifyWeatherForecast({
    rainfallPast7dMm: 2,
    dryDaysConsecutive: 14,
    forecastTodayMm: 0,
    forecastNext3dMm: 1.5,
    forecastNext7dMm: 4,
    todayRainProbPct: 10,
  });
  assert.equal(drought.status, 'DELAY_DROUGHT');
  assert.equal(drought.spray_window_status, 'AMAN_SEMPROT');
});

test('offline weather cache stores and validates coordinate proximity and staleness', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    const sample = classifyWeatherForecast({
      rainfallPast7dMm: 48,
      dryDaysConsecutive: 2,
      forecastTodayMm: 0,
      forecastNext3dMm: 4,
      forecastNext7dMm: 15,
      fetchedAt: '2026-12-08T10:00:00.000Z',
    });

    saveCachedBlockWeather('blk-1', 0.4612, 100.8145, sample);
    const hit = loadCachedBlockWeather('blk-1', 0.4615, 100.8149);
    assert.ok(hit);
    assert.equal(hit.weather.rainfall_7d_mm, 48);

    // Coordinate moved >0.05 degrees -> cache invalidated
    const missFar = loadCachedBlockWeather('blk-1', 1.25, 101.5);
    assert.equal(missFar, null);

    const freshTs = Date.parse('2026-12-08T10:00:00.000Z');
    assert.equal(isWeatherCacheFresh('2026-12-08T10:00:00.000Z', freshTs + 60_000), true);
    assert.equal(
      isWeatherCacheFresh('2026-12-08T10:00:00.000Z', freshTs + WEATHER_CACHE_STALE_MS + 1000),
      false
    );
    assert.notEqual(formatWeatherFetchTimestamp('2026-12-08T10:00:00.000Z'), 'Belum tersinkronisasi');
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
