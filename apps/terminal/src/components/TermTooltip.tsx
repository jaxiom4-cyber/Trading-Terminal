"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

// ─── Glossary ─────────────────────────────────────────────────────────────────

interface GlossaryEntry {
  title: string;
  body:  string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {

  // ── Quote / chart area ────────────────────────────────────────────────────

  OPEN: {
    title: "Open",
    body: "The first price this stock traded at when the market opened at 9:30 am ET. Comparing today's open to yesterday's close reveals overnight sentiment — a gap up means buyers rushed in before the bell; a gap down means sellers took control from the start.",
  },
  HIGH: {
    title: "Today's High",
    body: "The highest price the stock reached at any point today. Traders watch prior highs as resistance levels — ceilings the price struggled to push through. Breaking above a significant high on heavy volume is often seen as a bullish signal.",
  },
  LOW: {
    title: "Today's Low",
    body: "The lowest price the stock fell to today. Traders use lows as support levels — floors the market bounced off. A break below the day's low with heavy volume is often treated as a bearish warning.",
  },
  VWAP: {
    title: "VWAP — Volume Weighted Average Price",
    body: "The average price of every trade today, weighted by the size of each trade. Big institutions use VWAP as a quality benchmark — a fill below VWAP means you got a better-than-average price; above VWAP means you paid more than most participants did today.",
  },
  VOLUME: {
    title: "Volume",
    body: "The total number of shares bought and sold today. High volume confirms a price move has real conviction — many participants are active. Low-volume moves are easier to reverse and are treated with caution by experienced traders.",
  },
  LAST: {
    title: "Last Price",
    body: "The price at which the most recent trade actually happened. This is what people mean when they say 'the stock is at X.' It updates in real time as each new trade is executed on the exchange.",
  },
  BID: {
    title: "Bid",
    body: "The highest price any buyer in the market is willing to pay right now. If you sell shares immediately at market, you receive this price. The bid is always lower than the ask — the gap between them is called the spread.",
  },
  ASK: {
    title: "Ask",
    body: "The lowest price any seller in the market is willing to accept right now. If you buy shares immediately at market, you pay this price. The ask is always higher than the bid — the gap between them is the spread.",
  },
  SPREAD: {
    title: "Spread",
    body: "The gap between the bid and ask price. A tight spread means the stock is liquid and cheap to trade — you barely lose anything crossing from buyer to seller. A wide spread is a hidden cost that eats into profits, common in thinly traded or volatile instruments.",
  },
  DAY_RANGE: {
    title: "Day Range",
    body: "The full swing from today's lowest point to its highest point. A narrow range signals a quiet, indecisive session. A wide range means a volatile day with strong directional moves — useful context when sizing a trade or setting a stop-loss level.",
  },

  // ── Order book ────────────────────────────────────────────────────────────

  SIZE: {
    title: "Size",
    body: "The number of shares queued at this exact price level waiting to be bought or sold. A very large number — sometimes called a 'wall' — can act as a barrier: the price may struggle to move through it until all those shares are absorbed by the other side.",
  },
  DEPTH: {
    title: "Depth",
    body: "The cumulative total of all shares queued from the best available price down to this level. Think of it as the total buying or selling pressure stacked up. A thick, deep book on the bid side suggests heavy demand that could support the price.",
  },

  // ── Fundamentals — company overview & metrics ─────────────────────────────

  MARKET_CAP: {
    title: "Market Cap",
    body: "The total market value of all the company's shares — share price × shares outstanding. It is the most common measure of a company's size. Under $2 billion is typically small-cap, $2–10 billion is mid-cap, and above $10 billion is large-cap or mega-cap.",
  },
  PE_RATIO: {
    title: "P/E Ratio — Price to Earnings",
    body: "How much investors pay for each dollar of annual profit. A P/E of 25 means you are paying $25 for every $1 the company earns per share. A high P/E suggests the market expects strong growth. A low P/E can mean the stock is undervalued — or that the business is in trouble.",
  },
  EPS: {
    title: "EPS — Earnings Per Share",
    body: "The company's net profit divided by the number of shares outstanding. If a company earns $1 billion with 500 million shares, EPS is $2.00. It is the most widely used measure of profitability and the basis for comparing performance year over year.",
  },
  BETA: {
    title: "Beta",
    body: "How much this stock swings compared to the overall market. A beta of 1.0 means it moves in lockstep. A beta of 1.5 means it moves 50% more dramatically — bigger gains when the market rises, bigger losses when it falls. Below 1.0 is calmer. Negative beta means it tends to move opposite to the market.",
  },
  DIVIDEND_YIELD: {
    title: "Dividend Yield",
    body: "The annual dividend payment as a percentage of the current share price. A 3% yield means you receive $3 per year for every $100 invested, just for holding the stock. Income-focused investors — particularly retirees — prioritise stocks with high, stable, and growing yields.",
  },
  ENTERPRISE_VALUE: {
    title: "Enterprise Value",
    body: "The theoretical total cost to buy the entire company outright: market cap plus all debt, minus cash on hand. It is more complete than market cap alone because an acquirer would also take on the debt. Think of it as the true price tag of the whole business.",
  },
  FREE_FLOAT: {
    title: "Free Float",
    body: "The percentage of shares freely available for public investors to buy and sell. Shares locked up by founders, governments, or insiders are excluded. A low free float means fewer shares circulate, which can make the stock more volatile — even modest trading can move the price sharply.",
  },
  NET_MARGIN: {
    title: "Net Margin",
    body: "The percentage of revenue left as actual profit after every cost, tax, and interest payment. A 20% net margin means for every $100 in sales, $20 remains as profit. Higher margins signal a more efficient and competitive business.",
  },
  GROSS_MARGIN: {
    title: "Gross Margin",
    body: "Revenue minus the direct cost of making the product, expressed as a percentage. It measures production efficiency before overhead. Software companies often have 70–90% gross margins because once software is written, distributing another copy costs almost nothing.",
  },
  DEBT_EQUITY: {
    title: "Debt / Equity Ratio",
    body: "The ratio of the company's total debt to its shareholder equity. A ratio above 1 means the company relies more on borrowed money than its own funds. High debt amplifies returns in good times but adds real risk in downturns — loan repayments must continue even when revenues fall.",
  },
  REVENUE_GROWTH: {
    title: "Revenue Growth YoY",
    body: "How much revenue grew compared to the same period last year. Comparing year-over-year removes seasonal distortions — Q4 is always big for retailers, for example. Consistent double-digit growth is what growth investors look for; sustained declines are a red flag.",
  },
  AVG_VOL: {
    title: "Average Volume (30-Day)",
    body: "The average number of shares traded each day over the past 30 days. Comparing today's volume to this baseline is a key signal — volume three times the average often points to significant institutional activity or major news driving the move.",
  },
  REVENUE_TTM: {
    title: "Revenue TTM",
    body: "Total revenue for the trailing twelve months — the last four reported quarters combined. TTM gives the most up-to-date picture of annual revenue without waiting for a fiscal year to close. It is the standard baseline for valuation ratios like Price/Sales.",
  },
  CASH: {
    title: "Cash & Equivalents",
    body: "Cash on hand plus short-term safe investments like Treasury bills. A large cash pile gives flexibility: fund growth, acquire rivals, survive a downturn, or return money to shareholders through buybacks and dividends. It is also subtracted when calculating enterprise value.",
  },
  SHARES_OUT: {
    title: "Shares Outstanding",
    body: "The total number of shares that exist across all investors — founders, institutions, and retail holders alike. Multiplying this by the share price gives the market cap. When a company issues new shares to raise money, each existing holder's stake gets diluted slightly.",
  },
  WEEK_52: {
    title: "52-Week Range",
    body: "The lowest and highest prices the stock traded at over the past year. Where the current price sits within this range gives instant context. Near the 52-week high may signal strength or overextension. Near the 52-week low may indicate weakness or a potential value opportunity.",
  },

  // ── Earnings ──────────────────────────────────────────────────────────────

  EARNINGS_DATE: {
    title: "Next Earnings Date",
    body: "When the company will next announce its quarterly financial results. Earnings releases are high-volatility events — stocks can move 5–20% in a single session depending on whether results beat or miss expectations. Many traders reduce exposure or hedge positions before this date.",
  },
  EPS_ESTIMATE: {
    title: "EPS Estimate",
    body: "The consensus earnings per share forecast from professional analysts before the company reports. It is built by averaging dozens of individual models. The company's actual reported EPS is then compared to this number to determine whether it beat, met, or missed.",
  },
  EPS_ACTUAL: {
    title: "Actual EPS",
    body: "The earnings per share the company actually reported. All costs, taxes, and interest are deducted from revenue and the result is divided by total shares. This real number is then compared to the estimate — the difference tells you whether the company beat or missed expectations.",
  },
  REVENUE_SURPRISE: {
    title: "Revenue Surprise",
    body: "The percentage difference between actual reported revenue and what analysts had forecasted. A +5% surprise means the company brought in 5% more than expected — a strong sign of business momentum. A negative surprise can weigh on the stock even if the earnings number beat.",
  },
  EPS_BEAT: {
    title: "EPS Beat",
    body: "The company reported earnings per share above the analyst consensus estimate. Beats are generally positive news, but context matters — a small beat with weak forward guidance can still send the stock lower. A large beat on both earnings and revenue is a strong bullish signal.",
  },
  EPS_MISS: {
    title: "EPS Miss",
    body: "The company reported lower earnings per share than analysts predicted. Misses often cause the stock to fall, sometimes sharply, because they suggest the business is growing slower than the market had assumed. The further the miss, the larger the typical selloff tends to be.",
  },
  RESULT_COL: {
    title: "Beat or Miss",
    body: "Whether the company's actual earnings per share was above (Beat) or below (Miss) what analysts had predicted. This single judgement drives a large part of the immediate stock price reaction after an earnings announcement.",
  },
};

// ─── Tooltip card ─────────────────────────────────────────────────────────────

interface CardCoords {
  left:  number;
  top:   number;
  above: boolean;
}

function TooltipCard({ entry, coords }: { entry: GlossaryEntry; coords: CardCoords }) {
  return (
    <div
      role="tooltip"
      className="term-tooltip-card"
      style={{
        position:  "fixed",
        left:      coords.left,
        top:       coords.top,
        transform: coords.above ? "translateY(calc(-100% - 6px))" : "translateY(6px)",
        zIndex:    10000,
        maxWidth:  280,
        width:     "max-content",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <p className="term-tooltip-title">{entry.title}</p>
      <p className="term-tooltip-body">{entry.body}</p>
    </div>
  );
}

// ─── TermTooltip — the "?" icon ───────────────────────────────────────────────

export function TermTooltip({ termKey }: { termKey: string }): React.ReactElement | null {
  const entry                   = GLOSSARY[termKey];
  const [open, setOpen]         = useState(false);
  const [coords, setCoords]     = useState<CardCoords>({ left: 0, top: 0, above: false });
  const btnRef                  = useRef<HTMLButtonElement>(null);

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!btnRef.current) return;
    const rect  = btnRef.current.getBoundingClientRect();
    const above = rect.top > 240;
    const left  = Math.max(8, Math.min(rect.left, window.innerWidth - 296));
    setCoords({ left, top: above ? rect.top : rect.bottom, above });
    setOpen((v) => !v);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("click",   close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click",   close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!entry) return null;

  return (
    <>
      <button
        ref={btnRef}
        onClick={handleClick}
        aria-label={`What is ${entry.title}?`}
        className={`term-tooltip-btn${open ? " term-tooltip-btn--open" : ""}`}
      >
        ?
      </button>
      {open && <TooltipCard entry={entry} coords={coords} />}
    </>
  );
}

// ─── TermLabel — label text + "?" icon in a hover group ──────────────────────

export function TermLabel({
  termKey,
  children,
  className = "",
}: {
  termKey:   string;
  children:  React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span className={`term-label${className ? ` ${className}` : ""}`}>
      {children}
      <TermTooltip termKey={termKey} />
    </span>
  );
}
