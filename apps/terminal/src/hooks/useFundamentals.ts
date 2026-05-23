"use client";

import { useEffect, useRef, useState } from "react";
import type { SymbolId } from "@trading/types";

// ─── Public types ─────────────────────────────────────────────────────────────

export interface FundProfile {
  name: string;
  exchange: string;
  industry: string;
  sector: string;
  founded: string;   // year string or ISO date
  logo: string;
  weburl: string;
  description: string;
  ceo: string;
  employees: number;
  country: string;
  currency: string;
  marketCap: number;        // millions USD
  shareOutstanding: number; // millions shares
}

export interface FundMetrics {
  pe: number | null;
  eps: number | null;
  dividendYield: number | null;  // %
  week52High: number | null;
  week52Low: number | null;
  beta: number | null;
  avgVol30D: number | null;      // shares
  netMargin: number | null;      // %
  grossMargin: number | null;    // %
  revenueGrowthYoy: number | null; // %
  revenueTTM: number | null;     // millions
  debtEquity: number | null;
  cash: number | null;           // millions
  enterpriseValue: number | null; // millions
}

export interface FundHolder {
  name: string;
  share: number;  // %
  change: number; // percentage-point change
}

export interface FundOwnership {
  freeFloat: number;    // %
  institutional: number; // %
  topHolders: FundHolder[];
}

export interface FundEarning {
  period: string;
  actual: number | null;
  estimate: number | null;
  surprisePct: number | null;
  revenueActual: number | null;   // millions
  revenueEstimate: number | null; // millions
}

export interface FundNewsItem {
  id: number;
  headline: string;
  source: string;
  datetime: number; // Unix seconds
  url: string;
}

export interface FundRevPeriod {
  label: string;
  revenue: number;   // millions
  netIncome: number; // millions
}

export interface FundData {
  profile: FundProfile;
  metrics: FundMetrics;
  ownership: FundOwnership;
  earnings: FundEarning[];
  news: FundNewsItem[];
  nextEarningsDate: string | null; // "YYYY-MM-DD"
  financials: FundRevPeriod[];
}

export interface FundResult {
  data: FundData | null;
  loading: boolean; // true while Finnhub call in-flight
}

// ─── Config ───────────────────────────────────────────────────────────────────

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

const BASE = "https://finnhub.io/api/v1";

// Symbols for which fundamentals make sense (US equities & ETFs)
const STOCK_SYMBOLS = new Set([
  "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "NFLX",
  "JPM", "GS", "BAC", "AMD", "SPY", "QQQ", "DIA", "IWM",
]);

// Module-level cache — persists for the tab session
const CACHE = new Map<string, FundData>();

// ─── Mock data ────────────────────────────────────────────────────────────────

type MockEntry = Omit<FundData, "news"> & { news: FundNewsItem[] };

