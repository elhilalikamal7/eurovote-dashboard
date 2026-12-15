import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import "./dashboard.css";
import "./analysis.css";

export const metadata: Metadata = {
  title: "EuroVote · MEP voting behavior",
  description: "Explore European Parliament votes before and after Russia’s full-scale invasion of Ukraine.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body><TooltipProvider delay={150}>{children}</TooltipProvider></body>
    </html>
  );
}
