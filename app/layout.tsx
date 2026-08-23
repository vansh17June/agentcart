import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

// NOTE: this project intentionally does NOT use next/font/google. Fetching
// Google Fonts requires outbound network access to fonts.googleapis.com,
// which isn't available in every build environment (including the sandbox
// this was built in). Instead we lean on the best-quality fonts already
// present on virtually every OS — see the --font-display/--font-body/
// --font-mono stacks defined in globals.css. If you want Geist specifically,
// swap these for `next/font/google` once you're building somewhere with
// unrestricted network access.

export const metadata: Metadata = {
  title: "AgentCart — The merchant your AI can shop from.",
  description:
    "A machine-readable, revenue-aware commerce agent with safe, user-gated payments.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
