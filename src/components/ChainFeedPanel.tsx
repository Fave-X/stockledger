import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import type { ChainBreakdown } from '../../shared/types.ts';
import { formatPct, formatUsd } from '../utils/format.ts';
import type { NavSection } from './Sidebar.tsx';

interface ChainFeedPanelProps {
  byChain: ChainBreakdown[];
  onNavigate: (section: NavSection) => void;
}

export function ChainFeedPanel({ byChain, onNavigate }: ChainFeedPanelProps) {
  const topChains = byChain.slice(0, 4);

  return (
    <div className="card">
      <div className="card-head" style={{ alignItems: 'center' }}>
        <div>
          <h2 className="card-title">Ledgers &amp; pipeline</h2>
          <p className="card-sub">{byChain.length} active chains · 1 planned</p>
        </div>
        <button
          type="button"
          className="circle-arrow-btn"
          onClick={() => onNavigate('chains')}
          aria-label="View all chains"
        >
          <ArrowUpRight size={14} />
        </button>
      </div>

      <div className="inset-list">
        {topChains.map((c, idx) => {
          const isVolLeader = c.volumeSharePct >= 50;
          const badgeClass = isVolLeader
            ? 'pill pill-active'
            : c.volumeSharePct >= 5
              ? 'pill pill-quiet'
              : 'pill pill-thin';
          const badgeText =
            c.volumeSharePct > 0 ? `${formatPct(c.volumeSharePct)} vol` : 'Zero DEX';

          return (
            <motion.div
              key={c.chainId}
              className="inset-row"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.08 + idx * 0.05 }}
              whileHover={{ x: 2, transition: { duration: 0.14 } }}
              onClick={() => onNavigate('chains')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onNavigate('chains');
              }}
            >
              <div className="inset-left">
                <div className="avatar-circle">{c.chainName.slice(0, 2).toUpperCase()}</div>
                <div className="inset-meta">
                  <div className="inset-name">{c.chainName}</div>
                  <div className="inset-sub tabular">
                    {formatUsd(c.issuedValueUsd)} supply · {c.tokenCount} tokens
                  </div>
                </div>
              </div>
              <span className={badgeClass}>
                <span className="pill-dot" />
                {badgeText}
              </span>
            </motion.div>
          );
        })}

        <motion.div
          className="inset-row"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.32 }}
          whileHover={{ x: 2, transition: { duration: 0.14 } }}
          onClick={() => onNavigate('sources')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onNavigate('sources');
          }}
        >
          <div className="inset-left">
            <div
              className="avatar-circle"
              style={{ background: '#121311', color: '#D5F654', borderColor: '#121311' }}
            >
              NY
            </div>
            <div className="inset-meta">
              <div className="inset-name">NYSE Venue</div>
              <div className="inset-sub">Avalanche settlement ledger</div>
            </div>
          </div>
          <span className="pill pill-dormant">
            <span className="pill-dot" />
            Planned
          </span>
        </motion.div>
      </div>
    </div>
  );
}
