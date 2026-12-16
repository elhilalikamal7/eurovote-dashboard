import { useState } from "react";
import { ArrowRight, Download } from "lucide-react";
import { choices, outcome, proposals, type Results } from "@/lib/parliament";
import { Button } from "./ui/button";

const rounds = ["before", "after"] as const;

function exportTotals(data: Results) {
  const lines = ["sessions,participants,topic,round,for,against,abstain,changed_on_topic,changed_any_topic,group_matches_all_topics,country_matches_all_topics"];
  data.topics.forEach((topic,i) => {
    for (const p of rounds) {
      lines.push([data.sessions, data.participants, proposals[i].topic, p, ...choices.map(c => topic[p][c]),
        topic.changed, data.changed, data.alignment[p].group, data.alignment[p].country].join(","));
    }
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([lines.join("\r\n")], {type:"text/csv;charset=utf-8"}));
  link.download = `mini-parliament-${data.sessions}-sessions.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function SessionResults({results,children}: {results: {current: Results; all: Results}; children: React.ReactNode}) {
  const [all, setAll] = useState(false);
  const data = all ? results.all : results.current;
  const {changed, participants, alignment} = data;
  const total = participants * proposals.length;
  return <>
    <div className="mp-round">
      <div>
        <div className="mp-kicker">Visitor results · {data.sessions} {data.sessions === 1 ? "session" : "sessions"}</div>
        <h1>Who changed their vote?</h1>
      </div>
      <div className="switcher">
        {["This session","All sessions"].map((label,i) =>
          <Button key={label} variant="ghost" aria-pressed={all === !!i} onClick={() => setAll(!!i)}>{label}</Button>)}
      </div>
    </div>
    <div className="mp-context mp-result-head">
      <span><b>{changed} of {participants}</b> voters changed at least one decision.</span>
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={() => exportTotals(data)}><Download/> CSV</Button>
        {children}
      </div>
    </div>
    <div className="mp-legend">
      {choices.map(c => <span key={c}><i className={`option-${c}`}/>{c}</span>)}
    </div>
    <div className="mp-results">
      {data.topics.map((topic,i) => <section className="card" key={i}>
        <div className="mp-between"><h2>{proposals[i].topic}</h2><span>{topic.changed} changed</span></div>
        {rounds.map(round => {
          const tally = topic[round];
          const {passed,agreement} = outcome(tally);
          return <div className="mp-tally" key={round}>
            <div className="mp-between">
              <b>{round === "before" ? "Before" : "After"}</b>
              {data.sessions === 1 && <span className={passed ? "mp-adopted" : ""}>{passed ? "Adopted" : "Not adopted"}</span>}
            </div>
            <div className="mp-stack">
              {choices.map(c => tally[c] > 0 && <span className={`option-${c}`} key={c}
                style={{width:`${100*tally[c]/participants}%`}}/>)}
            </div>
            <div className="mp-counts">{choices.map(c => <span key={c}>{c} <b>{tally[c]}</b></span>)}</div>
            <p>{agreement}</p>
          </div>;
        })}
      </section>)}
    </div>
    <div className="mp-alignment card">
      <h2>Votes matching a role cue</h2>
      {(["group","country"] as const).map(k => <span key={k}>
        {k === "group" ? "Group" : "Country"} <b>{alignment.before[k]}/{total}</b><ArrowRight/><b>{alignment.after[k]}/{total}</b>
      </span>)}
    </div>
    <p className="mp-note">{data.sessions > 1 ? "Counts pool completed sessions in this room; repeat visitors count again." : "More For than Against passes a proposal. Ties do not pass."} Consensus means at least 80% chose the same option; clear majority means 60% to under 80%. Abstentions count toward agreement.</p>
    <p className="mp-note">These fictional scenarios illustrate choices in a small group. They cannot show what caused the changes in Parliament.</p>
  </>;
}
