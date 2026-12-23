import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { ScreenerTable } from './components/ScreenerTable';
import { CompanyDrawer } from './components/CompanyDrawer';
import { AuthModal } from './components/AuthModal';
import { SuperinvestorsView } from './components/SuperinvestorsView';
import { MethodologyView } from './components/MethodologyView';
import { StockItem, ScreenerResponse } from './types';
import { authFetch } from './utils/authFetch';

export const App: React.FC = () => {
  const [items, setItems] = useState<StockItem[]>([]);
  const [source, setSource] = useState<string>('INIT');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Multi-tab ticker system: each open ticker gets a tab
  const [openTickers, setOpenTickers] = useState<string[]>([]);
  const [activeTicker, setActiveTicker] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'SCREENER' | 'SUPERINVESTORS' | 'METHODOLOGY'>('SCREENER');

  // Pagination & Full-Dataset Filter State
  const [page, setPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(100);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [multiFilters, setMultiFilters] = useState<Record<string, string[]>>({});
  const [availableSectors, setAvailableSectors] = useState<string[]>([]);
  const [debouncedQueryKey, setDebouncedQueryKey] = useState<string>('');

  // Authentication State
  const [user, setUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('alpha_user');
      return saved ? jsonParseSafe(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem('alpha_token') || null;
    } catch {
      return null;
    }
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('alpha_token');
    } catch {
      return true;
    }
  });

  // Filters & Sorting state
  const [search, setSearch] = useState<string>('');
  const [minCap, setMinCap] = useState<number>(50000000);
  const [sortBy, setSortBy] = useState<string>('magic_formula_rank');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');

  function jsonParseSafe(val: string) {
    try { return JSON.parse(val); } catch { return null; }
  }

  const handleSelectTicker = (ticker: string) => {
    if (!openTickers.includes(ticker)) {
      setOpenTickers((prev) => [...prev, ticker]);
    }
    setActiveTicker(ticker);
  };

  const handleCloseTicker = (ticker: string) => {
    setOpenTickers((prev) => {
      const next = prev.filter((t) => t !== ticker);
      if (activeTicker === ticker) {
        setActiveTicker(next.length > 0 ? next[next.length - 1] : null);
      }
      return next;
    });
  };

  const handleCloseAllTickers = () => {
    setOpenTickers([]);
    setActiveTicker(null);
  };

  const handleAuthSuccess = (newToken: string, newUser: any) => {
    setToken(newToken);
    setUser(newUser);
    try {
      localStorage.setItem('alpha_token', newToken);
      localStorage.setItem('alpha_user', JSON.stringify(newUser));
    } catch {}
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setItems([]);
    setTotalCount(0);
    setOpenTickers([]);
    setActiveTicker(null);
    setSource('INIT');
    try {
      localStorage.removeItem('alpha_token');
      localStorage.removeItem('alpha_user');
    } catch {}
  };

  // Debounce text search & column filters so full-dataset backend queries stay snappy
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQueryKey(JSON.stringify({ search, columnFilters, multiFilters }));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, columnFilters, multiFilters]);

  const buildColFiltersParam = () => {
    const merged: Record<string, string | string[]> = {};
    Object.entries(columnFilters).forEach(([k, v]) => {
      if (v && v.trim()) merged[k] = v.trim();
    });
    Object.entries(multiFilters).forEach(([k, arr]) => {
      if (arr && arr.length > 0) merged[k] = arr;
    });
    return Object.keys(merged).length > 0 ? JSON.stringify(merged) : '';
  };

  const fetchResults = async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        limit: pageSize.toString(),
        offset: (page * pageSize).toString(),
        sort_by: sortBy,
        sort_order: sortOrder,
        min_market_cap: minCap.toString(),
      });

      if (selectedSector !== 'ALL') {
        params.append('sector', selectedSector);
      }
      if (search.trim()) {
        params.append('search', search.trim());
      }
      const cfParam = buildColFiltersParam();
      if (cfParam) {
        params.append('col_filters', cfParam);
      }

      const res = await authFetch(`/api/screener/results?${params.toString()}`);
      if (res.status === 401) {
        handleLogout();
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const data: ScreenerResponse = await res.json();
      setItems(data.items);
      setSource(data.source);
      setTotalCount(data.total_count);
      if (data.available_sectors) {
        setAvailableSectors(data.available_sectors);
      }
    } catch (err) {
      console.warn('API error, falling back to local preview:', err);
      setItems([
        {
          rank: 1, ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology',
          sic_code: 3571, price: 225.50, market_cap: 3450000000000,
          enterprise_value: 3520000000000, ebit: 123000000000,
          earnings_yield: 0.0349, return_on_capital: 0.582,
          magic_formula_rank: 1, reproduction_value_per_share: 22.88,
          epv_per_share: 60.29, epv_margin_of_safety: -0.73,
          traffic_light: 'GREEN', wc_anomaly: 'NORMAL',
        },
      ]);
      setSource('DEMO');
      setTotalCount(1);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchResults();
    } else {
      setIsLoading(false);
    }
  }, [token, minCap, sortBy, sortOrder, selectedSector, page, pageSize, debouncedQueryKey]);

  const getExportParams = () => {
    const params = new URLSearchParams({
      limit: '5000',
      sort_by: sortBy,
      sort_order: sortOrder,
      min_market_cap: minCap.toString(),
    });
    if (selectedSector !== 'ALL') {
      params.append('sector', selectedSector);
    }
    if (search.trim()) {
      params.append('search', search.trim());
    }
    const cfParam = buildColFiltersParam();
    if (cfParam) {
      params.append('col_filters', cfParam);
    }
    return params.toString();
  };

  const downloadExport = async (path: string, fallbackFilename: string) => {
    try {
      const res = await authFetch(path);
      if (res.status === 401) {
        handleLogout();
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const cd = res.headers.get('Content-Disposition') || '';
      const match = cd.match(/filename="?([^";]+)"?/i);
      const filename = match ? match[1] : fallbackFilename;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export download failed:', err);
    }
  };

  const handleExportCSV = () => {
    downloadExport(`/api/screener/export/csv?${getExportParams()}`, 'value_investing_screener.csv');
  };

  const handleExportExcel = () => {
    downloadExport(`/api/screener/export/excel?${getExportParams()}`, 'value_investing_screener.xlsx');
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-terminal-bg select-none">
      {/* 1. Terminal Header with Auth */}
      <Header
        onRefresh={fetchResults}
        isLoading={isLoading}
        itemCount={totalCount}
        source={source}
        user={user}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Top-Level Mode Switcher & Main Content (Gated Behind Authentication) */}
      {!user || !token ? (
        <main className="flex-1 flex items-center justify-center p-6 bg-terminal-bg">
          <div className="max-w-md w-full bg-terminal-panel border border-terminal-border rounded p-6 text-center space-y-4 shadow-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-terminal-green/10 border border-terminal-green/30 text-terminal-green text-[11px] font-bold tracking-wider uppercase">
              AUTHENTICATION REQUIRED
            </div>
            <h1 className="text-base font-bold text-terminal-text tracking-wide">
              VALUE INVESTING ALPHA TERMINAL
            </h1>
            <p className="text-xs text-terminal-muted leading-relaxed">
              Sign in with Google or your analyst account to access the SEC XBRL Fundamental Screener,
              Greenblatt Magic Formula, Greenwald EPV, and 13F Superinvestor tracking.
            </p>
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="w-full bg-terminal-green/20 hover:bg-terminal-green/30 text-terminal-green border border-terminal-green/50 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors"
              >
                LOGIN / SIGN IN WITH GOOGLE
              </button>
              <a
                href="https://gp1981.github.io/Value_Investing_Alpha/"
                className="w-full bg-terminal-card hover:bg-terminal-border/40 text-terminal-muted hover:text-terminal-text border border-terminal-border py-2 rounded text-[11px] font-bold uppercase tracking-wider transition-colors block"
              >
                ← BACK TO PUBLIC OVERVIEW
              </a>
            </div>
          </div>
        </main>
      ) : (
        <>
          <div className="flex items-center gap-1 px-3 pt-1 bg-terminal-panel border-b border-terminal-border text-[11px]">
            <button
              onClick={() => setActiveView('SCREENER')}
              className={`px-3 py-1 rounded-t font-bold transition-colors ${
                activeView === 'SCREENER'
                  ? 'bg-terminal-bg text-terminal-green border-t-2 border-terminal-green'
                  : 'text-terminal-muted hover:text-terminal-text'
              }`}
            >
              FUNDAMENTAL SCREENER
            </button>
            <button
              onClick={() => setActiveView('SUPERINVESTORS')}
              className={`px-3 py-1 rounded-t font-bold transition-colors ${
                activeView === 'SUPERINVESTORS'
                  ? 'bg-terminal-bg text-terminal-cyan border-t-2 border-terminal-cyan'
                  : 'text-terminal-muted hover:text-terminal-text'
              }`}
            >
              SUPERINVESTORS (13F)
            </button>
            <button
              onClick={() => setActiveView('METHODOLOGY')}
              className={`px-3 py-1 rounded-t font-bold transition-colors ${
                activeView === 'METHODOLOGY'
                  ? 'bg-terminal-bg text-terminal-amber border-t-2 border-terminal-amber'
                  : 'text-terminal-muted hover:text-terminal-text'
              }`}
            >
              METHODOLOGY &amp; FORMULAS
            </button>
          </div>

          {activeView === 'SCREENER' ? (
            <>
              {/* 2. Top Controls & Filters */}
              <Toolbar
                search={search}
                onSearchChange={(v) => { setSearch(v); setPage(0); }}
                minCap={minCap}
                onMinCapChange={(v) => { setMinCap(v); setPage(0); }}
                selectedSector={selectedSector}
                onSectorChange={(v) => { setSelectedSector(v); setPage(0); }}
                onExportCSV={handleExportCSV}
                onExportExcel={handleExportExcel}
              />

              {/* 3. Main Content Area */}
              <main className="flex-1 flex min-h-0 overflow-hidden relative">
                <ScreenerTable
                  items={items}
                  selectedTicker={activeTicker}
                  onSelectTicker={handleSelectTicker}
                  isLoading={isLoading}
                  totalCount={totalCount}
                  page={page}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  columnFilters={columnFilters}
                  onColumnFiltersChange={(next) => { setColumnFilters(next); setPage(0); }}
                  multiFilters={multiFilters}
                  onMultiFiltersChange={(next) => { setMultiFilters(next); setPage(0); }}
                  availableSectors={availableSectors}
                  onSortChange={(colKey) => {
                    if (sortBy === colKey) {
                      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy(colKey);
                      setSortOrder(colKey === 'magic_formula_rank' || colKey === 'ticker' || colKey === 'company_name' || colKey === 'sector' ? 'asc' : 'desc');
                    }
                    setPage(0);
                  }}
                />

                {/* Multi-tab Company Drawer */}
                {activeTicker && (
                  <CompanyDrawer
                    ticker={activeTicker}
                    onClose={() => handleCloseTicker(activeTicker)}
                    openTickers={openTickers}
                    onSelectTickerTab={(t) => setActiveTicker(t)}
                    onCloseTickerTab={handleCloseTicker}
                    onCloseAllTickers={handleCloseAllTickers}
                  />
                )}
              </main>
            </>
          ) : activeView === 'SUPERINVESTORS' ? (
            <main className="flex-1 flex min-h-0 overflow-hidden relative">
              <SuperinvestorsView onSelectTicker={handleSelectTicker} />
              {activeTicker && (
                <CompanyDrawer
                  ticker={activeTicker}
                  onClose={() => handleCloseTicker(activeTicker)}
                  openTickers={openTickers}
                  onSelectTickerTab={(t) => setActiveTicker(t)}
                  onCloseTickerTab={handleCloseTicker}
                  onCloseAllTickers={handleCloseAllTickers}
                />
              )}
            </main>
          ) : (
            <main className="flex-1 flex min-h-0 overflow-hidden relative">
              <MethodologyView />
            </main>
          )}
        </>
      )}

      {/* 5. User Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Footer / Status bar */}
      <footer className="bg-terminal-panel border-t border-terminal-border px-3 py-1 flex items-center justify-between text-[10px] text-terminal-muted">
        <div>
          <span className="text-terminal-cyan font-bold mr-1">FRAMEWORKS:</span>
          <span>GREENBLATT MAGIC FORMULA • BRUCE GREENWALD EPV • STEADY-STATE DCF</span>
        </div>
        <div className="hidden sm:block">
          <span>PRESS ANY ROW FOR FULL 10-K XBRL FACT AUDIT • SESSION: {user ? user.email : 'GUEST'}</span>
        </div>
      </footer>
    </div>
  );
};
