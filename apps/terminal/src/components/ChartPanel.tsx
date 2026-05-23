"use client";

import { useTerminalStore } from "@/store/terminalStore";
import { SymbolDetail } from "./SymbolDetail";
import { NewsPage } from "./NewsPage";

export function ChartPanel(): React.ReactElement {
  const { activeSymbol, activeView } = useTerminalStore();

  if (activeView === "news") return <NewsPage />;
  return <SymbolDetail symbol={activeSymbol} />;
}
