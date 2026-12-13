import type { BlockProfile, DiagnosticReport, HotspotStatus } from '../types/agronomy';
import { resolveDiagnosticDisplay } from './diagnosticEngine';
import { escapeCsvCell } from './farmMetrics';

export const CHRONIC_OPT_FILTER_OPTIONS = [
  { id: 'ALL', label: 'Semua OPT Kronis & Pin' },
  { id: 'ganoderma', label: 'Ganoderma (BSR)' },
  { id: 'layu_fusarium', label: 'Layu Fusarium' },
  { id: 'rayap', label: 'Rayap Sawit' },
] as const;

export const CHRONIC_OPT_CODES = new Set(['ganoderma', 'layu_fusarium', 'rayap']);

export interface HotspotGridPin {
  key: string;
  row: number;
  palm: number;
  report: DiagnosticReport;
  optCode: string;
  optTitle: string;
  status: HotspotStatus;
  hasNeighborSpread: boolean;
  neighborActiveCount: number;
  historyCount: number;
  lat?: number;
  lng?: number;
}

export interface HotspotGpsOnlyPin {
  report: DiagnosticReport;
  optCode: string;
  optTitle: string;
  status: HotspotStatus;
  lat: number;
  lng: number;
  nearbyAlertCount: number;
}

export interface BlockHotspotAnalysis {
  availableMonths: string[];
  selectedMonth: string;
  totalReportsMatched: number;
  gridPins: HotspotGridPin[];
  gridPinByKey: Record<string, HotspotGridPin>;
  adjacentRiskKeys: Set<string>;
  gpsOnlyPins: HotspotGpsOnlyPin[];
  unpinnedChronicReports: DiagnosticReport[];
  rowIndices: number[];
  palmIndices: number[];
  stats: {
    totalMappedPalms: number;
    activeCount: number;
    treatedCount: number;
    controlledCount: number;
    newInSelectedMonth: number;
    priorMonthsTotal: number;
    adjacentRiskCount: number;
    neighborClusterPairs: number;
  };
}

export interface CrossBlockHotspotSummary {
  totalMappedPalms: number;
  activeCount: number;
  treatedCount: number;
  controlledCount: number;
  blocksWithActiveSpread: Array<{
    block: BlockProfile;
    activeCount: number;
    treatedCount: number;
    controlledCount: number;
    latestDate: string;
    primaryOptTitle: string;
  }>;
}

export function getHotspotOptCode(report: DiagnosticReport): string {
  if (report.condition_code) return report.condition_code;
  if (report.symptom === 'ganoderma_bsr') return 'ganoderma';
  if (report.symptom === 'oryctes_v_cut') return 'oryctes';
  if (report.symptom === 'nettle_caterpillar_ulat_api') return 'ulat_api';
  return report.symptom;
}

export function isChronicOrPinnedReport(report: DiagnosticReport): boolean {
  const hasGrid =
    typeof report.hotspot_row === 'number' &&
    report.hotspot_row >= 1 &&
    typeof report.hotspot_palm === 'number' &&
    report.hotspot_palm >= 1;
  const hasGpsPin =
    typeof report.hotspot_lat === 'number' && typeof report.hotspot_lng === 'number';
  const code = getHotspotOptCode(report);
  return hasGrid || hasGpsPin || CHRONIC_OPT_CODES.has(code);
}

