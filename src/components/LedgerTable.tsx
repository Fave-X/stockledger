import { ArrowDown, ArrowUp, ChevronRight, Download } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { ActivityRegime, TokenMetrics } from '../../shared/types.ts';
import {
  formatBps,
  formatNumber,
  formatPct,
  formatUsd,
  regimeMeta,
  transferModelLabel,
} from '../utils/format.ts';
import { TokenThumb } from './TokenThumb.tsx';

interface LedgerTableProps {
  tokens: TokenMetrics[];
  searchQuery: string;
  onSelectToken: (token: TokenMetrics) => void;
}

type SortKey =
  | 'symbol'
  | 'issuedValueUsd'
  | 'volume24hUsd'
  | 'liquidityUsd'
  | 'priceUsd';

export function LedgerTable({ tokens, searchQuery, onSelectToken }: LedgerTableProps) {
  const [regimeTab, setRegimeTab] = useState<'all' | ActivityRegime>('all');
  const [chainFilter, setChainFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('issuedValueUsd');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);

  const chains = useMemo(
    () => Array.from(new Map(tokens.map((t) => [t.chainId, t.chainName])).entries()),
    [tokens],
  );

  const counts = useMemo(
    () => ({
      all: tokens.length,
      'active-trading': tokens.filter((t) => t.activityRegime === 'active-trading').length,
      'liquid-quiet': tokens.filter((t) => t.activityRegime === 'liquid-quiet').length,
      'thin-depth': tokens.filter((t) => t.activityRegime === 'thin-depth').length,
      dormant: tokens.filter((t) => t.activityRegime === 'dormant').length,
    }),
    [tokens],
  );

  const maxSupplyUsd = useMemo(
    () => Math.max(1, ...tokens.map((t) => t.issuedValueUsd)),
    [tokens],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tokens
      .filter((t) => {
        if (regimeTab !== 'all' && t.activityRegime !== regimeTab) return false;
        if (chainFilter !== 'all' && t.chainId !== chainFilter) return false;
        if (!q) return true;
        return (
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.underlyingTicker.toLowerCase().includes(q) ||
          t.underlyingName.toLowerCase().includes(q) ||
          t.issuerName.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q) ||
          (t.searchAliases ?? []).some((alias) => alias.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const mul = sortDir === 'asc' ? 1 : -1;
        if (sortKey === 'symbol') return a.symbol.localeCompare(b.symbol) * mul;
        return (a[sortKey] - b[sortKey]) * mul;
      });
  }, [tokens, searchQuery, regimeTab, chainFilter, sortKey, sortDir]);

  const visibleRows = useMemo(
    () => (pageSize === 0 ? filtered : filtered.slice(0, pageSize)),
    [filtered, pageSize],
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  function exportCsv() {
    const headers = [
      'Symbol',
      'Underlying',
      'Issuer',
      'Chain',
      'TransferModel',
      'TotalSupply',
      'PriceUSD',
      'IssuedValueUSD',
      'Volume24hUSD',
      'LiquidityUSD',
      'TurnoverPct',
      'Regime',
      'Address',
    ];
    const rows = filtered.map((t) => [
      t.symbol,
      t.underlyingTicker,
      t.issuerName,
      t.chainName,
      t.transferModel,
      t.totalSupply.toFixed(2),
      t.priceUsd.toFixed(2),
      t.issuedValueUsd.toFixed(2),
      t.volume24hUsd.toFixed(2),
      t.liquidityUsd.toFixed(2),
      (t.turnoverRatio * 100).toFixed(3),
      t.activityRegime,
      t.address,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stockledger-tokens.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />;
  };

  return (
    <section className="card" aria-label="Tokenised stocks ledger">
      <div className="table-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <h2 className="card-title">Tokenised stocks</h2>
          <div className="filter-tabs" role="tablist">
            {(
              [
                ['all', 'All', counts.all],
                ['active-trading', 'Active', counts['active-trading']],
                ['liquid-quiet', 'Quiet', counts['liquid-quiet']],
                ['thin-depth', 'Thin', counts['thin-depth']],
                ['dormant', 'Dormant', counts.dormant],
              ] as const
            ).map(([key, label, count]) => {
              const isActive = regimeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={`filter-tab ${isActive ? 'active' : ''}`}
                  onClick={() => setRegimeTab(key)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="ledger-filter-pill"
                      className="filter-active-bg"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <span>{label}</span>
                  <span className="filter-count tabular">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={chainFilter}
            onChange={(e) => setChainFilter(e.target.value)}
            aria-label="Filter by chain"
            style={{
              height: 32,
              padding: '0 10px',
              borderRadius: 9,
              border: '1px solid #E8E8E3',
              background: '#FFFFFF',
              fontSize: 12.5,
              color: '#141513',
            }}
          >
            <option value="all">All chains</option>
            {chains.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="header-icon-btn"
            style={{ width: 32, height: 32, borderRadius: 9 }}
            onClick={exportCsv}
            title="Export filtered table to CSV"
            aria-label="Export CSV"
          >
            <Download size={14} />
          </button>
        </div>
      </div>

      <div className="table-scroll">
        <table className="crate-table">
          <thead>
            <tr>
              <th>
                <button type="button" className="th-sort" onClick={() => toggleSort('symbol')}>
                  Token <SortIcon col="symbol" />
                </button>
              </th>
              <th>Issuer &amp; Chain</th>
              <th className="num-col">
                <button
                  type="button"
                  className="th-sort"
                  onClick={() => toggleSort('issuedValueUsd')}
                >
                  Issued supply <SortIcon col="issuedValueUsd" />
                </button>
              </th>
              <th className="num-col">
                <button
                  type="button"
                  className="th-sort"
                  onClick={() => toggleSort('volume24hUsd')}
                >
                  24h Vol <SortIcon col="volume24hUsd" />
                </button>
              </th>
              <th className="num-col">
                <button
                  type="button"
                  className="th-sort"
                  onClick={() => toggleSort('priceUsd')}
                >
                  Price <SortIcon col="priceUsd" />
                </button>
              </th>
              <th className="num-col">vs. TradFi</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.length === 0 ? (
                <motion.tr
                  key="empty-row"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#6B6E6A' }}>
                    No tokenised stock deployments match the current filters.
                  </td>
                </motion.tr>
              ) : (
                visibleRows.map((token) => {
                  const meta = regimeMeta(token.activityRegime);
                  const supplyBarPct = Math.max(
                    4,
                    Math.min(100, (token.issuedValueUsd / maxSupplyUsd) * 100),
                  );
                  const barColor =
                    token.activityRegime === 'dormant'
                      ? '#DC2626'
                      : token.activityRegime === 'thin-depth'
                        ? '#D97706'
                        : '#141513';

                  return (
                    <motion.tr
                      key={token.id}
                      layout="position"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        layout: { type: 'spring', stiffness: 360, damping: 32 },
                        opacity: { duration: 0.16 },
                      }}
                      onClick={() => onSelectToken(token)}
                    >
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <TokenThumb logo={token.logo} ticker={token.underlyingTicker} />
                          <div>
                            <div style={{ fontWeight: 600, color: '#141513' }}>
                              {token.symbol}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#6B6E6A' }}>
                              {token.underlyingName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{token.issuerName}</div>
                        <div style={{ fontSize: 11.5, color: '#6B6E6A' }}>
                          {token.chainName} · {transferModelLabel(token.transferModel)}
                        </div>
                      </td>
                      <td className="num-col">
                        <div className="supply-bar-cell">
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {formatUsd(token.issuedValueUsd)}
                            </div>
                            <div style={{ fontSize: 11, color: '#9A9D98' }}>
                              {formatNumber(token.totalSupply, 0)} sh
                            </div>
                          </div>
                          <div className="mini-bar-track" title="Relative issued supply">
                            <motion.div
                              className="mini-bar-fill"
                              initial={{ width: 0 }}
                              animate={{ width: `${supplyBarPct}%` }}
                              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                              style={{ background: barColor }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="num-col">
                        <div style={{ fontWeight: 600 }}>{formatUsd(token.volume24hUsd)}</div>
                        <div style={{ fontSize: 11, color: '#9A9D98' }}>
                          {formatPct(token.turnoverRatio, true)}
                        </div>
                      </td>
                      <td className="num-col">
                        <div>{formatUsd(token.priceUsd)}</div>
                        {token.unitModel === 'custom-unit' ? (
                          <div
                            style={{ fontSize: 11, color: '#B45309', fontWeight: 500 }}
                            title={token.unitNote}
                          >
                            Custom unit
                          </div>
                        ) : token.priceSource === 'tradfi-ref' ? (
                          <div
                            style={{ fontSize: 11, color: '#9A9D98' }}
                            title="No open trading pool — valued at live stock market price."
                          >
                            Market ref
                          </div>
                        ) : null}
                      </td>
                      <td className="num-col">
                        {token.unitModel === 'custom-unit' ? (
                          <span className="pill pill-neutral" title={token.unitNote}>
                            Private unit
                          </span>
                        ) : token.priceSource === 'tradfi-ref' ? (
                          <span style={{ color: '#9A9D98', fontSize: 12 }}>No DEX</span>
                        ) : token.spreadBps !== null ? (
                          <span
                            className={`pill ${
                              Math.abs(token.spreadBps) >= 100
                                ? 'pill-dormant'
                                : Math.abs(token.spreadBps) >= 40
                                  ? 'pill-thin'
                                  : 'pill-active'
                            }`}
                            title={
                              token.tradFiPriceUsd
                                ? `TradFi ref: ${formatUsd(token.tradFiPriceUsd)}`
                                : undefined
                            }
                          >
                            {formatBps(token.spreadBps)}
                          </span>
                        ) : (
                          <span style={{ color: '#9A9D98' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span className={meta.pillClass}>
                          <span
                            className={`pill-dot ${
                              token.activityRegime === 'active-trading' ? 'pill-pulse-dot' : ''
                            }`}
                          />
                          {meta.label}
                        </span>
                      </td>
                      <td className="num-col" style={{ color: '#9A9D98' }}>
                        <span className="row-action-icon">
                          <ChevronRight size={16} />
                        </span>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <span className="tabular">
          Showing <strong>{visibleRows.length}</strong> of <strong>{filtered.length}</strong>{' '}
          matching deployments
          {filtered.length !== tokens.length ? ` (${tokens.length} total)` : ''}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {([25, 50, 0] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              className={`filter-tab ${pageSize === sz ? 'active' : ''}`}
              style={{ height: 28, fontSize: 12 }}
              onClick={() => setPageSize(sz)}
            >
              <span>{sz === 0 ? 'All' : sz}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
