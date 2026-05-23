"use client";

import { useEffect, useRef } from "react";
import { initMarketDataBridge } from "@trading/market-data";

export function MarketDataProvider(): null {
  const initialised = useRef(false);

  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    const dispose = initMarketDataBridge();
    return () => {
      dispose();
      initialised.current = false;
    };
  }, []);

  return null;
}