const MOCKS: Partial<Record<string, MockEntry>> = {
  AAPL: {
    profile: {
      name: "Apple Inc.",
      exchange: "NASDAQ",
      industry: "Consumer Electronics",
      sector: "Technology",
      founded: "1976",
      logo: "https://logo.clearbit.com/apple.com",
      weburl: "apple.com",
      description:
        "Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories worldwide. The company offers iPhone, Mac, iPad, AirPods, Apple Watch, and Apple TV, as well as a suite of services including the App Store, Apple Music, iCloud, and Apple Pay.",
      ceo: "Tim Cook",
      employees: 164_000,
      country: "US",
      currency: "USD",
      marketCap: 3_450_000,
      shareOutstanding: 15_115,
    },
    metrics: {
      pe: 33.4, eps: 6.42, dividendYield: 0.55,
      week52High: 237.49, week52Low: 164.08, beta: 1.24,
      avgVol30D: 65_000_000, netMargin: 26.44, grossMargin: 46.21,
      revenueGrowthYoy: 6.07, revenueTTM: 391_035, debtEquity: 1.87,
      cash: 65_171, enterpriseValue: 3_520_000,
    },
    ownership: {
      freeFloat: 99.8, institutional: 61.2,
      topHolders: [
        { name: "Vanguard Group", share: 9.12, change: 0.12 },
        { name: "BlackRock", share: 7.04, change: -0.08 },
        { name: "Berkshire Hathaway", share: 5.88, change: 0.00 },
        { name: "State Street", share: 3.94, change: 0.05 },
        { name: "Geode Capital", share: 2.31, change: 0.07 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 2.18, estimate: 2.10, surprisePct: 3.81,  revenueActual: 124_300, revenueEstimate: 122_100 },
      { period: "Q3 2024", actual: 1.53, estimate: 1.34, surprisePct: 14.18, revenueActual: 94_930,  revenueEstimate: 94_000  },
      { period: "Q2 2024", actual: 1.65, estimate: 1.55, surprisePct: 6.45,  revenueActual: 90_753,  revenueEstimate: 89_600  },
      { period: "Q1 2024", actual: 2.36, estimate: 2.10, surprisePct: 12.38, revenueActual: 119_575, revenueEstimate: 117_900 },
    ],
    nextEarningsDate: "2025-07-31",
    financials: [
      { label: "Q1 2024", revenue: 119_575, netIncome: 33_916 },
      { label: "Q2 2024", revenue: 90_753,  netIncome: 21_448 },
      { label: "Q3 2024", revenue: 94_930,  netIncome: 21_735 },
      { label: "Q4 2024", revenue: 124_300, netIncome: 36_330 },
    ],
    news: [],
  },

  MSFT: {
    profile: {
      name: "Microsoft Corporation",
      exchange: "NASDAQ",
      industry: "Software—Infrastructure",
      sector: "Technology",
      founded: "1975",
      logo: "https://logo.clearbit.com/microsoft.com",
      weburl: "microsoft.com",
      description:
        "Microsoft Corporation develops, licenses, and supports software, services, devices, and solutions worldwide. Its products include Windows, Office 365, Azure cloud platform, Xbox, LinkedIn, and GitHub. The company serves individuals, businesses, and governments across 190 countries.",
      ceo: "Satya Nadella",
      employees: 228_000,
      country: "US",
      currency: "USD",
      marketCap: 3_150_000,
      shareOutstanding: 7_430,
    },
    metrics: {
      pe: 35.2, eps: 11.45, dividendYield: 0.73,
      week52High: 468.35, week52Low: 385.58, beta: 0.91,
      avgVol30D: 22_000_000, netMargin: 35.61, grossMargin: 69.77,
      revenueGrowthYoy: 16.04, revenueTTM: 245_122, debtEquity: 0.98,
      cash: 80_040, enterpriseValue: 3_170_000,
    },
    ownership: {
      freeFloat: 99.9, institutional: 72.4,
      topHolders: [
        { name: "Vanguard Group", share: 8.91, change: 0.15 },
        { name: "BlackRock", share: 7.23, change: -0.04 },
        { name: "State Street", share: 3.82, change: 0.02 },
        { name: "Geode Capital", share: 2.24, change: 0.09 },
        { name: "Fidelity Mgmt", share: 1.96, change: 0.11 },
      ],
    },
    earnings: [
      { period: "Q2 FY25", actual: 3.23, estimate: 3.10, surprisePct: 4.19,  revenueActual: 69_632, revenueEstimate: 68_900 },
      { period: "Q1 FY25", actual: 3.30, estimate: 3.10, surprisePct: 6.45,  revenueActual: 65_585, revenueEstimate: 64_500 },
      { period: "Q4 FY24", actual: 2.95, estimate: 2.93, surprisePct: 0.68,  revenueActual: 64_727, revenueEstimate: 64_200 },
      { period: "Q3 FY24", actual: 2.94, estimate: 2.82, surprisePct: 4.26,  revenueActual: 61_858, revenueEstimate: 60_800 },
    ],
    nextEarningsDate: "2025-07-30",
    financials: [
      { label: "Q3 FY24", revenue: 61_858,  netIncome: 21_939 },
      { label: "Q4 FY24", revenue: 64_727,  netIncome: 22_036 },
      { label: "Q1 FY25", revenue: 65_585,  netIncome: 24_667 },
      { label: "Q2 FY25", revenue: 69_632,  netIncome: 24_108 },
    ],
    news: [],
  },

  GOOGL: {
    profile: {
      name: "Alphabet Inc.",
      exchange: "NASDAQ",
      industry: "Internet Content & Information",
      sector: "Communication Services",
      founded: "1998",
      logo: "https://logo.clearbit.com/google.com",
      weburl: "abc.xyz",
      description:
        "Alphabet Inc. is a holding company whose subsidiaries include Google LLC, which provides search, cloud computing, software, and hardware products. Other bets include Waymo (autonomous vehicles), Verily (life sciences), and DeepMind (AI research). Google dominates global digital advertising with a ~29% market share.",
      ceo: "Sundar Pichai",
      employees: 182_502,
      country: "US",
      currency: "USD",
      marketCap: 2_200_000,
      shareOutstanding: 12_240,
    },
    metrics: {
      pe: 22.1, eps: 7.84, dividendYield: 0.48,
      week52High: 208.70, week52Low: 147.80, beta: 1.07,
      avgVol30D: 28_000_000, netMargin: 29.00, grossMargin: 57.28,
      revenueGrowthYoy: 13.89, revenueTTM: 348_164, debtEquity: 0.07,
      cash: 111_200, enterpriseValue: 2_140_000,
    },
    ownership: {
      freeFloat: 93.8, institutional: 68.1,
      topHolders: [
        { name: "Vanguard Group", share: 7.42, change: 0.18 },
        { name: "BlackRock", share: 5.98, change: -0.06 },
        { name: "State Street", share: 3.41, change: 0.01 },
        { name: "T. Rowe Price", share: 2.87, change: 0.22 },
        { name: "Fidelity Mgmt", share: 2.64, change: 0.14 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 2.15, estimate: 2.12, surprisePct: 1.42,  revenueActual: 96_469, revenueEstimate: 96_100 },
      { period: "Q3 2024", actual: 1.89, estimate: 1.85, surprisePct: 2.16,  revenueActual: 88_268, revenueEstimate: 86_400 },
      { period: "Q2 2024", actual: 1.89, estimate: 1.84, surprisePct: 2.72,  revenueActual: 84_742, revenueEstimate: 84_200 },
      { period: "Q1 2024", actual: 1.89, estimate: 1.51, surprisePct: 25.17, revenueActual: 80_539, revenueEstimate: 78_700 },
    ],
    nextEarningsDate: "2025-07-29",
    financials: [
      { label: "Q1 2024", revenue: 80_539,  netIncome: 23_662 },
      { label: "Q2 2024", revenue: 84_742,  netIncome: 23_619 },
      { label: "Q3 2024", revenue: 88_268,  netIncome: 26_301 },
      { label: "Q4 2024", revenue: 96_469,  netIncome: 26_536 },
    ],
    news: [],
  },

  NVDA: {
    profile: {
      name: "NVIDIA Corporation",
      exchange: "NASDAQ",
      industry: "Semiconductors",
      sector: "Technology",
      founded: "1993",
      logo: "https://logo.clearbit.com/nvidia.com",
      weburl: "nvidia.com",
      description:
        "NVIDIA Corporation designs and manufactures graphics processing units (GPUs), system-on-chip units, and related software. Its products power AI training and inference workloads, gaming, professional visualisation, and automotive applications. The Hopper and Blackwell GPU architectures dominate the AI accelerator market.",
      ceo: "Jensen Huang",
      employees: 36_000,
      country: "US",
      currency: "USD",
      marketCap: 3_200_000,
      shareOutstanding: 24_400,
    },
    metrics: {
      pe: 48.2, eps: 2.82, dividendYield: 0.03,
      week52High: 153.13, week52Low: 78.10, beta: 1.68,
      avgVol30D: 350_000_000, netMargin: 55.04, grossMargin: 74.56,
      revenueGrowthYoy: 122.4, revenueTTM: 113_269, debtEquity: 0.43,
      cash: 43_210, enterpriseValue: 3_190_000,
    },
    ownership: {
      freeFloat: 97.0, institutional: 66.5,
      topHolders: [
        { name: "Vanguard Group", share: 8.24, change: 0.31 },
        { name: "BlackRock", share: 6.88, change: 0.14 },
        { name: "FMR (Fidelity)", share: 5.11, change: 0.42 },
        { name: "State Street", share: 3.62, change: 0.08 },
        { name: "Geode Capital", share: 2.18, change: 0.19 },
      ],
    },
    earnings: [
      { period: "Q4 FY25", actual: 0.89, estimate: 0.84, surprisePct: 5.95,  revenueActual: 39_331, revenueEstimate: 38_100 },
      { period: "Q3 FY25", actual: 0.81, estimate: 0.74, surprisePct: 9.46,  revenueActual: 35_082, revenueEstimate: 32_800 },
      { period: "Q2 FY25", actual: 0.68, estimate: 0.64, surprisePct: 6.25,  revenueActual: 30_040, revenueEstimate: 28_600 },
      { period: "Q1 FY25", actual: 0.61, estimate: 0.52, surprisePct: 17.31, revenueActual: 26_044, revenueEstimate: 24_600 },
    ],
    nextEarningsDate: "2025-08-27",
    financials: [
      { label: "Q1 FY25", revenue: 26_044, netIncome: 14_881 },
      { label: "Q2 FY25", revenue: 30_040, netIncome: 16_599 },
      { label: "Q3 FY25", revenue: 35_082, netIncome: 19_309 },
      { label: "Q4 FY25", revenue: 39_331, netIncome: 22_091 },
    ],
    news: [],
  },

  META: {
    profile: {
      name: "Meta Platforms Inc.",
      exchange: "NASDAQ",
      industry: "Internet Content & Information",
      sector: "Communication Services",
      founded: "2004",
      logo: "https://logo.clearbit.com/meta.com",
      weburl: "meta.com",
      description:
        "Meta Platforms builds technologies to help people connect, find communities, and grow businesses. Its family of apps includes Facebook, Instagram, WhatsApp, and Messenger, serving over 3.3 billion daily active people. The Reality Labs segment develops mixed reality hardware including Quest headsets and Ray-Ban smart glasses.",
      ceo: "Mark Zuckerberg",
      employees: 74_067,
      country: "US",
      currency: "USD",
      marketCap: 1_350_000,
      shareOutstanding: 2_560,
    },
    metrics: {
      pe: 26.8, eps: 21.62, dividendYield: 0.32,
      week52High: 638.40, week52Low: 414.50, beta: 1.32,
      avgVol30D: 12_000_000, netMargin: 36.96, grossMargin: 81.49,
      revenueGrowthYoy: 21.62, revenueTTM: 157_638, debtEquity: 0.28,
      cash: 58_082, enterpriseValue: 1_300_000,
    },
    ownership: {
      freeFloat: 98.5, institutional: 74.1,
      topHolders: [
        { name: "Vanguard Group", share: 7.94, change: 0.21 },
        { name: "BlackRock", share: 6.41, change: 0.09 },
        { name: "FMR (Fidelity)", share: 4.28, change: 0.34 },
        { name: "State Street", share: 3.08, change: -0.02 },
        { name: "Price (T. Rowe)", share: 2.44, change: 0.18 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 8.02, estimate: 6.76, surprisePct: 18.64, revenueActual: 48_385, revenueEstimate: 46_900 },
      { period: "Q3 2024", actual: 6.03, estimate: 5.25, surprisePct: 14.86, revenueActual: 40_589, revenueEstimate: 40_300 },
      { period: "Q2 2024", actual: 5.16, estimate: 4.73, surprisePct: 9.09,  revenueActual: 39_071, revenueEstimate: 38_300 },
      { period: "Q1 2024", actual: 4.71, estimate: 4.32, surprisePct: 9.03,  revenueActual: 36_455, revenueEstimate: 36_100 },
    ],
    nextEarningsDate: "2025-07-30",
    financials: [
      { label: "Q1 2024", revenue: 36_455, netIncome: 12_369 },
      { label: "Q2 2024", revenue: 39_071, netIncome: 13_465 },
      { label: "Q3 2024", revenue: 40_589, netIncome: 15_688 },
      { label: "Q4 2024", revenue: 48_385, netIncome: 20_838 },
    ],
    news: [],
  },

  TSLA: {
    profile: {
      name: "Tesla Inc.",
      exchange: "NASDAQ",
      industry: "Auto Manufacturers",
      sector: "Consumer Discretionary",
      founded: "2003",
      logo: "https://logo.clearbit.com/tesla.com",
      weburl: "tesla.com",
      description:
        "Tesla Inc. designs, develops, manufactures, leases, and sells electric vehicles, energy generation and storage systems, and related services. Its vehicle lineup includes Model S, Model 3, Model X, Model Y, Cybertruck, and Semi. Tesla also operates the Supercharger network and offers energy storage products including Powerwall and Megapack.",
      ceo: "Elon Musk",
      employees: 125_665,
      country: "US",
      currency: "USD",
      marketCap: 800_000,
      shareOutstanding: 3_195,
    },
    metrics: {
      pe: 75.3, eps: 3.52, dividendYield: null,
      week52High: 488.54, week52Low: 138.80, beta: 2.45,
      avgVol30D: 118_000_000, netMargin: 7.23, grossMargin: 17.86,
      revenueGrowthYoy: 2.04, revenueTTM: 97_690, debtEquity: 0.14,
      cash: 36_261, enterpriseValue: 800_000,
    },
    ownership: {
      freeFloat: 81.5, institutional: 43.8,
      topHolders: [
        { name: "Vanguard Group", share: 6.98, change: 0.14 },
        { name: "BlackRock", share: 5.22, change: 0.08 },
        { name: "State Street", share: 2.88, change: -0.04 },
        { name: "Geode Capital", share: 1.76, change: 0.06 },
        { name: "Capital Research", share: 1.52, change: 0.31 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 0.73, estimate: 0.76, surprisePct: -3.95, revenueActual: 25_707, revenueEstimate: 27_200 },
      { period: "Q3 2024", actual: 0.72, estimate: 0.60, surprisePct: 20.00, revenueActual: 25_182, revenueEstimate: 25_400 },
      { period: "Q2 2024", actual: 0.52, estimate: 0.62, surprisePct: -16.13, revenueActual: 25_182, revenueEstimate: 24_500 },
      { period: "Q1 2024", actual: 0.45, estimate: 0.52, surprisePct: -13.46, revenueActual: 21_301, revenueEstimate: 22_300 },
    ],
    nextEarningsDate: "2025-07-23",
    financials: [
      { label: "Q1 2024", revenue: 21_301, netIncome: 1_129 },
      { label: "Q2 2024", revenue: 25_182, netIncome: 1_478 },
      { label: "Q3 2024", revenue: 25_182, netIncome: 2_167 },
      { label: "Q4 2024", revenue: 25_707, netIncome: 2_338 },
    ],
    news: [],
  },

  AMZN: {
    profile: {
      name: "Amazon.com Inc.",
      exchange: "NASDAQ",
      industry: "Internet Retail",
      sector: "Consumer Discretionary",
      founded: "1994",
      logo: "https://logo.clearbit.com/amazon.com",
      weburl: "amazon.com",
      description:
        "Amazon.com Inc. is a technology and e-commerce conglomerate operating retail, cloud computing (AWS), digital advertising, and logistics businesses. AWS accounts for the majority of operating income. Other major segments include North America retail, advertising services, and Prime memberships.",
      ceo: "Andy Jassy",
      employees: 1_551_000,
      country: "US",
      currency: "USD",
      marketCap: 2_100_000,
      shareOutstanding: 10_630,
    },
    metrics: {
      pe: 43.5, eps: 4.42, dividendYield: null,
      week52High: 229.15, week52Low: 151.61, beta: 1.19,
      avgVol30D: 45_000_000, netMargin: 8.04, grossMargin: 47.59,
      revenueGrowthYoy: 10.99, revenueTTM: 621_264, debtEquity: 0.72,
      cash: 88_123, enterpriseValue: 2_130_000,
    },
    ownership: {
      freeFloat: 94.3, institutional: 62.8,
      topHolders: [
        { name: "Vanguard Group", share: 7.12, change: 0.19 },
        { name: "BlackRock", share: 5.88, change: 0.11 },
        { name: "State Street", share: 3.24, change: 0.04 },
        { name: "FMR (Fidelity)", share: 2.94, change: 0.28 },
        { name: "Geode Capital", share: 1.98, change: 0.08 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 1.86, estimate: 1.49, surprisePct: 24.83, revenueActual: 187_791, revenueEstimate: 187_300 },
      { period: "Q3 2024", actual: 1.43, estimate: 1.14, surprisePct: 25.44, revenueActual: 158_877, revenueEstimate: 157_200 },
      { period: "Q2 2024", actual: 1.26, estimate: 1.03, surprisePct: 22.33, revenueActual: 148_006, revenueEstimate: 148_600 },
      { period: "Q1 2024", actual: 0.98, estimate: 0.83, surprisePct: 18.07, revenueActual: 143_313, revenueEstimate: 142_500 },
    ],
    nextEarningsDate: "2025-08-01",
    financials: [
      { label: "Q1 2024", revenue: 143_313, netIncome: 10_431 },
      { label: "Q2 2024", revenue: 148_006, netIncome: 13_485 },
      { label: "Q3 2024", revenue: 158_877, netIncome: 15_328 },
      { label: "Q4 2024", revenue: 187_791, netIncome: 20_004 },
    ],
    news: [],
  },

  NFLX: {
    profile: {
      name: "Netflix Inc.",
      exchange: "NASDAQ",
      industry: "Entertainment",
      sector: "Communication Services",
      founded: "1997",
      logo: "https://logo.clearbit.com/netflix.com",
      weburl: "netflix.com",
      description:
        "Netflix Inc. provides streaming entertainment services globally, offering TV series, films, and games across 190 countries. The company operates an advertising-supported tier alongside its paid membership plans. Netflix had approximately 302 million paid memberships as of Q4 2024 and continues to invest heavily in original content.",
      ceo: "Greg Peters",
      employees: 14_010,
      country: "US",
      currency: "USD",
      marketCap: 290_000,
      shareOutstanding: 430,
    },
    metrics: {
      pe: 47.2, eps: 19.38, dividendYield: null,
      week52High: 1_064.50, week52Low: 542.01, beta: 1.18,
      avgVol30D: 3_100_000, netMargin: 22.00, grossMargin: 43.04,
      revenueGrowthYoy: 15.02, revenueTTM: 38_948, debtEquity: 1.38,
      cash: 7_815, enterpriseValue: 300_000,
    },
    ownership: {
      freeFloat: 98.6, institutional: 80.4,
      topHolders: [
        { name: "Vanguard Group", share: 8.02, change: 0.12 },
        { name: "BlackRock", share: 6.41, change: 0.08 },
        { name: "FMR (Fidelity)", share: 5.88, change: 0.41 },
        { name: "Capital Research", share: 4.12, change: 0.28 },
        { name: "Price (T. Rowe)", share: 3.28, change: 0.14 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 4.27, estimate: 4.20, surprisePct: 1.67,  revenueActual: 10_247, revenueEstimate: 10_112 },
      { period: "Q3 2024", actual: 5.40, estimate: 5.10, surprisePct: 5.88,  revenueActual: 9_825,  revenueEstimate: 9_769  },
      { period: "Q2 2024", actual: 4.88, estimate: 4.74, surprisePct: 2.95,  revenueActual: 9_559,  revenueEstimate: 9_530  },
      { period: "Q1 2024", actual: 5.28, estimate: 4.49, surprisePct: 17.59, revenueActual: 9_370,  revenueEstimate: 9_243  },
    ],
    nextEarningsDate: "2025-07-17",
    financials: [
      { label: "Q1 2024", revenue: 9_370,  netIncome: 2_332 },
      { label: "Q2 2024", revenue: 9_559,  netIncome: 2_147 },
      { label: "Q3 2024", revenue: 9_825,  netIncome: 2_364 },
      { label: "Q4 2024", revenue: 10_247, netIncome: 1_869 },
    ],
    news: [],
  },

  JPM: {
    profile: {
      name: "JPMorgan Chase & Co.",
      exchange: "NYSE",
      industry: "Banks—Diversified",
      sector: "Financials",
      founded: "1799",
      logo: "https://logo.clearbit.com/jpmorganchase.com",
      weburl: "jpmorganchase.com",
      description:
        "JPMorgan Chase & Co. is a global financial services firm with operations in investment banking, financial services for consumers and small businesses, commercial banking, financial transaction processing, and asset management. The firm operates in over 100 countries and manages assets of approximately $3.9 trillion.",
      ceo: "Jamie Dimon",
      employees: 317_233,
      country: "US",
      currency: "USD",
      marketCap: 690_000,
      shareOutstanding: 2_870,
    },
    metrics: {
      pe: 13.2, eps: 18.95, dividendYield: 2.20,
      week52High: 280.25, week52Low: 185.35, beta: 1.12,
      avgVol30D: 10_200_000, netMargin: 24.62, grossMargin: null,
      revenueGrowthYoy: 9.14, revenueTTM: 162_052, debtEquity: null,
      cash: 1_400_000, enterpriseValue: 690_000,
    },
    ownership: {
      freeFloat: 99.7, institutional: 70.2,
      topHolders: [
        { name: "Vanguard Group", share: 8.84, change: 0.22 },
        { name: "BlackRock", share: 6.92, change: 0.08 },
        { name: "State Street", share: 4.24, change: 0.04 },
        { name: "FMR (Fidelity)", share: 2.76, change: 0.16 },
        { name: "Geode Capital", share: 2.08, change: 0.09 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 4.81, estimate: 4.09, surprisePct: 17.60, revenueActual: 43_874, revenueEstimate: 41_700 },
      { period: "Q3 2024", actual: 4.37, estimate: 4.01, surprisePct: 8.98,  revenueActual: 42_654, revenueEstimate: 41_900 },
      { period: "Q2 2024", actual: 6.12, estimate: 4.19, surprisePct: 46.06, revenueActual: 50_199, revenueEstimate: 42_300 },
      { period: "Q1 2024", actual: 4.44, estimate: 4.17, surprisePct: 6.47,  revenueActual: 42_547, revenueEstimate: 41_800 },
    ],
    nextEarningsDate: "2025-07-15",
    financials: [
      { label: "Q1 2024", revenue: 42_547, netIncome: 13_419 },
      { label: "Q2 2024", revenue: 50_199, netIncome: 18_149 },
      { label: "Q3 2024", revenue: 42_654, netIncome: 12_900 },
      { label: "Q4 2024", revenue: 43_874, netIncome: 14_003 },
    ],
    news: [],
  },

  GS: {
    profile: {
      name: "Goldman Sachs Group Inc.",
      exchange: "NYSE",
      industry: "Capital Markets",
      sector: "Financials",
      founded: "1869",
      logo: "https://logo.clearbit.com/goldmansachs.com",
      weburl: "goldmansachs.com",
      description:
        "The Goldman Sachs Group Inc. provides a range of financial services to corporations, financial institutions, governments, and individuals worldwide. The firm's segments include Global Banking & Markets, Asset & Wealth Management, and Platform Solutions, with a focus on institutional investment banking and trading.",
      ceo: "David Solomon",
      employees: 45_300,
      country: "US",
      currency: "USD",
      marketCap: 175_000,
      shareOutstanding: 302,
    },
    metrics: {
      pe: 15.8, eps: 35.20, dividendYield: 2.18,
      week52High: 648.80, week52Low: 408.22, beta: 1.41,
      avgVol30D: 2_100_000, netMargin: 17.62, grossMargin: null,
      revenueGrowthYoy: 14.28, revenueTTM: 46_915, debtEquity: null,
      cash: 248_000, enterpriseValue: 175_000,
    },
    ownership: {
      freeFloat: 99.2, institutional: 68.8,
      topHolders: [
        { name: "Vanguard Group", share: 8.12, change: 0.14 },
        { name: "BlackRock", share: 6.34, change: 0.06 },
        { name: "State Street", share: 4.08, change: 0.02 },
        { name: "FMR (Fidelity)", share: 3.22, change: 0.21 },
        { name: "Capital Research", share: 2.74, change: 0.18 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 11.95, estimate: 8.22, surprisePct: 45.38, revenueActual: 13_873, revenueEstimate: 12_400 },
      { period: "Q3 2024", actual: 8.40,  estimate: 6.89, surprisePct: 21.92, revenueActual: 12_700, revenueEstimate: 11_800 },
      { period: "Q2 2024", actual: 8.62,  estimate: 8.34, surprisePct: 3.36,  revenueActual: 12_730, revenueEstimate: 12_400 },
      { period: "Q1 2024", actual: 11.58, estimate: 9.10, surprisePct: 27.25, revenueActual: 14_210, revenueEstimate: 12_900 },
    ],
    nextEarningsDate: "2025-07-14",
    financials: [
      { label: "Q1 2024", revenue: 14_210, netIncome: 3_921 },
      { label: "Q2 2024", revenue: 12_730, netIncome: 3_042 },
      { label: "Q3 2024", revenue: 12_700, netIncome: 2_994 },
      { label: "Q4 2024", revenue: 13_873, netIncome: 4_107 },
    ],
    news: [],
  },

  BAC: {
    profile: {
      name: "Bank of America Corp.",
      exchange: "NYSE",
      industry: "Banks—Diversified",
      sector: "Financials",
      founded: "1904",
      logo: "https://logo.clearbit.com/bankofamerica.com",
      weburl: "bankofamerica.com",
      description:
        "Bank of America Corporation provides banking and financial products and services to individual consumers, small and middle-market businesses, institutional investors, large corporations, and governments. It operates through four segments: Consumer Banking, Global Wealth & Investment Management, Global Banking, and Global Markets.",
      ceo: "Brian Moynihan",
      employees: 212_985,
      country: "US",
      currency: "USD",
      marketCap: 310_000,
      shareOutstanding: 7_750,
    },
    metrics: {
      pe: 13.6, eps: 3.10, dividendYield: 2.44,
      week52High: 48.08, week52Low: 33.06, beta: 1.38,
      avgVol30D: 35_000_000, netMargin: 12.84, grossMargin: null,
      revenueGrowthYoy: 2.18, revenueTTM: 96_152, debtEquity: null,
      cash: 870_000, enterpriseValue: 310_000,
    },
    ownership: {
      freeFloat: 99.8, institutional: 67.4,
      topHolders: [
        { name: "Berkshire Hathaway", share: 12.84, change: -0.42 },
        { name: "Vanguard Group", share: 8.44, change: 0.18 },
        { name: "BlackRock", share: 5.98, change: 0.08 },
        { name: "State Street", share: 3.82, change: 0.04 },
        { name: "FMR (Fidelity)", share: 2.24, change: 0.12 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 0.82, estimate: 0.77, surprisePct: 6.49, revenueActual: 25_549, revenueEstimate: 25_200 },
      { period: "Q3 2024", actual: 0.81, estimate: 0.77, surprisePct: 5.19, revenueActual: 25_492, revenueEstimate: 25_300 },
      { period: "Q2 2024", actual: 0.83, estimate: 0.80, surprisePct: 3.75, revenueActual: 25_380, revenueEstimate: 25_200 },
      { period: "Q1 2024", actual: 0.76, estimate: 0.75, surprisePct: 1.33, revenueActual: 25_816, revenueEstimate: 25_600 },
    ],
    nextEarningsDate: "2025-07-16",
    financials: [
      { label: "Q1 2024", revenue: 25_816, netIncome: 6_671 },
      { label: "Q2 2024", revenue: 25_380, netIncome: 6_900 },
      { label: "Q3 2024", revenue: 25_492, netIncome: 6_900 },
      { label: "Q4 2024", revenue: 25_549, netIncome: 6_671 },
    ],
    news: [],
  },

  AMD: {
    profile: {
      name: "Advanced Micro Devices Inc.",
      exchange: "NASDAQ",
      industry: "Semiconductors",
      sector: "Technology",
      founded: "1969",
      logo: "https://logo.clearbit.com/amd.com",
      weburl: "amd.com",
      description:
        "Advanced Micro Devices Inc. is a global semiconductor company that designs and integrates technology that powers millions of intelligent devices. Its product portfolio includes high-performance CPUs, GPUs, FPGAs, and adaptive SOCs for data center, gaming, embedded, and client markets. Its Instinct GPU line competes with NVIDIA in AI acceleration.",
      ceo: "Lisa Su",
      employees: 26_000,
      country: "US",
      currency: "USD",
      marketCap: 165_000,
      shareOutstanding: 1_620,
    },
    metrics: {
      pe: 125.3, eps: 0.92, dividendYield: null,
      week52High: 227.30, week52Low: 76.48, beta: 1.72,
      avgVol30D: 42_000_000, netMargin: 6.28, grossMargin: 50.59,
      revenueGrowthYoy: 17.62, revenueTTM: 25_785, debtEquity: 0.08,
      cash: 5_117, enterpriseValue: 162_000,
    },
    ownership: {
      freeFloat: 99.4, institutional: 72.8,
      topHolders: [
        { name: "Vanguard Group", share: 8.62, change: 0.24 },
        { name: "BlackRock", share: 6.88, change: 0.12 },
        { name: "State Street", share: 3.98, change: 0.06 },
        { name: "FMR (Fidelity)", share: 3.14, change: 0.38 },
        { name: "Geode Capital", share: 2.24, change: 0.11 },
      ],
    },
    earnings: [
      { period: "Q4 2024", actual: 1.09, estimate: 1.08, surprisePct: 0.93,  revenueActual: 7_658, revenueEstimate: 7_527 },
      { period: "Q3 2024", actual: 0.92, estimate: 0.91, surprisePct: 1.10,  revenueActual: 6_819, revenueEstimate: 6_711 },
      { period: "Q2 2024", actual: 0.69, estimate: 0.68, surprisePct: 1.47,  revenueActual: 5_835, revenueEstimate: 5_724 },
      { period: "Q1 2024", actual: 0.62, estimate: 0.61, surprisePct: 1.64,  revenueActual: 5_473, revenueEstimate: 5_316 },
    ],
    nextEarningsDate: "2025-07-29",
    financials: [
      { label: "Q1 2024", revenue: 5_473, netIncome: 123 },
      { label: "Q2 2024", revenue: 5_835, netIncome: 265 },
      { label: "Q3 2024", revenue: 6_819, netIncome: 771 },
      { label: "Q4 2024", revenue: 7_658, netIncome: 482 },
    ],
    news: [],
  },

  SPY: {
    profile: {
      name: "SPDR S&P 500 ETF Trust",
      exchange: "NYSE Arca",
      industry: "Exchange-Traded Fund",
      sector: "ETF",
      founded: "1993",
      logo: "https://logo.clearbit.com/ssga.com",
      weburl: "ssga.com",
      description:
        "The SPDR S&P 500 ETF Trust (SPY) is one of the oldest and most-traded ETFs, designed to track the S&P 500 Index. It is managed by State Street Global Advisors and holds all 500 constituent stocks proportional to their market capitalisation. The fund is widely used by both retail and institutional investors as a broad U.S. equity market proxy.",
      ceo: "—",
      employees: 0,
      country: "US",
      currency: "USD",
      marketCap: 500_000,
      shareOutstanding: 940,
    },
    metrics: {
      pe: 22.8, eps: null, dividendYield: 1.20,
      week52High: 613.23, week52Low: 486.50, beta: 1.00,
      avgVol30D: 85_000_000, netMargin: null, grossMargin: null,
      revenueGrowthYoy: null, revenueTTM: null, debtEquity: null,
      cash: null, enterpriseValue: null,
    },
    ownership: { freeFloat: 100, institutional: 85.2, topHolders: [] },
    earnings: [],
    nextEarningsDate: null,
    financials: [],
    news: [],
  },

  QQQ: {
    profile: {
      name: "Invesco QQQ Trust Series 1",
      exchange: "NASDAQ",
      industry: "Exchange-Traded Fund",
      sector: "ETF",
      founded: "1999",
      logo: "https://logo.clearbit.com/invesco.com",
      weburl: "invesco.com",
      description:
        "The Invesco QQQ Trust tracks the NASDAQ-100 Index, which includes 100 of the largest non-financial companies listed on the Nasdaq. The fund is heavily weighted toward Technology and Communication Services and is particularly popular with growth-oriented investors seeking concentrated exposure to large-cap tech names.",
      ceo: "—",
      employees: 0,
      country: "US",
      currency: "USD",
      marketCap: 290_000,
      shareOutstanding: 624,
    },
    metrics: {
      pe: 28.4, eps: null, dividendYield: 0.58,
      week52High: 540.81, week52Low: 407.65, beta: 1.11,
      avgVol30D: 45_000_000, netMargin: null, grossMargin: null,
      revenueGrowthYoy: null, revenueTTM: null, debtEquity: null,
      cash: null, enterpriseValue: null,
    },
    ownership: { freeFloat: 100, institutional: 81.4, topHolders: [] },
    earnings: [],
    nextEarningsDate: null,
    financials: [],
    news: [],
  },
};

// For symbols without explicit mocks (DIA, IWM) produce a thin generic stub
function buildGenericMock(sym: string): FundData {
  const etfNames: Record<string, string> = {
    DIA: "SPDR Dow Jones Industrial Average ETF",
    IWM: "iShares Russell 2000 ETF",
  };
  const name = etfNames[sym] ?? sym;
  return {
    profile: {
      name,
      exchange: "NYSE Arca",
      industry: "Exchange-Traded Fund",
      sector: "ETF",
      founded: "—",
      logo: "",
      weburl: "",
      description: `${name} is an exchange-traded fund that provides exposure to a broad equity index.`,
      ceo: "—",
      employees: 0,
      country: "US",
      currency: "USD",
      marketCap: 50_000,
      shareOutstanding: 100,
    },
    metrics: {
      pe: null, eps: null, dividendYield: null,
      week52High: null, week52Low: null, beta: null,
      avgVol30D: null, netMargin: null, grossMargin: null,
      revenueGrowthYoy: null, revenueTTM: null, debtEquity: null,
      cash: null, enterpriseValue: null,
    },
    ownership: { freeFloat: 100, institutional: 0, topHolders: [] },
    earnings: [],
    news: [],
    nextEarningsDate: null,
    financials: [],
  };
}

function getMockData(sym: string): FundData | null {
  if (!STOCK_SYMBOLS.has(sym)) return null;
  const entry = MOCKS[sym];
  if (entry) return { ...entry };
  return buildGenericMock(sym);
}

// ─── Finnhub API helpers ──────────────────────────────────────────────────────

async function get<T>(path: string, key: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}&token=${key}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface FHProfile {
  name?: string; exchange?: string; finnhubIndustry?: string;
  ipo?: string; logo?: string; marketCapitalization?: number;
  shareOutstanding?: number; weburl?: string; country?: string; currency?: string;
}

interface FHMetric {
  "52WeekHigh"?: number; "52WeekLow"?: number; beta?: number;
  "10DayAverageTradingVolume"?: number; "30DayAverageTradingVolume"?: number;
  peExclExtraTTM?: number; peNormalizedAnnual?: number;
  epsInclExtraItemsTTM?: number; epsNormalizedAnnual?: number;
  dividendYieldIndicatedAnnual?: number;
  netMarginTTM?: number; grossMarginTTM?: number;
  revenueGrowthQuarterlyYoy?: number; revenueGrowthTTMYoy?: number;
  revenueTTM?: number; debtToEquityAnnual?: number;
  currentEvFreeCashFlowAnnual?: number; marketCapitalization?: number;
}

interface FHOwnerItem {
  name?: string; share?: number; change?: number;
}
interface FHOwnership { ownership?: FHOwnerItem[] }

interface FHEarning {
  actual?: number | null; estimate?: number | null;
  period?: string; surprise?: number; surprisePercent?: number;
}

interface FHNews {
  id?: number; headline?: string; source?: string;
  datetime?: number; url?: string;
}

async function fetchFinnhubData(sym: string, key: string): Promise<FundData | null> {
  const today = new Date().toISOString().split("T")[0]!;
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().split("T")[0]!;

  const [profRaw, metricRaw, ownRaw, earnRaw, newsRaw] = await Promise.all([
    get<FHProfile>(`/stock/profile2?symbol=${sym}`, key),
    get<{ metric: FHMetric }>(`/stock/metric?symbol=${sym}&metric=all`, key),
    get<FHOwnership>(`/stock/ownership?symbol=${sym}&limit=10`, key),
    get<FHEarning[]>(`/stock/earnings?symbol=${sym}`, key),
    get<FHNews[]>(`/company-news?symbol=${sym}&from=${monthAgo}&to=${today}`, key),
  ]);

  // If no valid profile, fall back to mock
  if (!profRaw?.name) return null;

  const mock = getMockData(sym);
  const m = metricRaw?.metric ?? {};

  const profile: FundProfile = {
    name:             profRaw.name ?? mock?.profile.name ?? sym,
    exchange:         profRaw.exchange ?? mock?.profile.exchange ?? "—",
    industry:         profRaw.finnhubIndustry ?? mock?.profile.industry ?? "—",
    sector:           mock?.profile.sector ?? profRaw.finnhubIndustry ?? "—",
    founded:          profRaw.ipo ?? mock?.profile.founded ?? "—",
    logo:             profRaw.logo ?? mock?.profile.logo ?? "",
    weburl:           profRaw.weburl?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") ?? "",
    description:      mock?.profile.description ?? "",
    ceo:              mock?.profile.ceo ?? "—",
    employees:        mock?.profile.employees ?? 0,
    country:          profRaw.country ?? "—",
    currency:         profRaw.currency ?? "USD",
    marketCap:        profRaw.marketCapitalization ?? mock?.profile.marketCap ?? 0,
    shareOutstanding: profRaw.shareOutstanding ?? mock?.profile.shareOutstanding ?? 0,
  };

  const metrics: FundMetrics = {
    pe:               m.peExclExtraTTM ?? m.peNormalizedAnnual ?? mock?.metrics.pe ?? null,
    eps:              m.epsInclExtraItemsTTM ?? m.epsNormalizedAnnual ?? mock?.metrics.eps ?? null,
    dividendYield:    m.dividendYieldIndicatedAnnual ?? mock?.metrics.dividendYield ?? null,
    week52High:       m["52WeekHigh"] ?? mock?.metrics.week52High ?? null,
    week52Low:        m["52WeekLow"] ?? mock?.metrics.week52Low ?? null,
    beta:             m.beta ?? mock?.metrics.beta ?? null,
    avgVol30D:        (m["30DayAverageTradingVolume"] ?? m["10DayAverageTradingVolume"] ?? null) !== null
                        ? ((m["30DayAverageTradingVolume"] ?? m["10DayAverageTradingVolume"])! * 1_000_000)
                        : mock?.metrics.avgVol30D ?? null,
    netMargin:        m.netMarginTTM ?? mock?.metrics.netMargin ?? null,
    grossMargin:      m.grossMarginTTM ?? mock?.metrics.grossMargin ?? null,
    revenueGrowthYoy: (m.revenueGrowthTTMYoy ?? m.revenueGrowthQuarterlyYoy ?? null),
    revenueTTM:       m.revenueTTM ?? mock?.metrics.revenueTTM ?? null,
    debtEquity:       m.debtToEquityAnnual ?? mock?.metrics.debtEquity ?? null,
    cash:             mock?.metrics.cash ?? null,
    enterpriseValue:  mock?.metrics.enterpriseValue ?? null,
  };

  const topHolders: FundHolder[] = (ownRaw?.ownership ?? [])
    .slice(0, 5)
    .map((h) => ({
      name:   h.name ?? "Unknown",
      share:  (h.share ?? 0) * 100,
      change: (h.change ?? 0) * 100,
    }));

  const institutional = topHolders.reduce((s, h) => s + h.share, 0);
  const ownership: FundOwnership = {
    freeFloat:     mock?.ownership.freeFloat ?? 99,
    institutional: institutional || (mock?.ownership.institutional ?? 0),
    topHolders:    topHolders.length > 0 ? topHolders : (mock?.ownership.topHolders ?? []),
  };

  const earnings: FundEarning[] = (Array.isArray(earnRaw) ? earnRaw : [])
    .slice(0, 4)
    .map((e, i) => {
      const mockE = mock?.earnings[i];
      return {
        period:           e.period ? formatEarningsPeriod(e.period) : (mockE?.period ?? `Q${i + 1}`),
        actual:           e.actual ?? null,
        estimate:         e.estimate ?? null,
        surprisePct:      e.surprisePercent ?? null,
        revenueActual:    mockE?.revenueActual ?? null,
        revenueEstimate:  mockE?.revenueEstimate ?? null,
      };
    });

  const news: FundNewsItem[] = (Array.isArray(newsRaw) ? newsRaw : [])
    .slice(0, 10)
    .filter((n) => n.headline)
    .map((n, i) => ({
      id:       n.id ?? i,
      headline: n.headline ?? "",
      source:   n.source ?? "",
      datetime: n.datetime ?? 0,
      url:      n.url ?? "",
    }));

  return {
    profile,
    metrics,
    ownership,
    earnings: earnings.length > 0 ? earnings : (mock?.earnings ?? []),
    news,
    nextEarningsDate: mock?.nextEarningsDate ?? null,
    financials:       mock?.financials ?? [],
  };
}

function formatEarningsPeriod(dateStr: string): string {
  // "2024-09-30" → "Q3 2024"
  try {
    const d = new Date(dateStr);
    const q = Math.ceil((d.getMonth() + 1) / 3);
    return `Q${q} ${d.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useFundamentals(symbol: SymbolId, enabled: boolean): FundResult {
  const [data, setData]       = useState<FundData | null>(null);
  const [loading, setLoading] = useState(false);
  const symRef                = useRef<string>("");

  useEffect(() => {
    if (!enabled) return;

    const sym = symbol as string;
    symRef.current = sym;

    // Non-stock: no data
    if (!STOCK_SYMBOLS.has(sym)) {
      setData(null);
      setLoading(false);
      return;
    }

    // Serve cache or mock immediately (no skeleton flash)
    if (CACHE.has(sym)) {
      setData(CACHE.get(sym)!);
      setLoading(false);
      return;
    }

    const mock = getMockData(sym);
    setData(mock);

    if (!FINNHUB_KEY) {
      setLoading(false);
      return;
    }

    // Fetch from Finnhub and upgrade in background
    setLoading(true);
    fetchFinnhubData(sym, FINNHUB_KEY)
      .then((real) => {
        if (symRef.current !== sym) return;
        if (real) {
          CACHE.set(sym, real);
          setData(real);
        }
      })
      .catch(() => { /* keep mock */ })
      .finally(() => {
        if (symRef.current === sym) setLoading(false);
      });

    return () => {
      symRef.current = "";
    };
  }, [symbol, enabled]);

  return { data, loading };
}
