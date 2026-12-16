export const cutoff = "2022-02-24";
export const topics = ["Energy", "Politics", "Economy"] as const;
export type Topic = typeof topics[number];
export const colors = { Energy: "#2864ef", Politics: "#8550e9", Economy: "#0bae90" };
export const groups = {
  EPP: "EPP", SD: "S&D", RENEW: "Renew Europe", GREEN_EFA: "Greens/EFA",
  ECR: "ECR", ID: "ID / PfE", GUE_NGL: "The Left", ESN: "ESN", NI: "Non-attached",
};
export type Group = keyof typeof groups;
export type Vote = {
  id: number;
  date: string;
  title: string;
  detail: string;
  topics: Topic[];
  main: boolean;
  groups: Partial<Record<Group, [number, number, number, number]>>;
};
export const metrics = {
  yes: "Votes in favor", no: "Votes against", abstain: "Abstentions",
  turnout: "Participation", unity: "Group cohesion",
};
export type Metric = keyof typeof metrics;

export const num = (n: number) => n.toLocaleString("en-US");
export const pct = (n: number) => Number.isFinite(n) ? `${n.toFixed(1)}%` : "—";
export const compact = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` :
  n >= 10000 ? `${(n / 1000).toFixed(1)}K` : num(n);
export const dateLabel = (date: string) => new Date(date).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function summarize(votes: Vote[], group: Group | "all") {
  let calls = 0, yes = 0, no = 0, abstain = 0, missed = 0, aligned = 0, affiliated = 0;
  for (const vote of votes) {
    if (group !== "all" && !vote.groups[group]) continue;
    calls++;
    for (const [code, counts] of Object.entries(vote.groups)) {
      if (group !== "all" && group !== code) continue;
      const [y, n, a, m] = counts;
      yes += y;
      no += n;
      abstain += a;
      missed += m;
      if (code !== "NI") {
        aligned += Math.max(y, n, a);
        affiliated += y + n + a;
      }
    }
  }
  const cast = yes + no + abstain;
  const rates = {
    yes: 100 * yes / cast, no: 100 * no / cast, abstain: 100 * abstain / cast,
    turnout: 100 * cast / (cast + missed), unity: 100 * aligned / affiliated,
  };
  return { calls, yes, no, abstain, missed, cast, rates };
}

export type Summary = ReturnType<typeof summarize>;
export function compare(votes: Vote[], group: Group | "all") {
  return {
    before: summarize(votes.filter(v => v.date < cutoff), group),
    after: summarize(votes.filter(v => v.date >= cutoff), group),
  };
}

// Sample on the 24th every two months. Empty intervals add no synthetic votes.
export const dates = Array.from({length: 45}, (_, i) =>
  new Date(Date.UTC(2019, 7 + i * 2, 24)).toISOString().slice(0, 10));
dates[dates.length - 1] = "2026-12-12"; // data release

export function series(votes: Vote[], topic: Topic, group: Group | "all") {
  const rows = votes.filter(v => v.topics.includes(topic));
  let end = 0;
  return dates.map(date => {
    while (end < rows.length && rows[end].date < date) end++;
    return summarize(rows.slice(Math.max(0, end - 50), end), group);
  });
}

export function csv(votes: Vote[], group: Group | "all") {
  const lines = ["vote_id,date,period,topics,group,title,description,main,for,against,abstention,did_not_vote"];
  for (const vote of votes) {
    const s = summarize([vote], group);
    const row = [vote.id, vote.date, vote.date < cutoff ? "Before" : "After",
      vote.topics.join("; "), group, vote.title, vote.detail, vote.main, s.yes, s.no, s.abstain, s.missed];
    lines.push(row.map(field => {
      const text = String(field).replace(/^\s*[=+@-]/, "'$&");
      return `"${text.replaceAll('"', '""')}"`;
    }).join(","));
  }
  return lines.join("\r\n");
}
