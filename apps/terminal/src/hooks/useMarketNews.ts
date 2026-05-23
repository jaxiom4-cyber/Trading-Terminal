"use client";

import { useEffect, useState } from "react";

export interface NewsItem {
  id: number;
  headline: string;
  summary: string;
  source: string;
  datetime: number;
  url: string;
  image: string;
}

const MOCK_NEWS: NewsItem[] = [
  {
    id: 1, source: "Reuters", datetime: 0, url: "", image: "",
    headline: "Fed signals potential rate pause as US inflation data softens ahead of June meeting",
    summary: "Federal Reserve officials signalled on Wednesday they may pause interest rate hikes at their June meeting after data showed US inflation eased more than expected in April, though policymakers stressed that any pause would not necessarily mark the end of the tightening cycle. Core PCE fell to 4.6% year-on-year, its lowest reading since October 2021.",
  },
  {
    id: 2, source: "FT", datetime: 0, url: "", image: "",
    headline: "FTSE 100 edges higher as UK GDP growth beats expectations for third consecutive quarter",
    summary: "The FTSE 100 rose 0.4% on Thursday after official data showed the UK economy grew by 0.3% in the first quarter, defying forecasts of a contraction. The Office for National Statistics said growth was driven by a rebound in services output, with consumer-facing industries recovering from a weak end to 2023. Sterling strengthened to $1.275 against the dollar.",
  },
  {
    id: 3, source: "Bloomberg", datetime: 0, url: "", image: "",
    headline: "China manufacturing PMI rebounds to 52.3, signalling strongest factory recovery in a year",
    summary: "China's official manufacturing purchasing managers' index climbed to 52.3 in April from 50.8 in March, the National Bureau of Statistics said, beating the 51.0 median estimate in a Bloomberg survey. The reading represents the strongest factory activity in twelve months and suggests Beijing's stimulus measures are gaining traction across the industrial base.",
  },
  {
    id: 4, source: "WSJ", datetime: 0, url: "", image: "",
    headline: "US Treasury yields retreat ahead of key CPI print; 10-year note hovers near 4.40%",
    summary: "Treasury yields fell for a second consecutive session on Wednesday as investors positioned cautiously ahead of Thursday's consumer price index report. The 10-year yield dipped to 4.39%, while the two-year note, more sensitive to Fed policy expectations, fell 5 basis points to 4.82%. Markets are pricing roughly a 65% chance of a rate cut by September.",
  },
  {
    id: 5, source: "CNBC", datetime: 0, url: "", image: "",
    headline: "S&P 500 futures tick higher on strong earnings from US tech heavyweights",
    summary: "Futures tied to the S&P 500 gained 0.5% in pre-market trading after Nvidia and Microsoft both reported quarterly earnings that exceeded Wall Street expectations. Nvidia's data centre revenue surged 427% year-on-year to $22.6 billion, while Microsoft's Azure cloud division posted 31% growth. The results reinforced confidence in the AI-driven earnings cycle.",
  },
  {
    id: 6, source: "BBC", datetime: 0, url: "", image: "",
    headline: "Bank of England holds rates at 5.25% in split 7-2 MPC vote; market bets on August cut",
    summary: "The Bank of England's Monetary Policy Committee voted 7-2 to hold the base rate at 5.25% on Thursday, with two members preferring an immediate cut to 5.0%. Governor Andrew Bailey said the committee needed to see more evidence that inflation was sustainably returning to the 2% target before easing policy. Markets brought forward bets on the first cut to August.",
  },
  {
    id: 7, source: "SCMP", datetime: 0, url: "", image: "",
    headline: "Hong Kong markets rebound 2.1% as China unveils sweeping property sector rescue package",
    summary: "Hong Kong's Hang Seng Index surged 2.1% on Friday after Beijing announced a landmark package to stabilise the property sector, including instructions for local governments to purchase unsold homes and a reduction in minimum down-payment ratios. The measures, which analysts valued at over 1 trillion yuan, sent shares in developers Longfor and Country Garden sharply higher.",
  },
  {
    id: 8, source: "Reuters", datetime: 0, url: "", image: "",
    headline: "Crude oil slips to $81.20 as US inventories build for third straight week",
    summary: "Brent crude fell 1.2% to $81.20 per barrel on Wednesday after the Energy Information Administration reported a larger-than-expected build in US crude stockpiles for the third consecutive week. Supplies at Cushing, Oklahoma — the key US delivery hub — rose by 2.3 million barrels. Oil prices had been supported earlier in the week by escalating Middle East tensions.",
  },
  {
    id: 9, source: "Guardian", datetime: 0, url: "", image: "",
    headline: "UK inflation falls to 2.3% — closest to Bank of England target in over three years",
    summary: "UK consumer price inflation fell to 2.3% in April from 3.2% in March, the Office for National Statistics said on Wednesday, its lowest reading since July 2021 and close to the Bank of England's 2% target. The drop was driven largely by a decline in energy prices following the fall in the Ofgem price cap. Food price inflation also continued to moderate.",
  },
  {
    id: 10, source: "Caixin", datetime: 0, url: "", image: "",
    headline: "China's Caixin services PMI hits 54.5, pointing to robust domestic consumer demand",
    summary: "China's private-sector Caixin services purchasing managers' index rose to 54.5 in April from 52.7 in March, beating the 52.5 consensus and marking the fastest pace of expansion in ten months. New business growth accelerated and business confidence hit a six-month high. The data contrasts with softer readings from the official PMI survey and suggests a two-speed economy.",
  },
  {
    id: 11, source: "Bloomberg", datetime: 0, url: "", image: "",
    headline: "Dollar index climbs to two-week high as US jobs data surpasses all forecasts",
    summary: "The US dollar index rose to a two-week high of 105.6 after the Bureau of Labor Statistics reported non-farm payrolls grew by 272,000 in May, well above the 185,000 median forecast. The unemployment rate ticked up to 4.0% as labour force participation rose. The data pushed back market expectations for Federal Reserve rate cuts to November from September.",
  },
  {
    id: 12, source: "Xinhua", datetime: 0, url: "", image: "",
    headline: "China's State Council approves $138bn infrastructure stimulus targeting underdeveloped regions",
    summary: "China's State Council approved a 1 trillion yuan ($138 billion) special sovereign bond programme to fund infrastructure investment in the country's less-developed central and western regions, state media reported on Thursday. The funds will be channelled into water conservancy, transport and urban renewal projects. The announcement follows a slowdown in local government financing vehicle issuance.",
  },
];

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

export function useMarketNews(): NewsItem[] {
  const [items, setItems] = useState<NewsItem[]>(MOCK_NEWS);

  useEffect(() => {
    if (!FINNHUB_KEY) return;

    async function fetchNews() {
      try {
        const res = await fetch(
          `https://finnhub.io/api/v1/news?category=general&token=${FINNHUB_KEY}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as NewsItem[];
        if (Array.isArray(data) && data.length >= 5) {
          setItems(data.slice(0, 30));
        }
      } catch {
        // keep mock
      }
    }

    void fetchNews();
    const id = setInterval(() => void fetchNews(), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  return items;
}
