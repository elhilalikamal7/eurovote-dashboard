import { networkInterfaces } from "node:os";

console.log("Mini Parliament · Keep this window open during the presentation.");
console.log("On each device connected to the same private Wi-Fi, open the laptop’s Wi-Fi address:");
for (const {address, family, internal} of Object.values(networkInterfaces()).flat()) {
  if (family === "IPv4" && !internal) console.log(`  http://${address}:43129/simulation`);
}
console.log("On this laptop: http://localhost:43129/simulation");
