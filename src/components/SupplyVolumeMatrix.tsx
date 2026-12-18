import { useState } from 'react';
import type { TokenMetrics } from '../../shared/types.ts';
import { formatPct, formatUsd, regimeMeta } from '../utils/format.ts';

interface SupplyVolumeMatrixProps {
  tokens: TokenMetrics[];
  onSelectToken: (token: TokenMetrics) => void;
  embedded?: boolean;
}

const WIDTH = 680;
const HEIGHT = 260;
const PAD = { top: 16, right: 20, bottom: 36, left: 54 };

const X_MIN = 1e5;
const X_MAX = 1e8;
const Y_MIN = 1e2;
const Y_MAX = 1e7;

function logScale(value: number, min: number, max: number, outMin: number, outMax: number): number {
  const clamped = Math.max(min, Math.min(max, value));
  const t = (Math.log10(clamped) - Math.log10(min)) / (Math.log10(max) - Math.log10(min));
  return outMin + t * (outMax - outMin);
}

export function SupplyVolumeMatrix({
  tokens,
  onSelectToken,
  embedded = false,
}: SupplyVolumeMatrixProps) {
  const [hovered, setHovered] = useState<{
    token: TokenMetrics;
    xPct: number;
    yPct: number;
  } | null>(null);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const xTicks = [1e5, 1e6, 1e7, 1e8];
  const yTicks = [1e2, 1e3, 1e4, 1e5, 1e6, 1e7];

  const xFor = (v: number) => logScale(v, X_MIN, X_MAX, PAD.left, PAD.left + plotW);
  const yFor = (v: number) => logScale(v, Y_MIN, Y_MAX, PAD.top + plotH, PAD.top);

  const turnoverLine = (ratio: number) => {
    const x1 = X_MIN;
    const y1 = Math.max(Y_MIN, x1 * ratio);
    const x2 = Math.min(X_MAX, Y_MAX / ratio);
    const y2 = x2 * ratio;
    return { x1: xFor(x1), y1: yFor(y1), x2: xFor(x2), y2: yFor(y2) };
  };

  const line1Pct = turnoverLine(0.01);
  const line10Pct = turnoverLine(0.1);

  const content = (
    <>
      <div className="chart-wrap">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="chart-svg" role="img">
          {xTicks.map((tick) => {
            const x = xFor(tick);
            return (
              <g key={`x-${tick}`}>
                <line
                  x1={x}
                  y1={PAD.top}
                  x2={x}
                  y2={PAD.top + plotH}
                  stroke="#E8E8E3"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={PAD.top + plotH + 16}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#9A9D98"
                >
                  {formatUsd(tick)}
                </text>
              </g>
            );
          })}

          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={`y-${tick}`}>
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
                  {tick === Y_MIN ? 'Dormant' : formatUsd(tick)}
                </text>
              </g>
            );
          })}

          <line
            x1={line1Pct.x1}
            y1={line1Pct.y1}
            x2={line1Pct.x2}
            y2={line1Pct.y2}
            stroke="#D4D4CD"
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
          <text
            x={line1Pct.x2 - 4}
            y={line1Pct.y2 - 5}
            textAnchor="end"
            fontSize="10"
            fill="#6B6E6A"
          >
            1% turnover
          </text>

          <line
            x1={line10Pct.x1}
            y1={line10Pct.y1}
            x2={line10Pct.x2}
            y2={line10Pct.y2}
            stroke="#D4D4CD"
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
          <text
            x={line10Pct.x2 - 4}
            y={line10Pct.y2 + 12}
            textAnchor="end"
            fontSize="10"
            fill="#6B6E6A"
          >
            10% turnover
          </text>

          {tokens.map((token) => {
            const cx = xFor(Math.max(X_MIN, token.issuedValueUsd));
            const cy = yFor(Math.max(Y_MIN, token.volume24hUsd));
            const liqSqrt = Math.sqrt(Math.max(0, token.liquidityUsd));
            const r = Math.max(5.5, Math.min(18, 4.5 + liqSqrt / 100));
            const meta = regimeMeta(token.activityRegime);
            const isHovered = hovered?.token.id === token.id;

            return (
              <g
                key={token.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() =>
                  setHovered({
                    token,
                    xPct: (cx / WIDTH) * 100,
                    yPct: (cy / HEIGHT) * 100,
                  })
                }
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectToken(token)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={meta.color}
                  fillOpacity={isHovered ? 0.92 : 0.76}
                  stroke="#FFFFFF"
                  strokeWidth={isHovered ? 2 : 1.2}
                />
                {(token.issuedValueUsd >= 6_000_000 || token.volume24hUsd >= 500_000) && (
                  <text
                    x={cx}
                    y={cy - r - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#141513"
                  >
                    {token.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hovered && (
          <div
            className="dark-tooltip"
            style={{
              left: `${Math.min(68, Math.max(6, hovered.xPct))}%`,
              top: `${Math.max(4, hovered.yPct - 18)}%`,
            }}
          >
            <div className="dark-tooltip-head">
              {hovered.token.symbol} · {hovered.token.chainName}
            </div>
            <div className="dark-tooltip-row">
              <span>Issued Value</span>
              <strong className="tabular">{formatUsd(hovered.token.issuedValueUsd)}</strong>
            </div>
            <div className="dark-tooltip-row">
              <span>24h Volume</span>
              <strong className="tabular">{formatUsd(hovered.token.volume24hUsd)}</strong>
            </div>
            <div className="dark-tooltip-row">
              <span>DEX Liquidity</span>
              <strong className="tabular">{formatUsd(hovered.token.liquidityUsd)}</strong>
            </div>
            <div className="dark-tooltip-row">
              <span>Turnover</span>
              <strong className="tabular">{formatPct(hovered.token.turnoverRatio, true)}</strong>
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 14,
          paddingTop: 8,
          borderTop: '1px solid #E8E8E3',
          fontSize: 12,
          color: '#6B6E6A',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="pill-dot" style={{ color: '#16A34A' }} /> Active
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="pill-dot" style={{ color: '#1D4ED8' }} /> Quiet
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="pill-dot" style={{ color: '#D97706' }} /> Thin depth
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="pill-dot" style={{ color: '#DC2626' }} /> Dormant / Gated
        </span>
      </div>
    </>
  );

  if (embedded) return content;

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Supply vs. trading volume matrix</h2>
          <p className="card-sub">Log-log view of issued value vs. 24h DEX volume</p>
        </div>
      </div>
      {content}
    </div>
  );
}
