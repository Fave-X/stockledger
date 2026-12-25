import {
  Activity,
  BarChart3,
  Box,
  Building2,
  FileText,
  Layers,
  LayoutGrid,
  Radio,
  Shield,
  Sliders,
} from 'lucide-react';
import { motion } from 'motion/react';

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
}

const MENU_ITEMS: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'confidential', label: 'Confidential Desk', icon: Shield },
  { id: 'bnb-market', label: 'BNB Leak Lab', icon: BarChart3 },
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'execution', label: 'Execution Lab', icon: Sliders },
  { id: 'underlying', label: 'By Stock', icon: Layers },
  { id: 'issuers', label: 'Issuers', icon: Building2 },
  { id: 'chains', label: 'Chains', icon: Activity },
];

const GENERAL_ITEMS: { id: NavSection; label: string; icon: typeof FileText }[] = [
  { id: 'sources', label: 'Sources & Notes', icon: FileText },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  liveCount,
  totalCount,
}: SidebarProps) {
  return (
    <>
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <motion.div
              className="brand-badge"
              whileHover={{ rotate: 8, scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            >
              <Box size={17} strokeWidth={2.2} />
            </motion.div>
            <span className="brand-wordmark">stockledger</span>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-label">MENU</div>
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectSection(item.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-active-bg"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    />
                  )}
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="sidebar-section">
            <div className="sidebar-label">GENERAL</div>
            {GENERAL_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectSection(item.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-active-bg"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    />
                  )}
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#B7BAB5' }}>
            <Radio size={12} color="#D5F654" />
            <span>
              {liveCount}/{totalCount} live feeds
            </span>
          </div>
          <span>RPC + DexScreener v1</span>
        </div>
      </aside>

      {/* Mobile compact header bar */}
      <div className="mobile-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="brand-badge" style={{ width: 26, height: 26 }}>
            <Box size={14} strokeWidth={2.2} />
          </div>
          <span className="brand-wordmark" style={{ fontSize: 15 }}>
            stockledger
          </span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[...MENU_ITEMS, ...GENERAL_ITEMS].map((item) => {
            const isActive = activeSection === item.id;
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
