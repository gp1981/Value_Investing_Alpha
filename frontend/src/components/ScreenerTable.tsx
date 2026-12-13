import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { StockItem } from '../types';
import { ArrowUpRight, ArrowDownRight, Minus, ChevronUp, ChevronDown, Filter, Columns, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface ScreenerTableProps {
  items: StockItem[];
  selectedTicker: string | null;
  onSelectTicker: (ticker: string) => void;
  isLoading: boolean;
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSortChange?: (colKey: string) => void;
  columnFilters?: Record<string, string>;
  onColumnFiltersChange?: (next: Record<string, string>) => void;
  multiFilters?: Record<string, string[]>;
  onMultiFiltersChange?: (next: Record<string, string[]>) => void;
  availableSectors?: string[];
}

const formatNumber = (val?: number | null, decimals = 2) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  return val.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

const formatPerShare = (val?: number | null) => val == null ? '—' : `$${formatNumber(val)}`;

const formatCurrencyCompact = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  if (Math.abs(val) >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toLocaleString()}`;
};

const formatPercent = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  return `${(val * 100).toFixed(2)}%`;
};

type SortDir = 'asc' | 'desc' | null;

interface ColumnDef {
  key: string;
  label: string;
  shortLabel?: string;
  align: 'left' | 'right' | 'center';
  minWidth: number;
  defaultWidth: number;
  filterType: 'text' | 'numeric' | 'multi';
  isPercent?: boolean;
  format: (item: StockItem) => string;
  rawValue: (item: StockItem) => number | string | null | undefined;
  colorClass?: (item: StockItem) => string;
  tooltip?: string;
  hidden?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'rank', label: 'RK', align: 'center', minWidth: 36, defaultWidth: 46, filterType: 'numeric', format: (i) => String(i.magic_formula_rank ?? i.rank), rawValue: (i) => i.magic_formula_rank ?? i.rank, tooltip: 'Magic Formula Rank = Rank(ROC Rank + EY Rank) within active filtered universe' },
  { key: 'ticker', label: 'SYM', align: 'left', minWidth: 50, defaultWidth: 64, filterType: 'text', format: (i) => i.ticker, rawValue: (i) => i.ticker, colorClass: () => 'text-terminal-cyan font-bold tracking-wider' },
  { key: 'company_name', label: 'COMPANY', align: 'left', minWidth: 100, defaultWidth: 170, filterType: 'text', format: (i) => i.company_name, rawValue: (i) => i.company_name },
  { key: 'sector', label: 'SECTOR', align: 'left', minWidth: 70, defaultWidth: 120, filterType: 'multi', format: (i) => i.sector || '—', rawValue: (i) => i.sector || '' },
  { key: 'price', label: 'PRICE', align: 'right', minWidth: 55, defaultWidth: 68, filterType: 'numeric', format: (i) => formatPerShare(i.price), rawValue: (i) => i.price },
  { key: 'market_data_retrieved_at', label: 'MD DATE', shortLabel: 'MD DATE', align: 'center', minWidth: 72, defaultWidth: 84, filterType: 'text', format: (i) => i.market_data_retrieved_at?.slice(0, 10) || '—', rawValue: (i) => i.market_data_retrieved_at || '', colorClass: (i) => i.market_data_status === 'stale' ? 'text-terminal-amber' : i.market_data_status === 'unavailable' ? 'text-terminal-red/70' : 'text-terminal-muted', tooltip: 'Local yfinance data retrieval date. It is not necessarily the exchange quote timestamp.' },
  { key: 'market_cap', label: 'MKT CAP', align: 'right', minWidth: 65, defaultWidth: 82, filterType: 'numeric', format: (i) => formatCurrencyCompact(i.market_cap), rawValue: (i) => i.market_cap },
  { key: 'mc_to_fcff_ttm', label: 'MC/FCFF', align: 'right', minWidth: 55, defaultWidth: 70, filterType: 'numeric', format: (i) => i.mc_to_fcff_ttm != null ? `${i.mc_to_fcff_ttm.toFixed(1)}x` : '—', rawValue: (i) => i.mc_to_fcff_ttm ?? 9999, colorClass: () => 'text-amber-300 font-semibold', tooltip: 'Market Cap / TTM FCFF (Years to Payback)' },
  { key: 'enterprise_value', label: 'EV', align: 'right', minWidth: 65, defaultWidth: 82, filterType: 'numeric', format: (i) => formatCurrencyCompact(i.enterprise_value), rawValue: (i) => i.enterprise_value },
  { key: 'ebit', label: 'EBIT', align: 'right', minWidth: 65, defaultWidth: 82, filterType: 'numeric', format: (i) => formatCurrencyCompact(i.ebit), rawValue: (i) => i.ebit },
  { key: 'earnings_yield', label: 'EY (EBIT/EV)', align: 'right', minWidth: 55, defaultWidth: 80, filterType: 'numeric', isPercent: true, format: (i) => formatPercent(i.earnings_yield), rawValue: (i) => i.earnings_yield, colorClass: () => 'text-terminal-green font-semibold', tooltip: 'Earnings Yield = EBIT / Enterprise Value' },
  { key: 'return_on_capital', label: 'ROC', align: 'right', minWidth: 55, defaultWidth: 70, filterType: 'numeric', isPercent: true, format: (i) => formatPercent(i.return_on_capital), rawValue: (i) => i.return_on_capital, colorClass: () => 'text-terminal-cyan font-semibold', tooltip: 'Return on Capital = EBIT / Tangible Capital Employed' },
  { key: 'reproduction_value_per_share', label: 'REP/SH', align: 'right', minWidth: 50, defaultWidth: 68, filterType: 'numeric', format: (i) => formatPerShare(i.reproduction_value_per_share), rawValue: (i) => i.reproduction_value_per_share },
  { key: 'epv_per_share', label: 'EPV/SH', align: 'right', minWidth: 50, defaultWidth: 68, filterType: 'numeric', format: (i) => formatPerShare(i.epv_per_share), rawValue: (i) => i.epv_per_share },
  { key: 'epv_margin_of_safety', label: 'EPV MOS', align: 'right', minWidth: 55, defaultWidth: 72, filterType: 'numeric', isPercent: true, format: (i) => formatPercent(i.epv_margin_of_safety), rawValue: (i) => i.epv_margin_of_safety, tooltip: 'EPV Margin of Safety = (EPV/Share - Price) / EPV/Share. GREEN means undervalued, RED means overvalued.' },
  { key: 'traffic_light', label: 'SOLV', shortLabel: 'SOLV', align: 'center', minWidth: 50, defaultWidth: 62, filterType: 'multi', format: (i) => i.traffic_light, rawValue: (i) => i.traffic_light === 'GREEN' ? 0 : i.traffic_light === 'YELLOW' ? 1 : 2, tooltip: 'Solvency Traffic Light: GREEN = strong (Quick Ratio >= 1, D/E <= 1), YELLOW = moderate, RED = weak / high leverage' },
];

const PAGE_SIZES = [50, 100, 250, 500, 1000];

const matchesNumericFilter = (rawVal: number | string | null | undefined, query: string, isPercent?: boolean): boolean => {
  const q = query.trim();
  if (!q) return true;
  if (rawVal == null) return false;
  const num = typeof rawVal === 'number' ? (isPercent ? rawVal * 100 : rawVal) : parseFloat(String(rawVal));
  if (isNaN(num)) return false;

  // Range syntax: "10..50"
  if (q.includes('..')) {
    const [loStr, hiStr] = q.split('..').map((s) => s.trim());
    const lo = loStr ? parseFloat(loStr) : -Infinity;
    const hi = hiStr ? parseFloat(hiStr) : Infinity;
    if (!isNaN(lo) && !isNaN(hi)) return num >= lo && num <= hi;
  }

  const opMatch = q.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
  if (opMatch) {
    const [, op, targetStr] = opMatch;
    const target = parseFloat(targetStr);
    if (op === '>=') return num >= target;
    if (op === '<=') return num <= target;
    if (op === '>') return num > target;
    if (op === '<') return num < target;
    if (op === '=') return Math.abs(num - target) < 1e-6;
  }

  return String(num).includes(q);
};

export const ScreenerTable: React.FC<ScreenerTableProps> = ({
  items,
  selectedTicker,
  onSelectTicker,
  isLoading,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortOrder,
  onSortChange,
  columnFilters: extColumnFilters,
  onColumnFiltersChange,
  multiFilters: extMultiFilters,
  onMultiFiltersChange,
  availableSectors = [],
}) => {
  // Per-column sort (client-side fallback when onSortChange is not provided)
  const [localSort, setLocalSort] = useState<{ key: string; dir: SortDir }>({ key: '', dir: null });
  // Per-column text/numeric filters (controlled if parent provides handlers)
  const [localColumnFilters, setLocalColumnFilters] = useState<Record<string, string>>({});
  const [localMultiFilters, setLocalMultiFilters] = useState<Record<string, string[]>>({});
  const columnFilters = extColumnFilters ?? localColumnFilters;
  const setColumnFilters = (updater: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)) => {
    const next = typeof updater === 'function' ? updater(columnFilters) : updater;
    if (onColumnFiltersChange) onColumnFiltersChange(next);
    else setLocalColumnFilters(next);
  };
  const multiFilters = extMultiFilters ?? localMultiFilters;
  const setMultiFilters = (updater: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>)) => {
    const next = typeof updater === 'function' ? updater(multiFilters) : updater;
    if (onMultiFiltersChange) onMultiFiltersChange(next);
    else setLocalMultiFilters(next);
  };
  const [openPopover, setOpenPopover] = useState<string | null>(null);
  const [showFilterRow, setShowFilterRow] = useState(false);
  // Column widths (resizable)
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    const w: Record<string, number> = {};
    COLUMNS.forEach((c) => { w[c.key] = c.defaultWidth; });
    return w;
  });
  // Resize state
  const resizingRef = useRef<{ key: string; startX: number; startW: number } | null>(null);

  const handleResizeStart = useCallback((e: React.MouseEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    resizingRef.current = { key, startX: e.clientX, startW: colWidths[key] };
    const handleMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return;
      const delta = ev.clientX - resizingRef.current.startX;
      const col = COLUMNS.find((c) => c.key === resizingRef.current!.key);
      const minW = col?.minWidth || 40;
      setColWidths((prev) => ({ ...prev, [resizingRef.current!.key]: Math.max(minW, resizingRef.current!.startW + delta) }));
    };
    const handleUp = () => {
      resizingRef.current = null;
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  }, [colWidths]);

  const handleAutoFit = useCallback(() => {
    const w: Record<string, number> = {};
    COLUMNS.forEach((c) => {
      const headerLen = (c.shortLabel || c.label).length;
      const maxCellLen = items.slice(0, 100).reduce((mx, row) => {
        const len = c.format(row).length;
        return len > mx ? len : mx;
      }, headerLen);
      w[c.key] = Math.min(260, Math.max(c.minWidth, Math.round(maxCellLen * 7.4 + 26)));
    });
    setColWidths(w);
  }, [items]);

  // Unique values per multi-select column (uses full-dataset availableSectors for sector)
  const uniqueValuesMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    COLUMNS.filter((c) => c.filterType === 'multi').forEach((col) => {
      if (col.key === 'sector' && availableSectors.length > 0) {
        map[col.key] = availableSectors;
        return;
      }
      if (col.key === 'traffic_light') {
        map[col.key] = ['GREEN', 'YELLOW', 'RED'];
        return;
      }
      const set = new Set<string>();
      items.forEach((it) => {
        const val = col.format(it);
        if (val) set.add(val);
      });
      map[col.key] = Array.from(set).sort();
    });
    return map;
  }, [items, availableSectors]);

  const toggleMultiFilter = (colKey: string, val: string) => {
    setMultiFilters((prev) => {
      const cur = prev[colKey] || [];
      const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
      return { ...prev, [colKey]: next };
    });
  };

  const hasActiveFilters = useMemo(() => {
    return (
      Object.values(columnFilters).some((v) => v.trim().length > 0) ||
      Object.values(multiFilters).some((arr) => arr.length > 0)
    );
  }, [columnFilters, multiFilters]);

  const clearAllFilters = () => {
    setColumnFilters({});
    setMultiFilters({});
    setOpenPopover(null);
  };

  // When backend handles full-dataset filtering/sorting, items is already filtered & sorted
  const displayItems = useMemo(() => {
    if (onColumnFiltersChange) {
      return items;
    }
    let filtered = items;
    const activeFilters = Object.entries(columnFilters).filter(([, v]) => v.trim().length > 0);
    const activeMulti = Object.entries(multiFilters).filter(([, arr]) => arr.length > 0);

    if (activeFilters.length > 0 || activeMulti.length > 0) {
      filtered = filtered.filter((item) => {
        const passTextNum = activeFilters.every(([key, query]) => {
          const col = COLUMNS.find((c) => c.key === key);
          if (!col) return true;
          if (col.filterType === 'numeric') {
            return matchesNumericFilter(col.rawValue(item), query, col.isPercent);
          }
          // Text column: support comma-separated OR terms (e.g. "AAPL, MSFT")
          const val = col.format(item).toLowerCase();
          const terms = query.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
          return terms.length === 0 || terms.some((t) => val.includes(t));
        });
        if (!passTextNum) return false;
        return activeMulti.every(([key, selected]) => {
          const col = COLUMNS.find((c) => c.key === key);
          if (!col) return true;
          return selected.includes(col.format(item));
        });
      });
    }

    // Apply local sort if server sort not active
    if (localSort.key && localSort.dir) {
      const col = COLUMNS.find((c) => c.key === localSort.key);
      if (col) {
        const sorted = [...filtered].sort((a, b) => {
          const aVal = col.rawValue(a);
          const bVal = col.rawValue(b);
          if (aVal == null || bVal == null) {
            return aVal == null ? (bVal == null ? 0 : 1) : -1;
          }
          if (typeof aVal === 'number' && typeof bVal === 'number') {
            return localSort.dir === 'asc' ? aVal - bVal : bVal - aVal;
          }
          return localSort.dir === 'asc'
            ? String(aVal).localeCompare(String(bVal))
            : String(bVal).localeCompare(String(aVal));
        });
        filtered = sorted;
      }
    }
    return filtered;
  }, [items, columnFilters, multiFilters, localSort]);

  const handleHeaderClick = (key: string) => {
    if (onSortChange) {
      onSortChange(key);
      return;
    }
    setLocalSort((prev) => {
      if (prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return { key: '', dir: null };
    });
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (isLoading && items.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-terminal-muted">
        <div className="animate-spin w-8 h-8 border-2 border-terminal-cyan border-t-transparent rounded-full mb-3" />
        <span className="text-xs tracking-wider">RETRIEVING XBRL FILINGS &amp; MARKET DATA...</span>
      </div>
    );
  }

  if (items.length === 0 && !hasActiveFilters && !showFilterRow) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-terminal-muted">
        <Minus className="w-8 h-8 mb-2 opacity-50" />
        <span className="text-xs">NO COMPANIES MATCH CURRENT SCREEN CRITERIA</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-terminal-bg">
      {/* Table Controls Bar */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-terminal-border bg-terminal-panel text-[10px]">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilterRow(!showFilterRow)}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors ${
              showFilterRow ? 'bg-terminal-cyan/20 text-terminal-cyan border-terminal-cyan/50' : 'text-terminal-muted border-terminal-border hover:text-terminal-text'
            }`}
            title="Toggle per-column filters"
          >
            <Filter className="w-3 h-3" />
            <span>FILTERS</span>
          </button>
          <button
            onClick={handleAutoFit}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-terminal-border text-terminal-muted hover:text-terminal-text transition-colors"
            title="Auto-fit column widths to content"
          >
            <Columns className="w-3 h-3" />
            <span>AUTOFIT</span>
          </button>
          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-rose-500/40 bg-rose-950/40 text-rose-300 hover:bg-rose-950/70 transition-colors"
              title="Clear all active column filters"
            >
              <X className="w-3 h-3" />
              <span>CLEAR</span>
            </button>
          )}
          <span className="text-terminal-muted ml-2">
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, totalCount)} of {totalCount.toLocaleString()} companies
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-terminal-muted">Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => { onPageSizeChange(Number(e.target.value)); onPageChange(0); }}
            className="bg-terminal-bg border border-terminal-border rounded px-1 py-0.5 text-terminal-text focus:outline-none"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s} className="bg-terminal-panel">{s}</option>
            ))}
          </select>
          <div className="flex items-center gap-1 ml-1">
            <button
              onClick={() => onPageChange(Math.max(0, page - 1))}
              disabled={page === 0}
              className="p-0.5 rounded border border-terminal-border text-terminal-muted hover:text-terminal-text disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-terminal-text font-bold px-1">{page + 1} / {totalPages}</span>
            <button
              onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
              disabled={page >= totalPages - 1}
              className="p-0.5 rounded border border-terminal-border text-terminal-muted hover:text-terminal-text disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Table */}
      <div className="flex-1 overflow-auto">
        <table className="border-collapse text-left select-text" style={{ minWidth: '100%' }}>
          <thead className="sticky top-0 bg-terminal-panel z-10 border-b border-terminal-border text-[10px] text-terminal-muted uppercase tracking-wider">
            <tr>
              {COLUMNS.map((col) => {
                const activeSortKey = onSortChange ? sortBy : localSort.key;
                const activeSortDir = onSortChange ? sortOrder : localSort.dir;
                const isSorted = activeSortKey === col.key || (col.key === 'rank' && activeSortKey === 'magic_formula_rank');
                return (
                  <th
                    key={col.key}
                    className={`py-1 px-2 border-r border-terminal-border cursor-pointer hover:bg-terminal-bg/60 transition-colors select-none relative group ${
                      col.key === 'rank' || col.key === 'ticker' ? 'sticky left-0 bg-terminal-panel z-20' : ''
                    } ${col.key === 'ticker' ? 'left-[42px]' : ''}`}
                    style={{
                      width: colWidths[col.key],
                      minWidth: col.minWidth,
                      textAlign: col.align as any,
                    }}
                    onClick={() => handleHeaderClick(col.key === 'rank' ? 'magic_formula_rank' : col.key)}
                    title={col.tooltip || col.label}
                  >
                    <div className="flex items-center gap-0.5 justify-between">
                      <span className="truncate">{col.shortLabel || col.label}</span>
                      <span className="shrink-0">
                        {isSorted && activeSortDir === 'asc' && <ChevronUp className="w-3 h-3 text-terminal-cyan" />}
                        {isSorted && activeSortDir === 'desc' && <ChevronDown className="w-3 h-3 text-terminal-cyan" />}
                      </span>
                    </div>
                    {/* Resize handle */}
                    <div
                      className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-terminal-cyan/50 opacity-0 group-hover:opacity-100 transition-opacity"
                      onMouseDown={(e) => handleResizeStart(e, col.key)}
                    />
                  </th>
                );
              })}
            </tr>
            {/* Filter row */}
            {showFilterRow && (
              <tr className="bg-terminal-bg border-b border-terminal-border">
                {COLUMNS.map((col) => {
                  const selectedMulti = multiFilters[col.key] || [];
                  const uniqueVals = uniqueValuesMap[col.key] || [];
                  return (
                    <th
                      key={`filter-${col.key}`}
                      className={`py-0.5 px-1 border-r border-terminal-border relative ${
                        col.key === 'rank' || col.key === 'ticker' ? 'sticky left-0 bg-terminal-bg z-20' : ''
                      } ${col.key === 'ticker' ? 'left-[42px]' : ''}`}
                      style={{ width: colWidths[col.key] }}
                    >
                      {col.filterType === 'multi' ? (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenPopover(openPopover === col.key ? null : col.key);
                            }}
                            className={`w-full text-left bg-terminal-panel border rounded px-1 py-0.5 text-[9.5px] truncate transition-colors ${
                              selectedMulti.length > 0
                                ? 'border-terminal-cyan text-terminal-cyan font-bold'
                                : 'border-terminal-border/50 text-terminal-muted hover:text-terminal-text'
                            }`}
                            title="Multi-select filter"
                          >
                            {selectedMulti.length > 0 ? `${selectedMulti.length} sel` : 'All...'}
                          </button>
                          {openPopover === col.key && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute left-0 top-full mt-0.5 z-50 w-48 max-h-56 overflow-y-auto bg-terminal-panel border border-terminal-border rounded shadow-2xl p-1.5 text-left normal-case font-normal"
                            >
                              <div className="flex items-center justify-between border-b border-terminal-border pb-1 mb-1 text-[9.5px]">
                                <span className="font-bold text-terminal-cyan">{col.label}</span>
                                <button
                                  type="button"
                                  onClick={() => setMultiFilters((prev) => ({ ...prev, [col.key]: [] }))}
                                  className="text-terminal-muted hover:text-terminal-red"
                                >
                                  Clear
                                </button>
                              </div>
                              {uniqueVals.map((val) => {
                                const checked = selectedMulti.includes(val);
                                return (
                                  <label
                                    key={val}
                                    className="flex items-center gap-1.5 px-1 py-0.5 rounded hover:bg-terminal-bg cursor-pointer text-[10px] text-terminal-text"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleMultiFilter(col.key, val)}
                                      className="accent-terminal-cyan"
                                    />
                                    <span className="truncate">{val}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={columnFilters[col.key] || ''}
                          onChange={(e) => setColumnFilters((prev) => ({ ...prev, [col.key]: e.target.value }))}
                          placeholder={col.filterType === 'numeric' ? '>10, 1..5' : 'aapl, msft'}
                          title={
                            col.filterType === 'numeric'
                              ? 'Numeric filter: >10, <5, >=15, 10..50 (or substring)'
                              : 'Text filter: comma-separated for multi-match (e.g. AAPL, MSFT)'
                          }
                          className="w-full bg-terminal-panel border border-terminal-border/50 rounded px-1 py-0.5 text-[10px] text-terminal-text placeholder-terminal-muted/40 focus:outline-none focus:border-terminal-cyan"
                        />
                      )}
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-terminal-border/50 text-[11px] font-mono">
            {displayItems.map((row) => {
              const isSelected = selectedTicker === row.ticker;
              const mos = row.epv_margin_of_safety ?? 0;
              const isUndervalued = mos > 0;

              return (
                <tr
                  key={row.ticker}
                  onClick={() => onSelectTicker(row.ticker)}
                  className={`dense-tr cursor-pointer tabular-numbers ${
                    isSelected ? 'bg-terminal-borderLight/30 text-white font-medium' : 'text-terminal-text'
                  }`}
                >
                  {COLUMNS.map((col) => {
                    const isFrozen = col.key === 'rank' || col.key === 'ticker';
                    const cellClass = `py-1 px-2 border-r border-terminal-border/50 ${
                      isFrozen ? `sticky bg-terminal-bg z-10 ${col.key === 'ticker' ? 'left-[42px]' : 'left-0'}` : ''
                    } ${isSelected && isFrozen ? 'bg-terminal-borderLight/30' : ''}`;

                    // Special rendering for certain columns
                    if (col.key === 'epv_margin_of_safety') {
                      return (
                        <td key={col.key} className={`${cellClass} text-right font-medium`}>
                          <div className="flex items-center justify-end gap-0.5">
                            {isUndervalued ? (
                              <ArrowUpRight className="w-3 h-3 text-terminal-green inline" />
                            ) : (
                              <ArrowDownRight className="w-3 h-3 text-terminal-red inline" />
                            )}
                            <span className={isUndervalued ? 'text-terminal-green' : 'text-terminal-red/80'}>
                              {col.format(row)}
                            </span>
                          </div>
                        </td>
                      );
                    }
                    if (col.key === 'traffic_light') {
                      return (
                        <td key={col.key} className={`${cellClass} text-center`}>
                          <span
                            className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold ${
                              row.traffic_light === 'GREEN'
                                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/40'
                                : row.traffic_light === 'YELLOW'
                                ? 'bg-amber-950/80 text-amber-400 border border-amber-600/40'
                                : 'bg-rose-950/80 text-rose-400 border border-rose-600/40'
                            }`}
                          >
                            {row.traffic_light}
                          </span>
                        </td>
                      );
                    }
                    if (col.key === 'company_name' || col.key === 'sector') {
                      return (
                        <td key={col.key} className={`${cellClass} truncate max-w-[200px] ${col.key === 'sector' ? 'text-terminal-muted' : ''}`} title={col.format(row)} style={{ textAlign: col.align as any }}>
                          {col.format(row)}
                        </td>
                      );
                    }
                    return (
                      <td
                        key={col.key}
                        className={`${cellClass} ${col.colorClass?.(row) || ''} ${col.key === 'rank' ? 'text-terminal-muted text-[10px] text-center' : ''}`}
                        title={col.key === 'market_data_retrieved_at'
                          ? `${row.market_data_status || 'unknown'}; retrieved ${row.market_data_retrieved_at || 'date unavailable'}`
                          : undefined}
                        style={{ textAlign: col.align as any }}
                      >
                        {col.format(row)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
