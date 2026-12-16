import results from "./analysis.json" with { type: "json" };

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
export const agreement = [
  ["consensus", "Consensus", "#245ce5"],
  ["clear_majority", "Clear majority", "#94b8ff"],
  ["divided", "Divided", "#eb8f51"],
] as const;
export const finalPositions = [
  ["yes", "For", "#0e9e82"],
  ["abstain", "Abstain", "#b9c6d9"],
  ["no", "Against", "#e66468"],
] as const;
export const change = (pair: {before: number; after: number}) =>
  Number((pair.after - pair.before).toFixed(1));

export function analysisCsv(data: Analysis) {
  const rows = ["measure,period,category,variable,value,denominator"];
  for (const period of windows) {
    const {calls, related, rows: summary} = data[period];
    rows.push(`roll_calls,${period},All,russia_ukraine,${related},${calls}`);
    rows.push(`roll_calls,${period},Three topics,related_final,${data[period].finalCalls},${summary.Overall.calls}`);
    for (const group of data[period].groups) {
      if (group.unity !== null) rows.push(`mean_unity_pct,${period},${group.name},unity,${group.unity},${group.calls}`);
      for (const [key] of finalPositions) {
        rows.push(`related_final_cast,${period},${group.name},${key},${group[key]},${group.yes + group.no + group.abstain}`);
      }
    }
    for (const country of data.countries) {
      for (const metric of ["group", "country"] as const) {
        rows.push(`alignment_pct,${period},${country.name},${metric},${country[metric][period]},`);
      }
    }
    for (const topic of alignmentTopics) {
      const row = summary[topic];
      rows.push(`roll_calls,${period},${topic},topic,${row.calls},${calls}`);
      for (const key of ["yes", "no", "abstain", "group", "country"] as const) {
        rows.push(`member_votes,${period},${topic},${key},${row[key]},${row.cast}`);
      }
    }
  }
  for (const item of data.consensus) {
    for (const [key] of agreement) {
      rows.push(`agreement,after,${item.name},${key},${item[key]},${item.calls}`);
    }
  }
  data.correlations.forEach((row, i) => row.forEach((value, j) => {
    rows.push(`pearson_r,combined,${attributes[i]},${attributes[j]},${value},`);
  }));
  return rows.join("\r\n");
}
