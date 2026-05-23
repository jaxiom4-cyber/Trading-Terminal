"use client";

import React, { useEffect, useRef, useState } from "react";
import type { SymbolId } from "@trading/types";
import { useTheme } from "./ThemeProvider";
import { FundamentalsPanel } from "./FundamentalsPanel";

// ─── Types ────────────────────────────────────────────────────────────────────

type Timeframe = "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "ALL";
type ChartMode = "line" | "candles";
type ActiveTool = "crosshair" | "trendline" | "hline";

interface OHLCVBar {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CrosshairInfo {
  time?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
}

interface TrendPoint {
  time: number;
  price: number;
}

interface CtxMenu {
  visible: boolean;
  x: number;
  y: number;
  price: number;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const TIMEFRAMES: Timeframe[] = ["1D", "1W", "1M", "3M", "6M", "1Y", "ALL"];

const TF_CONFIG: Record<Timeframe, { resolution: string; daysBack: number }> = {
  "1D":  { resolution: "5",  daysBack: 1    },
  "1W":  { resolution: "30", daysBack: 7    },
  "1M":  { resolution: "60", daysBack: 30   },
  "3M":  { resolution: "D",  daysBack: 90   },
  "6M":  { resolution: "D",  daysBack: 180  },
  "1Y":  { resolution: "D",  daysBack: 365  },
  "ALL": { resolution: "W",  daysBack: 1825 },
};

function resolutionToSeconds(r: string): number {
  if (r === "D") return 86_400;
  if (r === "W") return 604_800;
  return parseInt(r, 10) * 60;
}

// ─── Finnhub symbol mapping ───────────────────────────────────────────────────

type ApiType = "stock" | "crypto" | "forex";

const FINNHUB_MAP: Record<string, { apiType: ApiType; finnhubSymbol: string }> = {
  AAPL:      { apiType: "stock",  finnhubSymbol: "AAPL" },
  MSFT:      { apiType: "stock",  finnhubSymbol: "MSFT" },
  GOOGL:     { apiType: "stock",  finnhubSymbol: "GOOGL" },
  AMZN:      { apiType: "stock",  finnhubSymbol: "AMZN" },
  TSLA:      { apiType: "stock",  finnhubSymbol: "TSLA" },
  NVDA:      { apiType: "stock",  finnhubSymbol: "NVDA" },
  META:      { apiType: "stock",  finnhubSymbol: "META" },
  NFLX:      { apiType: "stock",  finnhubSymbol: "NFLX" },
  JPM:       { apiType: "stock",  finnhubSymbol: "JPM" },
  GS:        { apiType: "stock",  finnhubSymbol: "GS" },
  BAC:       { apiType: "stock",  finnhubSymbol: "BAC" },
  AMD:       { apiType: "stock",  finnhubSymbol: "AMD" },
  SPY:       { apiType: "stock",  finnhubSymbol: "SPY" },
  QQQ:       { apiType: "stock",  finnhubSymbol: "QQQ" },
  DIA:       { apiType: "stock",  finnhubSymbol: "DIA" },
  IWM:       { apiType: "stock",  finnhubSymbol: "IWM" },
  "BTC-USD": { apiType: "crypto", finnhubSymbol: "BINANCE:BTCUSDT" },
  "ETH-USD": { apiType: "crypto", finnhubSymbol: "BINANCE:ETHUSDT" },
  "GBP-USD": { apiType: "forex",  finnhubSymbol: "OANDA:GBP_USD" },
  "EUR-USD": { apiType: "forex",  finnhubSymbol: "OANDA:EUR_USD" },
};

// ─── Mock price specs ─────────────────────────────────────────────────────────

const CHART_SPECS: Record<string, { price: number; vol: number }> = {
  AAPL:      { price: 210,    vol: 0.018 },
  MSFT:      { price: 450,    vol: 0.016 },
  GOOGL:     { price: 175,    vol: 0.020 },
  AMZN:      { price: 190,    vol: 0.022 },
  TSLA:      { price: 265,    vol: 0.045 },
  NVDA:      { price: 135,    vol: 0.038 },
  META:      { price: 600,    vol: 0.025 },
  NFLX:      { price: 1100,   vol: 0.030 },
  JPM:       { price: 250,    vol: 0.018 },
  GS:        { price: 580,    vol: 0.020 },
  BAC:       { price: 42,     vol: 0.022 },
  AMD:       { price: 115,    vol: 0.040 },
  SPY:       { price: 530,    vol: 0.010 },
  QQQ:       { price: 465,    vol: 0.012 },
  DIA:       { price: 410,    vol: 0.009 },
  IWM:       { price: 210,    vol: 0.014 },
  FTSE:      { price: 8650,   vol: 0.008 },
  DAX:       { price: 23500,  vol: 0.010 },
  CAC:       { price: 7700,   vol: 0.009 },
  NIKKEI:    { price: 37500,  vol: 0.012 },
  HSI:       { price: 23500,  vol: 0.015 },
  "BTC-USD": { price: 100000, vol: 0.055 },
  "ETH-USD": { price: 2400,   vol: 0.060 },
  "GBP-USD": { price: 1.34,   vol: 0.005 },
  "EUR-USD": { price: 1.12,   vol: 0.004 },
  GOLD:      { price: 3300,   vol: 0.012 },
  OIL:       { price: 63,     vol: 0.025 },
};

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

// ─── Toolbar icons ────────────────────────────────────────────────────────────

function CrosshairIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="2.8" />
      <line x1="8" y1="1" x2="8" y2="4.8" />
      <line x1="8" y1="11.2" x2="8" y2="15" />
      <line x1="1" y1="8" x2="4.8" y2="8" />
      <line x1="11.2" y1="8" x2="15" y2="8" />
    </svg>
  );
}

function TrendlineIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"
      stroke="none" aria-hidden="true">
      <line x1="2.5" y1="13.5" x2="13.5" y2="2.5" stroke="currentColor"
        strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <circle cx="2.5" cy="13.5" r="1.6" />
      <circle cx="13.5" cy="2.5" r="1.6" />
    </svg>
  );
}

function HlineIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <line x1="1" y1="8" x2="15" y2="8" strokeDasharray="3 2" />
      <circle cx="8" cy="8" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ResetZoomIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="1,5 1,1 5,1" />
      <polyline points="15,5 15,1 11,1" />
      <polyline points="1,11 1,15 5,15" />
      <polyline points="15,11 15,15 11,15" />
    </svg>
  );
}

function InfoIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" />
      <line x1="8" y1="7.5" x2="8" y2="11.5" strokeWidth="1.8" />
      <circle cx="8" cy="4.8" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

// ─── Mock data generator ──────────────────────────────────────────────────────

function seededRandFor(sym: string): () => number {
  const now = new Date();
  const doy = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  let s = sym.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 31 + doy;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 0xffffffff;
  };
}

function generateMockBars(symbol: string, timeframe: Timeframe): OHLCVBar[] {
  const spec = CHART_SPECS[symbol];
  if (!spec) return [];

  const config = TF_CONFIG[timeframe];
  const now = Math.floor(Date.now() / 1000);
  const from = now - config.daysBack * 86_400;
  const intervalSec = resolutionToSeconds(config.resolution);
  const rand = seededRandFor(symbol);

  const bars: OHLCVBar[] = [];
  let price = spec.price;
  const barFraction = Math.max(intervalSec / (252 * 6.5 * 3600), 0.0001);
  const barVol = spec.vol * Math.sqrt(barFraction);

  for (let t = from; t < now; t += intervalSec) {
    const dow = new Date(t * 1000).getDay();
    if (dow === 0 || dow === 6) continue;

    const move = (rand() * 2 - 1) * barVol * price;
    const open = price;
    const close = Math.max(0.0001, price + move);
    const high = Math.max(open, close) * (1 + rand() * 0.003);
    const low = Math.min(open, close) * (1 - rand() * 0.003);
    const volume = 1_000_000 * (0.3 + rand() * 1.5);
    bars.push({ time: t, open, high, low, close, volume });
    price = close;
  }
  return bars;
}

