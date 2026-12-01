import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vision — Personal AI Assistant",
  description: "Voice, MCP, YouTube, Calendar, and Stock Research Assistant",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>{children}</body>
    </html>
  );
}
