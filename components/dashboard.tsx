"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, CalendarDays, ChartColumn, ChevronLeft, ChevronRight, Download,
  Layers3, LayoutGrid, ListFilter, Search, UsersRound, Vote as Ballot,
} from "lucide-react";
import {
  compare, csv, cutoff, dateLabel, groups, metrics, num, pct, summarize,
  type Group, type Metric, type Topic, type Vote,
} from "@/lib/votes";
import { Comparison, Delta, Distribution, StatCards, Trends, type Selection } from "./charts";
import { Methodology, Picker } from "./controls";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NotebookAnalysis } from "./analysis";
import { analysis, analysisCsv, scopes, type Scope } from "@/lib/analysis";

const pages = [
  { name: "Analysis", icon: ChartColumn, title: "Voting analysis",
    description: "How did MEPs vote before and after Russia’s full-scale invasion of Ukraine on 24 February 2022?" },
  { name: "Overview", icon: LayoutGrid, title: "MEP voting behavior",
    description: "European Parliament votes before and after Russia’s full-scale invasion of Ukraine." },
  { name: "Political groups", icon: UsersRound, title: "Political groups",
    description: "Compare voting patterns across groups before and after 24 February 2022." },
  { name: "Vote explorer", icon: ListFilter, title: "Vote explorer",
    description: "Search roll calls and follow a vote to its original record on HowTheyVote." },
];
const topicOptions = {all: "All topics", Energy: "Energy", Politics: "Politics", Economy: "Economy"};
const groupOptions = {all: "All political groups", ...groups};
const periods = {all: "Both periods", before: "Before invasion", after: "After invasion"};
const pageSize = 12;

function download(contents: string, filename: string) {
  const blob = new Blob(["\uFEFF", contents], {type:"text/csv;charset=utf-8;"});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `eurovote-${filename}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function GroupComparison({votes, metric, change, drill}: {
  votes: Vote[]; metric: Metric; change: (v: Metric) => void; drill: (group: Group) => void;
}) {
  return <section className="card panel">
    <div className="panel-title">
      <h2>Group comparison</h2>
      <Picker label="Group metric" options={metrics} value={metric} change={change} />
    </div>
    <div className="table-wrap">
      <table>
        <thead><tr><th>Political group</th><th>Before</th><th>After</th><th>Change</th><th>Votes cast</th></tr></thead>
        <tbody>
          {(Object.keys(groups) as Group[]).map(key => {
            const {before, after} = compare(votes, key);
            return <tr key={key}>
              <td><Button variant="link" className="px-0" onClick={() => drill(key)}>{groups[key]} <ArrowRight /></Button></td>
              {[before, after].map((s,i) => <td data-label={i ? "After" : "Before"} key={i}>
                <div className="table-rate">
                  {Number.isFinite(s.rates[metric]) && <div><span style={{width:`${s.rates[metric]}%`, opacity: i ? 1 : .44}} /></div>}
                  {pct(s.rates[metric])}
                </div>
              </td>)}
              <td data-label="Change"><Delta value={after.rates[metric] - before.rates[metric]} /></td>
              <td data-label="Votes cast">{num(after.cast + before.cast)}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <p className="note">Select a group to explore its trends. Non-attached members have no group cohesion score.</p>
  </section>;
}

function Results({ votes, group }: Selection) {
  const [page, setPage] = useState(0);
  const from = page * pageSize;
  if (!votes.length) return <p className="empty">No roll calls match. Try a different title or period.</p>;
  return <>
    <div className="table-wrap">
      <table className="results">
        <thead><tr><th>Vote</th><th>Date</th><th>Topic</th><th>For</th><th>Against</th><th>Abstain</th></tr></thead>
        <tbody>{votes.slice(from, from + pageSize).map(v => {
          const s = summarize([v], group);
          return <tr key={v.id}>
            <td><a href={`https://howtheyvote.eu/votes/${v.id}`} target="_blank" rel="noreferrer">
              {v.title} <ArrowUpRight size={14} className="inline" /></a>
              <small>#{v.id}{v.detail && ` · ${v.detail}`}</small></td>
            <td data-label="Date">{dateLabel(v.date)}</td><td data-label="Topic">{v.topics.join(", ")}</td>
            <td data-label="For">{s.yes}</td><td data-label="Against">{s.no}</td><td data-label="Abstain">{s.abstain}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="pagination">
      <span>{num(from + 1)}–{num(Math.min(from + pageSize, votes.length))} of {num(votes.length)} votes</span>
      <Button variant="outline" disabled={!page} onClick={() => setPage(page-1)}><ChevronLeft /> Previous</Button>
      <Button variant="outline" disabled={from + pageSize >= votes.length} onClick={() => setPage(page+1)}>Next <ChevronRight /></Button>
    </div>
  </>;
}