// ─── Finnhub REST fetch ───────────────────────────────────────────────────────

interface FinnhubCandle {
  c: number[]; h: number[]; l: number[]; o: number[]; t: number[]; v?: number[]; s: string;
}

async function fetchFinnhubBars(
  symbol: string,
  timeframe: Timeframe,
  apiKey: string,
): Promise<OHLCVBar[] | null> {
  const mapping = FINNHUB_MAP[symbol];
  if (!mapping) return null;

  const config = TF_CONFIG[timeframe];
  const to = Math.floor(Date.now() / 1000);
  const from = to - config.daysBack * 86_400;
  const base = "https://finnhub.io/api/v1";
  const params =
    `symbol=${encodeURIComponent(mapping.finnhubSymbol)}&resolution=${config.resolution}&from=${from}&to=${to}&token=${apiKey}`;

  let url: string;
  switch (mapping.apiType) {
    case "stock":  url = `${base}/stock/candle?${params}`;  break;
    case "crypto": url = `${base}/crypto/candle?${params}`; break;
    case "forex":  url = `${base}/forex/candle?${params}`;  break;
  }

  try {
    const res = await fetch(url!);
    if (!res.ok) return null;
    const data = (await res.json()) as FinnhubCandle;
    if (data.s !== "ok" || !data.c?.length) return null;

    return data.c.map((_, i) => ({
      time:   data.t[i]!,
      open:   data.o[i]!,
      high:   data.h[i]!,
      low:    data.l[i]!,
      close:  data.c[i]!,
      volume: data.v?.[i] ?? 0,
    }));
  } catch {
    return null;
  }
}

function dedupeByTime(bars: OHLCVBar[]): OHLCVBar[] {
  const seen = new Set<number>();
  return bars
    .sort((a, b) => a.time - b.time)
    .filter((b) => {
      if (seen.has(b.time)) return false;
      seen.add(b.time);
      return true;
    });
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function fmtPrice(n: number): string {
  if (n >= 10_000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 100)    return n.toFixed(2);
  if (n >= 1)      return n.toFixed(4);
  return n.toFixed(6);
}

function fmtVol(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(0);
}

const ET_ZONE = "America/New_York";

function fmtTimeAxis(ts: number, timeframe: Timeframe): string {
  const d = new Date(ts * 1000);
  if (timeframe === "1D" || timeframe === "1W") {
    return d.toLocaleTimeString("en-US", {
      timeZone: ET_ZONE, hour: "2-digit", minute: "2-digit", hour12: false,
    });
  }
  return d.toLocaleDateString("en-US", { timeZone: ET_ZONE, month: "short", day: "numeric" });
}

/** Detailed time string for the OHLCV tooltip card */
function fmtTimeTooltip(ts: number, timeframe: Timeframe): string {
  const d = new Date(ts * 1000);
  const opts: Intl.DateTimeFormatOptions = { timeZone: ET_ZONE, month: "short", day: "numeric" };
  if (timeframe === "1D" || timeframe === "1W") {
    return d.toLocaleString("en-US", {
      ...opts, hour: "2-digit", minute: "2-digit", hour12: false,
    }) + " ET";
  }
  if (timeframe === "1M" || timeframe === "3M") {
    return d.toLocaleDateString("en-US", { ...opts, weekday: "short" });
  }
  return d.toLocaleDateString("en-US", { ...opts, year: "numeric" });
}

/** Build a localization timeFormatter for lightweight-charts that reads timeframe from a ref */
function makeTimeFormatter(tfRef: React.MutableRefObject<Timeframe>) {
  return (time: unknown): string => fmtTimeAxis(time as number, tfRef.current);
}

/** Read a CSS custom property from the document root (browser-only). */
function cssVar(name: string): string {
  if (typeof document === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyChart  = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySeries = any;

function applyBars(
  bars:        OHLCVBar[],
  mode:        ChartMode,
  priceSeries: AnySeries,
  volSeries:   AnySeries,
  chart:       AnyChart,
): void {
  const upColor   = cssVar("--color-chart-up");
  const downColor = cssVar("--color-chart-down");
  const volUp     = cssVar("--color-chart-vol-up");
  const volDown   = cssVar("--color-chart-vol-down");

  try {
    if (mode === "candles") {
      priceSeries?.setData(
        bars.map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close })),
      );
    } else {
      const first = bars[0]?.close ?? 0;
      const last  = bars[bars.length - 1]?.close ?? 0;
      const isUp  = last >= first;
      priceSeries?.setData(
        bars.map((b) => ({ time: b.time, value: b.close, color: isUp ? upColor : downColor })),
      );
    }

    volSeries?.setData(
      bars.map((b) => ({
        time:  b.time,
        value: b.volume,
        color: b.close >= b.open ? volUp : volDown,
      })),
    );

    chart?.timeScale()?.fitContent();
  } catch { /* ignore */ }
}

