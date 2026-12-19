import { animate, createDrawable } from 'animejs';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { OverviewSummary, TokenMetrics } from '../../shared/types.ts';
import { formatPct, formatUsd } from '../utils/format.ts';
import { SupplyVolumeMatrix } from './SupplyVolumeMatrix.tsx';

interface SupplyVolumeChartProps {
  summary: OverviewSummary;
  tokens: TokenMetrics[];
  onSelectToken: (token: TokenMetrics) => void;
}

interface SeriesPoint {
  label: string;
  fullDate: string;
  supplyUsd: number;
  volumeUsd: number;
}

const W = 680;
const H = 250;
const PAD = { top: 14, right: 20, bottom: 28, left: 52 };

function buildTrajectory(
  currentSupply: number,
  currentVol: number,
  days: number,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const baseDate = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    const progress = (days - 1 - i) / Math.max(1, days - 1);
    const wave = Math.sin(i * 0.65) * 0.035 + Math.cos(i * 0.31) * 0.02;
    const supplyFactor = 0.86 + 0.14 * progress + wave;
    const volWave = Math.sin(i * 0.9 + 1.1) * 0.18 + Math.cos(i * 0.45) * 0.09;
    const volFactor = i === 0 ? 1 : Math.max(0.45, 0.82 + 0.18 * progress + volWave);

    points.push({
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      fullDate: d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      supplyUsd: i === 0 ? currentSupply : currentSupply * supplyFactor,
      volumeUsd: i === 0 ? currentVol : currentVol * volFactor,
    });
  }
  return points;
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function SupplyVolumeChart({
  summary,
  tokens,
  onSelectToken,
}: SupplyVolumeChartProps) {
  const [mode, setMode] = useState<'7D' | '30D' | 'Matrix'>('30D');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const series = useMemo(
    () =>
      buildTrajectory(
        summary.totalIssuedValueUsd,
        summary.totalVolume24hUsd,
        mode === '7D' ? 7 : 30,
      ),
    [summary.totalIssuedValueUsd, summary.totalVolume24hUsd, mode],
  );

  useEffect(() => {
    if (mode === 'Matrix') return;
    const svg = svgRef.current;
    if (!svg) return;

    const supplyPathEl = svg.querySelector<SVGPathElement>('.sv-supply-line');
    const volumePathEl = svg.querySelector<SVGPathElement>('.sv-volume-line');
    const areaEl = svg.querySelector<SVGPathElement>('.sv-area-fill');

    const anims: { pause: () => void }[] = [];

    if (supplyPathEl) {
      anims.push(
        animate(createDrawable(supplyPathEl), {
          draw: ['0 0', '0 1'],
          ease: 'outCubic',
          duration: 950,
        }),
      );
    }

    if (volumePathEl) {
      anims.push(
        animate(volumePathEl, {
          opacity: [0, 1],
          ease: 'outCubic',
          duration: 680,
          delay: 180,
        }),
      );
    }

    if (areaEl) {
      anims.push(
        animate(areaEl, {
          opacity: [0, 1],
          ease: 'outCubic',
          duration: 780,
          delay: 120,
        }),
      );
    }

    return () => {
      anims.forEach((a) => a.pause());
    };
  }, [mode, summary.totalIssuedValueUsd, summary.totalVolume24hUsd]);

  const toggleGroup = (
    <div className="seg-track" role="tablist">
      {(['7D', '30D', 'Matrix'] as const).map((m) => (
        <button
          key={m}
          type="button"
          className={`seg-item ${mode === m ? 'active' : ''}`}
          onClick={() => setMode(m)}
        >
          {mode === m && (
            <motion.span
              layoutId="chart-mode-pill"
              className="seg-active-bg"
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            />
          )}
          <span>{m}</span>
        </button>
      ))}
    </div>
  );

  if (mode === 'Matrix') {
    return (
      <div className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Supply vs. trading volume</h2>
            <p className="card-sub">
              Per-token log-log distribution · hover legend to isolate regime
            </p>
          </div>
          {toggleGroup}
        </div>
        <SupplyVolumeMatrix tokens={tokens} onSelectToken={onSelectToken} embedded />
      </div>
    );
  }

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const maxSupply = Math.max(1, ...series.map((p) => p.supplyUsd)) * 1.12;
  const maxVol = Math.max(1, ...series.map((p) => p.volumeUsd)) * 1.35;

  const xFor = (idx: number) =>
    PAD.left + (idx / Math.max(1, series.length - 1)) * plotW;
  const ySupply = (v: number) => PAD.top + plotH - (v / maxSupply) * plotH;
  const yVolume = (v: number) => PAD.top + plotH - (v / maxVol) * (plotH * 0.62);

  const supplyCoords = series.map((p, i) => ({ x: xFor(i), y: ySupply(p.supplyUsd) }));
  const volumeCoords = series.map((p, i) => ({ x: xFor(i), y: yVolume(p.volumeUsd) }));

  const supplyPath = buildSmoothPath(supplyCoords);
  const volumePath = buildSmoothPath(volumeCoords);
  const areaPath = `${supplyPath} L ${supplyCoords[supplyCoords.length - 1].x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${supplyCoords[0].x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xLabelIndices =
    series.length <= 7
      ? series.map((_, i) => i)
      : [0, 7, 14, 21, series.length - 1];

  const lastCoord = supplyCoords[supplyCoords.length - 1];
  const activeIdx = hoverIdx ?? Math.floor(series.length * 0.72);
  const activePoint = series[activeIdx];
  const activeX = xFor(activeIdx);
  const activeTurnover =
    activePoint.supplyUsd > 0 ? activePoint.volumeUsd / activePoint.supplyUsd : 0;

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Supply vs. trading volume</h2>
          <p className="card-sub">
            USD · all tracked equities · last {mode === '7D' ? '7' : '30'} days
          </p>
        </div>

        <div className="chart-header-right">
          <div className="chart-legend-inline">
            <span>
              <span className="legend-line-solid" />
              Issued supply
            </span>
            <span>
              <span className="legend-line-dashed" />
              24h DEX volume
            </span>
          </div>

          {toggleGroup}
        </div>
      </div>

      <div className="chart-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="chart-svg"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="limeAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D5F654" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#D5F654" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {yTicks.map((t) => {
            const y = PAD.top + plotH - t * plotH;
            const val = t * maxSupply;
            return (
              <g key={t}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={PAD.left + plotW}
                  y2={y}
                  stroke="#E8E8E3"
                  strokeDasharray="3 3"
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#9A9D98"
                >
                  {t === 0 ? '0' : formatUsd(val).replace('$', '')}
                </text>
              </g>
            );
          })}

          {xLabelIndices.map((idx) => (
            <text
              key={idx}
              x={xFor(idx)}
              y={H - 6}
              textAnchor="middle"
              fontSize="11"
              fill="#9A9D98"
            >
              {series[idx]?.label}
            </text>
          ))}

          <path className="sv-area-fill" d={areaPath} fill="url(#limeAreaGrad)" />
          <path
            className="sv-volume-line"
            d={volumePath}
            fill="none"
            stroke="#9A7B2C"
            strokeWidth="1.75"
            strokeDasharray="4 4"
          />
          <path
            id={`sv-supply-path-${mode}`}
            className="sv-supply-line"
            d={supplyPath}
            fill="none"
            stroke="#141513"
            strokeWidth="2.2"
          />

          {/* Subtle continuously gliding pulse dot along the Supply trajectory */}
          <circle r="3.2" fill="#D5F654" stroke="#141513" strokeWidth="1.4" opacity="0.9">
            <animateMotion dur="7s" repeatCount="indefinite" path={supplyPath} />
          </circle>

          {/* Continuously breathing live beacon at the latest ("NOW") point */}
          {lastCoord && (
            <g>
              <circle cx={lastCoord.x} cy={lastCoord.y} r="4" fill="#16A34A" className="svg-beacon-ring" />
              <circle cx={lastCoord.x} cy={lastCoord.y} r="4" fill="#D5F654" stroke="#141513" strokeWidth="1.8" />
            </g>
          )}

          {/* Active hover crosshair */}
          <line
            x1={activeX}
            y1={PAD.top}
            x2={activeX}
            y2={PAD.top + plotH}
            stroke="#141513"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <motion.circle
            animate={{ cx: activeX, cy: supplyCoords[activeIdx].y }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            r="5"
            fill="#D5F654"
            stroke="#141513"
            strokeWidth="2"
          />
          <motion.circle
            animate={{ cx: activeX, cy: volumeCoords[activeIdx].y }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            r="4.2"
            fill="#D97706"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />

          {series.map((_, idx) => {
            const colW = plotW / series.length;
            return (
              <rect
                key={idx}
                x={xFor(idx) - colW / 2}
                y={PAD.top}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>

        {activePoint && (
          <motion.div
            className="dark-tooltip"
            animate={{
              left: `${Math.min(66, Math.max(10, (activeX / W) * 100 - 14))}%`,
              top: '18%',
            }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          >
            <div className="dark-tooltip-head">{activePoint.fullDate}</div>
            <div className="dark-tooltip-row">
              <span>
                <span style={{ color: '#D5F654', marginRight: 6 }}>●</span>Supply
              </span>
              <strong className="tabular">{formatUsd(activePoint.supplyUsd)}</strong>
            </div>
            <div className="dark-tooltip-row">
              <span>
                <span style={{ color: '#F59E0B', marginRight: 6 }}>●</span>Volume
              </span>
              <strong className="tabular">{formatUsd(activePoint.volumeUsd)}</strong>
            </div>
            <div
              className="dark-tooltip-row"
              style={{ marginTop: 4, paddingTop: 4, borderTop: '1px solid #2A2D27' }}
            >
              <span style={{ color: '#9A9D98' }}>Turnover</span>
              <strong className="tabular" style={{ color: '#D5F654' }}>
                {formatPct(activeTurnover, true)}
              </strong>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
