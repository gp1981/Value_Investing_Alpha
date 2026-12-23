import React, { useEffect, useState } from 'react';
import { Users, ExternalLink, TrendingUp, ArrowUpRight, ArrowDownRight, Sparkles, Search, X } from 'lucide-react';
import { SuperinvestorProfile, SuperinvestorPortfolioResponse, SuperinvestorStockSearchResponse } from '../types';
import { authFetch } from '../utils/authFetch';

interface SuperinvestorsViewProps {
  onSelectTicker: (ticker: string) => void;
}

const formatMoney = (val: number) => {
  if (!val) return '$0';
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toLocaleString()}`;
};

export const SuperinvestorsView: React.FC<SuperinvestorsViewProps> = ({ onSelectTicker }) => {
  const [investors, setInvestors] = useState<SuperinvestorProfile[]>([]);
  const [selectedCik, setSelectedCik] = useState<string>('0001067983');
  const [portfolio, setPortfolio] = useState<SuperinvestorPortfolioResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [crossQuery, setCrossQuery] = useState<string>('');
  const [crossResults, setCrossResults] = useState<SuperinvestorStockSearchResponse | null>(null);
  const [isCrossSearching, setIsCrossSearching] = useState<boolean>(false);

  const runCrossInvestorSearch = async () => {
    const q = crossQuery.trim();
    if (!q) {
      setCrossResults(null);
      return;
    }
    setIsCrossSearching(true);
    try {
      const res = await authFetch(`/api/superinvestors/stock-search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const d: SuperinvestorStockSearchResponse = await res.json();
        setCrossResults(d);
        if (d.matches.length > 0) {
          setSelectedCik(d.matches[0].cik);
          setSearchTerm(q);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsCrossSearching(false);
    }
  };

  useEffect(() => {
    authFetch('/api/superinvestors/list')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setInvestors(data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedCik) return;
    setIsLoading(true);
    setError(null);
    authFetch(`/api/superinvestors/${selectedCik}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Failed to load 13F portfolio (${res.status})`);
        }
        return res.json();
      })
      .then((data: SuperinvestorPortfolioResponse) => setPortfolio(data))
      .catch((err) => {
        setError(err.message);
        setPortfolio(null);
      })
      .finally(() => setIsLoading(false));
  }, [selectedCik]);

  const matchedCiks = new Set((crossResults?.matches || []).map((m) => m.cik));
  const visibleInvestors = crossResults
    ? investors.filter((inv) => matchedCiks.has(inv.cik))
    : investors;

  const activeProfile = investors.find((i) => i.cik === selectedCik);
  const filteredHoldings = (portfolio?.holdings || []).filter((h) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      h.issuer.toLowerCase().includes(q) ||
      (h.ticker && h.ticker.toLowerCase().includes(q)) ||
      h.cusip.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 h-full min-h-0 flex flex-col lg:flex-row overflow-hidden bg-terminal-bg text-xs">
      {/* Left Sidebar: Curated Value Superinvestors */}
      <div className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-terminal-border bg-terminal-panel flex flex-col min-h-0 max-h-60 lg:max-h-none lg:h-full shrink-0">
        <div className="p-2.5 border-b border-terminal-border bg-terminal-card flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-3.5 h-3.5 text-terminal-green shrink-0" />
            <span className="font-bold text-terminal-text tracking-wide truncate">VALUE SUPERINVESTORS (13F)</span>
          </div>
          <span className="text-[10px] font-mono text-terminal-muted tabular-numbers shrink-0">
            {visibleInvestors.length}
          </span>
        </div>
        <div className="flex-1 min-h-0 scroll-visible-y divide-y divide-terminal-border/40">
          {visibleInvestors.length === 0 ? (
            <div className="p-3 text-center text-terminal-muted text-[11px]">
              No tracked superinvestors hold &quot;{crossResults?.query}&quot;.
            </div>
          ) : (
            visibleInvestors.map((inv) => {
            const active = inv.cik === selectedCik;
            return (
              <button
                key={inv.cik}
                onClick={() => setSelectedCik(inv.cik)}
                className={`w-full text-left p-2.5 transition-colors ${
                  active
                    ? 'bg-terminal-card border-l-2 border-terminal-green text-terminal-text'
                    : 'hover:bg-terminal-card/50 text-terminal-muted'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-bold ${active ? 'text-terminal-green' : 'text-terminal-text'}`}>
                    {inv.manager}
                  </span>
                  <span className="text-[10px] text-terminal-muted">CIK {inv.cik.slice(-6)}</span>
                </div>
                <div className="text-[11px] truncate text-terminal-cyan/90">{inv.fund_name}</div>
                <div className="text-[10px] text-terminal-muted truncate mt-0.5">{inv.style}</div>
              </button>
            );
          })
          )}
        </div>
      </div>

      {/* Main Content: 13F Holdings Table */}
      <div className="flex-1 h-full min-h-0 flex flex-col overflow-hidden p-3 space-y-3">
        <div className="shrink-0 px-3 py-1.5 rounded bg-terminal-card/70 border border-terminal-border text-[10.5px] text-terminal-muted">
          <span className="text-terminal-cyan font-bold">13F TRACKER:</span> Inspect latest quarterly US equity holdings &amp; QoQ changes of renowned value managers. Select a manager on the left; click any row with a ticker to open its full terminal analysis.
        </div>

        {/* Cross-Superinvestor Stock Search */}
        <div className="shrink-0 bg-terminal-card border border-terminal-border rounded p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-terminal-muted absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search stock across ALL 12 Superinvestors (ticker or company, e.g. BCC, AAPL, Boise)..."
                value={crossQuery}
                onChange={(e) => setCrossQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runCrossInvestorSearch()}
                className="w-full bg-terminal-bg border border-terminal-border rounded pl-7 pr-2 py-1 text-xs text-terminal-text placeholder-terminal-muted/70 focus:outline-none focus:border-terminal-cyan"
              />
            </div>
            <button
              onClick={runCrossInvestorSearch}
              disabled={isCrossSearching || !crossQuery.trim()}
              className="px-3 py-1 rounded bg-terminal-cyan/90 hover:bg-terminal-cyan text-terminal-bg font-bold text-[11px] disabled:opacity-50"
            >
              {isCrossSearching ? 'SCANNING 13Fs...' : 'FIND HOLDERS / TRADES'}
            </button>
            {crossResults && (
              <button
                onClick={() => {
                  setCrossResults(null);
                  setCrossQuery('');
                  setSearchTerm('');
                }}
                className="flex items-center gap-1 px-2 py-1 rounded border border-terminal-border text-terminal-muted hover:text-terminal-text text-[11px]"
              >
                <X className="w-3 h-3" /> CLEAR
              </button>
            )}
          </div>
          {crossResults && (
            <div className="border-t border-terminal-border/50 pt-2">
              <div className="text-[10.5px] text-terminal-cyan font-bold mb-1">
                {crossResults.total_matches} SUPERINVESTOR MATCH(ES) FOR &quot;{crossResults.query.toUpperCase()}&quot; (CLICK TO JUMP)
              </div>
              {crossResults.total_matches === 0 ? (
                <div className="text-[11px] text-terminal-muted">
                  None of the 12 tracked superinvestors reported a position or trade in &quot;{crossResults.query}&quot; in their latest 13F-HR.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto border border-terminal-border rounded bg-terminal-bg">
                  <table className="w-full text-[10.5px] tabular-numbers border-collapse">
                    <thead>
                      <tr className="bg-terminal-panel border-b border-terminal-border text-terminal-muted">
                        <th className="py-1 px-2 text-left">MANAGER</th>
                        <th className="py-1 px-2 text-left">TICKER</th>
                        <th className="py-1 px-2 text-left">ISSUER</th>
                        <th className="py-1 px-2 text-right">SHARES</th>
                        <th className="py-1 px-2 text-right">EST. PRICE RANGE</th>
                        <th className="py-1 px-2 text-right">ACTIVITY</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-terminal-border/30">
                      {crossResults.matches.map((m, idx) => (
                        <tr
                          key={`${m.cik}-${idx}`}
                          onClick={() => {
                            setSelectedCik(m.cik);
                            setSearchTerm(m.ticker || crossResults.query);
                          }}
                          className="hover:bg-terminal-card cursor-pointer"
                        >
                          <td className="py-1 px-2 font-bold text-terminal-green">{m.manager}</td>
                          <td className="py-1 px-2 text-terminal-cyan font-bold">{m.ticker || '—'}</td>
                          <td className="py-1 px-2 text-terminal-text truncate max-w-[180px]">{m.issuer}</td>
                          <td className="py-1 px-2 text-right text-terminal-muted">{m.shares.toLocaleString()}</td>
                          <td className="py-1 px-2 text-right text-amber-300/90 whitespace-nowrap">
                            {m.est_price_min != null && m.est_price_max != null
                              ? `$${m.est_price_min.toFixed(2)} – $${m.est_price_max.toFixed(2)}`
                              : 'Unavailable'}
                          </td>
                          <td className="py-1 px-2 text-right font-bold">{m.activity}{m.share_change_pct != null && m.activity !== 'UNCHANGED' ? ` (${m.share_change_pct > 0 ? '+' : ''}${m.share_change_pct}%)` : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
        {activeProfile?.note && (
          <div className="shrink-0 px-3 py-1.5 rounded bg-amber-950/30 border border-amber-700/40 text-amber-300 text-[11px]">
            <strong>Note:</strong> {activeProfile.note}
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-terminal-muted space-y-2">
            <div className="animate-spin w-6 h-6 border-2 border-terminal-green border-t-transparent rounded-full" />
            <span>FETCHING LIVE SEC FORM 13F-HR HOLDINGS...</span>
          </div>
        ) : error ? (
          <div className="p-4 rounded bg-red-950/30 border border-red-700/50 text-terminal-red">
            {error}
          </div>
        ) : portfolio ? (
          <>
            {/* Summary Banner */}
            <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2 bg-terminal-card p-3 rounded border border-terminal-border">
              <div>
                <div className="text-[10px] text-terminal-muted">MANAGER // FUND</div>
                <div className="font-bold text-terminal-green truncate">{portfolio.manager}</div>
                <div className="text-[10px] text-terminal-text truncate">{portfolio.fund_name}</div>
              </div>
              <div>
                <div className="text-[10px] text-terminal-muted">TOTAL 13F EQUITY VALUE</div>
                <div className="text-sm font-bold text-terminal-text tabular-numbers">
                  {formatMoney(portfolio.total_value_usd)}
                </div>
                <div className="text-[10px] text-terminal-muted">{portfolio.holdings_count} positions</div>
              </div>
              <div>
                <div className="text-[10px] text-terminal-muted">REPORT PERIOD // FILED</div>
                <div className="font-bold text-terminal-cyan">{portfolio.report_period || 'Latest'}</div>
                <div className="text-[10px] text-terminal-muted">Filed {portfolio.filing_date}</div>
              </div>
              <div className="flex flex-col justify-between items-start sm:items-end">
                {portfolio.sec_url && (
                  <a
                    href={portfolio.sec_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[10px] text-terminal-cyan hover:underline"
                  >
                    <span>OFFICIAL SEC 13F-HR</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <input
                  type="text"
                  placeholder="Filter issuer or ticker..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="mt-1 bg-terminal-bg border border-terminal-border rounded px-2 py-0.5 text-[11px] text-terminal-text w-full sm:w-44 focus:outline-none focus:border-terminal-green"
                />
              </div>
            </div>

            {/* Holdings Table */}
            {portfolio.price_estimation_methodology && (
              <div className="shrink-0 px-3 py-1.5 rounded bg-terminal-panel border border-terminal-border/80 text-[10.5px] text-terminal-muted">
                <span className="text-amber-300 font-bold">ESTIMATED PRICE METHODOLOGY: </span>
                {portfolio.price_estimation_methodology}
              </div>
            )}
            <div className="flex-1 min-h-0 border border-terminal-border rounded bg-terminal-card flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-auto">
                <table className="w-full text-[11px] tabular-numbers border-collapse">
                  <thead className="sticky top-0 z-20 bg-terminal-bg">
                    <tr className="bg-terminal-bg border-b border-terminal-border text-terminal-muted">
                      <th className="py-1.5 px-2.5 text-left">#</th>
                      <th className="py-1.5 px-2.5 text-left">TICKER</th>
                      <th className="py-1.5 px-2.5 text-left">ISSUER</th>
                      <th className="py-1.5 px-2.5 text-right">WEIGHT %</th>
                      <th className="py-1.5 px-2.5 text-right">MARKET VALUE</th>
                      <th className="py-1.5 px-2.5 text-right">SHARES</th>
                      <th className="py-1.5 px-2.5 text-right" title="Estimated Min–Max share price during reporting quarter (yfinance Low–High, not confirmed trade price)">
                        EST. PRICE RANGE (MIN–MAX)
                      </th>
                      <th className="py-1.5 px-2.5 text-right">QoQ ACTIVITY</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-terminal-border/30">
                    {filteredHoldings.map((h, idx) => (
                      <tr
                        key={`${h.cusip}-${idx}`}
                        onClick={() => h.ticker && onSelectTicker(h.ticker)}
                        className={`hover:bg-terminal-bg/70 transition-colors ${
                          h.ticker ? 'cursor-pointer' : ''
                        }`}
                      >
                        <td className="py-1 px-2.5 text-terminal-muted">{idx + 1}</td>
                        <td className="py-1 px-2.5 font-bold text-terminal-green">
                          {h.ticker || '—'}
                        </td>
                        <td className="py-1 px-2.5 text-terminal-text max-w-[260px] truncate">{h.issuer}</td>
                        <td className="py-1 px-2.5 text-right font-bold text-terminal-cyan">{h.weight_pct.toFixed(2)}%</td>
                        <td className="py-1 px-2.5 text-right text-terminal-text">{formatMoney(h.value_usd)}</td>
                        <td className="py-1 px-2.5 text-right text-terminal-muted">{h.shares.toLocaleString()}</td>
                        <td
                          className="py-1 px-2.5 text-right whitespace-nowrap"
                          title={h.price_range_note || 'Unavailable'}
                        >
                          {h.est_price_min != null && h.est_price_max != null ? (
                            <span className="text-amber-300/90">
                              ${h.est_price_min.toFixed(2)} – ${h.est_price_max.toFixed(2)}{' '}
                              <span className="text-[9px] text-terminal-muted">(Est.)</span>
                            </span>
                          ) : (
                            <span className="text-terminal-muted text-[10px]">Unavailable</span>
                          )}
                        </td>
                        <td className="py-1 px-2.5 text-right">
                          {h.activity === 'NEW' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-600/50 text-[10px] font-bold">
                              <Sparkles className="w-2.5 h-2.5" /> NEW
                            </span>
                          )}
                          {h.activity === 'ADDED' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 text-[10px] font-bold">
                              <ArrowUpRight className="w-2.5 h-2.5" /> +{h.share_change_pct}%
                            </span>
                          )}
                          {h.activity === 'REDUCED' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-400 text-[10px] font-bold">
                              <ArrowDownRight className="w-2.5 h-2.5" /> {h.share_change_pct}%
                            </span>
                          )}
                          {(h.activity === 'UNCHANGED' || h.activity === 'HELD') && (
                            <span className="text-terminal-muted text-[10px]">{h.activity}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};
