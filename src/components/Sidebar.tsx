import {
  BarChart3,
  Box,
  Building2,
  ChevronDown,
  FileText,
  Layers,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Shield,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { LiquidMetalCrest } from './LiquidMetal.tsx';

export type NavSection =
  | 'confidential'
  | 'bnb-market'
  | 'overview'
  | 'execution'
  | 'underlying'
  | 'issuers'
  | 'chains'
  | 'sources';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  liveCount: number;
  totalCount: number;
  motionEnabled: boolean;
  onToggleMotion: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  explorerOpen: boolean;
  onToggleExplorer: () => void;
}

interface NavItemDef {
  id: NavSection;
  label: string;
  icon: typeof LayoutGrid;
  matchIds?: NavSection[];
}

const CORE_GROUPS: { heading: string; items: NavItemDef[] }[] = [
  {
    heading: 'BUY PRIVATELY',
    items: [
      { id: 'confidential', label: 'Private Buy', icon: Shield },
      { id: 'bnb-market', label: 'BNB Stock Pools', icon: BarChart3 },
    ],
  },
  {
    heading: 'VERIFY',
    items: [{ id: 'sources', label: 'Proofs & Limits', icon: FileText }],
  },
];

const EXPLORER_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'All Stocks', icon: LayoutGrid },
  { id: 'execution', label: 'Trade Calculator', icon: Sliders },
  { id: 'underlying', label: 'Compare Stocks', icon: Layers },
  {
    id: 'issuers',
    label: 'Issuers & Chains',
    icon: Building2,
    matchIds: ['issuers', 'chains'],
  },
];

const CORE_FLAT_ITEMS = CORE_GROUPS.flatMap((g) => g.items);

export function Sidebar({
  activeSection,
  onSelectSection,
  liveCount,
  totalCount,
  motionEnabled,
  onToggleMotion,
  collapsed,
  onToggleCollapse,
  explorerOpen,
  onToggleExplorer,
}: SidebarProps) {
  const isExplorerSectionActive = EXPLORER_ITEMS.some((item) =>
    item.matchIds ? item.matchIds.includes(activeSection) : activeSection === item.id,
  );
  const showExplorerItems = explorerOpen || isExplorerSectionActive;

  return (
    <>
      <aside
        className={`sidebar ${collapsed ? 'collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <div className="sidebar-brand">
              <motion.div
                className="brand-badge"
                whileHover={{ rotate: 8, scale: 1.05 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              >
                <LiquidMetalCrest active={motionEnabled} />
                <Box size={17} strokeWidth={2.2} />
              </motion.div>
              {!collapsed && <span className="brand-wordmark">stockledger</span>}
            </div>

            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen size={15} strokeWidth={1.9} />
              ) : (
                <PanelLeftClose size={15} strokeWidth={1.9} />
              )}
            </button>
          </div>

          {CORE_GROUPS.map((group, groupIdx) => (
            <div key={group.heading} className="sidebar-section">
              {!collapsed ? (
                <div className="sidebar-label">{group.heading}</div>
              ) : (
                groupIdx > 0 && <div className="sidebar-divider" aria-hidden="true" />
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.matchIds
                  ? item.matchIds.includes(activeSection)
                  : activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => onSelectSection(item.id)}
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        className="nav-active-bg"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      />
                    )}
                    <Icon size={16} strokeWidth={1.8} />
                    {!collapsed && <span>{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Secondary Multi-Chain Research Tools (Collapsible) */}
          <div className="sidebar-section">
            {!collapsed ? (
              <>
                <button
                  type="button"
                  className="sidebar-explorer-toggle"
                  onClick={onToggleExplorer}
                  aria-expanded={showExplorerItems}
                >
                  <span>MARKET EXPLORER</span>
                  <span className="sidebar-explorer-meta">
                    <span>4</span>
                    <ChevronDown
                      size={13}
                      style={{
                        transform: showExplorerItems ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 160ms ease',
                      }}
                    />
                  </span>
                </button>
                {showExplorerItems && (
                  <div className="sidebar-explorer-items">
                    {EXPLORER_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.matchIds
                        ? item.matchIds.includes(activeSection)
                        : activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`nav-item ${isActive ? 'active' : ''}`}
                          onClick={() => onSelectSection(item.id)}
                          aria-label={item.label}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              className="nav-active-bg"
                              transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                            />
                          )}
                          <Icon size={15} strokeWidth={1.8} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="sidebar-divider" aria-hidden="true" />
                <button
                  type="button"
                  className={`nav-item ${isExplorerSectionActive ? 'active' : ''}`}
                  onClick={() => {
                    onToggleCollapse();
                    if (!explorerOpen) onToggleExplorer();
                  }}
                  title="Market Explorer (4 tools)"
                  aria-label="Market Explorer"
                >
                  <LayoutGrid size={16} strokeWidth={1.8} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-motion-btn"
            onClick={onToggleMotion}
            aria-pressed={motionEnabled}
            aria-label={`Motion: ${motionEnabled ? 'On' : 'Off'}`}
            title={`Motion: ${motionEnabled ? 'On' : 'Off'}`}
          >
            <Sparkles size={12} color={motionEnabled ? '#1D4ED8' : '#64748B'} />
            {!collapsed && <span>Motion: {motionEnabled ? 'On' : 'Off'}</span>}
          </button>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 6,
              color: '#475569',
            }}
            title={`${liveCount}/${totalCount} live feeds`}
          >
            <Radio size={12} color="#047857" />
            {!collapsed && (
              <span>
                {liveCount}/{totalCount} live feeds
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile compact header bar (3 focused core tabs + All Stocks) */}
      <div className="mobile-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="brand-badge" style={{ width: 26, height: 26 }}>
            <LiquidMetalCrest active={motionEnabled} />
            <Box size={14} strokeWidth={2.2} />
          </div>
          <span className="brand-wordmark" style={{ fontSize: 15 }}>
            stockledger
          </span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[...CORE_FLAT_ITEMS, EXPLORER_ITEMS[0]].map((item) => {
            const isActive = item.matchIds
              ? item.matchIds.includes(activeSection)
              : activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }}
                onClick={() => onSelectSection(item.id)}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-active-pill"
                    className="nav-active-bg"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                  />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
