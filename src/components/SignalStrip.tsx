import { animate, createDrawable } from 'animejs';
import { Activity, ArrowUpRight, Coins, Droplets, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { OverviewSummary } from '../../shared/types.ts';
import { formatCompactNumber, formatPct } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface SignalStripProps {
  summary: OverviewSummary;
  onNavigate: (section: NavSection) => void;
}

function useAnimatedValue(target: number, duration = 750): number {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const state = { val: currentRef.current };
    const anim = animate(state, {
      val: target,
      duration,
      ease: 'outExpo',
      onUpdate: () => {
        currentRef.current = state.val;
        setDisplay(state.val);
      },
    });
    return () => {
      anim.pause();
    };
  }, [target, duration]);

  return display;
}

export function SignalStrip({ summary, onNavigate }: SignalStripProps) {
  const stripRef = useRef<HTMLElement>(null);

  const animIssued = useAnimatedValue(summary.totalIssuedValueUsd, 820);
  const animVolume = useAnimatedValue(summary.totalVolume24hUsd, 860);
  const animLiquidity = useAnimatedValue(summary.totalLiquidityUsd, 900);
  const animDormantPct = useAnimatedValue(summary.dormantSupplySharePct, 840);

  const issued = formatCompactNumber(animIssued);
  const volume = formatCompactNumber(animVolume);
  const liquidity = formatCompactNumber(animLiquidity);

  useEffect(() => {
    const root = stripRef.current;
    if (!root) return;

    const lines = root.querySelectorAll<SVGPathElement>('.kpi-spark-line');
    const drawables = createDrawable(lines);
    const lineAnim = animate(drawables, {
      draw: ['0 0', '0 1'],
      ease: 'outCubic',
      duration: 850,
      delay: (_el, i) => 120 + (i ?? 0) * 90,
    });

    const bars = root.querySelectorAll<SVGRectElement>('.kpi-mini-bar');
    const barAnim = animate(bars, {
      scaleY: [0, 1],
      ease: 'outBack',
      duration: 650,
      delay: (_el, i) => 180 + (i ?? 0) * 55,
    });

    return () => {
      lineAnim.pause();
      barAnim.pause();
    };
  }, [summary.totalIssuedValueUsd, summary.totalVolume24hUsd]);

  const cardMotion = (index: number) => ({
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.38, delay: index * 0.055, ease: [0.22, 1, 0.36, 1] as const },
    whileHover: { y: -2, transition: { duration: 0.16 } },
  });

  return (
    <section ref={stripRef} className="kpi-row" aria-label="Core supply and activity metrics">
      {/* Card 1: Featured Dark Obsidian Card */}
      <motion.div className="kpi-card hero-dark" {...cardMotion(0)}>
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Coins size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">Issued supply</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('issuers')}
            aria-label="Inspect issuers"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{issued.num}</span>
          <span className="kpi-unit">{issued.unit} USD</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-lime-dark">{summary.totalDeployments} tokens</span>
            <span className="kpi-sub-text">across {summary.activeChains} chains</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              className="kpi-spark-line"
              d="M2 20 L14 15 L24 17 L36 10 L48 12 L62 3"
              fill="none"
              stroke="#D5F654"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </motion.div>

      {/* Card 2: 24h DEX Volume */}
      <motion.div className="kpi-card" {...cardMotion(1)}>
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Activity size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">24h DEX volume</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('chains')}
            aria-label="Inspect chains"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{volume.num}</span>
          <span className="kpi-unit">{volume.unit}</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-active">{formatPct(summary.aggregateTurnoverPct)}</span>
            <span className="kpi-sub-text">daily turnover</span>
          </div>

          <svg width="60" height="26" viewBox="0 0 60 26" aria-hidden="true">
            {[
              { x: 2, y: 15, h: 11, fill: '#E3E6E1' },
              { x: 12, y: 11, h: 15, fill: '#DCE2DA' },
              { x: 22, y: 13, h: 13, fill: '#D5DDD3' },
              { x: 32, y: 8, h: 18, fill: '#C9D8C5' },
              { x: 42, y: 5, h: 21, fill: '#9ED3AE' },
              { x: 52, y: 2, h: 24, fill: '#16A34A' },
            ].map((b) => (
              <rect
                key={b.x}
                className="kpi-mini-bar"
                x={b.x}
                y={b.y}
                width="7"
                height={b.h}
                rx="2"
                fill={b.fill}
                style={{ transformOrigin: `${b.x + 3.5}px 26px` }}
              />
            ))}
          </svg>
        </div>
      </motion.div>

      {/* Card 3: DEX Liquidity */}
      <motion.div className="kpi-card" {...cardMotion(2)}>
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Droplets size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">DEX liquidity</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('underlying')}
            aria-label="Compare by underlying"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{liquidity.num}</span>
          <span className="kpi-unit">{liquidity.unit}</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-active">{formatPct(summary.aggregateDepthPct)}</span>
            <span className="kpi-sub-text">of issued supply</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              className="kpi-spark-line"
              d="M2 16 L14 14 L26 11 L38 13 L50 7 L62 4"
              fill="none"
              stroke="#16A34A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </motion.div>

      {/* Card 4: Idle / Low-Velocity Supply */}
      <motion.div className="kpi-card" {...cardMotion(3)}>
        <div className="kpi-top">
          <div className="kpi-title-group">
            <div className="kpi-icon-badge">
              <Wallet size={15} strokeWidth={2} />
            </div>
            <span className="kpi-title">Idle / gated supply</span>
          </div>
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={() => onNavigate('sources')}
            aria-label="View methodology"
          >
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="kpi-value-row tabular">
          <span className="kpi-number">{animDormantPct.toFixed(1)}</span>
          <span className="kpi-unit">% share</span>
        </div>

        <div className="kpi-bottom">
          <div className="kpi-delta-group">
            <span className="pill pill-dormant">&lt;0.5%</span>
            <span className="kpi-sub-text">daily turnover</span>
          </div>

          <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
            <path
              className="kpi-spark-line"
              d="M2 20 L14 17 L26 18 L38 12 L50 13 L62 4"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </motion.div>
    </section>
  );
}
