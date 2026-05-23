import { create } from "zustand";
import type { SymbolId } from "@trading/types";
import { symbolId } from "@trading/types";

type ActiveView = "symbol" | "news";

interface TerminalState {
  activeSymbol: SymbolId;
  activeView: ActiveView;
  setActiveSymbol: (sym: SymbolId) => void;
  setActiveView: (view: ActiveView) => void;
}

export const useTerminalStore = create<TerminalState>()((set) => ({
  activeSymbol: symbolId("AAPL"),
  activeView: "symbol",
  setActiveSymbol: (sym) => set({ activeSymbol: sym, activeView: "symbol" }),
  setActiveView:   (view) => set({ activeView: view }),
}));
