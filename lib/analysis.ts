import results from "./analysis.json";

export const scopes = { full: "Both terms", ninth: "9th term only" };
export type Scope = keyof typeof scopes;
export type Analysis = typeof results.full;
export const policies = ["Energy", "Economy", "Politics"] as const;
export const alignmentTopics = ["Overall", ...policies] as const;
export const attributes = [...policies, "Russia / Ukraine", "Final vote", "Group match", "Country match"];
export const windows = ["before", "after"] as const;
export const periodNames = {before: "Before", after: "After"};
export const rate = (count: number, total: number) => 100 * count / total;
export const analysis = results;

export function analysisCsv(data: Analysis) {
  const rows = ["measure,period,category,variable,value,denominator"];
  for (const period of windows) {
    const {calls, related, rows: summary} = data[period];
    rows.push(`roll_calls,${period},All,russia_ukraine,${related},${calls}`);
    for (const topic of alignmentTopics) {
      const row = summary[topic];
      rows.push(`roll_calls,${period},${topic},topic,${row.calls},${calls}`);
      for (const key of ["yes", "no", "abstain", "group", "country"] as const) {
        rows.push(`member_votes,${period},${topic},${key},${row[key]},${row.cast}`);
      }
    }
  }
  data.correlations.forEach((row, i) => row.forEach((value, j) => {
    rows.push(`pearson_r,combined,${attributes[i]},${attributes[j]},${value},`);
  }));
  return rows.join("\r\n");
}
