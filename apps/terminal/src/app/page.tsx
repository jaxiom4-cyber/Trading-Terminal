import { WorkspaceLayout } from "@/components/WorkspaceLayout";

/**
 * Root page — renders the 3-panel trading workspace.
 * This is a Server Component; real-time interactivity is in Client Components.
 */
export default function TerminalPage() {
  return <WorkspaceLayout />;
}
