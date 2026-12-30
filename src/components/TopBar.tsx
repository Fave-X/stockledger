import { RefreshCw, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { OverviewSummary } from '../../shared/types.ts';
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
}

const SECTION_TITLES: Record<NavSection, string> = {
  confidential: 'Private Buy',
  'bnb-market': 'BNB Stock Pools',
  overview: 'All Stocks',
  execution: 'Trade Calculator',
  underlying: 'Compare Stocks',
  issuers: 'Issuers & Chains',
  chains: 'Issuers & Chains',
  sources: 'Proofs & Limits',
};

const SECTION_SUBTITLES: Record<NavSection, string> = {
  confidential: 'Buy practice Nvidia shares in hidden steps using free play money.',
  'bnb-market': 'Check real BNB stock pool sizes and test what public buying costs.',
  overview: 'Search and browse every tokenised stock across all blockchains.',
  execution: 'Compare price impact for any trade size from $5K to $1M across chains.',
  underlying: 'See every version of the same stock side-by-side across chains and issuers.',
  issuers: 'See which companies and blockchains hold the most stock supply and real trading.',
  chains: 'See which companies and blockchains hold the most stock supply and real trading.',
  sources: 'Live BNB practice receipts, verified contracts, permission tests, honest limits, and data sources.',
};

export function TopBar({
  activeSection,
  onSelectSection,
  loading,
  searchQuery,
  onSearchChange,
  onRefresh,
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

  return (
    <header className="header-bar">
      <div className="header-left">
        <h1 className="header-title">{SECTION_TITLES[activeSection]}</h1>
        <p className="header-status header-subtitle">{SECTION_SUBTITLES[activeSection]}</p>
      </div>

      <div className="header-controls">
        <label className="search-box">
          <Search size={15} />
          <input
            ref={searchInputRef}
            type="search"
            placeholder="Search Nvidia, Apple, Microsoft..."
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
          className="topbar-refresh-btn"
          onClick={onRefresh}
          disabled={loading}
          aria-label={loading ? 'Refreshing feeds' : 'Refresh feeds'}
        >
          <RefreshCw size={14} strokeWidth={2} className={loading ? 'spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>
    </header>
  );
}
