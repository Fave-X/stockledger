import type { ActivityRegime, TransferModel } from '../../shared/types.ts';

export function formatUsd(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '$0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  if (abs >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(4)}`;
}

export function formatCompactNumber(value: number): { num: string; unit: string } {
  if (!Number.isFinite(value) || value === 0) return { num: '$0', unit: '' };
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return { num: `$${(value / 1_000_000_000).toFixed(2)}`, unit: 'B' };
  }
  if (abs >= 1_000_000) {
    return { num: `$${(value / 1_000_000).toFixed(2)}`, unit: 'M' };
  }
  if (abs >= 1_000) {
    return { num: `$${(value / 1_000).toFixed(1)}`, unit: 'K' };
  }
  return { num: `$${value.toFixed(0)}`, unit: '' };
}

export function formatNumber(value: number, maxDecimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

export function formatPct(ratioOrPct: number, isRatio = false): string {
  const pct = isRatio ? ratioOrPct * 100 : ratioOrPct;
  if (!Number.isFinite(pct) || pct === 0) return '0.0%';
  if (pct < 0.01) return '<0.01%';
  if (pct < 1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(1)}%`;
}

export function formatBps(bps: number | null): string {
  if (bps === null || !Number.isFinite(bps)) return '—';
  const rounded = Math.round(bps);
  if (rounded === 0) return '0 bps';
  return `${rounded > 0 ? '+' : ''}${rounded} bps`;
}

export function shortAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function regimeMeta(regime: ActivityRegime): {
  label: string;
  pillClass: string;
  color: string;
} {
  switch (regime) {
    case 'active-trading':
      return {
        label: 'Active',
        pillClass: 'pill pill-active',
        color: '#16A34A',
      };
    case 'liquid-quiet':
      return {
        label: 'Quiet',
        pillClass: 'pill pill-quiet',
        color: '#1D4ED8',
      };
    case 'thin-depth':
      return {
        label: 'Thin depth',
        pillClass: 'pill pill-thin',
        color: '#D97706',
      };
    case 'dormant':
      return {
        label: 'Dormant',
        pillClass: 'pill pill-dormant',
        color: '#DC2626',
      };
  }
}

export function transferModelLabel(model: TransferModel): string {
  switch (model) {
    case 'permissionless':
      return 'Permissionless';
    case 'kyc-gated':
      return 'KYC-Gated';
    case 'hybrid':
      return 'Hybrid ERC-20';
  }
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  return `${Math.round(diffMin / 60)}h ago`;
}
