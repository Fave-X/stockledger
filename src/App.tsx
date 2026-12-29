import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import type { OverviewResponse, TokenMetrics } from '../shared/types.ts';
import { fetchOverview } from './api/client.ts';
import { ActivitySignalsPanel } from './components/ActivitySignalsPanel.tsx';
import { BnbMarketLeakLabView } from './components/BnbMarketLeakLabView.tsx';
import { ChainFeedPanel } from './components/ChainFeedPanel.tsx';
import { ConfidentialDeskView } from './components/ConfidentialDeskView.tsx';
import { DistributionPanel } from './components/DistributionPanel.tsx';
import { ExecutionLabView } from './components/ExecutionLabView.tsx';
import { LedgerTable } from './components/LedgerTable.tsx';
import { LiveTapeRibbon } from './components/LiveTapeRibbon.tsx';
import { MethodologyView } from './components/MethodologyView.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { SignalStrip } from './components/SignalStrip.tsx';
import { SkeletonDashboard } from './components/SkeletonDashboard.tsx';
import { SupplyVolumeChart } from './components/SupplyVolumeChart.tsx';
import { TokenDossierDrawer } from './components/TokenDossierDrawer.tsx';
import { TopBar } from './components/TopBar.tsx';
import { UnderlyingComparisonView } from './components/UnderlyingComparisonView.tsx';

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('confidential');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [selectedToken, setSelectedToken] = useState<TokenMetrics | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [handoffStock, setHandoffStock] = useState<string | null>(null);

  const handleNavigate = useCallback((section: NavSection, stockSymbol?: string) => {
    setActiveSection(section);
    if (section === 'confidential') {
      setHandoffStock(stockSymbol ?? null);
    } else if (
      section === 'overview' ||
      section === 'execution' ||
      section === 'underlying' ||
      section === 'issuers' ||
      section === 'chains'
    ) {
      setExplorerOpen(true);
    }
  }, []);

  const loadData = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOverview(force);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const isStandaloneSection =
    activeSection === 'confidential' ||
    activeSection === 'bnb-market' ||
    activeSection === 'sources';

  return (
    <MotionConfig reducedMotion={motionEnabled ? 'never' : 'always'}>
      <div
        className={`crate-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
        data-motion={motionEnabled ? 'on' : 'off'}
      >
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(s) => handleNavigate(s)}
          liveCount={
            overview ? overview.summary.liveCount + overview.summary.partialCount : 0
          }
          totalCount={overview?.summary.totalDeployments ?? 20}
          motionEnabled={motionEnabled}
          onToggleMotion={() => setMotionEnabled((v) => !v)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          explorerOpen={explorerOpen}
          onToggleExplorer={() => setExplorerOpen((v) => !v)}
        />

        <main className="workspace">
          <TopBar
            activeSection={activeSection}
            onSelectSection={(s) => handleNavigate(s)}
            summary={overview?.summary ?? null}
            lastUpdated={overview?.lastUpdated ?? null}
            loading={loading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onRefresh={() => void loadData(true)}
          />

          {error && !isStandaloneSection && (
            <div
              className="card"
              style={{ borderColor: '#DC2626', color: '#DC2626', background: '#FEE2E2' }}
            >
              <strong>Error loading tracker data:</strong> {error}
            </div>
          )}

          {!overview && loading && !isStandaloneSection ? <SkeletonDashboard /> : null}

          {overview && !isStandaloneSection && (
            <LiveTapeRibbon
              tokens={overview.tokens}
              onSelectToken={setSelectedToken}
            />
          )}

          <AnimatePresence mode="wait">
            {activeSection === 'confidential' && (
              <motion.div
                key="confidential"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <ConfidentialDeskView
                  onNavigate={handleNavigate}
                  motionEnabled={motionEnabled}
                  handoffStock={handoffStock}
                  onDismissHandoff={() => setHandoffStock(null)}
                />
              </motion.div>
            )}

            {activeSection === 'bnb-market' && (
              <motion.div
                key="bnb-market"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <BnbMarketLeakLabView overview={overview} onNavigate={handleNavigate} />
              </motion.div>
            )}

            {overview && activeSection === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
              >
                <SignalStrip summary={overview.summary} onNavigate={setActiveSection} />

                <div className="row-analytics">
                  <SupplyVolumeChart
                    summary={overview.summary}
                    tokens={overview.tokens}
                    onSelectToken={setSelectedToken}
                  />
                  <ActivitySignalsPanel
                    tokens={overview.tokens}
                    onSelectToken={setSelectedToken}
                    onNavigate={setActiveSection}
                  />
                </div>

                <div className="row-operations">
                  <LedgerTable
                    tokens={overview.tokens}
                    searchQuery={searchQuery}
                    onSelectToken={setSelectedToken}
                  />
                  <ChainFeedPanel byChain={overview.byChain} onNavigate={setActiveSection} />
                </div>
              </motion.div>
            )}

            {overview && activeSection === 'execution' && (
              <motion.div
                key="execution"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <ExecutionLabView
                  groups={overview.byUnderlying}
                  onSelectToken={setSelectedToken}
                />
              </motion.div>
            )}

            {overview && activeSection === 'underlying' && (
              <motion.div
                key="underlying"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <UnderlyingComparisonView
                  groups={overview.byUnderlying}
                  onSelectToken={setSelectedToken}
                />
              </motion.div>
            )}

            {overview && activeSection === 'issuers' && (
              <motion.div
                key="issuers"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <DistributionPanel
                  mode="issuer"
                  byChain={overview.byChain}
                  byIssuer={overview.byIssuer}
                  onSwitchMode={(m) => setActiveSection(m === 'issuer' ? 'issuers' : 'chains')}
                />
              </motion.div>
            )}

            {overview && activeSection === 'chains' && (
              <motion.div
                key="chains"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <DistributionPanel
                  mode="chain"
                  byChain={overview.byChain}
                  byIssuer={overview.byIssuer}
                  onSwitchMode={(m) => setActiveSection(m === 'issuer' ? 'issuers' : 'chains')}
                />
              </motion.div>
            )}

            {activeSection === 'sources' && (
              <motion.div
                key="sources"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <MethodologyView />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <AnimatePresence>
          {selectedToken && overview && (
            <TokenDossierDrawer
              key="token-dossier-drawer"
              token={selectedToken}
              allTokens={overview.tokens}
              onClose={() => setSelectedToken(null)}
              onSelectToken={setSelectedToken}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default App;
