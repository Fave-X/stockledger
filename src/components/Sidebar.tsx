import {
  Activity,
  Box,
  Building2,
  FileText,
  Layers,
  LayoutGrid,
  Radio,
} from 'lucide-react';

export type NavSection = 'overview' | 'underlying' | 'issuers' | 'chains' | 'sources';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  liveCount: number;
  totalCount: number;
}

const MENU_ITEMS: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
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
            <div className="brand-badge">
              <Box size={17} strokeWidth={2.2} />
            </div>
            <span className="brand-wordmark">stockledger</span>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-label">MENU</div>
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
                  onClick={() => onSelectSection(item.id)}
                >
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
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
                  onClick={() => onSelectSection(item.id)}
                >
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
          {[...MENU_ITEMS, ...GENERAL_ITEMS].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
              style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }}
              onClick={() => onSelectSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
