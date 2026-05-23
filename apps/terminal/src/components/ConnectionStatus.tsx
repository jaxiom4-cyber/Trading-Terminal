"use client";

import { useConnectionState } from "@trading/market-data";
import { Badge } from "@trading/ui";
import type { BadgeVariant } from "@trading/ui";
import type { ConnectionState } from "@trading/types";

function stateToVariant(state: ConnectionState): BadgeVariant {
  switch (state) {
    case "live":       return "live";
    case "connecting": return "warning";
    case "degraded":   return "warning";
    case "error":      return "error";
    case "closed":     return "neutral";
  }
}

function stateToLabel(state: ConnectionState): string {
  switch (state) {
    case "live":       return "Live";
    case "connecting": return "Connecting";
    case "degraded":   return "Degraded";
    case "error":      return "Error";
    case "closed":     return "Offline";
  }
}

/**
 * ConnectionStatus — live/degraded/connecting/closed indicator.
 * Reads from the Zustand store; re-renders only on state change.
 */
export function ConnectionStatus(): React.ReactElement {
  const state = useConnectionState();

  return (
    <Badge variant={stateToVariant(state)}>
      {stateToLabel(state)}
    </Badge>
  );
}