export function Dashboard() {
  const [page, setPage] = useState(0);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // The complete notebook summaries render immediately. Only the explorer,
  // overview and group drill-down require the much larger roll-call file.
  async function navigate(index: number) {
    setPage(index);
    if (index === 0 || votes.length || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("/votes.json");
      if (!response.ok) throw new Error();
      const rows = await response.json();
      if (!Array.isArray(rows) || !rows.length) throw new Error();
      setVotes(rows);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [group, setGroup] = useState<Group | "all">("all");
  const [metric, setMetric] = useState<Metric>("yes");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<keyof typeof periods>("all");
  const [scope, setScope] = useState<Scope>("full");
  const isAnalysis = page === 0;
  const bothTerms = !isAnalysis || scope === "full";
  const filtered = useMemo(() => topic === "all" ? votes : votes.filter(v => v.topics.includes(topic)), [votes, topic]);
  const results = useMemo(() => {
    if (page !== 3) return filtered;
    const q = query.trim().toLowerCase();
    return filtered.filter(v => (group === "all" || v.groups[group]) &&
      (period === "all" || (v.date < cutoff) === (period === "before")) &&
      `${v.title} ${v.detail} ${v.id}`.toLowerCase().includes(q)).reverse();
  }, [page, filtered, period, query, group]);
  const activeMetric = group === "NI" && metric === "unity" ? "yes" : metric;
  const selection = { votes: filtered, group, topic };
  function exportResults() {
    if (isAnalysis) {
      download(analysisCsv(analysis[scope]), `analysis-${scope}`);
      return;
    }
    if (page === 2) {
      const rows = (Object.keys(groups) as Group[]).map(key => {
        const {before, after} = compare(filtered, key);
        return [key, metric, before.rates[metric], after.rates[metric],
          after.rates[metric] - before.rates[metric], before.cast + after.cast]
          .map(v => Number.isNaN(v) ? "" : v).join(",");
      });
      download(["group,metric,before_pct,after_pct,change_pp,votes_cast", ...rows].join("\r\n"), `groups-${topic}-${metric}`);
    } else {
      const filters = [topic, group, page === 3 && period, page === 3 && query.trim() && "search"];
      const name = filters.filter(v => v && v !== "all").join("-") || "all";
      download(csv(results, group), name);
    }
  }

  return <>
    <header>
      <div className="container-shell topbar">
        <div className="brand"><Image src="/eurovote.svg" width={40} height={31} alt="" />EuroVote</div>
        <nav aria-label="Dashboard">
          {pages.map(({name, icon: Icon}, i) =>
            <Button key={name} variant="ghost" aria-current={page === i ? "page" : undefined}
              onClick={() => navigate(i)}><Icon />{name}</Button>
          )}
          <Link href="/simulation" className="simulation-link" aria-label="Mini Parliament simulation">
            <Ballot/> <span>Mini Parliament</span><span>Simulate</span>
          </Link>
        </nav>
        <div className="actions">
          <Methodology isAnalysis={isAnalysis} />
          <Button className="export" disabled={!isAnalysis && !results.length} onClick={exportResults}>
            <Download />Export CSV
          </Button>
        </div>
      </div>
    </header>
    <main className="container-shell">
      <div className="intro">
        <div>
          <div className="title">
            <h1>{pages[page].title}</h1>
            <span><CalendarDays size={14} />2019 – {bothTerms ? "2026" : "2024"}</span>
          </div>
          <p>{pages[page].description}</p>
        </div>
        {isAnalysis ? <div className="switcher scopes" role="group" aria-label="Parliamentary terms">
          {(Object.keys(scopes) as Scope[]).map(key =>
            <Button key={key} size="sm" variant="ghost" aria-pressed={scope === key} onClick={() => setScope(key)}>
              {scopes[key]}
            </Button>)}
        </div> : <div className="filters">
          <Picker label="Topic" value={topic} options={topicOptions} change={setTopic} icon={Layers3} />
          {page !== 2 && <Picker label="Political group" value={group} options={groupOptions} change={setGroup} icon={UsersRound} />}
        </div>}
      </div>
      {!isAnalysis && loading && <p className="empty" role="status">Loading roll calls…</p>}
      {!isAnalysis && failed && <p className="empty" role="alert">Could not load roll calls. <Button variant="link" onClick={() => navigate(page)}>Try again</Button></p>}
      {page === 1 && votes.length > 0 && <>
        <StatCards {...selection} />
        <div className="charts">
          <Trends key={topic} {...selection} metric={activeMetric} change={setMetric} />
          <Distribution {...selection} />
        </div>
        <Comparison {...selection} metric={activeMetric} />
      </>}
      {page === 2 && votes.length > 0 && <GroupComparison votes={filtered} metric={metric} change={setMetric}
        drill={g => { setGroup(g); setPage(1); }} />}
      {page === 3 && votes.length > 0 && <section className="card panel">
        <div className="panel-title search-tools">
          <div className="search"><Search size={17} />
            <Input type="search" value={query} placeholder="Search title or vote ID" aria-label="Search title or vote ID"
              onChange={e => setQuery(e.target.value)} />
          </div>
          <Picker label="Period" options={periods} value={period} change={setPeriod} />
        </div>
        <Results key={`${topic}-${period}-${query}-${group}`} votes={results} group={group} />
      </section>}
      {isAnalysis && <NotebookAnalysis data={analysis[scope]} />}
      <footer><span>Source: <a href="https://howtheyvote.eu/data" target="_blank" rel="noreferrer">HowTheyVote.eu <ArrowUpRight size={13} /></a></span>
        <span>{bothTerms ? "9th & 10th" : "9th"} European Parliament · MIAGE 2IS</span>
      </footer>
    </main>
  </>;
}
