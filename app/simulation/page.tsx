import { MiniParliament } from "@/components/mini-parliament";
import "./parliament.css";

export const metadata = {
  title: "Mini Parliament · EuroVote",
  description: "Cast six votes in a live before-and-after demonstration with two to five people.",
  icons: { icon: "/eurovote.svg" },
};

export default function Simulation() {
  return <MiniParliament />;
}
