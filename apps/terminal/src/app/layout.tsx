import type { Metadata } from "next";
import "./globals.css";
import { MarketDataProvider } from "@/components/MarketDataProvider";
import { StatusBar } from "@/components/StatusBar";
import { TopTicker } from "@/components/TopTicker";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "AXM Terminal",
  description: "AXM Terminal — institutional-grade real-time trading terminal",
};

// Inline script that runs synchronously before the first paint to apply the
// saved theme class.  Prevents a flash of the wrong theme on hard refresh.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('axm-theme');if(t==='light')document.documentElement.classList.add('light');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex flex-col h-screen overflow-hidden bg-[var(--color-bg)]">
        <ThemeProvider>
          <MarketDataProvider />
          {/* Status bar and ticker hidden on mobile — no space for them */}
          <div className="hidden md:contents">
            <StatusBar />
            <TopTicker />
          </div>
          <main className="flex-1 overflow-hidden">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
