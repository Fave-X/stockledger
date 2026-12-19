import { animate, createDrawable } from 'animejs';
import { Activity, ArrowUpRight, Coins, Droplets, Wallet } from 'lucide-react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { OverviewSummary } from '../../shared/types.ts';
import { formatCompactNumber, formatPct } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface SignalStripProps {
  summary: OverviewSummary;
  onNavigate: (section: NavSection) => void;
}

function useAnimatedValue(target: number, duration = 850): number {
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
  const barsRef = useRef<SVGSVGElement>(null);

  // Cursor-tracking spotlight on dark hero card
  const spotX = useMotionValue(120);
  const spotY = useMotionValue(60);
  const smoothX = useSpring(spotX, { stiffness: 260, damping: 28 });
  const smoothY = useSpring(spotY, { stiffness: 260, damping: 28 });
  const spotlightBg = useMotionTemplate`radial-gradient(220px circle at ${smoothX}px ${smoothY}px, rgba(213, 246, 84, 0.2), transparent 72%)`;

  const animIssued = useAnimatedValue(summary.totalIssuedValueUsd, 900);
  const animVolume = useAnimatedValue(summary.totalVolume24hUsd, 950);
  const animLiquidity = useAnimatedValue(summary.totalLiquidityUsd, 1000);
  const animDormantPct = useAnimatedValue(summary.dormantSupplySharePct, 920);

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
      duration: 950,
      delay: (_el, i) => 120 + (i ?? 0) * 100,
    });

    const bars = root.querySelectorAll<SVGRectElement>('.kpi-mini-bar');
    const barAnim = animate(bars, {
      scaleY: [0, 1],
      ease: 'outBack',
      duration: 700,
      delay: (_el, i) => 180 + (i ?? 0) * 60,
    });

    return () => {
      lineAnim.pause();
      barAnim.pause();
    };
  }, [summary.totalIssuedValueUsd, summary.totalVolume24hUsd]);

  function rippleBars() {
    const svg = barsRef.current;
    if (!svg) return;
    const bars = svg.querySelectorAll<SVGRectElement>('.kpi-mini-bar');
    animate(bars, {
      scaleY: [1, 0.45, 1.08, 1],
      ease: 'outElastic(1, .6)',
      duration: 620,
      delay: (_el, i) => (i ?? 0) * 40,
    });
  }

  function pulseSpark(selector: string) {
    const root = stripRef.current;
    if (!root) return;
    const line = root.querySelector<SVGPathElement>(selector);
    if (!line) return;
    animate(createDrawable(line), {
      draw: ['0 1', '0.15 1', '0 1'],
      ease: 'inOutCubic',
      duration: 540,
    });
  }

  const cardMotion = (index: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] as const },
    whileHover: { y: -3, transition: { duration: 0.16 } },
  });

  return (
    <section ref={stripRef} className="kpi-row" aria-label="Core supply and activity metrics">
      {/* Card 1: Featured Dark Obsidian Card with Cursor Spotlight + Live Beacon */}
      <motion.div
        className="kpi-card hero-dark"
        {...cardMotion(0)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          spotX.set(e.clientX - rect.left);
          spotY.set(e.clientY - rect.top);
        }}
        onMouseEnter={() => pulseSpark('.spark-issued')}
      >
        <motion.div className="hero-spotlight" style={{ background: spotlightBg }} />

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

          <svg width="72" height="26" viewBox="0 0 72 26" aria-hidden="true">
            <path
              className="kpi-spark-line spark-issued"
              d="M2 22 L14 17 L24 19 L36 12 L48 14 L62 5"
              fill="none"
              stroke="#D5F654"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="62" cy="5" r="4" fill="#D5F654" className="svg-beacon-ring" />
            <circle cx="62" cy="5" r="3" fill="#D5F654" />
          </svg>
        </div>
      </motion.div>

      {/* Card 2: 24h DEX Volume with Interactive Rippling Bars */}
      <motion.div
        className="kpi-card"
        {...cardMotion(1)}
        onMouseEnter={rippleBars}
      >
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

          <svg ref={barsRef} width="60" height="26" viewBox="0 0 60 26" aria-hidden="true">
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
      <motion.div
        className="kpi-card"
        {...cardMotion(2)}
        onMouseEnter={() => pulseSpark('.spark-liq')}
      >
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

          <svg width="70" height="26" viewBox="0 0 70 26" aria-hidden="true">
            <path
              className="kpi-spark-line spark-liq"
              d="M2 18 L14 16 L26 13 L38 15 L50 9 L62 6"
              fill="none"
              stroke="#16A34A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="62" cy="6" r="2.8" fill="#16A34A" />
          </svg>
        </div>
      </motion.div>

      {/* Card 4: Idle / Low-Velocity Supply */}
      <motion.div
        className="kpi-card"
        {...cardMotion(3)}
        onMouseEnter={() => pulseSpark('.spark-dormant')}
      >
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

          <svg width="70" height="26" viewBox="0 0 70 26" aria-hidden="true">
            <path
              className="kpi-spark-line spark-dormant"
              d="M2 22 L14 19 L26 20 L38 14 L50 15 L62 6"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="62" cy="6" r="4" fill="#DC2626" className="svg-beacon-ring" />
            <circle cx="62" cy="6" r="2.8" fill="#DC2626" />
          </svg>
        </div>
      </motion.div>
    </section>
  );
}
