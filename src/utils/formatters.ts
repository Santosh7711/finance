import { DateRangeId, FinancialYearId } from '../types/finsight';

/**
 * Formats an INR value in Crore (Cr) or Lakh (L) using Indian numbering conventions.
 */
export function formatINRCompact(amount: number, decimals = 2): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(decimals)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(decimals)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatINRFull(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}₹${Math.round(Math.abs(amount)).toLocaleString('en-IN')}`;
}

export function formatINRChartAxis(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(0)}L`;
  }
  return `${sign}₹${Math.round(abs / 1000)}k`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatSignedPercent(value: number, decimals = 1): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}%`;
}

export function formatSignedBps(bps: number): string {
  const prefix = bps > 0 ? '+' : '';
  return `${prefix}${Math.round(bps)} bps`;
}

export function getDateRangeLabel(fy: FinancialYearId, range: DateRangeId): string {
  const fyShort = fy === 'FY2025-26' ? 'FY 2025-26' : 'FY 2024-25';
  const startYr = fy === 'FY2025-26' ? '25' : '24';
  const endYr = fy === 'FY2025-26' ? '26' : '25';

  switch (range) {
    case 'FULL_FY':
      return `${fyShort} (Apr ${startYr} – Mar ${endYr})`;
    case 'Q1':
      return `${fyShort} Q1 (Apr – Jun ${startYr})`;
    case 'Q2':
      return `${fyShort} Q2 (Jul – Sep ${startYr})`;
    case 'Q3':
      return `${fyShort} Q3 (Oct – Dec ${startYr})`;
    case 'Q4':
      return `${fyShort} Q4 (Jan – Mar ${endYr})`;
    case 'LAST_6M':
      return `${fyShort} H2 (Oct ${startYr} – Mar ${endYr})`;
    case 'LAST_3M':
      return `${fyShort} Last 3M (Jan – Mar ${endYr})`;
  }
}

export function getMonthIndicesForRange(range: DateRangeId): number[] {
  switch (range) {
    case 'FULL_FY':
      return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    case 'Q1':
      return [0, 1, 2];
    case 'Q2':
      return [3, 4, 5];
    case 'Q3':
      return [6, 7, 8];
    case 'Q4':
      return [9, 10, 11];
    case 'LAST_6M':
      return [6, 7, 8, 9, 10, 11];
    case 'LAST_3M':
      return [9, 10, 11];
  }
}