// ─── ProChart component ───────────────────────────────────────────────────────

export interface ProChartProps {
  symbol: SymbolId;
}

export function ProChart({ symbol }: ProChartProps): React.ReactElement {
  const containerRef       = useRef<HTMLDivElement>(null);
  const chartRef           = useRef<AnyChart>(null);
  const priceSeriesRef     = useRef<AnySeries>(null);
  const volSeriesRef       = useRef<AnySeries>(null);
  const trendSeriesRef     = useRef<AnySeries[]>([]);
  const timeframeRef       = useRef<Timeframe>("1M");
  const activeToolRef      = useRef<ActiveTool>("crosshair");
  const trendPoint1Ref     = useRef<TrendPoint | null>(null);
  // Ref holding the latest click handler so it can be subscribed once
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartClickHandlerRef = useRef<(param: any) => void>(() => {});

  const { theme } = useTheme();

  const [timeframe,         setTimeframe]         = useState<Timeframe>("1M");
  const [chartMode,         setChartMode]         = useState<ChartMode>("candles");
  const [loading,           setLoading]           = useState(true);
  const [chartReady,        setChartReady]        = useState(false);
  const [showFundamentals,  setShowFundamentals]  = useState(false);
  const [crosshair,    setCrosshair]    = useState<CrosshairInfo>({});
  const [activeTool,   setActiveTool]   = useState<ActiveTool>("crosshair");
  const [awaitPoint2,  setAwaitPoint2]  = useState(false); // waiting for 2nd trend line click
  const [ctxMenu,      setCtxMenu]      = useState<CtxMenu>({ visible: false, x: 0, y: 0, price: 0 });
  const [toast,        setToast]        = useState<string | null>(null);

  // Keep refs in sync with state (read by closed-over handlers)
  timeframeRef.current   = timeframe;
  activeToolRef.current  = activeTool;

  // ── Update click handler ref on every render so it always uses fresh state ──
  chartClickHandlerRef.current = (param: AnyChart) => {
    if (!param.point || !param.time || !priceSeriesRef.current) return;
    const price: number | null = priceSeriesRef.current.coordinateToPrice(param.point.y);
    if (price === null || price === undefined) return;
    const time = param.time as number;

    if (activeToolRef.current === "hline") {
      addHorizontalLine(price);
    } else if (activeToolRef.current === "trendline") {
      if (!trendPoint1Ref.current) {
        trendPoint1Ref.current = { time, price };
        setAwaitPoint2(true);
      } else {
        void addTrendLine(trendPoint1Ref.current, { time, price });
        trendPoint1Ref.current = null;
        setAwaitPoint2(false);
      }
    }
  };

  // ── Drawing helpers — use refs so they're always current ─────────────────
  function addHorizontalLine(price: number): void {
    const ps = priceSeriesRef.current;
    if (!ps) return;
    try {
      ps.createPriceLine({
        price,
        color:            cssVar("--color-accent"),
        lineWidth:        1,
        lineStyle:        2, // dashed
        axisLabelVisible: true,
        title:            fmtPrice(price),
      });
    } catch { /* ignore */ }
  }

  async function addTrendLine(p1: TrendPoint, p2: TrendPoint): Promise<void> {
    const chart = chartRef.current;
    if (!chart) return;
    const lc = await import("lightweight-charts");
    const [a, b] = p1.time <= p2.time ? [p1, p2] : [p2, p1];
    try {
      const series: AnySeries = chart.addSeries(lc.LineSeries, {
        color:                  cssVar("--color-accent"),
        lineWidth:              1,
        lineStyle:              0,
        priceLineVisible:       false,
        lastValueVisible:       false,
        crosshairMarkerVisible: false,
      });
      series.setData([
        { time: a.time, value: a.price },
        { time: b.time, value: b.price },
      ]);
      trendSeriesRef.current.push(series);
    } catch { /* ignore */ }
  }

  function clearDrawings(): void {
    const chart = chartRef.current;
    if (chart) {
      for (const s of trendSeriesRef.current) {
        try { chart.removeSeries(s); } catch { /* ignore */ }
      }
    }
    trendSeriesRef.current = [];
    trendPoint1Ref.current = null;
    setAwaitPoint2(false);
    // Horizontal price lines are attached to priceSeriesRef — cleared when it's removed
  }

  function handleResetZoom(): void {
    chartRef.current?.timeScale()?.fitContent();
  }

  function selectTool(tool: ActiveTool): void {
    trendPoint1Ref.current = null;
    setAwaitPoint2(false);
    setActiveTool(tool);
  }

  // ── Create chart once ────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    let cancelled = false;
    let observer: ResizeObserver | undefined;

    void import("lightweight-charts").then((lc) => {
      if (cancelled || !el.isConnected) return;

      const chart: AnyChart = lc.createChart(el, {
        width:  el.clientWidth,
        height: 330,
        layout: {
          background: { type: lc.ColorType.Solid, color: "transparent" },
          textColor:  cssVar("--color-chart-text"),
          fontSize:   10,
          fontFamily: "'JetBrains Mono', 'Fira Mono', 'Consolas', monospace",
        },
        grid: {
          vertLines: { color: cssVar("--color-chart-grid") },
          horzLines: { color: cssVar("--color-chart-grid") },
        },
        crosshair:       { mode: lc.CrosshairMode.Normal },
        rightPriceScale: { borderColor: cssVar("--color-chart-scale") },
        timeScale:       { borderColor: cssVar("--color-chart-scale"), timeVisible: true, secondsVisible: false },
        handleScroll:    { mouseWheel: true, pressedMouseMove: true },
        handleScale:     { mouseWheel: true, pinch: true },
        localization:    { timeFormatter: makeTimeFormatter(timeframeRef) },
      });

      chartRef.current = chart;

      // Crosshair OHLCV tooltip
      chart.subscribeCrosshairMove((param: AnyChart) => {
        if (!param.point || !param.time) { setCrosshair({}); return; }
        const ps = priceSeriesRef.current;
        if (!ps) { setCrosshair({}); return; }
        const d = param.seriesData.get(ps);
        if (!d) { setCrosshair({}); return; }
        const info: CrosshairInfo = {
          time:  param.time as number,
          open:  d.open  ?? d.value,
          high:  d.high  ?? d.value,
          low:   d.low   ?? d.value,
          close: d.close ?? d.value,
        };
        const vs = volSeriesRef.current;
        if (vs) {
          const vd = param.seriesData.get(vs);
          if (vd) info.volume = vd.value as number;
        }
        setCrosshair(info);
      });

      // Drawing tool click — delegates to latest handler via ref
      chart.subscribeClick((param: AnyChart) => {
        chartClickHandlerRef.current(param);
      });

      observer = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w) chart.applyOptions({ width: w });
      });
      observer.observe(el);

      setChartReady(true);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      chartRef.current?.remove();
      chartRef.current      = null;
      priceSeriesRef.current = null;
      volSeriesRef.current   = null;
      trendSeriesRef.current = [];
      setChartReady(false);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load data when symbol / timeframe / mode / theme changes ─────────────
  useEffect(() => {
    if (!chartReady || !chartRef.current) return;
    const chart: AnyChart = chartRef.current;
    let cancelled = false;

    setLoading(true);
    setCrosshair({});
    clearDrawings();

    chart.applyOptions({ localization: { timeFormatter: makeTimeFormatter(timeframeRef) } });

    void (async () => {
      const lc = await import("lightweight-charts");
      if (cancelled) return;

      // Update appearance for active theme
      chart.applyOptions({
        layout: { textColor: cssVar("--color-chart-text") },
        grid: {
          vertLines: { color: cssVar("--color-chart-grid") },
          horzLines: { color: cssVar("--color-chart-grid") },
        },
        rightPriceScale: { borderColor: cssVar("--color-chart-scale") },
        timeScale: { borderColor: cssVar("--color-chart-scale"), timeVisible: true, secondsVisible: false },
      });

      // Remove previous series
      if (priceSeriesRef.current) {
        try { chart.removeSeries(priceSeriesRef.current); } catch { /* ignore */ }
        priceSeriesRef.current = null;
      }
      if (volSeriesRef.current) {
        try { chart.removeSeries(volSeriesRef.current); } catch { /* ignore */ }
        volSeriesRef.current = null;
      }

      // Volume histogram — 40% opacity via CSS variable alpha values
      const volSeries: AnySeries = chart.addSeries(lc.HistogramSeries, {
        priceFormat:  { type: "volume" },
        priceScaleId: "volume",
        color:        cssVar("--color-chart-vol-up"),
      });
      try {
        chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      } catch { /* ignore */ }
      volSeriesRef.current = volSeries;

      // Price series
      const up   = cssVar("--color-chart-up");
      const down = cssVar("--color-chart-down");
      let priceSeries: AnySeries;
      if (chartMode === "candles") {
        priceSeries = chart.addSeries(lc.CandlestickSeries, {
          upColor:         up,
          downColor:       down,
          borderUpColor:   up,
          borderDownColor: down,
          wickUpColor:     up,
          wickDownColor:   down,
        });
      } else {
        priceSeries = chart.addSeries(lc.LineSeries, {
          color:     cssVar("--color-accent"),
          lineWidth: 1.5,
        });
      }
      priceSeriesRef.current = priceSeries;

      try {
        chart.priceScale("right").applyOptions({ scaleMargins: { top: 0.06, bottom: 0.22 } });
      } catch { /* ignore */ }

      // Apply mock bars immediately
      const mockBars = dedupeByTime(generateMockBars(symbol as string, timeframe));
      if (!cancelled && mockBars.length > 0) {
        applyBars(mockBars, chartMode, priceSeries, volSeries, chart);
      }

      // Replace with Finnhub data if available
      if (FINNHUB_KEY) {
        const realBars = await fetchFinnhubBars(symbol as string, timeframe, FINNHUB_KEY);
        if (!cancelled && realBars && realBars.length >= 5) {
          applyBars(dedupeByTime(realBars), chartMode, priceSeries, volSeries, chart);
        }
      }

      if (!cancelled) setLoading(false);
    })();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, timeframe, chartMode, chartReady, theme]);

  // ── Context menu ──────────────────────────────────────────────────────────
  function handleContextMenu(e: React.MouseEvent<HTMLDivElement>): void {
    e.preventDefault();
    if (!containerRef.current || !priceSeriesRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const yInChart = e.clientY - rect.top;
    const price: number | null = priceSeriesRef.current.coordinateToPrice(yInChart);
    if (price === null || price === undefined) return;
    setCtxMenu({ visible: true, x: e.clientX, y: e.clientY, price });
  }

  function closeCtxMenu(): void {
    setCtxMenu((m) => ({ ...m, visible: false }));
  }

  function showToast(msg: string): void {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }

  function handleCtxAddHline(): void {
    addHorizontalLine(ctxMenu.price);
    closeCtxMenu();
  }

  function handleCtxCopyPrice(): void {
    void navigator.clipboard.writeText(fmtPrice(ctxMenu.price));
    closeCtxMenu();
    showToast(`Copied ${fmtPrice(ctxMenu.price)}`);
  }

  function handleCtxAddAlert(): void {
    closeCtxMenu();
    showToast(`Alert set at ${fmtPrice(ctxMenu.price)}`);
  }

  // ── Close context menu on Escape ─────────────────────────────────────────
  useEffect(() => {
    if (!ctxMenu.visible) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") closeCtxMenu(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctxMenu.visible]);

  // ─── Derived UI values ────────────────────────────────────────────────────
  const toolBtn = (tool: ActiveTool) => [
    "flex items-center justify-center w-6 h-6 rounded transition-colors duration-100",
    activeTool === tool
      ? "bg-[var(--color-accent)] text-white"
      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)]",
  ].join(" ");

  const modeBtn = (m: ChartMode) => [
    "px-2.5 py-0.5 text-2xs font-mono rounded transition-colors duration-100",
    m === chartMode
      ? "bg-[var(--color-accent)] text-white"
      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)]",
  ].join(" ");

  const tooltipCloseColor =
    (crosshair.close !== undefined && crosshair.open !== undefined)
      ? crosshair.close >= crosshair.open
        ? "text-[var(--color-positive)]"
        : "text-[var(--color-negative)]"
      : "text-[var(--color-text-primary)]";

  const cursorStyle: React.CSSProperties =
    activeTool !== "crosshair" ? { cursor: "crosshair" } : {};

  return (
    <div
      className="flex flex-col border-b border-[var(--color-border)]"
      onClick={ctxMenu.visible ? closeCtxMenu : undefined}
    >

      {/* ── Toolbar ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] gap-2">

        {/* Timeframes */}
        <div className="flex gap-0.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={[
                "px-1.5 py-0.5 text-2xs font-mono rounded transition-colors duration-100",
                tf === timeframe
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)]",
              ].join(" ")}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Right side: drawing tools + separator + chart type */}
        <div className="flex items-center gap-1 flex-shrink-0">

          {/* Drawing tools */}
          <button className={toolBtn("crosshair")} onClick={() => selectTool("crosshair")} title="Crosshair (default)">
            <CrosshairIcon />
          </button>
          <button className={toolBtn("trendline")} onClick={() => selectTool("trendline")} title="Trend line — click two points">
            <TrendlineIcon />
          </button>
          <button className={toolBtn("hline")} onClick={() => selectTool("hline")} title="Horizontal line — click a price level">
            <HlineIcon />
          </button>

          {/* Divider */}
          <span className="w-px h-4 bg-[var(--color-border)] mx-0.5" />

          {/* Reset zoom */}
          <button
            className="flex items-center justify-center w-6 h-6 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)] transition-colors duration-100"
            onClick={handleResetZoom}
            title="Reset zoom"
          >
            <ResetZoomIcon />
          </button>

          {/* Divider */}
          <span className="w-px h-4 bg-[var(--color-border)] mx-0.5" />

          {/* Candles / Line toggle */}
          <button className={modeBtn("candles")} onClick={() => setChartMode("candles")}>Candles</button>
          <button className={modeBtn("line")}    onClick={() => setChartMode("line")}>Line</button>

          {/* Divider */}
          <span className="w-px h-4 bg-[var(--color-border)] mx-0.5" />

          {/* Company info */}
          <button
            onClick={() => setShowFundamentals((v) => !v)}
            title="Company overview & fundamentals"
            className={[
              "flex items-center gap-1.5 px-2 py-0.5 rounded text-2xs font-mono transition-colors duration-100",
              showFundamentals
                ? "bg-[var(--color-accent)] text-white"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)]",
            ].join(" ")}
          >
            <InfoIcon />
            <span>Info</span>
          </button>
        </div>
      </div>

      {/* ── Chart area ───────────────────────────────────────────────── */}
      <div
        className="relative bg-[var(--color-bg)] select-none"
        onContextMenu={handleContextMenu}
        style={cursorStyle}
      >
        {/* Chart canvas */}
        <div ref={containerRef} />

        {/* Watermark — sits behind chart data via pointer-events:none */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span
            className="font-mono font-bold text-[var(--color-text-primary)] tracking-widest uppercase"
            style={{ fontSize: "clamp(20px, 6vw, 56px)", opacity: 0.06, userSelect: "none" }}
            aria-hidden="true"
          >
            {symbol}
          </span>
        </div>

        {/* OHLCV tooltip — floating card, top-left of chart */}
        {crosshair.close !== undefined && (
          <div className={[
            "absolute top-2 left-2 z-10 pointer-events-none",
            "bg-[var(--color-surface)] border border-[var(--color-border)]",
            "rounded px-2.5 py-2 text-2xs font-mono",
            "shadow-sm",
          ].join(" ")}>
            {crosshair.time !== undefined && (
              <div className="text-[var(--color-text-muted)] mb-1.5 text-[10px]">
                {fmtTimeTooltip(crosshair.time, timeframe)}
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              <div className="flex gap-2">
                <span className="text-[var(--color-text-muted)] w-3">O</span>
                <span className="text-[var(--color-text-primary)] tabular-nums">{fmtPrice(crosshair.open ?? 0)}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-[var(--color-text-muted)] w-3">H</span>
                <span className="text-[var(--color-text-primary)] tabular-nums">{fmtPrice(crosshair.high ?? 0)}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-[var(--color-text-muted)] w-3">L</span>
                <span className="text-[var(--color-text-primary)] tabular-nums">{fmtPrice(crosshair.low ?? 0)}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-[var(--color-text-muted)] w-3">C</span>
                <span className={`${tooltipCloseColor} tabular-nums font-medium`}>{fmtPrice(crosshair.close)}</span>
              </div>
              {crosshair.volume !== undefined && (
                <div className="flex gap-2 mt-0.5 pt-0.5 border-t border-[var(--color-border)]">
                  <span className="text-[var(--color-text-muted)] w-3">V</span>
                  <span className="text-[var(--color-text-muted)] tabular-nums">{fmtVol(crosshair.volume)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Trend line hint — shown after first point is placed */}
        {awaitPoint2 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none
            bg-[var(--color-surface)] border border-[var(--color-accent)] rounded px-3 py-1.5
            text-2xs font-mono text-[var(--color-accent)]">
            Click a second point to complete the trend line · Esc to cancel
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-[var(--color-text-muted)] tracking-widest uppercase">
              Loading…
            </span>
          </div>
        )}
      </div>

      {/* ── Context menu ─────────────────────────────────────────────── */}
      {ctxMenu.visible && (
        <div
          className={[
            "fixed z-50",
            "bg-[var(--color-surface)] border border-[var(--color-border)]",
            "rounded shadow-lg overflow-hidden",
            "py-1 min-w-[200px]",
          ].join(" ")}
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Price label at top */}
          <div className="px-3 py-1.5 text-2xs font-mono text-[var(--color-text-muted)] border-b border-[var(--color-border)] mb-1">
            {fmtPrice(ctxMenu.price)}
          </div>

          <button
            className="w-full text-left px-3 py-1.5 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] font-mono transition-colors duration-75"
            onClick={handleCtxAddAlert}
          >
            Add alert at this price
          </button>
          <button
            className="w-full text-left px-3 py-1.5 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] font-mono transition-colors duration-75"
            onClick={handleCtxAddHline}
          >
            Add horizontal line
          </button>
          <button
            className="w-full text-left px-3 py-1.5 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] font-mono transition-colors duration-75"
            onClick={handleCtxCopyPrice}
          >
            Copy price to clipboard
          </button>
        </div>
      )}

      {/* ── Toast notification ───────────────────────────────────────── */}
      {toast !== null && (
        <div className={[
          "fixed bottom-6 left-1/2 -translate-x-1/2 z-50",
          "bg-[var(--color-surface-3)] border border-[var(--color-border)]",
          "rounded px-4 py-2 text-xs font-mono text-[var(--color-text-secondary)]",
          "pointer-events-none shadow-md",
        ].join(" ")}>
          {toast}
        </div>
      )}

      {/* ── Fundamentals panel ───────────────────────────────────────── */}
      <FundamentalsPanel
        symbol={symbol}
        isOpen={showFundamentals}
        onClose={() => setShowFundamentals(false)}
      />

    </div>
  );
}
