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
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.08 + idx * 0.055 }}
              whileHover={{ x: 2, transition: { duration: 0.14 } }}
              onClick={() => onNavigate('chains')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onNavigate('chains');
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div className="inset-left">
                  <div className="avatar-circle">{c.chainName.slice(0, 2).toUpperCase()}</div>
                  <div className="inset-meta">
                    <div className="inset-name">{c.chainName}</div>
                    <div className="inset-sub tabular">
                      {formatUsd(c.issuedValueUsd)} · {c.tokenCount} tokens
                    </div>
                  </div>
                </div>
                <span className={badgeClass}>
                  <span className={`pill-dot ${isVolLeader ? 'pill-pulse-dot' : ''}`} />
                  {badgeText}
                </span>
              </div>

              <div className="chain-mini-bars">
                <div className="chain-mini-row">
                  <span>Sup</span>
                  <div className="chain-mini-track">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(2, c.supplySharePct)}%` }}
                      transition={{ duration: 0.7, delay: 0.18 + idx * 0.05 }}
                      style={{ height: '100%', background: '#141513', borderRadius: 999 }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(c.supplySharePct)}</span>
                </div>
                <div className="chain-mini-row">
                  <span>Vol</span>
                  <div className="chain-mini-track">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${c.volumeSharePct > 0 ? Math.max(2, c.volumeSharePct) : 0}%`,
                      }}
                      transition={{ duration: 0.7, delay: 0.24 + idx * 0.05 }}
                      style={{ height: '100%', background: '#84A80D', borderRadius: 999 }}
                    />
                  </div>
                  <span className="tabular num-col">{formatPct(c.volumeSharePct)}</span>
                </div>
              </div>
            </motion.div>
          );
        })}

        <motion.div
          className="inset-row"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.34 }}
          whileHover={{ x: 2, transition: { duration: 0.14 } }}
          onClick={() => onNavigate('sources')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onNavigate('sources');
          }}
        >
          <div className="inset-left">
            <motion.div
              className="avatar-circle"
              animate={{ scale: [1, 1.06, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.5 }}
              style={{ background: '#121311', color: '#D5F654', borderColor: '#121311' }}
            >
              NY
            </motion.div>
            <div className="inset-meta">
              <div className="inset-name">NYSE Venue</div>
              <div className="inset-sub">Avalanche settlement ledger</div>
            </div>
          </div>
          <span className="pill pill-dormant">
            <span className="pill-dot pill-pulse-dot" />
            Planned
          </span>
        </motion.div>
      </div>
    </div>
  );
}