export function parseCoordsPair(
  report: DiagnosticReport
): { lat: number; lng: number } | null {
  if (
    typeof report.hotspot_lat === 'number' &&
    Number.isFinite(report.hotspot_lat) &&
    typeof report.hotspot_lng === 'number' &&
    Number.isFinite(report.hotspot_lng)
  ) {
    return { lat: report.hotspot_lat, lng: report.hotspot_lng };
  }
  if (!report.photo_coords) return null;
  const parts = report.photo_coords.split(',').map((s) => Number(s.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return { lat: parts[0], lng: parts[1] };
  }
  return null;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function buildContiguousOrCompactIndices(values: number[], minWindow: number = 5): number[] {
  if (values.length === 0) {
    return Array.from({ length: minWindow }, (_, idx) => idx + 1);
  }
  const minVal = Math.max(1, Math.min(...values) - 1);
  const maxVal = Math.min(500, Math.max(minVal + minWindow - 1, Math.max(...values) + 1));
  if (maxVal - minVal <= 15) {
    return Array.from({ length: maxVal - minVal + 1 }, (_, i) => minVal + i);
  }
  const set = new Set<number>();
  for (const v of values) {
    if (v - 1 >= 1) set.add(v - 1);
    set.add(v);
    if (v + 1 <= 500) set.add(v + 1);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function buildBlockHotspotAnalysis(
  diagnostics: DiagnosticReport[],
  blockId: string,
  options?: {
    optFilter?: string;
    upToMonth?: string;
  }
): BlockHotspotAnalysis {
  const optFilter = options?.optFilter ?? 'ALL';

  const blockChronic = diagnostics
    .filter((d) => d.block_id === blockId && isChronicOrPinnedReport(d))
    .filter((d) => {
      if (optFilter === 'ALL') return true;
      return getHotspotOptCode(d) === optFilter;
    });

  const availableMonths = Array.from(
    new Set(blockChronic.map((d) => d.date.slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))
  ).sort();

  const selectedMonth =
    options?.upToMonth && availableMonths.includes(options.upToMonth)
      ? options.upToMonth
      : availableMonths[availableMonths.length - 1] ?? '';

  const cumulativeReports = selectedMonth
    ? blockChronic.filter((d) => d.date.slice(0, 7) <= selectedMonth)
    : blockChronic;

  // Sort chronological ascending so latest observation per palm wins while keeping counts
  const sortedAsc = [...cumulativeReports].sort((a, b) => a.date.localeCompare(b.date));

  const latestByPalm = new Map<
    string,
    { report: DiagnosticReport; historyCount: number; firstMonth: string }
  >();
  const gpsOnlyRaw: DiagnosticReport[] = [];
  const unpinnedChronicReports: DiagnosticReport[] = [];

  for (const rep of sortedAsc) {
    if (
      typeof rep.hotspot_row === 'number' &&
      rep.hotspot_row >= 1 &&
      typeof rep.hotspot_palm === 'number' &&
      rep.hotspot_palm >= 1
    ) {
      const key = `${Math.round(rep.hotspot_row)}-${Math.round(rep.hotspot_palm)}`;
      const existing = latestByPalm.get(key);
      latestByPalm.set(key, {
        report: rep,
        historyCount: (existing?.historyCount ?? 0) + 1,
        firstMonth: existing?.firstMonth ?? rep.date.slice(0, 7),
      });
    } else if (
      typeof rep.hotspot_lat === 'number' &&
      typeof rep.hotspot_lng === 'number'
    ) {
      gpsOnlyRaw.push(rep);
    } else {
      unpinnedChronicReports.push(rep);
    }
  }

  const gridPins: HotspotGridPin[] = [];
  const gridPinByKey: Record<string, HotspotGridPin> = {};

  for (const [key, entry] of latestByPalm.entries()) {
    const rep = entry.report;
    const row = Math.round(rep.hotspot_row!);
    const palm = Math.round(rep.hotspot_palm!);
    const disp = resolveDiagnosticDisplay(rep);
    const coords = parseCoordsPair(rep);
    const pin: HotspotGridPin = {
      key,
      row,
      palm,
      report: rep,
      optCode: getHotspotOptCode(rep),
      optTitle: disp.title,
      status: rep.hotspot_status ?? 'active',
      hasNeighborSpread: false,
      neighborActiveCount: 0,
      historyCount: entry.historyCount,
      lat: coords?.lat,
      lng: coords?.lng,
    };
    gridPins.push(pin);
    gridPinByKey[key] = pin;
  }

  // Evaluate 8-neighbor proximity (Chebyshev <= 1) for active spread clusters and adjacent empty risks
  const adjacentRiskKeys = new Set<string>();
  let neighborClusterPairs = 0;

  for (let i = 0; i < gridPins.length; i++) {
    const p = gridPins[i];
    if (p.status !== 'controlled') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dp = -1; dp <= 1; dp++) {
          if (dr === 0 && dp === 0) continue;
          const nr = p.row + dr;
          const np = p.palm + dp;
          if (nr < 1 || np < 1) continue;
          const nKey = `${nr}-${np}`;
          if (!gridPinByKey[nKey]) {
            adjacentRiskKeys.add(nKey);
          }
        }
      }
    }

    for (let j = i + 1; j < gridPins.length; j++) {
      const q = gridPins[j];
      const dRow = Math.abs(p.row - q.row);
      const dPalm = Math.abs(p.palm - q.palm);
      if (dRow <= 1 && dPalm <= 1) {
        if (p.status === 'active' || q.status === 'active') {
          neighborClusterPairs++;
          if (q.status === 'active') p.neighborActiveCount++;
          if (p.status === 'active') q.neighborActiveCount++;
          p.hasNeighborSpread = true;
          q.hasNeighborSpread = true;
        }
      }
    }
  }

  const gpsOnlyPins: HotspotGpsOnlyPin[] = gpsOnlyRaw.map((rep, idx) => {
    const disp = resolveDiagnosticDisplay(rep);
    const lat = rep.hotspot_lat!;
    const lng = rep.hotspot_lng!;
    let nearbyAlertCount = 0;
    for (let j = 0; j < gpsOnlyRaw.length; j++) {
      if (j === idx) continue;
      const other = gpsOnlyRaw[j];
      if (
        typeof other.hotspot_lat === 'number' &&
        typeof other.hotspot_lng === 'number' &&
        haversineDistanceMeters(lat, lng, other.hotspot_lat, other.hotspot_lng) <= 15
      ) {
        nearbyAlertCount++;
      }
    }
    return {
      report: rep,
      optCode: getHotspotOptCode(rep),
      optTitle: disp.title,
      status: rep.hotspot_status ?? 'active',
      lat,
      lng,
      nearbyAlertCount,
    };
  });

  const rows = gridPins.map((p) => p.row);
  const palms = gridPins.map((p) => p.palm);
  const rowIndices = buildContiguousOrCompactIndices(rows, 5);
  const palmIndices = buildContiguousOrCompactIndices(palms, 5);

  const allMappedStatuses = [
    ...gridPins.map((p) => p.status),
    ...gpsOnlyPins.map((p) => p.status),
  ];
  const activeCount = allMappedStatuses.filter((s) => s === 'active').length;
  const treatedCount = allMappedStatuses.filter((s) => s === 'treated').length;
  const controlledCount = allMappedStatuses.filter((s) => s === 'controlled').length;

  const newGridThisMonth = Array.from(latestByPalm.values()).filter(
    (entry) => selectedMonth && entry.firstMonth === selectedMonth
  ).length;
  const newGpsThisMonth = gpsOnlyRaw.filter(
    (r) => selectedMonth && r.date.slice(0, 7) === selectedMonth
  ).length;
  const newInSelectedMonth = newGridThisMonth + newGpsThisMonth;
  const totalMappedPalms = gridPins.length + gpsOnlyPins.length;

  return {
    availableMonths,
    selectedMonth,
    totalReportsMatched: cumulativeReports.length,
    gridPins: gridPins.sort((a, b) => a.row - b.row || a.palm - b.palm),
    gridPinByKey,
    adjacentRiskKeys,
    gpsOnlyPins,
    unpinnedChronicReports: unpinnedChronicReports.sort((a, b) => b.date.localeCompare(a.date)),
    rowIndices,
    palmIndices,
    stats: {
      totalMappedPalms,
      activeCount,
      treatedCount,
      controlledCount,
      newInSelectedMonth,
      priorMonthsTotal: Math.max(0, totalMappedPalms - newInSelectedMonth),
      adjacentRiskCount: adjacentRiskKeys.size,
      neighborClusterPairs,
    },
  };
}

export function aggregateCrossBlockHotspots(
  blocks: BlockProfile[],
  diagnostics: DiagnosticReport[]
): CrossBlockHotspotSummary {
  let totalMappedPalms = 0;
  let activeCount = 0;
  let treatedCount = 0;
  let controlledCount = 0;
  const blocksWithActiveSpread: CrossBlockHotspotSummary['blocksWithActiveSpread'] = [];

  for (const block of blocks) {
    const analysis = buildBlockHotspotAnalysis(diagnostics, block.id);
    if (analysis.stats.totalMappedPalms === 0) continue;

    totalMappedPalms += analysis.stats.totalMappedPalms;
    activeCount += analysis.stats.activeCount;
    treatedCount += analysis.stats.treatedCount;
    controlledCount += analysis.stats.controlledCount;

    const mappedReports = [
      ...analysis.gridPins.map((p) => p.report),
      ...analysis.gpsOnlyPins.map((p) => p.report),
    ].sort((a, b) => b.date.localeCompare(a.date));

    const latest = mappedReports[0];
    if (latest) {
      blocksWithActiveSpread.push({
        block,
        activeCount: analysis.stats.activeCount,
        treatedCount: analysis.stats.treatedCount,
        controlledCount: analysis.stats.controlledCount,
        latestDate: latest.date,
        primaryOptTitle: resolveDiagnosticDisplay(latest).title,
      });
    }
  }

  blocksWithActiveSpread.sort(
    (a, b) => b.activeCount - a.activeCount || b.treatedCount - a.treatedCount
  );

  return {
    totalMappedPalms,
    activeCount,
    treatedCount,
    controlledCount,
    blocksWithActiveSpread,
  };
}

export function parsePalmNumbersSpec(input: string): {
  palms: number[];
  invalidTokens: string[];
} {
  const seen = new Set<number>();
  const invalidTokens: string[] = [];
  const tokens = input
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const rangeMatch = token.match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start >= 1 && end <= 500 && start <= end && end - start <= 150) {
        for (let p = start; p <= end; p++) {
          seen.add(p);
          if (seen.size >= 200) break;
        }
      } else {
        invalidTokens.push(token);
      }
      continue;
    }

    if (/^\d{1,3}$/.test(token)) {
      const num = Number(token);
      if (num >= 1 && num <= 500) {
        seen.add(num);
        if (seen.size >= 200) break;
      } else {
        invalidTokens.push(token);
      }
      continue;
    }

    invalidTokens.push(token);
  }

  return {
    palms: Array.from(seen).sort((a, b) => a - b),
    invalidTokens,
  };
}

