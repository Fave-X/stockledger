import { ArrowRight, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TokenMetrics } from '../../shared/types.ts';
import { formatUsd } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface LiquidGlassNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  tokens: TokenMetrics[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectToken: (token: TokenMetrics) => void;
}

const GLASS_TABS: { id: NavSection; label: string; matchIds?: NavSection[] }[] = [
  { id: 'confidential', label: 'Private Buy' },
  { id: 'bnb-market', label: 'BNB Pools' },
  { id: 'overview', label: 'All Stocks' },
  { id: 'execution', label: 'Calculator' },
  { id: 'underlying', label: 'Compare' },
  { id: 'issuers', label: 'Issuers', matchIds: ['issuers', 'chains'] },
  { id: 'sources', label: 'Proofs' },
];

export function LiquidGlassNav({
  activeSection,
  onSelectSection,
  tokens,
  searchQuery,
  onSearchChange,
  onSelectToken,
}: LiquidGlassNavProps) {
  const [searching, setSearching] = useState(false);
  const tabsWrapRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef<Partial<Record<NavSection, HTMLButtonElement | null>>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const stretchTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const activeTabId = useMemo(() => {
    const found = GLASS_TABS.find((t) =>
      t.matchIds ? t.matchIds.includes(activeSection) : t.id === activeSection,
    );
    return found?.id ?? 'confidential';
  }, [activeSection]);

  const movePill = useCallback(
    (stretch: boolean) => {
      const btn = btnRefs.current[activeTabId];
      const pill = pillRef.current;
      if (!btn || !pill) return;
      pill.style.width = `${btn.offsetWidth}px`;
      if (stretch) {
        pill.style.transform = `translateX(${btn.offsetLeft}px) scaleX(1.15)`;
        if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current);
        stretchTimerRef.current = window.setTimeout(() => {
          pill.style.transform = `translateX(${btn.offsetLeft}px) scaleX(1)`;
        }, 150);
      } else {
        pill.style.transform = `translateX(${btn.offsetLeft}px) scaleX(1)`;
      }
    },
    [activeTabId],
  );

  useEffect(() => {
    movePill(hasMountedRef.current);
    hasMountedRef.current = true;
  }, [movePill, searching]);

  useEffect(() => {
    const wrap = tabsWrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => movePill(false));
    ro.observe(wrap);
    const onResize = () => movePill(false);
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current);
    };
  }, [movePill]);

  const openSearch = useCallback(() => {
    setSearching(true);
    window.setTimeout(() => inputRef.current?.focus(), 70);
  }, []);

  const closeSearch = useCallback(() => {
    setSearching(false);
    window.setTimeout(() => movePill(false), 240);
  }, [movePill]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && !searching && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape' && searching) {
        closeSearch();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searching, openSearch, closeSearch]);

  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...tokens].sort((a, b) => b.liquidityUsd - a.liquidityUsd);
    if (!q) return sorted.slice(0, 6);
    return sorted
      .filter((t) =>
        `${t.symbol} ${t.name} ${t.underlyingTicker} ${t.issuerName} ${t.chainName}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 6);
  }, [tokens, searchQuery]);

  return (
    <div className="lg-stage">
      {/* Subtle inline SVG refraction filter */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{ position: 'absolute', pointerEvents: 'none' }}
      >
        <defs>
          <filter id="sl-liquid-refract" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.025"
              numOctaves="2"
              seed="3"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="5"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <nav
        className={`lg-bar ${searching ? 'searching' : ''}`}
        aria-label="Quick navigation and search"
      >
        <div className="lg-tabs" ref={tabsWrapRef}>
          <span className="lg-pill" ref={pillRef} aria-hidden="true" />
          {GLASS_TABS.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  btnRefs.current[tab.id] = el;
                }}
                type="button"
                className={`lg-tab ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="lg-sep" aria-hidden="true" />

        <button
          type="button"
          className="lg-search-trigger"
          onClick={openSearch}
          aria-label="Open stock search"
        >
          <Search size={14} strokeWidth={2.2} />
          <span>Search</span>
          <span className="lg-kbd">/</span>
        </button>

        <div className="lg-search-box">
          <Search size={15} strokeWidth={2.2} color="#1D4ED8" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search Nvidia, Tesla, Apple, Microsoft…"
            aria-label="Search tokenized stocks"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <button
            type="button"
            className="lg-search-close"
            onClick={() => {
              onSearchChange('');
              closeSearch();
            }}
            aria-label="Close search"
          >
            <X size={14} strokeWidth={2.2} />
          </button>
        </div>
      </nav>

      {searching && (
        <div className="lg-results open" role="listbox" aria-label="Search results">
          {matches.length === 0 ? (
            <div className="lg-empty">
              {tokens.length === 0
                ? 'Loading live stock feeds…'
                : 'No matching stocks found.'}
            </div>
          ) : (
            matches.map((token) => (
              <button
                key={token.id}
                type="button"
                className="lg-res-row"
                role="option"
                aria-selected="false"
                onClick={() => {
                  onSelectToken(token);
                  closeSearch();
                }}
              >
                <span className="lg-res-left">
                  <strong className="lg-res-sym">{token.symbol}</strong>
                  <span className="lg-res-sub">
                    {token.name} · {token.chainName}
                  </span>
                </span>
                <span className="lg-res-right mono">
                  <span>{token.priceUsd > 0 ? `$${token.priceUsd.toFixed(2)}` : '—'}</span>
                  <span className="lg-res-liq">{formatUsd(token.liquidityUsd)}</span>
                </span>
              </button>
            ))
          )}
          {searchQuery.trim().length > 0 && (
            <button
              type="button"
              className="lg-res-footer"
              onClick={() => {
                onSelectSection('overview');
                closeSearch();
              }}
            >
              <span>View all matches in All Stocks</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
