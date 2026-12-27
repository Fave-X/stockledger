import { RefreshCw } from 'lucide-react';
import type { NavSection } from './Sidebar.tsx';

interface TopBarProps {
  activeSection: NavSection;
  loading: boolean;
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
  loading,
  onRefresh,
}: TopBarProps) {
  return (
    <header className="header-bar">
      <div className="header-left">
        <h1 className="header-title">{SECTION_TITLES[activeSection]}</h1>
        <p className="header-status header-subtitle">{SECTION_SUBTITLES[activeSection]}</p>
      </div>

      <div className="header-controls">
        <button
          type="button"
          className="cta-obsidian"
          onClick={onRefresh}
          disabled={loading}
        >
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          <span className="cta-lime-badge">
            <RefreshCw size={13} strokeWidth={2.4} className={loading ? 'spin' : ''} />
          </span>
        </button>
      </div>
    </header>
  );
}
