import { Bell, Calendar, RefreshCw, Search, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { OverviewSummary } from '../../shared/types.ts';
import { formatRelativeTime } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  summary: OverviewSummary | null;
  lastUpdated: string | null;
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  motionEnabled: boolean;
  onToggleMotion: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  confidential: 'Confidential Desk',
  'bnb-market': 'BNB Market & Leak Lab',
  overview: 'Overview',
  execution: 'Execution Lab',
  underlying: 'By Underlying Stock',
  issuers: 'Issuers & Transfer Models',
  chains: 'Chains & Settlement Ledgers',
  sources: 'Sources & Methodology',
};

export function TopBar({
  activeSection,
  onSelectSection,
  summary,
  lastUpdated,
  loading,
  searchQuery,
  onSearchChange,
  onRefresh,
  motionEnabled,
  onToggleMotion,
}: TopBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  let dotClass = 'live-dot snapshot';
  let statusText = 'Syncing tokenised stock universe...';
  if (summary) {
    const synced = lastUpdated ? `synced ${formatRelativeTime(lastUpdated)}` : 'ready';
    if (summary.liveCount === summary.totalDeployments) {
      dotClass = 'live-dot';
      statusText = `${summary.uniqueUnderlyings} stocks · ${summary.totalDeployments} deployments · ${summary.activeChains} chains · ${synced}`;
    } else if (summary.liveCount > 0 || summary.partialCount > 0) {
      dotClass = 'live-dot partial';
      statusText = `${summary.uniqueUnderlyings} stocks · ${summary.liveCount + summary.partialCount}/${summary.totalDeployments} live RPC/DEX · ${synced}`;
    } else {
      dotClass = 'live-dot';
      statusText = `${summary.uniqueUnderlyings} stocks · ${summary.totalDeployments} deployments · snapshot baseline · ${synced}`;
    }
  }

  return (
    <header className="header-bar">
      <div className="header-left">
        <h1 className="header-title">{SECTION_TITLES[activeSection]}</h1>
        <div className="header-status">
          <span className={dotClass} />
          <span>{statusText}</span>
        </div>
      </div>

      <div className="header-controls">
        <label className="search-box">
          <Search size={15} />
          <input
            ref={searchInputRef}
            type="search"
            placeholder="Search Microsoft, MSFT, NVDA..."
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeSection !== 'overview' && e.target.value.trim().length > 0) {
                onSelectSection('overview');
              }
            }}
          />
          <span className="kbd-cap">/</span>
        </label>

        <button
          type="button"
          className={`motion-toggle-btn ${motionEnabled ? 'on' : ''}`}
          onClick={onToggleMotion}
          title="Toggle dashboard animations"
        >
          <Sparkles size={13} color={motionEnabled ? '#D5F654' : undefined} />
          <span>Motion: {motionEnabled ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          className="header-pill-btn"
          onClick={() => onSelectSection('sources')}
          title="View live RPC and DexScreener feed details"
        >
          <Calendar size={14} />
          <span>24h DEX · Live RPC</span>
        </button>

        <button
          type="button"
          className="header-icon-btn"
          onClick={() => onSelectSection('sources')}
          aria-label="Adapter health"
          title="Adapter health & alerts"
        >
          <Bell size={15} />
        </button>

        <button
          type="button"
          className="cta-obsidian"
          onClick={onRefresh}
          disabled={loading}
        >
          <span>{loading ? 'Syncing...' : 'Refresh feeds'}</span>
          <span className="cta-lime-badge">
            <RefreshCw size={13} strokeWidth={2.4} className={loading ? 'spin' : ''} />
          </span>
        </button>
      </div>
    </header>
  );
}
