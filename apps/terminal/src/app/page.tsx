import { WorkspaceLayout } from "@/components/WorkspaceLayout";
import { MobileLayout } from "@/components/MobileLayout";

/**
 * Root page — renders the mobile layout on small screens,
 * full 3-panel desktop workspace on md+ screens.
 */
export default function TerminalPage() {
  return (
    <>
      {/* Mobile: shown below md breakpoint */}
      <div className="flex flex-col h-full md:hidden">
        <MobileLayout />
      </div>

      {/* Desktop: shown at md and above */}
      <div className="hidden md:flex md:h-full">
        <WorkspaceLayout />
      </div>
    </>
  );
}
