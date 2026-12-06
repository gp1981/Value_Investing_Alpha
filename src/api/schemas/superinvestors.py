from pydantic import BaseModel, Field
from typing import List, Optional


class SuperinvestorProfile(BaseModel):
    """Curated value investing superinvestor metadata."""
    cik: str = Field(..., description="10-digit SEC CIK")
    manager: str = Field(..., description="Lead portfolio manager")
    fund_name: str = Field(..., description="Institutional investment manager name")
    style: str = Field(..., description="Investment philosophy")
    note: Optional[str] = Field(default=None, description="Additional notes (e.g. non-US holdings)")


class SuperinvestorHolding(BaseModel):
    """Single 13F-HR equity position."""
    cusip: str = Field(default="", description="CUSIP identifier")
    ticker: Optional[str] = Field(default=None, description="Resolved ticker symbol if available")
    issuer: str = Field(..., description="Company / Issuer name")
    shares: float = Field(default=0.0, description="Share count")
    value_usd: float = Field(default=0.0, description="Market value in USD")
    weight_pct: float = Field(default=0.0, description="Portfolio allocation %")
    activity: str = Field(default="HELD", description="QoQ activity: NEW, ADDED, REDUCED, UNCHANGED, HELD")
    share_change_pct: Optional[float] = Field(default=None, description="QoQ share count % change")
    est_price_min: Optional[float] = Field(default=None, description="Estimated minimum share price during reporting quarter (yfinance Low)")
    est_price_max: Optional[float] = Field(default=None, description="Estimated maximum share price during reporting quarter (yfinance High)")
    price_range_note: Optional[str] = Field(default=None, description="Estimation note or Unavailable")


class SuperinvestorPortfolioResponse(BaseModel):
    """Latest 13F-HR portfolio holdings for a superinvestor."""
    cik: str
    manager: str
    fund_name: str
    style: str
    filing_date: str = ""
    report_period: str = ""
    previous_report_period: Optional[str] = None
    total_value_usd: float = 0.0
    holdings_count: int = 0
    sec_url: str = ""
    holdings: List[SuperinvestorHolding] = Field(default_factory=list)
    price_estimation_methodology: Optional[str] = Field(default=None, description="Methodology disclaimer for estimated 13F trade price ranges")
    source: str = "SEC EDGAR 13F-HR"


class SuperinvestorStockMatch(BaseModel):
    """A superinvestor's 13F position/trade matching a searched stock."""
    cik: str
    manager: str
    fund_name: str
    style: str
    report_period: str = ""
    filing_date: str = ""
    sec_url: str = ""
    ticker: Optional[str] = None
    issuer: str
    shares: float = 0.0
    value_usd: float = 0.0
    weight_pct: float = 0.0
    activity: str = "HELD"
    share_change_pct: Optional[float] = None
    est_price_min: Optional[float] = None
    est_price_max: Optional[float] = None
    price_range_note: Optional[str] = None


class SuperinvestorStockSearchResponse(BaseModel):
    """Cross-superinvestor search results for a stock ticker or company name."""
    query: str
    total_matches: int = 0
    price_estimation_methodology: Optional[str] = None
    matches: List[SuperinvestorStockMatch] = Field(default_factory=list)
