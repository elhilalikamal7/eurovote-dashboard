import { readFileSync } from "node:fs";
import { Dashboard } from "@/components/dashboard";
import type { Vote } from "@/lib/votes";

export const metadata = { icons: { icon: "/eurovote.svg" } };

export default function Home() {
  const votes: Vote[] = JSON.parse(readFileSync("public/votes.json", "utf8"));
  return <Dashboard votes={votes} />;
}
