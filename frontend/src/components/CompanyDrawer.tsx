import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Award,
  Layers,
  TrendingUp,
  ShieldCheck,
  Grid3X3,
  FileText,
  ExternalLink,
  Maximize2,
  Minimize2,
  Table,
  GitCompare,
  Search,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Paperclip,
  Bookmark,
  Bell,
  Scale,
  UserCheck,
  RefreshCw,
  BarChart3,
  Users,
  Download
} from 'lucide-react';
import { authFetch } from '../utils/authFetch';
import {
  CompanyDetailResponse,
  CompanyStatementsResponse,
  StatementReport,
  FilingContentResponse,
  FilingDiffResponse,
  SECFilingItem,
  EdgarFormItem,
  InsiderRadarResponse,
  MaterialEventsResponse,
  GovernanceResponse,
  FilingSearchResponse,
  NonRecurringResponse,
  SeasonalityResponse,
  SuperinvestorStockSearchResponse,
  CriticalMattersResponse
} from '../types';
import { FilingContentRenderer } from './FilingContentRenderer';

interface CompanyDrawerProps {
  ticker: string | null;
  onClose: () => void;
  openTickers?: string[];
  onSelectTickerTab?: (ticker: string) => void;
  onCloseTickerTab?: (ticker: string) => void;
  onCloseAllTickers?: () => void;
}