export function parseBatchHotspotLines(input: string): {
  entries: Array<{ row: number; palm: number }>;
  errors: string[];
} {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const seenKeys = new Set<string>();
  const entries: Array<{ row: number; palm: number }> = [];
  const errors: string[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const lineMatch = rawLine.match(/^(?:baris\s*)?(\d{1,3})\s*[:=]\s*(.+)$/i);
    if (!lineMatch) {
      errors.push(`Baris input #${idx + 1} ("${rawLine}") harus berformat "NoBaris: 1-5, 8".`);
      continue;
    }
    const rowNum = Number(lineMatch[1]);
    if (!Number.isFinite(rowNum) || rowNum < 1 || rowNum > 500) {
      errors.push(`Nomor baris pada "${rawLine}" harus antara 1–500.`);
      continue;
    }
    const { palms, invalidTokens } = parsePalmNumbersSpec(lineMatch[2]);
    if (palms.length === 0) {
      errors.push(`Tidak ada nomor pokok valid pada "${rawLine}".`);
      continue;
    }
    if (invalidTokens.length > 0) {
      errors.push(`Token tidak dikenal pada "${rawLine}": ${invalidTokens.join(', ')}.`);
    }
    for (const palm of palms) {
      const key = `${rowNum}-${palm}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        entries.push({ row: rowNum, palm });
        if (entries.length >= 200) break;
      }
    }
    if (entries.length >= 200) break;
  }

  return { entries, errors };
}

const HOTSPOT_STATUS_LABELS: Record<HotspotStatus, string> = {
  active: 'Menyebar / Aktif',
  treated: 'Sudah Ditangani',
  controlled: 'Terkendali',
};

export function generateHotspotMapCsv(
  block: BlockProfile,
  analysis: BlockHotspotAnalysis
): string {
  const rows: string[] = [];
  rows.push(
    [
      'blok',
      'petani',
      'bulan_pantau',
      'tipe_titik',
      'baris',
      'pokok',
      'lat',
      'lng',
      'opt',
      'status_hotspot',
      'tanggal_lapor',
      'jumlah_pantau',
      'tetangga_aktif',
      'catatan',
    ].join(',')
  );

  for (const pin of analysis.gridPins) {
    rows.push(
      [
        block.block_name,
        block.farmer_name,
        analysis.selectedMonth || 'SEMUA',
        'GRID_BARIS_POKOK',
        pin.row,
        pin.palm,
        pin.lat ?? '',
        pin.lng ?? '',
        pin.optTitle,
        HOTSPOT_STATUS_LABELS[pin.status],
        pin.report.date,
        pin.historyCount,
        pin.neighborActiveCount,
        pin.report.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const gpsPin of analysis.gpsOnlyPins) {
    rows.push(
      [
        block.block_name,
        block.farmer_name,
        analysis.selectedMonth || 'SEMUA',
        'GPS_SAJA',
        '',
        '',
        gpsPin.lat,
        gpsPin.lng,
        gpsPin.optTitle,
        HOTSPOT_STATUS_LABELS[gpsPin.status],
        gpsPin.report.date,
        1,
        gpsPin.nearbyAlertCount,
        gpsPin.report.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return '\uFEFF' + rows.join('\r\n');
}

function escapeHtmlSafe(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateHotspotMapPrintableHtml(
  block: BlockProfile,
  analysis: BlockHotspotAnalysis
): string {
  const headerCols = analysis.palmIndices
    .map((p) => `<th style="padding:6px;border:1px solid #cbd5e1;background:#f8fafc;">P${p}</th>`)
    .join('');

  const bodyRows = analysis.rowIndices
    .map((rowNum) => {
      const cells = analysis.palmIndices
        .map((palmNum) => {
          const key = `${rowNum}-${palmNum}`;
          const pin = analysis.gridPinByKey[key];
          const isAdj = analysis.adjacentRiskKeys.has(key);
          if (pin) {
            const bg =
              pin.status === 'active'
                ? '#fee2e2'
                : pin.status === 'treated'
                ? '#fef3c7'
                : '#dcfce7';
            const fg =
              pin.status === 'active'
                ? '#991b1b'
                : pin.status === 'treated'
                ? '#92400e'
                : '#166534';
            const code =
              pin.optCode === 'ganoderma'
                ? 'G'
                : pin.optCode === 'layu_fusarium'
                ? 'F'
                : pin.optCode === 'rayap'
                ? 'R'
                : 'H';
            return `<td style="padding:6px;border:1px solid #cbd5e1;background:${bg};color:${fg};text-align:center;font-weight:700;">${escapeHtmlSafe(code)}</td>`;
          }
          if (isAdj) {
            return `<td style="padding:6px;border:1px dashed #fbbf24;background:#fffbeb;color:#b45309;text-align:center;">!</td>`;
          }
          return `<td style="padding:6px;border:1px solid #e2e8f0;color:#94a3b8;text-align:center;">·</td>`;
        })
        .join('');
      return `<tr><th style="padding:6px;border:1px solid #cbd5e1;background:#f8fafc;text-align:left;">B${rowNum}</th>${cells}</tr>`;
    })
    .join('');

  const detailRows = analysis.gridPins
    .map(
      (pin) => `
      <tr>
        <td style="padding:6px;border:1px solid #cbd5e1;">B${pin.row} • P${pin.palm}</td>
        <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtmlSafe(pin.optTitle)}</td>
        <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtmlSafe(HOTSPOT_STATUS_LABELS[pin.status])}</td>
        <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtmlSafe(pin.report.date)}</td>
        <td style="padding:6px;border:1px solid #cbd5e1;">${escapeHtmlSafe(pin.report.notes || '-')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Peta Sebaran Hotspot OPT — ${escapeHtmlSafe(block.block_name)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; color: #0f172a; }
    h1 { font-size: 20px; margin-bottom: 4px; }
    p.meta { font-size: 13px; color: #475569; margin-top: 0; }
    .stats { display: flex; gap: 16px; margin: 16px 0; flex-wrap: wrap; }
    .stat { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; font-size: 13px; }
    table { border-collapse: collapse; width: 100%; font-size: 12px; margin-top: 12px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <h1>Peta Sebaran Hotspot OPT Kronis — ${escapeHtmlSafe(block.block_name)}</h1>
  <p class="meta">Petani: ${escapeHtmlSafe(block.farmer_name)} | Desa: ${escapeHtmlSafe(block.village_name)} | Bulan Sensus: ${escapeHtmlSafe(analysis.selectedMonth || 'Semua')}</p>
  <div class="stats">
    <div class="stat"><strong>Total Pokok Terpetakan:</strong> ${analysis.stats.totalMappedPalms}</div>
    <div class="stat"><strong>Aktif/Menyebar:</strong> ${analysis.stats.activeCount}</div>
    <div class="stat"><strong>Sudah Ditangani:</strong> ${analysis.stats.treatedCount}</div>
    <div class="stat"><strong>Terkendali:</strong> ${analysis.stats.controlledCount}</div>
    <div class="stat"><strong>Pokok Tetangga Waspada (!):</strong> ${analysis.stats.adjacentRiskCount}</div>
  </div>
  <h3>Grid Baris × Pokok (G = Ganoderma, F = Fusarium, R = Rayap, ! = Tetangga Berisiko)</h3>
  <table>
    <thead><tr><th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;">Baris \\ Pokok</th>${headerCols}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
  <h3 style="margin-top:20px;">Daftar Titik Terpetakan</h3>
  <table>
    <thead>
      <tr>
        <th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;">Lokasi</th>
        <th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;">OPT</th>
        <th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;">Status</th>
        <th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;">Tanggal</th>
        <th style="padding:6px;border:1px solid #cbd5e1;background:#f1f5f9;text-align:left;">Catatan</th>
      </tr>
    </thead>
    <tbody>${detailRows || '<tr><td colspan="5" style="padding:8px;text-align:center;">Belum ada titik grid tercatat.</td></tr>'}</tbody>
  </table>
</body>
</html>`;
}