const formatCurrencyCompact = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  if (Math.abs(val) >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toLocaleString()}`;
};

const formatCurrencyFull = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  return `$${Math.round(val).toLocaleString()}`;
};

const formatPercent = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '—';
  return `${(val * 100).toFixed(2)}%`;
};

export const CompanyDrawer: React.FC<CompanyDrawerProps> = ({
  ticker,
  onClose,
  openTickers = [],
  onSelectTickerTab,
  onCloseTickerTab,
  onCloseAllTickers,
}) => {
  // Main view state
  const [data, setData] = useState<CompanyDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMeta, setErrorMeta] = useState<{ category?: string; guidance?: string; companyName?: string } | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [activeMainTab, setActiveMainTab] = useState<'OVERVIEW' | 'STATEMENTS' | 'FILING_VIEWER' | 'FILING_DIFF' | 'INSIDERS' | 'EVENTS_GOV' | 'SEASONALITY' | 'SUPERINVESTORS'>('OVERVIEW');

  // Manual Width Resizing State (default to 50% of webpage width)
  const [drawerWidth, setDrawerWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      return Math.max(640, Math.round(window.innerWidth * 0.5));
    }
    return 720;
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Drag resize handler
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const newWidth = window.innerWidth - e.clientX;
      const minWidth = 480;
      const maxWidth = window.innerWidth - 60;
      if (newWidth >= minWidth && newWidth <= maxWidth) {
        setDrawerWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // Filings overview list filter
  const [filingFilter, setFilingFilter] = useState<'ALL' | '10-K' | '10-Q' | '8-K'>('ALL');

  // Multi-Period Statements State
  const [statements, setStatements] = useState<CompanyStatementsResponse | null>(null);
  const [isStatementsLoading, setIsStatementsLoading] = useState(false);
  const [activeStatementTab, setActiveStatementTab] = useState<'IS' | 'BS' | 'CF'>('IS');
  const [showFullNumbers, setShowFullNumbers] = useState<boolean>(false);
  const [perShareMode, setPerShareMode] = useState<boolean>(false);
  const [statementViewMode, setStatementViewMode] = useState<'ANNUAL' | 'QUARTERLY'>('ANNUAL');
  const [statementCadenceMode, setStatementCadenceMode] = useState<'NORMAL' | 'TTM'>('NORMAL');

  // Custom per-period Cash Flow adjustments (Issue #21)
  type AdjustmentAction = 'none' | 'add' | 'subtract';
  const [cfAdjustments, setCfAdjustments] = useState<Record<string, Record<string, AdjustmentAction>>>(() => {
    try {
      const saved = localStorage.getItem('alpha_cf_adjustments_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [selectedAdjustPeriod, setSelectedAdjustPeriod] = useState<string>('');

  // Seasonality & Non-Recurring State
  const [seasonalityData, setSeasonalityData] = useState<SeasonalityResponse | null>(null);
  const [nonRecurringData, setNonRecurringData] = useState<NonRecurringResponse | null>(null);
  const [isSeasonalityLoading, setIsSeasonalityLoading] = useState<boolean>(false);

  // Per-Stock Superinvestors (13F) State
  const [stockSuperinvestors, setStockSuperinvestors] = useState<SuperinvestorStockSearchResponse | null>(null);
  const [isStockSuperinvestorsLoading, setIsStockSuperinvestorsLoading] = useState<boolean>(false);

  // Issue #7: Filing Critical Matters (Debt Profile, CAMs, CEO/Chairman Roles)
  const [criticalMatters, setCriticalMatters] = useState<CriticalMattersResponse | null>(null);
  const [isCriticalMattersLoading, setIsCriticalMattersLoading] = useState<boolean>(false);
  const [showCriticalMatters, setShowCriticalMatters] = useState<boolean>(true);

  // In-Platform Filing Viewer State
  const [edgarForms, setEdgarForms] = useState<EdgarFormItem[]>([]);
  const [readerForm, setReaderForm] = useState<string>('ALL');
  const [readerPeriod, setReaderPeriod] = useState<string>('last_5_years');
  const [readerStartDate, setReaderStartDate] = useState<string>('');
  const [readerEndDate, setReaderEndDate] = useState<string>('');
  const [appliedCustomDates, setAppliedCustomDates] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const [readerFilings, setReaderFilings] = useState<SECFilingItem[]>([]);
  const [isReaderFilingsLoading, setIsReaderFilingsLoading] = useState<boolean>(false);
  const [selectedAccession, setSelectedAccession] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('Item 1');
  const [filingContent, setFilingContent] = useState<FilingContentResponse | null>(null);
  const [isFilingLoading, setIsFilingLoading] = useState(false);
  const [filingSearch, setFilingSearch] = useState<string>('');
  const [fullTextQuery, setFullTextQuery] = useState<string>('');
  const [fullTextResults, setFullTextResults] = useState<FilingSearchResponse | null>(null);
  const [isFullTextSearching, setIsFullTextSearching] = useState<boolean>(false);
  const [pendingScrollToMatch, setPendingScrollToMatch] = useState<boolean>(false);
  const readingPaneRef = useRef<HTMLDivElement | null>(null);

  // Stage 2: Insiders (Form 4) & Events / Governance (8-K / DEF 14A)
  const [insiderData, setInsiderData] = useState<InsiderRadarResponse | null>(null);
  const [isInsiderLoading, setIsInsiderLoading] = useState<boolean>(false);
  const [eventsData, setEventsData] = useState<MaterialEventsResponse | null>(null);
  const [governanceData, setGovernanceData] = useState<GovernanceResponse | null>(null);
  const [isEventsGovLoading, setIsEventsGovLoading] = useState<boolean>(false);
  const [eventsItemFilter, setEventsItemFilter] = useState<string>('ALL');
  const [selectedEventAcc, setSelectedEventAcc] = useState<string>('');

  // Redline Diff State
  const [diffForm, setDiffForm] = useState<'10-K' | '10-Q'>('10-K');
  const [diffFilings, setDiffFilings] = useState<SECFilingItem[]>([]);
  const [isDiffFilingsLoading, setIsDiffFilingsLoading] = useState(false);
  const [diffAcc1, setDiffAcc1] = useState<string>('');
  const [diffAcc2, setDiffAcc2] = useState<string>('');
  const [diffSection, setDiffSection] = useState<string>('Item 1');
  const [diffResult, setDiffResult] = useState<FilingDiffResponse | null>(null);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);

  // Per-ticker in-memory cache so open tabs stay cached until closed,
  // while switching to an uncached ticker immediately hides old data during sync.
  const tabCacheRef = useRef<Record<string, {
    data?: CompanyDetailResponse | null;
    statements?: CompanyStatementsResponse | null;
    insiderData?: InsiderRadarResponse | null;
    eventsData?: MaterialEventsResponse | null;
    governanceData?: GovernanceResponse | null;
    seasonalityData?: SeasonalityResponse | null;
    nonRecurringData?: NonRecurringResponse | null;
    stockSuperinvestors?: SuperinvestorStockSearchResponse | null;
    criticalMatters?: CriticalMattersResponse | null;
    filingContent?: FilingContentResponse | null;
    readerFilings?: SECFilingItem[];
    selectedAccession?: string;
    diffAcc1?: string;
    diffAcc2?: string;
    diffResult?: FilingDiffResponse | null;
  }>>({});

  const updateTickerCache = (t: string, patch: Record<string, any>) => {
    tabCacheRef.current[t] = { ...(tabCacheRef.current[t] || {}), ...patch };
  };

  // Load Overview Data when ticker changes
  useEffect(() => {
    if (!ticker) {
      setData(null);
      setStatements(null);
      setFilingContent(null);
      setDiffResult(null);
      setInsiderData(null);
      setEventsData(null);
      setGovernanceData(null);
      setFullTextResults(null);
      setSeasonalityData(null);
      setNonRecurringData(null);
      setStockSuperinvestors(null);
      setCriticalMatters(null);
      setReaderFilings([]);
      return;
    }

    const cached = tabCacheRef.current[ticker];
    // Immediately restore cached state or clear stale state from previous ticker
    setData(cached?.data ?? null);
    setStatements(cached?.statements ?? null);
    setInsiderData(cached?.insiderData ?? null);
    setEventsData(cached?.eventsData ?? null);
    setGovernanceData(cached?.governanceData ?? null);
    setSeasonalityData(cached?.seasonalityData ?? null);
    setNonRecurringData(cached?.nonRecurringData ?? null);
    setStockSuperinvestors(cached?.stockSuperinvestors ?? null);
    setCriticalMatters(cached?.criticalMatters ?? null);
    setIsStockSuperinvestorsLoading(false);
    setIsCriticalMattersLoading(false);
    setFilingContent(cached?.filingContent ?? null);
    setReaderFilings(cached?.readerFilings ?? []);
    setSelectedAccession(cached?.selectedAccession ?? '');
    setDiffAcc1(cached?.diffAcc1 ?? '');
    setDiffAcc2(cached?.diffAcc2 ?? '');
    setDiffResult(cached?.diffResult ?? null);
    setFullTextResults(null);
    setSelectedEventAcc('');
    setError(null);

    if (cached?.data) {
      setIsLoading(false);
      return;
    }

    const fetchDetails = async (refresh = false) => {
      setIsLoading(true);
      setError(null);
      setErrorMeta(null);
      try {
        const res = await authFetch(`/api/company/${ticker}${refresh ? '?refresh=true' : ''}`);
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          const d = errJson.detail;
          if (d && typeof d === 'object') {
            setErrorMeta({ category: d.error_category, guidance: d.guidance, companyName: d.company_name });
            throw new Error(d.message || `Data unavailable for ${ticker}`);
          }
          throw new Error(d || `Failed to load details for ${ticker}`);
        }
        const json: CompanyDetailResponse = await res.json();
        setData(json);

        let selAcc = '';
        let d1 = '';
        let d2 = '';
        const tenKs = (json.filings || []).filter(f => f.form === '10-K');
        if (tenKs.length > 0) {
          selAcc = tenKs[0].accession_number;
          d1 = tenKs[0].accession_number;
          if (tenKs.length > 1) d2 = tenKs[1].accession_number;
        } else if (json.filings && json.filings.length > 0) {
          selAcc = json.filings[0].accession_number;
        }
        setSelectedAccession(selAcc);
        setDiffAcc1(d1);
        setDiffAcc2(d2);
        updateTickerCache(ticker, { data: json, selectedAccession: selAcc, diffAcc1: d1, diffAcc2: d2 });
      } catch (err: any) {
        setError(err.message || 'Error fetching company valuation data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetails();
  }, [ticker]);

  // Load Multi-Period Financial Statements when entering STATEMENTS tab
  useEffect(() => {
    if (activeMainTab === 'STATEMENTS' && ticker && !statements && !isStatementsLoading) {
      const targetTicker = ticker;
      const fetchStatements = async () => {
        setIsStatementsLoading(true);
        try {
          const res = await authFetch(`/api/company/${targetTicker}/statements`);
          if (res.ok) {
            const json = await res.json();
            updateTickerCache(targetTicker, { statements: json });
            setStatements(json);
          }
        } catch {
          // Fallback handled in render
        } finally {
          setIsStatementsLoading(false);
        }
      };
      fetchStatements();
    }
  }, [activeMainTab, ticker, statements, isStatementsLoading]);

  // Load EDGAR form catalog once
  useEffect(() => {
    authFetch('/api/company/edgar-forms')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.forms)) setEdgarForms(d.forms);
      })
      .catch(() => {});
  }, []);

  // Load filtered filings list when entering FILING_VIEWER or changing filters
  useEffect(() => {
    if (activeMainTab === 'FILING_VIEWER' && ticker) {
      const params = new URLSearchParams({ limit: '60' });
      if (readerForm !== 'ALL') params.set('forms', readerForm);
      if (readerPeriod !== 'custom') {
        params.set('period', readerPeriod);
      } else {
        if (appliedCustomDates.start) params.set('start_date', appliedCustomDates.start);
        if (appliedCustomDates.end) params.set('end_date', appliedCustomDates.end);
      }
      setIsReaderFilingsLoading(true);
      authFetch(`/api/company/${ticker}/filings?${params.toString()}`)
        .then((r) => r.json())
        .then((list: SECFilingItem[]) => {
          if (Array.isArray(list)) {
            setReaderFilings(list);
            if (list.length > 0 && !list.some((f) => f.accession_number === selectedAccession)) {
              setSelectedAccession(list[0].accession_number);
            }
          }
        })
        .catch(() => {})
        .finally(() => setIsReaderFilingsLoading(false));
    }
  }, [activeMainTab, ticker, readerForm, readerPeriod, appliedCustomDates]);

  // Load Form 4 Insider Radar when entering INSIDERS tab
  useEffect(() => {
    if (activeMainTab === 'INSIDERS' && ticker && !insiderData && !isInsiderLoading) {
      const targetTicker = ticker;
      setIsInsiderLoading(true);
      authFetch(`/api/company/${targetTicker}/insider-trades`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            updateTickerCache(targetTicker, { insiderData: d });
            setInsiderData(d);
          }
        })
        .catch(() => {})
        .finally(() => setIsInsiderLoading(false));
    }
  }, [activeMainTab, ticker, insiderData, isInsiderLoading]);

  // Load 8-K Material Events & DEF 14A Governance when entering EVENTS_GOV tab
  useEffect(() => {
    if (activeMainTab === 'EVENTS_GOV' && ticker && !eventsData && !isEventsGovLoading) {
      const targetTicker = ticker;
      setIsEventsGovLoading(true);
      Promise.all([
        authFetch(`/api/company/${targetTicker}/material-events`).then((r) => (r.ok ? r.json() : null)),
        authFetch(`/api/company/${targetTicker}/governance`).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([ev, gov]) => {
          if (ev) {
            updateTickerCache(targetTicker, { eventsData: ev });
            setEventsData(ev);
          }
          if (gov) {
            updateTickerCache(targetTicker, { governanceData: gov });
            setGovernanceData(gov);
          }
        })
        .catch(() => {})
        .finally(() => setIsEventsGovLoading(false));
    }
  }, [activeMainTab, ticker, eventsData, isEventsGovLoading]);

  const runFullTextSearch = async () => {
    if (!ticker || fullTextQuery.trim().length < 2) return;
    setIsFullTextSearching(true);
    try {
      const res = await authFetch(`/api/company/${ticker}/search-filing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: fullTextQuery.trim(),
          form: readerForm !== 'ALL' ? readerForm : '10-K',
          accession_number: selectedAccession || null,
        }),
      });
      if (res.ok) {
        setFullTextResults(await res.json());
      }
    } catch {
      // ignore
    } finally {
      setIsFullTextSearching(false);
    }
  };

  // Load dedicated 10-K / 10-Q filings list when entering FILING_DIFF or switching diffForm
  useEffect(() => {
    if (activeMainTab === 'FILING_DIFF' && ticker) {
      let cancelled = false;
      setIsDiffFilingsLoading(true);
      setDiffError(null);
      authFetch(`/api/company/${ticker}/filings?forms=${encodeURIComponent(diffForm)}&limit=20`)
        .then((r) => (r.ok ? r.json() : []))
        .then((list: SECFilingItem[]) => {
          if (cancelled) return;
          const items = Array.isArray(list) ? list : [];
          setDiffFilings(items);
          setDiffAcc1(items[0]?.accession_number || '');
          setDiffAcc2(items[1]?.accession_number || '');
        })
        .catch(() => {
          if (!cancelled) setDiffFilings([]);
        })
        .finally(() => {
          if (!cancelled) setIsDiffFilingsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [activeMainTab, ticker, diffForm]);

  // Load Filing Content when accession or section changes
  useEffect(() => {
    if (activeMainTab === 'FILING_VIEWER' && ticker && selectedAccession) {
      const fetchFilingDoc = async () => {
        setIsFilingLoading(true);
        try {
          const secParam = selectedSection ? `?section=${encodeURIComponent(selectedSection)}` : '';
          const res = await authFetch(`/api/company/${ticker}/filing/${selectedAccession}${secParam}`);
          if (res.ok) {
            const json = await res.json();
            setFilingContent(json);
          }
        } catch {
          // Handled in render
        } finally {
          setIsFilingLoading(false);
        }
      };
      fetchFilingDoc();
    }
  }, [activeMainTab, ticker, selectedAccession, selectedSection]);

  // Auto-scroll reading pane to first highlighted match after jumping from Full-Text Search
  useEffect(() => {
    if (pendingScrollToMatch && !isFilingLoading && filingContent && readingPaneRef.current) {
      const timer = setTimeout(() => {
        const markEl = readingPaneRef.current?.querySelector('mark');
        if (markEl) {
          markEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setPendingScrollToMatch(false);
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [pendingScrollToMatch, isFilingLoading, filingContent, filingSearch]);

  // Load Seasonality & Non-Recurring CapEx/OpEx when entering SEASONALITY tab
  useEffect(() => {
    if (activeMainTab === 'SEASONALITY' && ticker && !seasonalityData && !isSeasonalityLoading) {
      const targetTicker = ticker;
      setIsSeasonalityLoading(true);
      Promise.all([
        authFetch(`/api/company/${targetTicker}/seasonality`).then((r) => (r.ok ? r.json() : null)),
        authFetch(`/api/company/${targetTicker}/non-recurring`).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([sData, nrData]) => {
          if (sData) {
            updateTickerCache(targetTicker, { seasonalityData: sData });
            setSeasonalityData(sData);
          }
          if (nrData) {
            updateTickerCache(targetTicker, { nonRecurringData: nrData });
            setNonRecurringData(nrData);
          }
        })
        .catch(() => {})
        .finally(() => setIsSeasonalityLoading(false));
    }
  }, [activeMainTab, ticker, seasonalityData, isSeasonalityLoading]);

  // Load Per-Stock Superinvestors (13F) when entering SUPERINVESTORS tab
  useEffect(() => {
    if (activeMainTab === 'SUPERINVESTORS' && ticker && !stockSuperinvestors) {
      const targetTicker = ticker;
      const controller = new AbortController();
      setIsStockSuperinvestorsLoading(true);
      authFetch(`/api/superinvestors/stock-search?q=${encodeURIComponent(targetTicker)}`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : { query: targetTicker, total_matches: 0, matches: [] }))
        .then((d: SuperinvestorStockSearchResponse) => {
          updateTickerCache(targetTicker, { stockSuperinvestors: d });
          setStockSuperinvestors(d);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            setStockSuperinvestors({ query: targetTicker, total_matches: 0, matches: [] });
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsStockSuperinvestorsLoading(false);
          }
        });
      return () => {
        controller.abort();
      };
    }
  }, [activeMainTab, ticker, stockSuperinvestors]);

  // Load Filing Critical Matters (Debt, CAMs, CEO/Chairman) when entering FILING_VIEWER
  useEffect(() => {
    if (activeMainTab === 'FILING_VIEWER' && ticker && !criticalMatters) {
      const targetTicker = ticker;
      const controller = new AbortController();
      setIsCriticalMattersLoading(true);
      authFetch(`/api/company/${encodeURIComponent(targetTicker)}/critical-matters`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: CriticalMattersResponse | null) => {
          if (d) {
            updateTickerCache(targetTicker, { criticalMatters: d });
            setCriticalMatters(d);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setIsCriticalMattersLoading(false);
        });
      return () => {
        controller.abort();
      };
    }
  }, [activeMainTab, ticker, criticalMatters]);

  // Execute Redline Diff
  const runRedlineDiff = async () => {
    if (!ticker || !diffAcc1 || !diffAcc2) return;
    setIsDiffLoading(true);
    setDiffError(null);
    try {
      const res = await authFetch(`/api/company/${ticker}/filing-diff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form: diffForm,
          accession_1: diffAcc1,
          accession_2: diffAcc2,
          section: diffSection
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || 'Failed to compute filing diff');
      }
      const json: FilingDiffResponse = await res.json();
      setDiffResult(json);
    } catch (err: any) {
      setDiffError(err.message || 'Error calculating redline comparison');
    } finally {
      setIsDiffLoading(false);
    }
  };

  if (!ticker) return null;

  // Valuation computations
  const shares = data?.shares_outstanding || 1;
  const price = data?.price || 1;
  const ebit = data?.magic_formula.ebit || 0;
  const normalizedTaxRate = data?.greenwald.tax_rate || 0.25;
  const normalizedEarnings = ebit * (1 - normalizedTaxRate);
  const epvWaccSteps = [0.08, 0.09, 0.10, 0.11, 0.12];
  const dcfDiscountRates = [0.08, 0.09, 0.10];
  const dcfGrowthRates = [0.015, 0.02, 0.025];
  const fcf = (data?.financial_statement?.net_income || 0) +
    (data?.financial_statement?.depreciation_amortization || 0) -
    (data?.financial_statement?.capex || 0);

  // Filtered filings list for Overview
  const filteredFilings = (data?.filings || []).filter((f) => {
    if (filingFilter === 'ALL') return true;
    return f.form === filingFilter;
  });

  // Current Statement Table to show (Annual 10Y vs Quarterly, Normal vs TTM)
  const currentStatementReport: StatementReport | null | undefined =
    statementViewMode === 'ANNUAL'
      ? activeStatementTab === 'IS'
        ? statementCadenceMode === 'TTM'
          ? statements?.ttm_income_statement || statements?.income_statement
          : statements?.income_statement
        : activeStatementTab === 'BS'
        ? statements?.balance_sheet
        : statementCadenceMode === 'TTM'
        ? statements?.ttm_cash_flow || statements?.cash_flow
        : statements?.cash_flow
      : activeStatementTab === 'IS'
      ? statementCadenceMode === 'TTM'
        ? statements?.quarterly_ttm_income_statement || statements?.quarterly_income_statement
        : statements?.quarterly_income_statement
      : activeStatementTab === 'BS'
      ? statements?.quarterly_balance_sheet
      : statementCadenceMode === 'TTM'
      ? statements?.quarterly_ttm_cash_flow || statements?.quarterly_cash_flow
      : statements?.quarterly_cash_flow;

  const currentDerivedFcff: StatementReport | null | undefined =
    statementViewMode === 'ANNUAL'
      ? statementCadenceMode === 'TTM'
        ? statements?.derived_fcff_ttm || statements?.derived_fcff_annual
        : statements?.derived_fcff_annual
      : statements?.derived_fcff_quarterly;
  const sharesForPeriod = (period: string) => {
    if (period === 'TTM') return statements?.latest_shares_outstanding ?? null;
    return statements?.shares_by_period?.[period.replace(' (TTM)', '')] ?? null;
  };
  const statementPeriodHeader = (report: StatementReport, period: string) => (
    <span title={report.period_end_dates?.[period] ? `SEC period ended ${report.period_end_dates[period]}` : 'SEC period-end date unavailable'}>
      <span>{period}</span>
      {report.period_end_dates?.[period] && (
        <span className="block text-[9px] font-normal text-terminal-muted">
          {report.period_end_dates[period]}
        </span>
      )}
    </span>
  );
  const hasMissingPeriodEndDates = currentStatementReport
    ? currentStatementReport.periods.some((period) => !currentStatementReport.period_end_dates?.[period])
    : false;

  // Per-period custom Cash Flow adjustment helpers (strictly scoped to ticker + view + cadence + period)
  const cfScopeKey = (period: string) =>
    `${ticker || ''}|${statementViewMode}|${statementCadenceMode}|${period}`;
  const getRowAdjKey = (row: { concept?: string; label: string }) => row.concept || row.label;
  const activeAdjPeriod =
    currentStatementReport && currentStatementReport.periods.includes(selectedAdjustPeriod)
      ? selectedAdjustPeriod
      : currentStatementReport?.periods[0] || '';

  const persistCfAdjustments = (next: Record<string, Record<string, AdjustmentAction>>) => {
    setCfAdjustments(next);
    try {
      localStorage.setItem('alpha_cf_adjustments_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const getCashFlowAction = (period: string, rowKey: string): AdjustmentAction => {
    return cfAdjustments[cfScopeKey(period)]?.[rowKey] || 'none';
  };

  const setCashFlowAction = (period: string, rowKey: string, action: AdjustmentAction) => {
    const scope = cfScopeKey(period);
    const prevScope = { ...(cfAdjustments[scope] || {}) };
    if (action === 'none') {
      delete prevScope[rowKey];
    } else {
      prevScope[rowKey] = action;
    }
    const next = { ...cfAdjustments };
    if (Object.keys(prevScope).length === 0) {
      delete next[scope];
    } else {
      next[scope] = prevScope;
    }
    persistCfAdjustments(next);
  };

  const clearPeriodAdjustments = (period: string) => {
    const scope = cfScopeKey(period);
    if (!(scope in cfAdjustments)) return;
    const next = { ...cfAdjustments };
    delete next[scope];
    persistCfAdjustments(next);
  };

  const clearAllDisplayedAdjustments = () => {
    const prefix = `${ticker || ''}|${statementViewMode}|${statementCadenceMode}|`;
    const next = { ...cfAdjustments };
    Object.keys(next).forEach((k) => {
      if (k.startsWith(prefix)) delete next[k];
    });
    persistCfAdjustments(next);
  };

  const cfSourceReport =
    statementViewMode === 'ANNUAL'
      ? statementCadenceMode === 'TTM'
        ? statements?.ttm_cash_flow || statements?.cash_flow
        : statements?.cash_flow
      : statementCadenceMode === 'TTM'
      ? statements?.quarterly_ttm_cash_flow || statements?.quarterly_cash_flow
      : statements?.quarterly_cash_flow;

  const getPeriodAdjustmentSummary = (period: string) => {
    const scopeMap = cfAdjustments[cfScopeKey(period)] || {};
    const details: { label: string; concept: string; action: 'add' | 'subtract'; rawValue: number; delta: number }[] = [];
    let net = 0;
    if (cfSourceReport) {
      for (const row of cfSourceReport.rows) {
        if (row.is_abstract) continue;
        const rk = getRowAdjKey(row);
        const action = scopeMap[rk];
        if (action !== 'add' && action !== 'subtract') continue;
        const raw = row.values[period];
        if (raw == null || isNaN(raw)) continue;
        const delta = action === 'add' ? Math.abs(raw) : -Math.abs(raw);
        net += delta;
        details.push({ label: row.label, concept: row.concept || '', action, rawValue: raw, delta });
      }
    }
    return { net, count: details.length, details };
  };

  const totalDisplayedAdjCount = (currentStatementReport?.periods || []).reduce(
    (sum, p) => sum + getPeriodAdjustmentSummary(p).count,
    0
  );

  const exportCurrentStatementCsv = () => {
    if (!currentStatementReport || !ticker) return;
    const stmtLabel =
      activeStatementTab === 'IS'
        ? 'Income Statement'
        : activeStatementTab === 'BS'
        ? 'Balance Sheet'
        : 'Cash Flow';
    const companyName = data?.company_name || statements?.company_name || ticker;
    const unitLabel = perShareMode ? 'Per Share ($/sh)' : 'Total USD ($)';
    const escapeCsv = (val: unknown): string => {
      if (val === null || val === undefined) return '';
      const s = String(val);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const periods = currentStatementReport.periods;
    const periodHeaders = periods.map((p) =>
      currentStatementReport.period_end_dates?.[p]
        ? `${p} (${currentStatementReport.period_end_dates[p]})`
        : p
    );

    const lines: string[] = [];
    const pushRow = (cols: unknown[]) => lines.push(cols.map(escapeCsv).join(','));

    // Metadata header block
    pushRow(['Ticker', ticker]);
    pushRow(['Company', companyName]);
    pushRow(['Statement', stmtLabel]);
    pushRow(['View Mode', statementViewMode]);
    pushRow(['Cadence', activeStatementTab === 'BS' ? 'POINT_IN_TIME' : statementCadenceMode]);
    pushRow(['Units', unitLabel]);
    pushRow(['Exported At (UTC)', new Date().toISOString()]);
    pushRow([]);

    // Statement table
    pushRow(['Line Item', 'US-GAAP Concept', 'Row Type', ...periodHeaders]);
    pushRow([
      'Shares Outstanding (SEC Point-in-Time / Current TTM)',
      'SharesOutstandingRef',
      'REFERENCE',
      ...periods.map((p) => sharesForPeriod(p) ?? ''),
    ]);

    for (const row of currentStatementReport.rows) {
      const cLow = (row.concept || '').toLowerCase();
      const lLow = (row.label || '').toLowerCase();
      const isAlreadyPerShare =
        cLow.includes('pershare') ||
        cLow.includes('earningspershare') ||
        lLow.includes('per share') ||
        lLow.includes('eps');
      const isShareCount =
        (cLow.includes('shares') || lLow.includes('shares')) &&
        !cLow.includes('sharebased') &&
        !lLow.includes('share-based');
      const rowType = row.is_abstract ? 'HEADER' : row.is_total ? 'TOTAL' : row.is_derived ? 'DERIVED' : 'LINE_ITEM';

      const vals = periods.map((p) => {
        if (row.is_abstract) return '';
        const raw = row.values[p];
        if (raw == null || isNaN(raw)) return '';
        if (perShareMode && !isAlreadyPerShare && !isShareCount) {
          const sh = sharesForPeriod(p);
          return sh && sh > 0 ? (raw / sh).toFixed(4) : '';
        }
        return raw;
      });
      pushRow([row.label, row.concept || '', rowType, ...vals]);
    }

    // Cash Flow tab: include Custom Adjustments & Derived / Adjusted FCFF rows
    if (activeStatementTab === 'CF') {
      const adjByPeriod = periods.map((p) => getPeriodAdjustmentSummary(p));
      pushRow([
        'Custom Adjustments (Net)',
        'CustomAdjustmentsNet',
        'ADJUSTMENT',
        ...periods.map((p, idx) => {
          const net = adjByPeriod[idx].net;
          if (perShareMode) {
            const sh = sharesForPeriod(p);
            return sh && sh > 0 ? (net / sh).toFixed(4) : '';
          }
          return net;
        }),
      ]);

      if (currentDerivedFcff && currentDerivedFcff.rows.length > 0) {
        pushRow([]);
        pushRow(['Derived FCFF Summary', 'Concept', 'Row Type', ...periodHeaders]);
        for (const row of currentDerivedFcff.rows) {
          const isBaseFcff = row.concept === 'Derived_FCFF';
          const vals = periods.map((p) => {
            const raw = row.values[p];
            if (raw == null || isNaN(raw)) return '';
            const effective = isBaseFcff ? raw + getPeriodAdjustmentSummary(p).net : raw;
            if (perShareMode && row.unit_type !== 'percent') {
              const sh = sharesForPeriod(p);
              return sh && sh > 0 ? (effective / sh).toFixed(4) : '';
            }
            return effective;
          });
          pushRow([
            isBaseFcff ? 'Adjusted FCFF = CFO - CapEx + Custom Adj.' : row.label,
            row.concept || '',
            row.is_total ? 'TOTAL' : 'DERIVED',
            ...vals,
          ]);
        }
      }

      const allDetails = periods.flatMap((p) =>
        getPeriodAdjustmentSummary(p).details.map((d) => ({ period: p, ...d }))
      );
      if (allDetails.length > 0) {
        pushRow([]);
        pushRow(['Custom Adjustment Details', 'Period', 'Action', 'Item Value ($)', 'Net FCF Effect ($)']);
        for (const d of allDetails) {
          pushRow([d.label, d.period, d.action === 'add' ? 'Add' : 'Subtract', d.rawValue, d.delta]);
        }
      }
    }

    const csv = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    const safeStmt = stmtLabel.toUpperCase().replace(/\s+/g, '_');
    a.href = url;
    a.download = `${ticker}_${safeStmt}_${statementViewMode}_${activeStatementTab === 'BS' ? 'PIT' : statementCadenceMode}_${dateTag}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-y-0 right-0 bg-terminal-panel border-l border-terminal-border z-30 shadow-2xl flex flex-col text-xs select-none"
      style={{ width: isExpanded ? '94vw' : drawerWidth }}
    >
      {/* Drag Resize Handle */}
      <div
        onMouseDown={() => setIsDragging(true)}
        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-terminal-cyan/40 transition-colors z-50"
        title="Drag to resize panel"
      />
      {/* 0. Multi-Tab Ticker Bar */}
      {openTickers.length > 0 && (
        <div className="flex items-center justify-between bg-terminal-bg border-b border-terminal-border px-2 py-1 gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {openTickers.map((t) => {
              const isActive = t === ticker;
              return (
                <div
                  key={t}
                  onClick={() => onSelectTickerTab?.(t)}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded-t text-[10.5px] font-mono cursor-pointer border transition-colors shrink-0 ${
                    isActive
                      ? 'bg-terminal-card text-terminal-green border-terminal-border border-b-terminal-card font-bold'
                      : 'bg-terminal-panel/60 text-terminal-muted border-transparent hover:text-terminal-text hover:bg-terminal-panel'
                  }`}
                >
                  <span>{t}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      delete tabCacheRef.current[t];
                      onCloseTickerTab ? onCloseTickerTab(t) : onClose();
                    }}
                    className="text-terminal-muted hover:text-terminal-red transition-colors"
                    title={`Close ${t}`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
          {openTickers.length > 1 && onCloseAllTickers && (
            <button
              onClick={() => {
                tabCacheRef.current = {};
                onCloseAllTickers();
              }}
              className="px-2 py-0.5 rounded border border-terminal-border text-[9.5px] text-terminal-muted hover:text-terminal-red hover:border-terminal-red/50 shrink-0 transition-colors"
              title="Close all open ticker tabs"
            >
              CLOSE ALL ({openTickers.length})
            </button>
          )}
        </div>
      )}
      {/* 1. Master Title Header */}
      <div className="border-b border-terminal-border p-2.5 flex items-center justify-between bg-terminal-card">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base font-bold text-terminal-green tracking-wider">{ticker}</span>
          <span className="text-terminal-muted truncate max-w-[240px] sm:max-w-[360px]">
            {data?.company_name || (isLoading ? 'LINKING EDGAR & LOCAL STORAGE...' : 'TERMINAL WORKSPACE')}
          </span>
          {data?.data_source && (
            <span
              className={`hidden md:inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                data.data_source === 'LOCAL STORAGE'
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/50'
                  : data.data_source === 'MEMORY CACHE'
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/50'
                  : 'bg-amber-950/60 text-amber-300 border-amber-700/50'
              }`}
              title="Data Source"
            >
              {data.data_source}
            </span>
          )}
          {data?.sic_code && (
            <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-terminal-border text-[10px] text-terminal-muted">
              SIC {data.sic_code}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              if (!ticker) return;
              setIsLoading(true);
              setError(null);
              authFetch(`/api/company/${ticker}?refresh=true`)
                .then(async (res) => {
                  if (!res.ok) {
                    const errJson = await res.json().catch(() => ({}));
                    throw new Error(errJson.detail || `Failed to re-sync ${ticker}`);
                  }
                  return res.json();
                })
                .then((json: CompanyDetailResponse) => {
                  setData(json);
                  setStatements(null);
                  setSeasonalityData(null);
                  setNonRecurringData(null);
                })
                .catch((err: any) => setError(err.message))
                .finally(() => setIsLoading(false));
            }}
            disabled={isLoading}
            title="Re-fetch fresh live data from SEC EDGAR"
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-terminal-bg border border-terminal-border text-[10px] text-terminal-cyan hover:bg-terminal-border transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">RE-SYNC SEC</span>
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? 'Dock to Side Panel' : 'Expand Full Workstation'}
            className="p-1 rounded text-terminal-muted hover:text-terminal-cyan hover:bg-terminal-border transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-terminal-muted hover:text-terminal-text hover:bg-terminal-border transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Top Animated Progress Pulse Bar */}
      {(isLoading || isStatementsLoading || isFilingLoading || isDiffLoading) && (
        <div className="w-full h-0.5 bg-terminal-border overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-terminal-green via-terminal-cyan to-terminal-green animate-pulse" />
        </div>
      )}

      {/* 3. Terminal Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-bg px-2 pt-1">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveMainTab('OVERVIEW')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'OVERVIEW'
                ? 'bg-terminal-card text-terminal-green border-t-2 border-terminal-green'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <Award className="w-3 h-3 text-terminal-green" />
            <span>VALUATION // OVERVIEW</span>
          </button>

          <button
            onClick={() => setActiveMainTab('STATEMENTS')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'STATEMENTS'
                ? 'bg-terminal-card text-terminal-cyan border-t-2 border-terminal-cyan'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <Table className="w-3 h-3 text-terminal-cyan" />
            <span>FINANCIALS (MULTI-YEAR)</span>
          </button>

          <button
            onClick={() => setActiveMainTab('FILING_VIEWER')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'FILING_VIEWER'
                ? 'bg-terminal-card text-terminal-amber border-t-2 border-terminal-amber'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <BookOpen className="w-3 h-3 text-terminal-amber" />
            <span>SEC FILING READER</span>
          </button>

          <button
            onClick={() => setActiveMainTab('FILING_DIFF')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'FILING_DIFF'
                ? 'bg-terminal-card text-purple-400 border-t-2 border-purple-400'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <GitCompare className="w-3 h-3 text-purple-400" />
            <span>REDLINE DIFF</span>
          </button>

          <button
            onClick={() => setActiveMainTab('INSIDERS')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'INSIDERS'
                ? 'bg-terminal-card text-emerald-400 border-t-2 border-emerald-400'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <UserCheck className="w-3 h-3 text-emerald-400" />
            <span>INSIDERS (FORM 4)</span>
          </button>

          <button
            onClick={() => setActiveMainTab('EVENTS_GOV')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'EVENTS_GOV'
                ? 'bg-terminal-card text-rose-400 border-t-2 border-rose-400'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <Bell className="w-3 h-3 text-rose-400" />
            <span>8-K &amp; PROXY</span>
          </button>

          <button
            onClick={() => setActiveMainTab('SEASONALITY')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'SEASONALITY'
                ? 'bg-terminal-card text-sky-400 border-t-2 border-sky-400'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <BarChart3 className="w-3 h-3 text-sky-400" />
            <span>SEASONALITY &amp; CAPEX</span>
          </button>

          <button
            onClick={() => setActiveMainTab('SUPERINVESTORS')}
            className={`px-3 py-1.5 rounded-t text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeMainTab === 'SUPERINVESTORS'
                ? 'bg-terminal-card text-terminal-green border-t-2 border-terminal-green'
                : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-panel'
            }`}
          >
            <Users className="w-3 h-3 text-terminal-green" />
            <span>SUPERINVESTORS (13F)</span>
          </button>
        </div>
      </div>

      {/* 4. Tab Body Area */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
        {error && (
          <div className="p-3 bg-red-950/40 border border-red-800/50 rounded text-terminal-red space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>DATA UNAVAILABLE{errorMeta?.companyName ? ` — ${errorMeta.companyName}` : ''}</span>
              </div>
              {errorMeta?.category && (
                <span className="px-1.5 py-0.5 rounded bg-red-950 border border-red-700/60 text-[9.5px] uppercase text-rose-300">
                  {errorMeta.category.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <div className="text-[11px] text-rose-200">{error}</div>
            {errorMeta?.guidance && (
              <div className="text-[10.5px] text-terminal-muted border-t border-red-800/30 pt-1">
                {errorMeta.guidance}
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 1: OVERVIEW & VALUATION
           ========================================================================= */}
        {activeMainTab === 'OVERVIEW' && data && (
          <div className="space-y-4">
            {/* Quick Metrics Header Pill */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-terminal-bg p-2.5 rounded border border-terminal-border text-center">
              <div>
                <div className="text-[10px] text-terminal-muted">MARKET PRICE</div>
                <div className="text-sm font-bold text-terminal-text tabular-numbers">${data.price.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-[10px] text-terminal-muted">MARKET CAP</div>
                <div className="text-sm font-bold text-terminal-text tabular-numbers">{formatCurrencyCompact(data.market_cap)}</div>
              </div>
              <div>
                <div className="text-[10px] text-terminal-muted">MC / FCFF (TTM)</div>
                <div className="text-sm font-bold text-amber-300 tabular-numbers">
                  {data.mc_to_fcff_ttm != null ? `${data.mc_to_fcff_ttm.toFixed(1)}x` : '—'}
                </div>
              </div>
              <div title="Market Cap / 5-Year Average Annual FCFF (requires 5 full fiscal years)">
                <div className="text-[10px] text-terminal-muted">MC / FCFF (5Y)</div>
                <div className="text-sm font-bold text-amber-300/90 tabular-numbers">
                  {data.mc_to_fcff_5y_avg != null ? `${data.mc_to_fcff_5y_avg.toFixed(1)}x` : 'N/A (<5Y)'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-terminal-muted">SOLVENCY</div>
                <div className="mt-0.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      data.safety.traffic_light === 'GREEN'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-600/50'
                        : data.safety.traffic_light === 'YELLOW'
                        ? 'bg-amber-950 text-amber-400 border border-amber-600/50'
                        : 'bg-rose-950 text-rose-400 border border-rose-600/50'
                    }`}
                  >
                    {data.safety.traffic_light}
                  </span>
                </div>
              </div>
            </div>

            {/* Multi-Horizon Performance, TRS, ROIC & Revenue Growth */}
            {data.horizon_metrics && data.horizon_metrics.length > 0 && (
              <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
                <div className="flex items-center justify-between border-b border-terminal-border pb-1">
                  <span className="font-bold text-terminal-cyan text-[11px]">
                    MULTI-HORIZON TRS, ROIC &amp; FCFF PAYBACK (TTM / 3Y / 5Y / 10Y)
                  </span>
                  <span className="text-[10px] text-terminal-muted">TSR = (MC_end − MC_start + Divs) / MC_start</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[10.5px] tabular-numbers border-collapse">
                    <thead>
                      <tr className="bg-terminal-bg border-b border-terminal-border text-terminal-muted">
                        <th className="py-1 px-2 text-left">HORIZON</th>
                        <th className="py-1 px-2 text-right">PRICE %</th>
                        <th className="py-1 px-2 text-right">DIV YIELD %</th>
                        <th className="py-1 px-2 text-right text-terminal-green">TRS %</th>
                        <th className="py-1 px-2 text-right text-terminal-cyan">ROIC %</th>
                        <th className="py-1 px-2 text-right">REV CAGR</th>
                        <th className="py-1 px-2 text-right text-amber-300">MC/FCFF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-terminal-border/30">
                      {data.horizon_metrics.map((hm) => (
                        <tr key={hm.horizon} className="hover:bg-terminal-bg/60">
                          <td className="py-1 px-2 font-bold text-terminal-text">{hm.horizon}</td>
                          <td className="py-1 px-2 text-right">{hm.price_return_pct != null ? `${hm.price_return_pct.toFixed(1)}%` : '—'}</td>
                          <td className="py-1 px-2 text-right">{hm.dividend_yield_pct != null ? `${hm.dividend_yield_pct.toFixed(1)}%` : '—'}</td>
                          <td className={`py-1 px-2 text-right font-bold ${(hm.total_return_pct ?? 0) >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                            {hm.total_return_pct != null ? `${hm.total_return_pct.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-1 px-2 text-right text-terminal-cyan font-semibold">
                            {hm.roic_pct != null ? `${hm.roic_pct.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-1 px-2 text-right">
                            {hm.revenue_cagr_pct != null ? `${hm.revenue_cagr_pct.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-1 px-2 text-right text-amber-300 font-semibold">
                            {hm.mc_to_fcff != null ? `${hm.mc_to_fcff.toFixed(1)}x` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Grid 2-columns if expanded, 1-col if side panel */}
            <div className={`grid gap-4 ${isExpanded ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {/* Magic Formula Card */}
              <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-terminal-green font-semibold border-b border-terminal-border pb-1">
                  <Award className="w-3.5 h-3.5 text-terminal-green" />
                  <span>JOEL GREENBLATT // MAGIC FORMULA</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] tabular-numbers pt-1">
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Operating EBIT:</span>
                    <span className="text-terminal-text font-medium">{formatCurrencyCompact(data.magic_formula.ebit)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Enterprise Value:</span>
                    <span className="text-terminal-text font-medium">{formatCurrencyCompact(data.magic_formula.enterprise_value)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Earnings Yield (EY):</span>
                    <span className="text-terminal-green font-bold">{formatPercent(data.magic_formula.earnings_yield)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Return on Capital:</span>
                    <span className="text-terminal-cyan font-bold">{formatPercent(data.magic_formula.return_on_capital)}</span>
                  </div>
                  <div className="flex justify-between col-span-2 pt-0.5">
                    <span className="text-terminal-muted">Tangible Capital Employed:</span>
                    <span className="text-terminal-text">{formatCurrencyCompact(data.magic_formula.tangible_capital_employed)}</span>
                  </div>
                </div>
              </div>

              {/* Greenwald EPV & Moat Card */}
              <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-terminal-cyan font-semibold border-b border-terminal-border pb-1">
                  <Layers className="w-3.5 h-3.5 text-terminal-cyan" />
                  <span>BRUCE GREENWALD // EPV & REPRODUCTION</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] tabular-numbers pt-1">
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Reproduction Cost / Sh:</span>
                    <span className="text-terminal-text font-medium">${data.greenwald.reproduction_value_per_share.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Earning Power Value / Sh:</span>
                    <span className="text-terminal-cyan font-bold">${data.greenwald.epv_per_share.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Franchise Moat Ratio:</span>
                    <span className={`font-semibold ${data.greenwald.franchise_factor > 1 ? 'text-terminal-green' : 'text-terminal-amber'}`}>
                      {data.greenwald.franchise_factor.toFixed(2)}x {data.greenwald.franchise_factor > 1 ? '(MOAT)' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">EPV Margin of Safety:</span>
                    <span className={`font-bold ${data.greenwald.margin_of_safety > 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                      {formatPercent(data.greenwald.margin_of_safety)}
                    </span>
                  </div>
                </div>

                {/* EPV Sensitivity */}
                <div className="mt-2 pt-2 border-t border-terminal-border/40">
                  <span className="text-[10px] text-terminal-muted block mb-1">EPV HURDLE SENSITIVITY TABLE:</span>
                  <div className="grid grid-cols-5 gap-1 text-[10px] tabular-numbers text-center bg-terminal-bg p-1.5 rounded border border-terminal-border">
                    {epvWaccSteps.map((wacc) => {
                      const stepEpvPerShare = (normalizedEarnings / wacc) / shares;
                      const stepMos = (stepEpvPerShare - price) / stepEpvPerShare;
                      return (
                        <div key={wacc} className="border-r border-terminal-border/30 last:border-0">
                          <div className="text-terminal-muted">{(wacc * 100).toFixed(0)}% WACC</div>
                          <div className="text-terminal-text font-bold">${stepEpvPerShare.toFixed(1)}</div>
                          <div className={stepMos > 0 ? 'text-terminal-green font-semibold' : 'text-terminal-red'}>
                            {(stepMos * 100).toFixed(0)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Steady-State DCF */}
              <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-terminal-amber font-semibold border-b border-terminal-border pb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-terminal-amber" />
                  <span>STEADY-STATE DISCOUNTED CASH FLOW (DCF)</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] tabular-numbers pt-1">
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">DCF Intrinsic / Share:</span>
                    <span className="text-terminal-text font-bold">${data.dcf.intrinsic_value_per_share.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">DCF Margin of Safety:</span>
                    <span className={`font-semibold ${data.dcf.margin_of_safety > 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                      {formatPercent(data.dcf.margin_of_safety)}
                    </span>
                  </div>
                </div>

                {/* 2D DCF Sensitivity Matrix */}
                <div className="mt-2 pt-2 border-t border-terminal-border/40">
                  <div className="flex items-center gap-1 text-[10px] text-terminal-muted mb-1">
                    <Grid3X3 className="w-3 h-3 text-terminal-amber" />
                    <span>DCF MATRIX (DISCOUNT RATE vs PERPETUAL GROWTH):</span>
                  </div>
                  <table className="w-full text-[10px] tabular-numbers border-collapse text-center">
                    <thead>
                      <tr className="border-b border-terminal-border text-terminal-muted">
                        <th className="py-0.5 px-1 text-left">r \ g</th>
                        {dcfGrowthRates.map((g) => (
                          <th key={g} className="py-0.5 px-1">{(g * 100).toFixed(1)}%</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dcfDiscountRates.map((r) => (
                        <tr key={r} className="border-b border-terminal-border/30 hover:bg-terminal-bg">
                          <td className="py-0.5 px-1 text-left text-terminal-muted font-bold">{(r * 100).toFixed(0)}%</td>
                          {dcfGrowthRates.map((g) => {
                            let valPerShare = 0;
                            if (r > g && fcf > 0) {
                              const valTotal = (fcf * (1 + g)) / (r - g);
                              valPerShare = valTotal / shares;
                            }
                            const isUnder = valPerShare > price;
                            return (
                              <td
                                key={g}
                                className={`py-0.5 px-1 font-semibold ${
                                  isUnder ? 'text-terminal-green bg-emerald-950/20' : 'text-terminal-text'
                                }`}
                              >
                                ${valPerShare > 0 ? valPerShare.toFixed(1) : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Solvency & Safety Audit */}
              <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-terminal-text font-semibold border-b border-terminal-border pb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-terminal-cyan" />
                  <span>SOLVENCY & WORKING CAPITAL AUDIT</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] tabular-numbers pt-1">
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Quick Ratio:</span>
                    <span className="text-terminal-text">{data.safety.quick_ratio.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Debt / Equity:</span>
                    <span className="text-terminal-text">{data.safety.debt_to_equity.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">Debt / Assets:</span>
                    <span className="text-terminal-text">{data.safety.debt_to_assets.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-b border-terminal-border/30 pb-0.5">
                    <span className="text-terminal-muted">WC Divergence:</span>
                    <span className="text-terminal-text">{data.safety.wc_anomaly_signal}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent SEC Filings Quick List */}
            <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-terminal-border pb-1.5">
                <div className="flex items-center gap-1.5 text-terminal-cyan font-semibold">
                  <FileText className="w-3.5 h-3.5 text-terminal-cyan" />
                  <span>
                    RECENT REGULATORY FILINGS (
                    {(data.filings || []).filter(f => filingFilter === 'ALL' || f.form === filingFilter).length}
                    )
                  </span>
                </div>
                {/* Filter Chips */}
                <div className="flex items-center gap-1 text-[10px]">
                  {(['ALL', '10-K', '10-Q', '8-K'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setFilingFilter(filter)}
                      className={`px-1.5 py-0.5 rounded transition-colors ${
                        filingFilter === filter
                          ? 'bg-terminal-cyan/20 text-terminal-cyan border border-terminal-cyan/50 font-bold'
                          : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-border'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {(!data.filings || filteredFilings.length === 0) ? (
                <div className="py-4 text-center text-terminal-muted text-[10px]">
                  No {filingFilter} filings found in SEC EDGAR / local repository.
                </div>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-terminal-border/30 text-[10px]">
                  {filteredFilings.map((filing) => {
                    const is10K = filing.form === '10-K';
                    const is10Q = filing.form === '10-Q';
                    const badgeClass = is10K
                      ? 'border-amber-500/50 text-amber-400 bg-amber-950/40'
                      : is10Q
                      ? 'border-cyan-500/50 text-cyan-400 bg-cyan-950/40'
                      : 'border-purple-500/50 text-purple-400 bg-purple-950/40';

                    return (
                      <div key={filing.accession_number} className="py-2 px-1 hover:bg-terminal-bg/50 transition-colors space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded font-bold border text-[9px] ${badgeClass}`}>
                              {filing.form}
                            </span>
                            <span className="text-terminal-text font-semibold">{filing.filing_date}</span>
                            {filing.report_date && (
                              <span className="text-terminal-muted text-[9px]">
                                (Period: {filing.report_date})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {/* Quick open in in-platform reader tab */}
                            <button
                              onClick={() => {
                                setSelectedAccession(filing.accession_number);
                                setActiveMainTab('FILING_VIEWER');
                              }}
                              className="px-1.5 py-0.5 rounded bg-terminal-green/15 text-terminal-green hover:bg-terminal-green/25 border border-terminal-green/40 transition-colors font-medium text-[9px]"
                            >
                              OPEN IN READER
                            </button>
                            {filing.interactive_url && (
                              <a
                                href={filing.interactive_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-terminal-cyan/15 text-terminal-cyan hover:bg-terminal-cyan/25 border border-terminal-cyan/40 transition-colors font-medium text-[9px]"
                                title="Open Official SEC Interactive Data Viewer"
                              >
                                <span>XBRL</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                            {filing.url && (
                              <a
                                href={filing.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-terminal-border/50 text-terminal-muted hover:text-terminal-text hover:bg-terminal-border transition-colors text-[9px]"
                                title="Open SEC EDGAR Filing Directory"
                              >
                                <span>INDEX</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-terminal-muted text-[9px] font-mono">
                          <span className="truncate max-w-[320px]">{filing.description || filing.form}</span>
                          <span className="text-[8px] text-terminal-muted/60">{filing.accession_number}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Raw XBRL Line Items Snapshot */}
            <div className="border border-terminal-border bg-terminal-card rounded p-3 space-y-2">
              <span className="text-[10px] text-terminal-muted uppercase tracking-wider block border-b border-terminal-border pb-1">
                SEC XBRL FILING DATA POINTS (TTM BASELINE)
              </span>
              <div className="max-h-48 overflow-y-auto divide-y divide-terminal-border/30 text-[10px] tabular-numbers">
                {Object.entries(data.financial_statement).map(([key, value]) => {
                  if (typeof value === 'object' && value !== null) return null;
                  return (
                    <div key={key} className="flex justify-between py-0.5 hover:bg-terminal-bg px-1">
                      <span className="text-terminal-muted font-mono">{key}</span>
                      <span className="text-terminal-text font-mono">
                        {typeof value === 'number' ? formatCurrencyCompact(value) : String(value ?? '—')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 2: MULTI-YEAR FINANCIAL STATEMENTS (BS, IS, CF)
           ========================================================================= */}
        {activeMainTab === 'STATEMENTS' && (
          <div className="space-y-3">
            {/* Sub-Tabs: Income Statement vs Balance Sheet vs Cash Flow */}
            <div className="flex items-center justify-between bg-terminal-card p-2 rounded border border-terminal-border">
              <div className="flex items-center gap-1.5">
                {(['IS', 'BS', 'CF'] as const).map((stmt) => (
                  <button
                    key={stmt}
                    onClick={() => setActiveStatementTab(stmt)}
                    className={`px-3 py-1 rounded text-xs font-bold transition-colors ${
                      activeStatementTab === stmt
                        ? 'bg-terminal-cyan text-terminal-bg font-extrabold'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text border border-terminal-border'
                    }`}
                  >
                    {stmt === 'IS' ? 'INCOME STATEMENT' : stmt === 'BS' ? 'BALANCE SHEET' : 'CASH FLOW'}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* View Options */}
                <div className="flex items-center rounded border border-terminal-border overflow-hidden text-[10px]" title="Choose Annual (10-K) or Quarterly (10-Q) statements">
                  <button
                    onClick={() => setStatementViewMode('ANNUAL')}
                    className={`px-2 py-1 font-bold transition-colors ${
                      statementViewMode === 'ANNUAL'
                        ? 'bg-terminal-cyan text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    ANNUAL (10Y)
                  </button>
                  <button
                    onClick={() => setStatementViewMode('QUARTERLY')}
                    className={`px-2 py-1 font-bold border-l border-terminal-border transition-colors ${
                      statementViewMode === 'QUARTERLY'
                        ? 'bg-amber-500 text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    QUARTERLY (Q1-Q4)
                  </button>
                </div>

                {/* Cadence Options (Normal vs TTM for IS & CF) */}
                {activeStatementTab !== 'BS' && (
                  <div className="flex items-center rounded border border-terminal-border overflow-hidden text-[10px]" title="Choose Normal period figures or Trailing Twelve Months (TTM) for Income Statement & Cash Flow">
                    <button
                      onClick={() => setStatementCadenceMode('NORMAL')}
                      className={`px-2 py-1 font-bold transition-colors ${
                        statementCadenceMode === 'NORMAL'
                          ? 'bg-terminal-cyan text-terminal-bg'
                          : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                      }`}
                    >
                      NORMAL
                    </button>
                    <button
                      onClick={() => setStatementCadenceMode('TTM')}
                      className={`px-2 py-1 font-bold border-l border-terminal-border transition-colors ${
                        statementCadenceMode === 'TTM'
                          ? 'bg-purple-500 text-white'
                          : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                      }`}
                    >
                      TTM
                    </button>
                  </div>
                )}

                {/* Unit Options */}
                <div className="flex items-center rounded border border-terminal-border overflow-hidden text-[10px]" title="Choose Total Dollars or Per-Share ($/Share)">
                  <button
                    onClick={() => setPerShareMode(false)}
                    className={`px-2 py-1 font-bold transition-colors ${
                      !perShareMode
                        ? 'bg-terminal-cyan text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    TOTAL ($)
                  </button>
                  <button
                    onClick={() => setPerShareMode(true)}
                    className={`px-2 py-1 font-bold border-l border-terminal-border transition-colors ${
                      perShareMode
                        ? 'bg-emerald-500 text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    $/SHARE
                  </button>
                </div>

                {/* Format Options */}
                <div className="flex items-center rounded border border-terminal-border overflow-hidden text-[10px]" title="Choose Compact ($B/M) or Exact ($) number formatting">
                  <button
                    onClick={() => setShowFullNumbers(false)}
                    className={`px-2 py-1 font-bold transition-colors ${
                      !showFullNumbers
                        ? 'bg-terminal-cyan text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    COMPACT ($B/M)
                  </button>
                  <button
                    onClick={() => setShowFullNumbers(true)}
                    className={`px-2 py-1 font-bold border-l border-terminal-border transition-colors ${
                      showFullNumbers
                        ? 'bg-terminal-cyan text-terminal-bg'
                        : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                    }`}
                  >
                    EXACT ($)
                  </button>
                </div>

                {/* Export Current Statement CSV (Issue #21) */}
                <button
                  onClick={exportCurrentStatementCsv}
                  disabled={!currentStatementReport || currentStatementReport.rows.length === 0}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-terminal-green/50 bg-terminal-green/15 hover:bg-terminal-green/25 text-terminal-green font-bold text-[10px] transition-colors disabled:opacity-40"
                  title="Export currently displayed statement (company, reporting periods, values, and any Cash Flow adjustments) as CSV"
                >
                  <Download className="w-3 h-3" />
                  <span>EXPORT CSV</span>
                </button>
              </div>
            </div>

            {isLoading || isStatementsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-terminal-cyan border-t-transparent rounded-full" />
                <span>EXTRACTING MULTI-YEAR EDGAR XBRL STATEMENTS FOR {ticker}...</span>
              </div>
            ) : !currentStatementReport || currentStatementReport.rows.length === 0 ? (
              <div className="p-8 text-center text-terminal-muted border border-terminal-border rounded bg-terminal-card">
                No multi-period {activeStatementTab} statements found for {ticker} in repository.
              </div>
            ) : (
              <div className="space-y-3">
                {/* Custom Cash-Flow Adjustments Control Bar (Issue #21 — CF tab only) */}
                {activeStatementTab === 'CF' && currentStatementReport.periods.length > 0 && (() => {
                  const activeSummary = activeAdjPeriod ? getPeriodAdjustmentSummary(activeAdjPeriod) : { net: 0, count: 0, details: [] };
                  const activeShares = activeAdjPeriod ? sharesForPeriod(activeAdjPeriod) : null;
                  const netDisplay = perShareMode
                    ? activeShares && activeShares > 0
                      ? activeSummary.net / activeShares
                      : null
                    : activeSummary.net;
                  const formattedNet =
                    netDisplay == null
                      ? '—'
                      : perShareMode
                      ? `${netDisplay >= 0 ? '+' : '-'}$${Math.abs(netDisplay).toFixed(2)}`
                      : `${netDisplay >= 0 ? '+' : '-'}${showFullNumbers ? formatCurrencyFull(Math.abs(netDisplay)) : formatCurrencyCompact(Math.abs(netDisplay))}`;

                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-terminal-cyan/40 bg-cyan-950/15 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-terminal-cyan uppercase tracking-wide text-[10px]">
                          Custom FCF Adjustments:
                        </span>
                        <label className="flex items-center gap-1.5 text-[10.5px] text-terminal-muted">
                          <span>Period:</span>
                          <select
                            value={activeAdjPeriod}
                            onChange={(e) => setSelectedAdjustPeriod(e.target.value)}
                            className="bg-terminal-bg border border-terminal-border rounded px-2 py-0.5 text-terminal-text font-mono text-[10.5px] focus:outline-none focus:border-terminal-cyan"
                          >
                            {currentStatementReport.periods.map((p) => {
                              const pCount = getPeriodAdjustmentSummary(p).count;
                              return (
                                <option key={p} value={p}>
                                  {p}{pCount > 0 ? ` (${pCount} adj)` : ''}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                        <span className="font-mono tabular-numbers text-[10.5px] px-2 py-0.5 rounded bg-terminal-bg border border-terminal-border">
                          Net ({activeAdjPeriod}):{' '}
                          <strong className={activeSummary.net > 0 ? 'text-terminal-green' : activeSummary.net < 0 ? 'text-terminal-red' : 'text-terminal-muted'}>
                            {formattedNet}
                          </strong>
                        </span>
                        <span className="text-[10px] text-terminal-muted hidden xl:inline">
                          Use <strong className="text-terminal-green">+</strong> / <strong className="text-terminal-red">−</strong> / <strong>—</strong> in the ADJ column to adjust FCF for {activeAdjPeriod} only (Add = +|item|, Subtract = −|item|).
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {activeSummary.count > 0 && (
                          <button
                            onClick={() => clearPeriodAdjustments(activeAdjPeriod)}
                            className="px-2 py-0.5 rounded border border-terminal-border text-[10px] text-terminal-muted hover:text-terminal-text hover:bg-terminal-bg transition-colors"
                          >
                            Clear {activeAdjPeriod}
                          </button>
                        )}
                        {totalDisplayedAdjCount > 0 && (
                          <button
                            onClick={clearAllDisplayedAdjustments}
                            className="px-2 py-0.5 rounded border border-red-700/50 text-[10px] text-terminal-red hover:bg-red-950/30 transition-colors"
                          >
                            Clear All ({totalDisplayedAdjCount})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Derived FCFF Section (Issue #2 — Cash Flow tab only, Visually Distinct Calculated Block) */}
                {activeStatementTab === 'CF' && currentDerivedFcff && currentDerivedFcff.rows.length > 0 && (
                  <div className="border border-amber-600/50 rounded bg-amber-950/10 overflow-hidden">
                    <div className="px-3 py-1.5 bg-amber-950/30 border-b border-amber-600/40 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/50 font-bold text-[9.5px]">
                          CALCULATED // METHODOLOGY SEC. 4
                        </span>
                        <span className="font-bold text-amber-200">
                          DERIVED FREE CASH FLOW TO THE FIRM (FCFF)
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-300/80">
                        Historical cap = SEC period-end shares × local period-end close; latest market cap is used for TTM.
                      </span>
                    </div>
                    <div className="scroll-visible" style={{ maxHeight: '300px' }}>
                      <table className="min-w-[800px] w-full text-[11px] font-mono tabular-numbers border-collapse">
                        <thead className="sticky top-0 z-30 bg-terminal-bg">
                          <tr className="border-b border-amber-600/40 text-amber-300/90">
                            <th className="sticky left-0 top-0 z-40 bg-terminal-bg py-1 px-3 text-left font-bold font-sans w-[250px] min-w-[220px] max-w-[250px] border-r border-amber-600/40">
                              DERIVED COMPONENT
                            </th>
                            {currentDerivedFcff.periods.map((period) => (
                              <th key={period} className="py-1 px-3 text-right font-bold whitespace-nowrap">
                                {statementPeriodHeader(currentDerivedFcff, period)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-700/20">
                          {currentDerivedFcff.rows.flatMap((row, idx) => {
                            const isFcffTotal = row.concept === 'Derived_FCFF';
                            const formatDerivedVal = (rawVal: number | null | undefined, period: string, signed = false) => {
                              if (rawVal == null) return '—';
                              if (row.unit_type === 'percent') return `${rawVal.toFixed(1)}%`;
                              const v = perShareMode
                                ? (() => {
                                    const ps = sharesForPeriod(period);
                                    return ps && ps > 0 ? rawVal / ps : null;
                                  })()
                                : rawVal;
                              if (v == null) return '—';
                              const sign = v < 0 ? '-' : signed && v > 0 ? '+' : '';
                              if (perShareMode) return `${sign}$${Math.abs(v).toFixed(2)}`;
                              const absFormatted = showFullNumbers
                                ? formatCurrencyFull(Math.abs(v))
                                : formatCurrencyCompact(Math.abs(v));
                              return `${sign}${absFormatted}`;
                            };

                            const rendered: React.ReactNode[] = [];
                            if (isFcffTotal) {
                              rendered.push(
                                <tr key="custom-adj-row" className="bg-cyan-950/20 hover:bg-cyan-950/30">
                                  <td
                                    className="sticky left-0 z-10 bg-terminal-panel py-1 px-3 text-left font-sans truncate max-w-[250px] border-r border-amber-600/30 text-terminal-cyan font-semibold"
                                    title="Net custom cash-flow adjustments selected per period"
                                  >
                                    Adjustments (Net — Custom)
                                  </td>
                                  {currentDerivedFcff.periods.map((period) => {
                                    const { net, count } = getPeriodAdjustmentSummary(period);
                                    return (
                                      <td
                                        key={`adj-${period}`}
                                        className={`py-1 px-3 text-right whitespace-nowrap font-semibold ${
                                          count === 0
                                            ? 'text-terminal-muted'
                                            : net > 0
                                            ? 'text-terminal-green'
                                            : net < 0
                                            ? 'text-terminal-red'
                                            : 'text-amber-200'
                                        }`}
                                        title={count > 0 ? `${count} item(s) adjusted in ${period}` : `No custom adjustments in ${period}`}
                                      >
                                        {count === 0 ? '—' : formatDerivedVal(net, period, true)}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            }

                            rendered.push(
                              <tr key={idx} className={row.is_total ? 'bg-amber-950/25 font-bold' : 'hover:bg-amber-950/15'}>
                                <td
                                  className="sticky left-0 z-10 bg-terminal-panel py-1 px-3 text-left font-sans truncate max-w-[250px] border-r border-amber-600/30 text-amber-200"
                                  style={{ paddingLeft: `${12 + row.depth * 12}px` }}
                                  title={isFcffTotal ? 'Base FCFF = CFO − CapEx, adjusted per period by Custom Adjustments' : row.label}
                                >
                                  {isFcffTotal ? 'Derived FCFF = CFO − CapEx + Adj.' : row.label}
                                </td>
                                {currentDerivedFcff.periods.map((period) => {
                                  const rawVal = row.values[period];
                                  const summary = isFcffTotal ? getPeriodAdjustmentSummary(period) : null;
                                  const effectiveVal =
                                    isFcffTotal && rawVal != null && summary
                                      ? rawVal + summary.net
                                      : rawVal;
                                  const displayStr = formatDerivedVal(effectiveVal, period);
                                  const baseTooltip =
                                    isFcffTotal && summary && summary.count > 0 && rawVal != null
                                      ? `Base FCFF: ${formatDerivedVal(rawVal, period)} | Net Adj: ${formatDerivedVal(summary.net, period, true)}`
                                      : undefined;
                                  return (
                                    <td
                                      key={period}
                                      title={baseTooltip}
                                      className={`py-1 px-3 text-right whitespace-nowrap ${
                                        row.is_total ? 'text-amber-300 font-bold' : 'text-amber-100/80'
                                      }`}
                                    >
                                      {displayStr}
                                      {isFcffTotal && summary && summary.count > 0 && (
                                        <span className="ml-1 text-[9px] text-terminal-cyan font-normal">ADJ</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                            return rendered;
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Filing-Sourced WACC & Risk Disclosures (Bank Debt, RSUs) — Issue #12 */}
                {(statements?.filing_wacc_pct != null ||
                  (statements?.bank_debt_disclosures && statements.bank_debt_disclosures.length > 0) ||
                  (statements?.rsu_disclosures && statements.rsu_disclosures.length > 0)) && (
                  <div className="border border-purple-500/40 rounded bg-purple-950/10 p-3 space-y-2 text-[10.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/30 pb-1">
                      <span className="font-bold text-purple-300">
                        FILING-SOURCED WACC &amp; RISK DISCLOSURES (10-K FOOTNOTES — NON-STATEMENT)
                      </span>
                      {statements?.filing_wacc_pct != null && (
                        <span className="px-2 py-0.5 rounded bg-purple-950/60 border border-purple-500/50 text-purple-200 font-bold">
                          FILING WACC: {statements.filing_wacc_pct.toFixed(2)}%
                        </span>
                      )}
                    </div>
                    {statements?.filing_wacc_note && (
                      <div className="text-terminal-muted">
                        <span className="text-purple-300 font-semibold">WACC Source: </span>
                        {statements.filing_wacc_note}
                      </div>
                    )}
                    {statements?.bank_debt_disclosures && statements.bank_debt_disclosures.length > 0 && (
                      <div>
                        <div className="text-rose-300 font-bold mb-0.5">BANK DEBT &amp; CREDIT FACILITIES:</div>
                        <ul className="list-disc list-inside space-y-0.5 text-terminal-muted">
                          {statements.bank_debt_disclosures.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {statements?.rsu_disclosures && statements.rsu_disclosures.length > 0 && (
                      <div>
                        <div className="text-amber-300 font-bold mb-0.5">RESTRICTED STOCK UNITS (RSUs):</div>
                        <ul className="list-disc list-inside space-y-0.5 text-terminal-muted">
                          {statements.rsu_disclosures.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Reported Financial Statement Table (Issue #15 visible scrollbar + sticky header/column) */}
                <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-1 border-b border-terminal-border text-[9.5px] text-terminal-muted">
                    <span>
                      {hasMissingPeriodEndDates
                        ? 'Exact SEC period-end date unavailable for some columns; fiscal labels are retained.'
                        : 'SEC period-end dates are shown beneath fiscal-period labels.'}
                    </span>
                    {statements?.market_data_retrieved_at && (
                      <span title={`Snapshot status: ${statements.market_data_status || 'unknown'}`}>
                        CURRENT MARKET SNAPSHOT {statements.market_data_retrieved_at.slice(0, 10)}
                        {statements.market_data_status === 'stale' ? ' · STALE' : ''}
                      </span>
                    )}
                    {statements?.period_end_prices_status && (
                      <span title={`Period-end close status: ${statements.period_end_prices_status}`}>
                        PERIOD-END CLOSES {statements.period_end_prices_status.toUpperCase()}
                        {statements.period_end_prices_retrieved_at
                          ? ` · ${statements.period_end_prices_retrieved_at.slice(0, 10)}`
                          : ''}
                      </span>
                    )}
                  </div>
                  <div className="scroll-visible">
                    <table className="min-w-[800px] w-full text-[11px] font-mono tabular-numbers border-collapse">
                      <thead className="sticky top-0 z-30 bg-terminal-bg">
                        <tr className="bg-terminal-bg border-b border-terminal-border text-terminal-muted">
                          <th className="sticky left-0 top-0 z-40 bg-terminal-bg py-1.5 px-3 text-left font-bold font-sans w-[250px] min-w-[250px] max-w-[250px] border-r border-terminal-border">
                            LINE ITEM (US-GAAP)
                          </th>
                          {activeStatementTab === 'CF' && activeAdjPeriod && (
                            <th
                              className="sticky left-[250px] top-0 z-40 bg-terminal-bg py-1.5 px-2 text-center font-bold font-sans w-[92px] min-w-[92px] border-r border-terminal-border text-terminal-cyan whitespace-nowrap"
                              title={`Select Add (+), Subtract (−), or No adjustment (—) for ${activeAdjPeriod}`}
                            >
                              ADJ ({activeAdjPeriod})
                            </th>
                          )}
                          {currentStatementReport.periods.map((period) => (
                            <th
                              key={period}
                              onClick={() => activeStatementTab === 'CF' && setSelectedAdjustPeriod(period)}
                              className={`py-1.5 px-3 text-right font-bold whitespace-nowrap ${
                                activeStatementTab === 'CF' ? 'cursor-pointer hover:text-terminal-cyan' : ''
                              } ${
                                activeStatementTab === 'CF' && period === activeAdjPeriod
                                  ? 'text-terminal-cyan bg-cyan-950/20'
                                  : ''
                              }`}
                            >
                              {statementPeriodHeader(currentStatementReport, period)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    <tbody className="divide-y divide-terminal-border/20">
                      {/* Reference Row: Exact Shares Outstanding used for $/Share calculation */}
                      <tr className="bg-cyan-950/20 border-b border-cyan-700/40 text-cyan-200 font-semibold">
                        <td
                          className="sticky left-0 z-10 bg-terminal-panel py-1 px-3 text-left font-sans truncate max-w-[250px] border-r border-cyan-700/40"
                          title="Historical values are SEC point-in-time shares. The current TTM value uses total shares from the local market snapshot."
                        >
                          Shares Outstanding (SEC Point-in-Time / Current TTM)
                        </td>
                        {activeStatementTab === 'CF' && activeAdjPeriod && (
                          <td className="sticky left-[250px] z-10 bg-terminal-panel py-1 px-2 border-r border-cyan-700/40" />
                        )}
                        {currentStatementReport.periods.map((period) => {
                          const sh = sharesForPeriod(period);
                          return (
                            <td key={`sh-${period}`} className="py-1 px-3 text-right whitespace-nowrap text-cyan-300">
                              {sh != null ? `${formatCurrencyCompact(sh).replace('$', '')} sh` : '—'}
                            </td>
                          );
                        })}
                      </tr>
                      {currentStatementReport.rows.map((row, idx) => {
                        const indentPx = Math.min(row.depth * 14, 48);
                        const isHeader = row.is_abstract;
                        const isTotal = row.is_total;
                        const cLow = (row.concept || '').toLowerCase();
                        const lLow = (row.label || '').toLowerCase();
                        const isAlreadyPerShare =
                          cLow.includes('pershare') ||
                          cLow.includes('earningspershare') ||
                          lLow.includes('per share') ||
                          lLow.includes('eps');
                        const isShareCount =
                          (cLow.includes('shares') || lLow.includes('shares')) &&
                          !cLow.includes('sharebased') &&
                          !lLow.includes('share-based');
                        const rowAdjKey = getRowAdjKey(row);
                        const activeAction =
                          activeStatementTab === 'CF' && activeAdjPeriod
                            ? getCashFlowAction(activeAdjPeriod, rowAdjKey)
                            : 'none';
                        const hasValInActivePeriod =
                          activeStatementTab === 'CF' &&
                          activeAdjPeriod &&
                          !isHeader &&
                          row.values[activeAdjPeriod] != null &&
                          !isNaN(Number(row.values[activeAdjPeriod]));

                        return (
                          <tr
                            key={idx}
                            className={`hover:bg-terminal-bg/60 transition-colors ${
                              isHeader
                                ? 'bg-terminal-border/30 text-terminal-cyan font-bold'
                                : isTotal
                                ? 'bg-terminal-bg/40 font-bold border-t border-b border-terminal-border'
                                : 'text-terminal-text'
                            }`}
                          >
                            <td
                              className={`sticky left-0 z-10 py-1 px-3 text-left font-sans truncate max-w-[250px] border-r border-terminal-border ${
                                isHeader
                                  ? 'bg-terminal-panel text-terminal-cyan'
                                  : isTotal
                                  ? 'bg-terminal-bg text-terminal-green font-bold'
                                  : 'bg-terminal-card'
                              }`}
                              style={{ paddingLeft: `${12 + indentPx}px` }}
                              title={row.label}
                            >
                              {row.label}
                            </td>
                            {activeStatementTab === 'CF' && activeAdjPeriod && (
                              <td
                                className={`sticky left-[250px] z-10 py-0.5 px-1.5 text-center border-r border-terminal-border ${
                                  isHeader ? 'bg-terminal-panel' : isTotal ? 'bg-terminal-bg' : 'bg-terminal-card'
                                }`}
                              >
                                {hasValInActivePeriod ? (
                                  <div className="inline-flex items-center rounded border border-terminal-border overflow-hidden text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() => setCashFlowAction(activeAdjPeriod, rowAdjKey, 'none')}
                                      title="No adjustment"
                                      aria-label={`No adjustment for ${row.label} (${activeAdjPeriod})`}
                                      className={`px-1.5 py-0.5 font-bold transition-colors ${
                                        activeAction === 'none'
                                          ? 'bg-terminal-border text-terminal-text'
                                          : 'bg-terminal-bg text-terminal-muted hover:text-terminal-text'
                                      }`}
                                    >
                                      —
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setCashFlowAction(activeAdjPeriod, rowAdjKey, 'add')}
                                      title={`Add |value| to FCF for ${activeAdjPeriod}`}
                                      aria-label={`Add ${row.label} (${activeAdjPeriod})`}
                                      className={`px-1.5 py-0.5 font-bold border-l border-terminal-border transition-colors ${
                                        activeAction === 'add'
                                          ? 'bg-terminal-green text-terminal-bg'
                                          : 'bg-terminal-bg text-terminal-green/70 hover:text-terminal-green'
                                      }`}
                                    >
                                      +
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setCashFlowAction(activeAdjPeriod, rowAdjKey, 'subtract')}
                                      title={`Subtract |value| from FCF for ${activeAdjPeriod}`}
                                      aria-label={`Subtract ${row.label} (${activeAdjPeriod})`}
                                      className={`px-1.5 py-0.5 font-bold border-l border-terminal-border transition-colors ${
                                        activeAction === 'subtract'
                                          ? 'bg-terminal-red text-white'
                                          : 'bg-terminal-bg text-terminal-red/70 hover:text-terminal-red'
                                      }`}
                                    >
                                      −
                                    </button>
                                  </div>
                                ) : null}
                              </td>
                            )}
                            {currentStatementReport.periods.map((period) => {
                              const rawVal = row.values[period];
                              let val = rawVal;
                              let displayStr = '—';
                              if (!isHeader && rawVal != null) {
                                if (perShareMode) {
                                  if (isAlreadyPerShare) {
                                    displayStr = rawVal < 0 ? `-$${Math.abs(rawVal).toFixed(2)}` : `$${rawVal.toFixed(2)}`;
                                  } else if (isShareCount) {
                                    displayStr = formatCurrencyCompact(rawVal).replace('$', '') + ' sh';
                                  } else {
                                    const periodShares = sharesForPeriod(period);
                                    val = periodShares && periodShares > 0 ? rawVal / periodShares : null;
                                    if (val != null) {
                                      displayStr = val < 0 ? `-$${Math.abs(val).toFixed(2)}` : `$${val.toFixed(2)}`;
                                    }
                                  }
                                } else {
                                  displayStr = showFullNumbers ? formatCurrencyFull(val) : formatCurrencyCompact(val);
                                }
                              }
                              const cellAction =
                                activeStatementTab === 'CF' && !isHeader
                                  ? getCashFlowAction(period, rowAdjKey)
                                  : 'none';
                              return (
                                <td
                                  key={period}
                                  onClick={() => activeStatementTab === 'CF' && !isHeader && setSelectedAdjustPeriod(period)}
                                  className={`py-1 px-3 text-right whitespace-nowrap ${
                                    activeStatementTab === 'CF' && !isHeader ? 'cursor-pointer' : ''
                                  } ${
                                    cellAction === 'add'
                                      ? 'bg-emerald-950/35 text-terminal-green font-semibold'
                                      : cellAction === 'subtract'
                                      ? 'bg-rose-950/35 text-terminal-red font-semibold'
                                      : activeStatementTab === 'CF' && period === activeAdjPeriod && !isHeader
                                      ? 'bg-cyan-950/15 ' + (isTotal ? 'font-bold text-terminal-text' : 'text-terminal-text')
                                      : isTotal
                                      ? 'font-bold text-terminal-text'
                                      : 'text-terminal-muted'
                                  }`}
                                >
                                  {isHeader ? '' : (
                                    <>
                                      {cellAction === 'add' && <span className="mr-1 text-[9.5px] font-bold">+</span>}
                                      {cellAction === 'subtract' && <span className="mr-1 text-[9.5px] font-bold">−</span>}
                                      {displayStr}
                                    </>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                      {/* Cash Flow Statement Adjustments & Resulting FCF Summary Rows (Issue #21) */}
                      {activeStatementTab === 'CF' && (() => {
                        const baseFcffRow = currentDerivedFcff?.rows.find((r) => r.concept === 'Derived_FCFF');
                        const formatSummaryVal = (rawVal: number | null | undefined, period: string, signed = false) => {
                          if (rawVal == null) return '—';
                          const v = perShareMode
                            ? (() => {
                                const ps = sharesForPeriod(period);
                                return ps && ps > 0 ? rawVal / ps : null;
                              })()
                            : rawVal;
                          if (v == null) return '—';
                          const sign = v < 0 ? '-' : signed && v > 0 ? '+' : '';
                          return perShareMode
                            ? `${sign}$${Math.abs(v).toFixed(2)}`
                            : `${sign}${showFullNumbers ? formatCurrencyFull(Math.abs(v)) : formatCurrencyCompact(Math.abs(v))}`;
                        };
                        return (
                          <>
                            <tr className="bg-cyan-950/25 border-t-2 border-cyan-600/50 font-semibold">
                              <td className="sticky left-0 z-10 bg-terminal-panel py-1.5 px-3 text-left font-sans text-terminal-cyan border-r border-cyan-600/40">
                                Adjustments (Net — Custom)
                              </td>
                              {activeAdjPeriod && (
                                <td className="sticky left-[250px] z-10 bg-terminal-panel py-1.5 px-2 text-center font-sans text-[10px] text-terminal-muted border-r border-cyan-600/40">
                                  {getPeriodAdjustmentSummary(activeAdjPeriod).count > 0
                                    ? `${getPeriodAdjustmentSummary(activeAdjPeriod).count} sel`
                                    : '0'}
                                </td>
                              )}
                              {currentStatementReport.periods.map((period) => {
                                const { net, count } = getPeriodAdjustmentSummary(period);
                                return (
                                  <td
                                    key={`cf-adj-${period}`}
                                    className={`py-1.5 px-3 text-right whitespace-nowrap ${
                                      count === 0 ? 'text-terminal-muted' : net > 0 ? 'text-terminal-green' : net < 0 ? 'text-terminal-red' : 'text-amber-200'
                                    }`}
                                  >
                                    {count === 0 ? '—' : formatSummaryVal(net, period, true)}
                                  </td>
                                );
                              })}
                            </tr>
                            {baseFcffRow && (
                              <tr className="bg-amber-950/25 border-t border-amber-600/50 font-bold">
                                <td className="sticky left-0 z-10 bg-terminal-bg py-1.5 px-3 text-left font-sans text-amber-300 border-r border-amber-600/40">
                                  Adjusted FCF (CFO − CapEx + Adj.)
                                </td>
                                {activeAdjPeriod && (
                                  <td className="sticky left-[250px] z-10 bg-terminal-bg py-1.5 px-2 border-r border-amber-600/40" />
                                )}
                                {currentStatementReport.periods.map((period) => {
                                  const baseVal = baseFcffRow.values[period];
                                  const adjNet = getPeriodAdjustmentSummary(period).net;
                                  const adjusted = baseVal != null ? baseVal + adjNet : null;
                                  return (
                                    <td
                                      key={`cf-fcf-adj-${period}`}
                                      className="py-1.5 px-3 text-right whitespace-nowrap text-amber-300"
                                    >
                                      {formatSummaryVal(adjusted, period)}
                                    </td>
                                  );
                                })}
                              </tr>
                            )}
                          </>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 3: IN-PLATFORM SEC FILING VIEWER (ENHANCED WITH FILTERS, BOOKMARKS & TABLES)
           ========================================================================= */}
        {activeMainTab === 'FILING_VIEWER' && (
          <div className="space-y-3">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-terminal-amber font-bold">FILING READER:</span> Filter filings by form &amp; timeframe, click a filing, then use the left bookmarks to jump to sections or inspect attachments.
            </div>

            {/* Issue #7: Filing Critical Matters (Debt & Leverage, CAMs, CEO/Chairman Roles) */}
            <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
              <button
                onClick={() => setShowCriticalMatters(!showCriticalMatters)}
                className="w-full px-3 py-1.5 bg-terminal-bg border-b border-terminal-border flex items-center justify-between text-[10.5px] font-bold text-terminal-cyan hover:bg-terminal-card/60 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-terminal-amber" />
                  <span>FILING CRITICAL MATTERS // DEBT PROFILE, CAMs &amp; CEO/CHAIRMAN ROLES</span>
                </span>
                <span className="text-[10px] text-terminal-muted">
                  {isCriticalMattersLoading ? 'EXTRACTING...' : showCriticalMatters ? 'HIDE ▲' : 'SHOW ▼'}
                </span>
              </button>

              {showCriticalMatters && (
                <div className="p-3 space-y-3">
                  {isCriticalMattersLoading && !criticalMatters ? (
                    <div className="text-[11px] text-terminal-muted py-2">
                      Extracting 10-K Debt/Covenant Notes, Critical Audit Matters (Item 8), and DEF 14A CEO/Chairman disclosures...
                    </div>
                  ) : !criticalMatters ? (
                    <div className="text-[11px] text-terminal-muted py-1">
                      Critical matter summary unavailable for {ticker}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 text-[10.5px]">
                      {/* Panel 1: Debt & Leverage Profile */}
                      <div className="border border-rose-700/40 rounded bg-terminal-bg p-3 space-y-2">
                        <div className="flex items-center justify-between border-b border-terminal-border/60 pb-1">
                          <span className="font-bold text-rose-300">1. DEBT &amp; LEVERAGE PROFILE</span>
                          <span className="text-[9px] text-terminal-muted">{criticalMatters.debt_profile.source_citation}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] tabular-numbers bg-terminal-panel/60 p-2 rounded border border-terminal-border/40">
                          <div>ST Debt: <span className="text-terminal-text font-bold">{formatCurrencyCompact(criticalMatters.debt_profile.short_term_debt)}</span></div>
                          <div>LT Debt: <span className="text-terminal-text font-bold">{formatCurrencyCompact(criticalMatters.debt_profile.long_term_debt)}</span></div>
                          <div>Total Debt: <span className="text-rose-300 font-bold">{formatCurrencyCompact(criticalMatters.debt_profile.total_debt)}</span></div>
                          <div>Total Liab: <span className="text-terminal-text font-bold">{formatCurrencyCompact(criticalMatters.debt_profile.total_liabilities)}</span></div>
                        </div>
                        {criticalMatters.debt_profile.debt_note_excerpts.length > 0 && (
                          <div className="space-y-1 pt-1 border-t border-terminal-border/40">
                            <div className="text-[9.5px] font-bold text-rose-300/90">DEBT &amp; CREDIT FACILITIES (10-K NOTES):</div>
                            <div className="space-y-1.5 text-terminal-text/85 max-h-40 overflow-y-auto pr-1 leading-relaxed">
                              {criticalMatters.debt_profile.debt_note_excerpts.map((ex, i) => (
                                <div key={i}>• {ex}</div>
                              ))}
                            </div>
                          </div>
                        )}
                        {criticalMatters.debt_profile.covenant_maturity_excerpts.length > 0 && (
                          <div className="space-y-1 pt-1 border-t border-terminal-border/40">
                            <div className="text-[9.5px] font-bold text-amber-300">COVENANTS &amp; MATURITIES:</div>
                            <div className="space-y-1.5 text-amber-200/90 max-h-48 overflow-y-auto pr-1 leading-relaxed">
                              {criticalMatters.debt_profile.covenant_maturity_excerpts.map((ex, i) => (
                                <div key={i}>• {ex}</div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Panel 2: Critical Audit Matters (CAMs) */}
                      <div className="border border-amber-700/40 rounded bg-terminal-bg p-3 space-y-2">
                        <div className="flex items-center justify-between border-b border-terminal-border/60 pb-1">
                          <span className="font-bold text-amber-300">2. CRITICAL AUDIT MATTERS (CAMs)</span>
                          <span className="text-[9px] text-terminal-muted">{criticalMatters.cam_source_citation}</span>
                        </div>
                        {criticalMatters.critical_audit_matters.length === 0 ? (
                          <div className="text-terminal-muted">
                            No Critical Audit Matters section detected in latest 10-K auditor&apos;s report (or issuer is exempt under PCAOB AS 3101).
                          </div>
                        ) : (
                          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 leading-relaxed">
                            {criticalMatters.critical_audit_matters.map((cam, idx) => (
                              <div key={idx} className="space-y-1 border-b border-terminal-border/30 pb-2 last:border-0">
                                <div className="font-bold text-terminal-cyan">{cam.title}</div>
                                <div className="text-terminal-text">{cam.matter_summary}</div>
                                {cam.audit_response && (
                                  <div className="text-terminal-text/85">
                                    <span className="text-emerald-400 font-semibold">Auditor Response: </span>
                                    {cam.audit_response}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Panel 3: CEO & Chairman Roles (DEF 14A) */}
                      <div className="border border-purple-700/40 rounded bg-terminal-bg p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between border-b border-terminal-border/60 pb-1">
                          <span className="font-bold text-purple-300">3. CEO &amp; CHAIRMAN ROLES</span>
                          {criticalMatters.leadership.proxy_url && (
                            <a href={criticalMatters.leadership.proxy_url} target="_blank" rel="noopener noreferrer" className="text-[9px] text-terminal-cyan hover:underline flex items-center gap-0.5">
                              <span>DEF 14A ({criticalMatters.leadership.proxy_filing_date})</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                        <div>
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                              criticalMatters.leadership.ceo_is_chairman === false
                                ? 'bg-emerald-950 text-emerald-300 border-emerald-600/50'
                                : criticalMatters.leadership.ceo_is_chairman === true
                                ? 'bg-amber-950 text-amber-300 border-amber-600/50'
                                : 'bg-terminal-panel text-terminal-muted border-terminal-border'
                            }`}
                          >
                            {criticalMatters.leadership.role_status_label}
                          </span>
                        </div>
                        <div className="space-y-1 text-terminal-muted max-h-48 overflow-y-auto">
                          {criticalMatters.leadership.leadership_structure_note && (
                            <div><span className="text-terminal-text font-semibold">Leadership: </span>{criticalMatters.leadership.leadership_structure_note}</div>
                          )}
                          {criticalMatters.leadership.board_independence_note && (
                            <div><span className="text-terminal-text font-semibold">Independence: </span>{criticalMatters.leadership.board_independence_note}</div>
                          )}
                          {criticalMatters.leadership.exec_comp_summary && (
                            <div><span className="text-terminal-text font-semibold">Proxy Comp: </span>{criticalMatters.leadership.exec_comp_summary}</div>
                          )}
                          {!criticalMatters.leadership.leadership_structure_note &&
                            !criticalMatters.leadership.board_independence_note && (
                              <div>Open the DEF 14A link above or visit the 8-K &amp; Proxy tab for full leadership &amp; compensation tables.</div>
                            )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            {/* 1. Search & Filter Bar (Form Type + Period Preset / Date Range) */}
            <div className="bg-terminal-card p-3 rounded border border-terminal-border space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">FORM TYPE (EDGAR DATA OBJECT):</label>
                  <select
                    value={readerForm}
                    onChange={(e) => setReaderForm(e.target.value)}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-terminal-cyan"
                  >
                    <option value="ALL">ALL FORMS (10-K, 10-Q, 8-K, DEF 14A, 4)</option>
                    {(edgarForms.length > 0 ? edgarForms : [
                      { form: '10-K', object_name: 'TenK', category: 'Financials', description: 'Annual Report' },
                      { form: '10-Q', object_name: 'TenQ', category: 'Financials', description: 'Quarterly Report' },
                      { form: '8-K', object_name: 'CurrentReport', category: 'Events', description: 'Current Report' },
                      { form: 'DEF 14A', object_name: 'ProxyStatement', category: 'Governance', description: 'Proxy Statement' },
                      { form: '4', object_name: 'Ownership', category: 'Insiders', description: 'Insider Trading' },
                      { form: '13F-HR', object_name: 'ThirteenF', category: 'Ownership', description: 'Institutional Holdings' },
                    ]).map((ef) => (
                      <option key={ef.form} value={ef.form} title={ef.description}>
                        {ef.form} ({ef.object_name}) — {ef.description.split('—')[0].trim()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-terminal-muted flex items-center gap-1 mb-1">
                    <Calendar className="w-3 h-3" /> TIMEFRAME:
                  </label>
                  <select
                    value={readerPeriod}
                    onChange={(e) => setReaderPeriod(e.target.value)}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-terminal-cyan"
                  >
                    <option value="last_quarter">Last Quarter (90d)</option>
                    <option value="last_4_quarters">Last 4 Quarters (1Y)</option>
                    <option value="last_year">Last Year</option>
                    <option value="last_5_years">Last 5 Years</option>
                    <option value="all">All Available</option>
                    <option value="custom">Custom Date Range...</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">IN-SECTION HIGHLIGHT:</label>
                  <div className="flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-terminal-muted shrink-0" />
                    <input
                      type="text"
                      placeholder="Highlight in current view..."
                      value={filingSearch}
                      onChange={(e) => setFilingSearch(e.target.value)}
                      className="bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text placeholder-terminal-muted/60 w-full focus:outline-none focus:border-terminal-cyan"
                    />
                  </div>
                </div>
              </div>

              {readerPeriod === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end pt-1 border-t border-terminal-border/40">
                  <div>
                    <label className="text-[10px] text-terminal-muted block mb-0.5">FROM DATE:</label>
                    <input
                      type="date"
                      value={readerStartDate}
                      onChange={(e) => setReaderStartDate(e.target.value)}
                      className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-terminal-muted block mb-0.5">TO DATE:</label>
                    <input
                      type="date"
                      value={readerEndDate}
                      onChange={(e) => setReaderEndDate(e.target.value)}
                      className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text"
                    />
                  </div>
                  <div>
                    <button
                      onClick={() => setAppliedCustomDates({ start: readerStartDate, end: readerEndDate })}
                      className="w-full px-3 py-1 rounded bg-terminal-cyan/90 hover:bg-terminal-cyan text-terminal-bg font-bold text-xs transition-colors"
                    >
                      APPLY DATES
                    </button>
                  </div>
                </div>
              )}

              {/* Scrollable Filing Selector List */}
              <div className="pt-1 border-t border-terminal-border/40">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-terminal-muted">
                    MATCHING FILINGS ({readerFilings.length}) {isReaderFilingsLoading ? '— LOADING...' : ''}
                  </span>
                  {filingContent?.sec_url && (
                    <a
                      href={filingContent.sec_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-terminal-cyan hover:underline"
                    >
                      <span>SEC EDGAR INDEX</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="max-h-28 overflow-y-auto border border-terminal-border rounded bg-terminal-bg divide-y divide-terminal-border/30">
                  {readerFilings.length === 0 ? (
                    <div className="p-2 text-center text-terminal-muted text-[11px]">
                      {isReaderFilingsLoading ? 'Querying SEC EDGAR filings...' : 'No filings match selected filter.'}
                    </div>
                  ) : (
                    readerFilings.map((f) => {
                      const active = f.accession_number === selectedAccession;
                      return (
                        <button
                          key={f.accession_number}
                          onClick={() => setSelectedAccession(f.accession_number)}
                          className={`w-full text-left px-2.5 py-1 flex items-center justify-between text-[11px] transition-colors ${
                            active ? 'bg-terminal-card text-terminal-amber font-bold' : 'hover:bg-terminal-card/50 text-terminal-text'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="px-1.5 py-0.2 rounded bg-terminal-border text-[10px] text-terminal-cyan font-bold">
                              {f.form}
                            </span>
                            <span>{f.filing_date}</span>
                            <span className="text-terminal-muted truncate">{f.description}</span>
                          </div>
                          <span className="text-[10px] text-terminal-muted font-mono shrink-0 ml-2">{f.accession_number}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Full-Text Filing Search */}
              <div className="flex items-center gap-2 pt-1 border-t border-terminal-border/40">
                <input
                  type="text"
                  placeholder="Full-text search across all sections of this filing (e.g. 'material weakness', 'lease')..."
                  value={fullTextQuery}
                  onChange={(e) => setFullTextQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runFullTextSearch()}
                  className="bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text placeholder-terminal-muted/60 flex-1 focus:outline-none focus:border-terminal-amber"
                />
                <button
                  onClick={runFullTextSearch}
                  disabled={isFullTextSearching || fullTextQuery.trim().length < 2}
                  className="px-2.5 py-1 rounded bg-amber-600/80 hover:bg-amber-500 text-white font-bold text-[11px] disabled:opacity-50"
                >
                  {isFullTextSearching ? 'SEARCHING...' : 'SEARCH FILING'}
                </button>
              </div>

              {fullTextResults && (
                <div className="p-2 rounded bg-terminal-bg border border-amber-700/40 space-y-1 max-h-44 overflow-y-auto">
                  <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold">
                    <span>{fullTextResults.total_hits} HITS FOR &quot;{fullTextResults.query}&quot; (CLICK ANY HIT TO JUMP)</span>
                    <button onClick={() => setFullTextResults(null)} className="text-terminal-muted hover:text-terminal-text">CLEAR</button>
                  </div>
                  {fullTextResults.hits.map((h, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        const targetSec = h.section_id || h.section.split(' - ')[0].trim();
                        if (fullTextResults.accession_number) {
                          setSelectedAccession(fullTextResults.accession_number);
                        }
                        setSelectedSection(targetSec);
                        setFilingSearch(fullTextResults.query);
                        setPendingScrollToMatch(true);
                      }}
                      className="w-full text-left text-[10.5px] border-t border-terminal-border/30 pt-1.5 pb-1 px-1 rounded hover:bg-terminal-card/70 transition-colors cursor-pointer block"
                    >
                      <span className="text-terminal-cyan font-bold">[{h.section}]</span>{' '}
                      <span className="text-amber-300 font-bold text-[9.5px] mr-1">JUMP →</span>
                      <span className="text-terminal-muted">{h.snippet}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Main Reader Layout: Left Section Bookmarks + Right Document & Attachments */}
            {isFilingLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-terminal-amber border-t-transparent rounded-full" />
                <span>EXTRACTING STRUCTURED FILING &amp; TABLES FROM SEC...</span>
              </div>
            ) : !filingContent ? (
              <div className="p-8 text-center text-terminal-muted border border-terminal-border rounded bg-terminal-card">
                Select a filing above to read sections and tables directly in this terminal.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
                {/* Left Sidebar: Section Bookmarks + Attachments */}
                <div className="lg:col-span-1 space-y-3">
                  <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
                    <div className="px-2.5 py-1.5 bg-terminal-bg border-b border-terminal-border flex items-center gap-1.5 text-[10px] font-bold text-terminal-amber">
                      <Bookmark className="w-3 h-3" />
                      <span>SECTION BOOKMARKS</span>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-terminal-border/30">
                      <button
                        onClick={() => setSelectedSection('')}
                        className={`w-full text-left px-2.5 py-1.5 text-[11px] transition-colors ${
                          selectedSection === '' ? 'bg-terminal-bg text-terminal-amber font-bold' : 'text-terminal-muted hover:text-terminal-text'
                        }`}
                      >
                        FULL DOCUMENT OVERVIEW
                      </button>
                      {(filingContent.section_bookmarks && filingContent.section_bookmarks.length > 0
                        ? filingContent.section_bookmarks
                        : (filingContent.available_sections || []).map((s) => ({ id: s, title: s }))
                      ).map((bm) => (
                        <button
                          key={bm.id}
                          onClick={() => setSelectedSection(bm.id)}
                          className={`w-full text-left px-2.5 py-1.5 text-[11px] transition-colors ${
                            selectedSection === bm.id
                              ? 'bg-terminal-bg text-terminal-amber font-bold border-l-2 border-terminal-amber'
                              : 'text-terminal-muted hover:text-terminal-text hover:bg-terminal-bg/40'
                          }`}
                        >
                          {bm.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Attachments / Exhibits */}
                  {filingContent.attachments && filingContent.attachments.length > 0 && (
                    <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
                      <div className="px-2.5 py-1.5 bg-terminal-bg border-b border-terminal-border flex items-center gap-1.5 text-[10px] font-bold text-terminal-cyan">
                        <Paperclip className="w-3 h-3" />
                        <span>ATTACHMENTS ({filingContent.attachments.length})</span>
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-terminal-border/30">
                        {filingContent.attachments.map((att, idx) => (
                          <a
                            key={idx}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block px-2.5 py-1.5 hover:bg-terminal-bg/60 transition-colors"
                          >
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-terminal-cyan font-bold truncate">{att.doc_type || att.document}</span>
                              <ExternalLink className="w-2.5 h-2.5 text-terminal-muted shrink-0" />
                            </div>
                            <div className="text-[10px] text-terminal-muted truncate">{att.description || att.document}</div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Main Reading Pane */}
                <div className="lg:col-span-3 border border-terminal-border rounded bg-terminal-card p-4 space-y-2">
                  <div className="flex items-center justify-between border-b border-terminal-border pb-2 text-[10px]">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-bold bg-amber-950 text-amber-400 border border-amber-600/50">
                        {filingContent.form}
                      </span>
                      <span className="text-terminal-text font-bold">
                        {(filingContent.section_bookmarks || []).find((b) => b.id === filingContent.selected_section)?.title ||
                          filingContent.selected_section ||
                          'FULL DOCUMENT'}
                      </span>
                      <span className="text-terminal-muted">Filed {filingContent.filing_date}</span>
                    </div>
                    <span className="text-terminal-muted font-mono">{filingContent.accession_number}</span>
                  </div>

                  <div ref={readingPaneRef} className="max-h-[600px] overflow-y-auto p-3 bg-terminal-bg rounded border border-terminal-border/40">
                    <FilingContentRenderer content={filingContent.content} searchQuery={filingSearch} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 4: REDLINE FILING DIFF (YEAR-OVER-YEAR COMPARISON)
           ========================================================================= */}
        {activeMainTab === 'FILING_DIFF' && (
          <div className="space-y-3">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-purple-400 font-bold">REDLINE DIFF:</span> Compare two filings (e.g. 2025 vs 2024 10-K) to spot added (<span className="text-emerald-400">green</span>) and removed (<span className="text-rose-400">red</span>) disclosures.
            </div>
            {/* Diff Setup Controls */}
            <div className="bg-terminal-card p-3 rounded border border-terminal-border space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">FORM TYPE:</label>
                  <select
                    value={diffForm}
                    onChange={(e) => {
                      const nextForm = e.target.value as '10-K' | '10-Q';
                      setDiffForm(nextForm);
                      setDiffResult(null);
                      setDiffSection(nextForm === '10-Q' ? 'Part I, Item 2' : 'Item 1');
                    }}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-purple-400"
                  >
                    <option value="10-K">10-K (Annual Report)</option>
                    <option value="10-Q">10-Q (Quarterly Report)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">
                    NEWER FILING (CURRENT) {isDiffFilingsLoading ? '— LOADING...' : `(${diffFilings.length})`}:
                  </label>
                  <select
                    value={diffAcc1}
                    onChange={(e) => setDiffAcc1(e.target.value)}
                    disabled={isDiffFilingsLoading || diffFilings.length === 0}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-purple-400 disabled:opacity-50"
                  >
                    {diffFilings.map((f) => (
                      <option key={f.accession_number} value={f.accession_number}>
                        {f.filing_date} ({f.accession_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">PRIOR FILING (HISTORIC):</label>
                  <select
                    value={diffAcc2}
                    onChange={(e) => setDiffAcc2(e.target.value)}
                    disabled={isDiffFilingsLoading || diffFilings.length < 2}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-purple-400 disabled:opacity-50"
                  >
                    {diffFilings.map((f) => (
                      <option key={f.accession_number} value={f.accession_number}>
                        {f.filing_date} ({f.accession_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-terminal-muted block mb-1">SECTION TO COMPARE:</label>
                  <select
                    value={diffSection}
                    onChange={(e) => setDiffSection(e.target.value)}
                    className="w-full bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-xs text-terminal-text focus:outline-none focus:border-purple-400"
                  >
                    {diffForm === '10-Q' ? (
                      <>
                        <option value="Part I, Item 1">Part I, Item 1 - Financial Statements</option>
                        <option value="Part I, Item 2">Part I, Item 2 - MD&amp;A</option>
                        <option value="Part I, Item 3">Part I, Item 3 - Market Risk</option>
                        <option value="Part I, Item 4">Part I, Item 4 - Controls &amp; Procedures</option>
                        <option value="Part II, Item 1">Part II, Item 1 - Legal Proceedings</option>
                        <option value="Part II, Item 1A">Part II, Item 1A - Risk Factors</option>
                      </>
                    ) : (
                      <>
                        <option value="Item 1">Item 1 - Business</option>
                        <option value="Item 1A">Item 1A - Risk Factors</option>
                        <option value="Item 1C">Item 1C - Cybersecurity</option>
                        <option value="Item 3">Item 3 - Legal Proceedings</option>
                        <option value="Item 7">Item 7 - MD&amp;A</option>
                        <option value="Item 7A">Item 7A - Market Risk</option>
                        <option value="Item 8">Item 8 - Financial Statements</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-terminal-border/40">
                <div className="text-[10px] text-terminal-muted">
                  Preserves paragraph &amp; table line structure while detecting word-level additions and deletions.
                </div>
                <button
                  onClick={runRedlineDiff}
                  disabled={isDiffLoading || !diffAcc1 || !diffAcc2}
                  className="px-3 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  <span>{isDiffLoading ? 'COMPARING...' : 'RUN REDLINE DIFF'}</span>
                </button>
              </div>
            </div>

            {diffError && (
              <div className="p-3 bg-red-950/40 border border-red-800/50 rounded text-terminal-red">
                {diffError}
              </div>
            )}

            {/* Diff Result Container */}
            {isDiffLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full" />
                <span>COMPUTING WORD-LEVEL REDLINE COMPARISON...</span>
              </div>
            ) : !diffResult ? (
              <div className="p-8 text-center text-terminal-muted border border-terminal-border rounded bg-terminal-card space-y-1">
                <div>Select two filings and a section above, then click <strong>RUN REDLINE DIFF</strong>.</div>
                <div className="text-[10px]">Identifies product additions, legal changes, and new risk factor disclosures over time.</div>
              </div>
            ) : (
              <div className="border border-terminal-border rounded bg-terminal-card p-3 space-y-3">
                <div className="flex items-center justify-between p-2 rounded bg-terminal-bg border border-terminal-border">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-terminal-text">{diffResult.section} COMPARISON</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        diffResult.similarity_pct > 80
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-600/50'
                          : diffResult.similarity_pct > 60
                          ? 'bg-amber-950 text-amber-400 border border-amber-600/50'
                          : 'bg-rose-950 text-rose-400 border border-rose-600/50'
                      }`}
                    >
                      {diffResult.similarity_pct}% SIMILARITY
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-600/50 font-bold">
                      +{diffResult.words_added} WORDS ADDED
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-600/50 font-bold">
                      -{diffResult.words_removed} WORDS REMOVED
                    </span>
                  </div>
                </div>

                <div className="max-h-[560px] overflow-y-auto p-3 rounded bg-terminal-bg border border-terminal-border/40 text-[11.5px] font-mono leading-relaxed select-text whitespace-pre-wrap">
                  {diffResult.tokens.map((token, i) => {
                    if (token.type === 'equal') {
                      return <span key={i} className="text-terminal-text">{token.text}</span>;
                    } else if (token.type === 'added') {
                      return (
                        <span
                          key={i}
                          className="bg-emerald-950/80 text-emerald-300 font-bold px-1 py-0.5 rounded border border-emerald-600/60 mx-0.5"
                          title="Added in newer filing"
                        >
                          {token.text}
                        </span>
                      );
                    } else {
                      return (
                        <span
                          key={i}
                          className="bg-rose-950/80 text-rose-300 line-through px-1 py-0.5 rounded border border-rose-700/60 mx-0.5 opacity-80"
                          title="Removed from prior filing"
                        >
                          {token.text}
                        </span>
                      );
                    }
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 5: STAGE 2 — INSIDER TRADING & CLUSTER BUYING RADAR (FORM 4)
           ========================================================================= */}
        {activeMainTab === 'INSIDERS' && (
          <div className="space-y-3">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-emerald-400 font-bold">INSIDER RADAR (FORM 4):</span> Tracks open-market executive buys (P) &amp; sales (S); flags 30-day Cluster Buying (3+ insiders buying).
            </div>
            {isInsiderLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full" />
                <span>PARSING FORM 4 INSIDER OWNERSHIP FILINGS...</span>
              </div>
            ) : !insiderData ? (
              <div className="p-6 text-center text-terminal-muted border border-terminal-border rounded bg-terminal-card">
                No Form 4 insider data available for {ticker}.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-terminal-card p-3 rounded border border-terminal-border">
                  <div>
                    <div className="text-[10px] text-terminal-muted">30-DAY CLUSTER SIGNAL</div>
                    {insiderData.cluster_buying_detected ? (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500 font-bold text-[11px]">
                        CLUSTER BUYING DETECTED ({insiderData.cluster_buyers_count} INSIDERS)
                      </span>
                    ) : (
                      <span className="inline-block mt-1 text-terminal-muted text-[11px]">
                        No 30d cluster ({insiderData.cluster_buyers_count} buyers)
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] text-terminal-muted">OPEN MARKET PURCHASES (RECENT)</div>
                    <div className="text-sm font-bold text-terminal-green tabular-numbers">
                      {formatCurrencyCompact(insiderData.total_purchases_usd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-terminal-muted">OPEN MARKET SALES (RECENT)</div>
                    <div className="text-sm font-bold text-terminal-red tabular-numbers">
                      {formatCurrencyCompact(insiderData.total_sales_usd)}
                    </div>
                  </div>
                </div>

                <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] tabular-numbers border-collapse">
                      <thead>
                        <tr className="bg-terminal-bg border-b border-terminal-border text-terminal-muted">
                          <th className="py-1.5 px-2.5 text-left">DATE</th>
                          <th className="py-1.5 px-2.5 text-left">INSIDER</th>
                          <th className="py-1.5 px-2.5 text-center">CODE</th>
                          <th className="py-1.5 px-2.5 text-right">SHARES</th>
                          <th className="py-1.5 px-2.5 text-right">PRICE</th>
                          <th className="py-1.5 px-2.5 text-right">VALUE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-terminal-border/30">
                        {insiderData.transactions.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-4 text-center text-terminal-muted">No recent Form 4 transactions parsed.</td>
                          </tr>
                        ) : (
                          insiderData.transactions.map((tx, idx) => (
                            <tr key={idx} className="hover:bg-terminal-bg/60">
                              <td className="py-1 px-2.5 text-terminal-muted">{tx.transaction_date || tx.filing_date}</td>
                              <td className="py-1 px-2.5">
                                <div className="text-terminal-text font-bold">{tx.insider_name}</div>
                                {tx.title && <div className="text-[10px] text-terminal-muted truncate max-w-[180px]">{tx.title}</div>}
                              </td>
                              <td className="py-1 px-2.5 text-center">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    tx.transaction_code === 'P'
                                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
                                      : tx.transaction_code === 'S'
                                      ? 'bg-rose-950 text-rose-300 border border-rose-600/50'
                                      : 'bg-terminal-border text-terminal-muted'
                                  }`}
                                >
                                  {tx.transaction_code === 'P' ? 'BUY (P)' : tx.transaction_code === 'S' ? 'SELL (S)' : tx.transaction_code}
                                </span>
                              </td>
                              <td className="py-1 px-2.5 text-right">{tx.shares.toLocaleString()}</td>
                              <td className="py-1 px-2.5 text-right">{tx.price ? `$${tx.price.toFixed(2)}` : '—'}</td>
                              <td className="py-1 px-2.5 text-right font-bold">{tx.value_usd ? formatCurrencyCompact(tx.value_usd) : '—'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 6: STAGE 2 — FORM 8-K MATERIAL EVENTS & DEF 14A GOVERNANCE
           ========================================================================= */}
        {activeMainTab === 'EVENTS_GOV' && (
          <div className="space-y-4">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-rose-400 font-bold">8-K &amp; PROXY:</span> Monitor material corporate events (8-K) by Item type and review executive alignment &amp; pay (DEF 14A). Filter 8-K events below and click any event to read.
            </div>
            {isEventsGovLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-rose-400 border-t-transparent rounded-full" />
                <span>LOADING FORM 8-K EVENTS &amp; DEF 14A PROXY...</span>
              </div>
            ) : (
              <>
                {/* 8-K Material Events with Item Filter + Selectable Reader */}
                <div className="border border-terminal-border rounded bg-terminal-card p-3 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-terminal-border pb-2">
                    <div className="flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-rose-400" />
                      <span className="font-bold text-terminal-text">FORM 8-K MATERIAL CORPORATE EVENTS</span>
                    </div>
                    <select
                      value={eventsItemFilter}
                      onChange={(e) => setEventsItemFilter(e.target.value)}
                      className="bg-terminal-bg border border-terminal-border rounded px-2 py-1 text-[11px] text-terminal-text focus:outline-none focus:border-rose-400"
                    >
                      <option value="ALL">All 8-K Items</option>
                      <option value="1.01">Item 1.01 — Material Agreements</option>
                      <option value="2.01">Item 2.01 — Acquisitions / Dispositions</option>
                      <option value="2.02">Item 2.02 — Earnings / Results</option>
                      <option value="5.02">Item 5.02 — Officer / Director Changes</option>
                      <option value="7.01">Item 7.01 — Reg FD Disclosure</option>
                      <option value="8.01">Item 8.01 — Other Events</option>
                    </select>
                  </div>

                  {(() => {
                    const filteredEv = (eventsData?.events || []).filter((ev) => {
                      if (eventsItemFilter === 'ALL') return true;
                      return ev.items.some((it) => it.includes(eventsItemFilter));
                    });
                    const activeEv =
                      filteredEv.find((e, idx) => (e.accession_number || `${e.filing_date}-${idx}`) === selectedEventAcc) ||
                      filteredEv[0];
                    const activeKey = activeEv
                      ? activeEv.accession_number || `${activeEv.filing_date}-${filteredEv.indexOf(activeEv)}`
                      : '';
                    if (filteredEv.length === 0) {
                      return <div className="text-terminal-muted text-[11px] py-2">No Form 8-K filings match filter.</div>;
                    }
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                          <div className="lg:col-span-1 max-h-64 overflow-y-auto border border-terminal-border rounded bg-terminal-bg divide-y divide-terminal-border/30">
                            {filteredEv.map((ev, idx) => {
                              const evKey = ev.accession_number || `${ev.filing_date}-${idx}`;
                              const isSel = activeKey === evKey;
                              return (
                                <button
                                  key={evKey}
                                  onClick={() => setSelectedEventAcc(evKey)}
                                  className={`w-full text-left p-2 transition-colors ${
                                    isSel ? 'bg-terminal-card border-l-2 border-rose-400' : 'hover:bg-terminal-card/50'
                                  }`}
                                >
                                  <div className="text-[10.5px] font-bold text-terminal-cyan">{ev.filing_date}</div>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {ev.items.slice(0, 3).map((it, i) => (
                                      <span key={i} className="px-1 py-0.2 rounded bg-rose-950/60 text-rose-300 text-[9.5px] truncate max-w-full">
                                        {it}
                                      </span>
                                    ))}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                          <div className="lg:col-span-2 border border-terminal-border rounded bg-terminal-bg p-3 space-y-2 max-h-64 overflow-y-auto">
                            {activeEv && (
                              <>
                                <div className="flex items-center justify-between border-b border-terminal-border/40 pb-1.5 text-[10.5px]">
                                  <span className="font-bold text-terminal-text">
                                    {activeEv.filing_date} // {activeEv.accession_number}
                                  </span>
                                  {activeEv.sec_url && (
                                    <a href={activeEv.sec_url} target="_blank" rel="noopener noreferrer" className="text-terminal-cyan hover:underline flex items-center gap-1">
                                      <span>SEC 8-K</span> <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </div>
                                <FilingContentRenderer content={activeEv.summary || 'No summary text extracted; open SEC 8-K link above.'} />
                              </>
                            )}
                          </div>
                        </div>

                        {/* 8-K Attachments Table (matching SEC Filing Reader) */}
                        {activeEv?.attachments && activeEv.attachments.length > 0 && (
                          <div className="border border-terminal-border rounded bg-terminal-bg p-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-terminal-muted mb-1.5">
                              <Paperclip className="w-3 h-3 text-rose-400" />
                              <span>ATTACHMENTS ({activeEv.attachments.length})</span>
                            </div>
                            <div className="max-h-36 overflow-y-auto divide-y divide-terminal-border/30">
                              {activeEv.attachments.map((att, idx) => (
                                <a
                                  key={idx}
                                  href={att.url || activeEv.sec_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between py-1 px-1.5 hover:bg-terminal-card/60 text-[10px] text-terminal-cyan hover:underline"
                                >
                                  <span className="truncate max-w-[70%]">{att.title || att.document}</span>
                                  <span className="text-terminal-muted font-mono text-[9.5px] shrink-0">
                                    {att.document_type ? `${att.document_type} · ` : ''}{att.document}
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* DEF 14A Proxy Governance */}
                <div className="border border-terminal-border rounded bg-terminal-card p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-terminal-border pb-1.5">
                    <div className="flex items-center gap-2">
                      <Scale className="w-3.5 h-3.5 text-terminal-amber" />
                      <span className="font-bold text-terminal-text">DEF 14A PROXY &amp; EXECUTIVE ALIGNMENT</span>
                    </div>
                    {governanceData?.sec_url && (
                      <a href={governanceData.sec_url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-terminal-cyan hover:underline flex items-center gap-1">
                        <span>OPEN DEF 14A</span> <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {governanceData ? (
                    <div className="space-y-2">
                      <div className="text-[10.5px] text-terminal-muted">
                        Filed: <span className="text-terminal-text font-bold">{governanceData.filing_date || 'N/A'}</span> ({governanceData.accession_number})
                      </div>
                      {governanceData.compensation_rows && governanceData.compensation_rows.length > 0 && (
                        <div className="overflow-x-auto border border-terminal-border rounded bg-terminal-bg">
                          <table className="w-full text-[10.5px] tabular-numbers border-collapse">
                            <thead>
                              <tr className="bg-terminal-panel border-b border-terminal-border text-terminal-cyan">
                                {Object.keys(governanceData.compensation_rows[0]).slice(0, 6).map((col) => (
                                  <th key={col} className="py-1 px-2 text-left font-bold">{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-terminal-border/30">
                              {governanceData.compensation_rows.map((row, idx) => (
                                <tr key={idx} className="hover:bg-terminal-card/50">
                                  {Object.keys(governanceData.compensation_rows[0]).slice(0, 6).map((col) => (
                                    <td key={col} className="py-1 px-2 text-terminal-text">
                                      {String(row[col] ?? '')}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <div className="max-h-72 overflow-y-auto p-2.5 rounded bg-terminal-bg border border-terminal-border/40">
                        <FilingContentRenderer content={governanceData.summary} />
                      </div>
                    </div>
                  ) : (
                    <div className="text-terminal-muted text-[11px]">No DEF 14A proxy summary available.</div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 7: SEASONALITY, CYCLICALITY & NON-RECURRING CAPEX / OPEX
           ========================================================================= */}
        {activeMainTab === 'SEASONALITY' && (
          <div className="space-y-4">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-sky-400 font-bold">SEASONALITY &amp; NON-RECURRING:</span> Analyze quarterly Revenue &amp; Inventory cycles (Q1–Q4) to avoid buying cyclical peaks, and inspect one-off OpEx or CapEx/D&amp;A expansion spikes.
            </div>

            {isSeasonalityLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-sky-400 border-t-transparent rounded-full" />
                <span>ANALYZING QUARTERLY CYCLES &amp; FOOTNOTE ANOMALIES...</span>
              </div>
            ) : (
              <>
                {/* Q1-Q4 Average Seasonality Bar Chart */}
                <div className="border border-terminal-border rounded bg-terminal-card p-3 space-y-3">
                  <div className="font-bold text-sky-400 border-b border-terminal-border pb-1.5">
                    QUARTERLY SEASONALITY AVERAGES (Q1 – Q4)
                  </div>
                  {seasonalityData && Object.keys(seasonalityData.quarter_averages).length > 0 ? (
                    (() => {
                      const qKeys = ['Q1', 'Q2', 'Q3', 'Q4'];
                      const maxRev = Math.max(
                        1,
                        ...qKeys.map((q) => seasonalityData.quarter_averages[q]?.avg_revenue || 0)
                      );
                      const maxInv = Math.max(
                        1,
                        ...qKeys.map((q) => seasonalityData.quarter_averages[q]?.avg_inventory || 0)
                      );
                      return (
                        <div className="grid grid-cols-4 gap-3">
                          {qKeys.map((q) => {
                            const avgRev = seasonalityData.quarter_averages[q]?.avg_revenue || 0;
                            const avgInv = seasonalityData.quarter_averages[q]?.avg_inventory || 0;
                            const revPct = Math.round((avgRev / maxRev) * 100);
                            const invPct = Math.round((avgInv / maxInv) * 100);
                            return (
                              <div key={q} className="bg-terminal-bg p-2.5 rounded border border-terminal-border/60 space-y-2">
                                <div className="font-bold text-terminal-text text-center">{q}</div>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-terminal-muted">AVG REV</span>
                                    <span className="text-terminal-green font-bold">{formatCurrencyCompact(avgRev)}</span>
                                  </div>
                                  <div className="w-full h-2 bg-terminal-panel rounded overflow-hidden">
                                    <div className="h-full bg-terminal-green" style={{ width: `${revPct}%` }} />
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-terminal-muted">AVG INV</span>
                                    <span className="text-sky-400 font-bold">{formatCurrencyCompact(avgInv)}</span>
                                  </div>
                                  <div className="w-full h-2 bg-terminal-panel rounded overflow-hidden">
                                    <div className="h-full bg-sky-400" style={{ width: `${invPct}%` }} />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-terminal-muted text-[11px]">No quarterly seasonality data extracted for {ticker}.</div>
                  )}
                </div>

                {/* Non-Recurring CapEx & OpEx Detector */}
                <div className="border border-terminal-border rounded bg-terminal-card p-3 space-y-2.5">
                  <div className="font-bold text-amber-300 border-b border-terminal-border pb-1.5">
                    NON-RECURRING OPEX &amp; MAINTENANCE VS. GROWTH CAPEX
                  </div>
                  {nonRecurringData ? (
                    <>
                      <div className="grid grid-cols-3 gap-2 bg-terminal-bg p-2.5 rounded border border-terminal-border text-center">
                        <div>
                          <div className="text-[10px] text-terminal-muted">CAPEX / D&amp;A RATIO</div>
                          <div className="text-sm font-bold text-amber-300">
                            {nonRecurringData.capex_to_da_ratio != null ? `${nonRecurringData.capex_to_da_ratio}x` : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-terminal-muted">EST. MAINTENANCE CAPEX</div>
                          <div className="text-sm font-bold text-terminal-green">
                            {formatCurrencyCompact(nonRecurringData.estimated_maintenance_capex)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-terminal-muted">EST. GROWTH CAPEX</div>
                          <div className="text-sm font-bold text-terminal-cyan">
                            {formatCurrencyCompact(nonRecurringData.estimated_growth_capex)}
                          </div>
                        </div>
                      </div>
                      {nonRecurringData.items.length === 0 ? (
                        <div className="text-[11px] text-terminal-muted">No major non-recurring restructuring, impairment, or CapEx spike flags detected.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {nonRecurringData.items.map((it, idx) => (
                            <div key={idx} className="p-2 rounded bg-terminal-bg border border-amber-700/40 flex items-center justify-between text-[11px]">
                              <div>
                                <span className="px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 text-[9.5px] font-bold mr-2">
                                  {it.category}
                                </span>
                                <span className="text-terminal-text font-semibold">{it.label}</span>
                                <div className="text-[10px] text-terminal-muted">{it.note}</div>
                              </div>
                              <div className="text-right font-bold text-amber-300 shrink-0 ml-2">
                                {formatCurrencyCompact(it.amount)}
                                <div className="text-[9.5px] text-terminal-muted">{it.period}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-terminal-muted text-[11px]">No non-recurring analysis available.</div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 8: PER-STOCK SUPERINVESTORS (13F HOLDERS & TRADES)
           ========================================================================= */}
        {activeMainTab === 'SUPERINVESTORS' && (
          <div className="space-y-3">
            <div className="px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
              <span className="text-terminal-green font-bold">SUPERINVESTOR 13F ACTIVITY FOR {ticker}:</span> Shows which of the 12 tracked Value Superinvestors hold or traded {ticker} in their latest 13F-HR filing, along with estimated reporting-quarter price ranges.
            </div>
            {stockSuperinvestors?.price_estimation_methodology && (
              <div className="px-3 py-1.5 rounded bg-terminal-panel border border-terminal-border/80 text-[10px] text-terminal-muted">
                <span className="text-amber-300 font-bold">ESTIMATED PRICE METHODOLOGY: </span>
                {stockSuperinvestors.price_estimation_methodology}
              </div>
            )}
            {isStockSuperinvestorsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
                <div className="animate-spin w-6 h-6 border-2 border-terminal-green border-t-transparent rounded-full" />
                <span>SCANNING 13F-HR FILINGS ACROSS 12 VALUE SUPERINVESTORS...</span>
              </div>
            ) : !stockSuperinvestors || stockSuperinvestors.matches.length === 0 ? (
              <div className="p-6 text-center text-terminal-muted border border-terminal-border rounded bg-terminal-card">
                No recent 13F-HR positions or trades found for <strong className="text-terminal-text">{ticker}</strong> among the 12 tracked Value Superinvestors.
              </div>
            ) : (
              <div className="border border-terminal-border rounded bg-terminal-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] tabular-numbers border-collapse">
                    <thead>
                      <tr className="bg-terminal-bg border-b border-terminal-border text-terminal-muted">
                        <th className="py-1.5 px-2.5 text-left">MANAGER // FUND</th>
                        <th className="py-1.5 px-2.5 text-left">REPORT PERIOD</th>
                        <th className="py-1.5 px-2.5 text-right">SHARES</th>
                        <th className="py-1.5 px-2.5 text-right">VALUE</th>
                        <th className="py-1.5 px-2.5 text-right">WEIGHT</th>
                        <th className="py-1.5 px-2.5 text-right">EST. PRICE RANGE (MIN–MAX)</th>
                        <th className="py-1.5 px-2.5 text-right">QoQ ACTIVITY</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-terminal-border/30">
                      {stockSuperinvestors.matches.map((m, idx) => (
                        <tr key={`${m.cik}-${idx}`} className="hover:bg-terminal-bg/60">
                          <td className="py-1.5 px-2.5">
                            <div className="font-bold text-terminal-green">{m.manager}</div>
                            <div className="text-[10px] text-terminal-muted truncate max-w-[180px]">{m.fund_name}</div>
                          </td>
                          <td className="py-1.5 px-2.5 text-terminal-cyan whitespace-nowrap">
                            <div>{m.report_period || 'Latest'}</div>
                            {m.sec_url && (
                              <a href={m.sec_url} target="_blank" rel="noopener noreferrer" className="text-[9.5px] text-terminal-muted hover:text-terminal-cyan inline-flex items-center gap-0.5">
                                <span>SEC 13F</span> <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-terminal-text">{m.shares.toLocaleString()}</td>
                          <td className="py-1.5 px-2.5 text-right text-terminal-text">{formatCurrencyCompact(m.value_usd)}</td>
                          <td className="py-1.5 px-2.5 text-right text-terminal-cyan font-bold">{m.weight_pct.toFixed(2)}%</td>
                          <td className="py-1.5 px-2.5 text-right whitespace-nowrap" title={m.price_range_note || 'Unavailable'}>
                            {m.est_price_min != null && m.est_price_max != null ? (
                              <span className="text-amber-300/90">
                                ${m.est_price_min.toFixed(2)} – ${m.est_price_max.toFixed(2)}{' '}
                                <span className="text-[9px] text-terminal-muted">(Est.)</span>
                              </span>
                            ) : (
                              <span className="text-terminal-muted text-[10px]">Unavailable</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-bold">
                            <span className={m.activity === 'NEW' || m.activity === 'ADDED' ? 'text-emerald-400' : m.activity === 'REDUCED' ? 'text-rose-400' : 'text-terminal-muted'}>
                              {m.activity}
                              {m.share_change_pct != null && m.activity !== 'UNCHANGED' && m.activity !== 'HELD'
                                ? ` (${m.share_change_pct > 0 ? '+' : ''}${m.share_change_pct}%)`
                                : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
