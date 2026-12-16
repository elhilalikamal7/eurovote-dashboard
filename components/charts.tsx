import { useMemo, useState } from "react";
import { curveMonotoneX, line } from "d3-shape";
import {
  CheckCheck, UsersRound, Vote as Ballot, Hand, Zap, Globe2, ChartNoAxesCombined,
  ArrowDownRight, ArrowUpRight, Minus,
} from "lucide-react";
import {
  colors, compact, compare, cutoff, dateLabel, dates, metrics, num, pct, series, summarize, topics,
  type Group, type Metric, type Summary, type Topic, type Vote,
} from "@/lib/votes";
import { Button } from "./ui/button";
import { Hint, Picker } from "./controls";

export type Selection = { votes: Vote[]; group: Group | "all" };

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return null;
  const min = Math.min(...finite), range = Math.max(...finite) - min || 1;
  const id = `spark-${color.slice(1)}`;
  const path = line<number>().defined(Number.isFinite).curve(curveMonotoneX)
    .x((_, i) => i * 100 / (values.length - 1)).y(v => 33 - (v - min) * 29 / range);
  return <svg className="spark" viewBox="0 0 100 43" preserveAspectRatio="none" aria-hidden>
    <defs><linearGradient id={id} x2="0" y2="1">
      <stop stopColor={color} stopOpacity=".21" /><stop offset="1" stopColor={color} stopOpacity="0" />
    </linearGradient></defs>
    {finite.length === values.length && <path d={`${path(values)}L100,43H0Z`} fill={`url(#${id})`} />}
    <path d={path(values) ?? ""} fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </svg>;
}

const stats = [
  { name: "Roll-call votes", icon: Ballot, color: "#2865ee", read: (s: Summary) => s.calls, format: num },
  { name: "MEP votes cast", icon: UsersRound, color: "#8550eb", read: (s: Summary) => s.cast, format: compact },
  { name: "Participation rate", icon: Hand, color: "#00a987", read: (s: Summary) => s.rates.turnout, format: pct },
  { name: "Group cohesion", icon: CheckCheck, color: "#ed8a22", read: (s: Summary) => s.rates.unity, format: pct },
];

export function StatCards({ votes, group }: Selection) {
  const total = summarize(votes, group);
  const quarters: Vote[][] = Array.from({ length: 30 }, () => []);
  for (const v of votes) {
    const date = new Date(v.date);
    quarters[(date.getUTCFullYear() - 2019) * 4 + Math.floor(date.getUTCMonth() / 3) - 2].push(v);
  }
  const quarterly = quarters.map(v => summarize(v, group));
  return <div className="stats">
    {stats.map(({name, icon: Icon, color, read, format}) =>
      <div className="card stat" key={name}>
        <div className="stat-label"><span className="tint" style={{color}}><Icon /></span>{name}</div>
        <div className="stat-value" title={read(total).toLocaleString("en-US")}>
          {format(read(total))}
          <Sparkline values={quarterly.map(read)} color={color} />
        </div>
      </div>
    )}
  </div>;
}

export function Dot({ color }: { color: string }) {
  return <i aria-hidden className="dot" style={{background: color}} />;
}

const x = (i: number) => 100 * i / (dates.length - 1);
const marker = x(dates.indexOf(cutoff));

type TopicSelection = Selection & {metric: Metric; topic: Topic | "all"};

export function Trends({votes, group, metric, change, topic: selected}: TopicSelection & {change: (v: Metric) => void}) {
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const data = useMemo(() => (selected === "all" ? topics : [selected]).map(topic => ({
    topic, points: series(votes, topic, group),
  })), [votes, group, selected]);
  const values = data.flatMap(d => d.points.map(p => p.rates[metric])).filter(Number.isFinite);
  const step = Math.max(...values) - Math.min(...values) > 65 ? 20 : 10;
  const min = Math.max(0, Math.floor((Math.min(...values) - 2) / step) * step);
  const max = Math.min(100, Math.ceil((Math.max(...values) + 2) / step) * step);
  const y = (value: number) => 100 * (max - value) / (max - min);
  const path = line<Summary>().defined(p => Number.isFinite(p.rates[metric]))
    .x((_, i) => x(i)).y(p => y(p.rates[metric])).curve(curveMonotoneX);

  return <section className="card trends panel">
    <div className="panel-title">
      <h2>Voting trends <Hint text="Every two months, we look back at the latest 50 roll calls per topic, or all available if fewer. Hover or use the arrow keys to see values." /></h2>
      <Picker label="Trend metric" value={metric} change={change}
        options={group === "NI" ? {yes: metrics.yes, no: metrics.no, abstain: metrics.abstain, turnout: metrics.turnout} : metrics} />
    </div>
    <div className="legend">
      {data.map(({topic}) =>
        <Button key={topic} variant="ghost" size="sm" aria-pressed={focus === topic} disabled={data.length === 1}
          onClick={() => setFocus(focus === topic ? null : topic)}
          style={{opacity: focus && focus !== topic ? .45 : 1}}>
          <Dot color={colors[topic]} />{topic}
        </Button>
      )}
    </div>
    <div className="plot" role="slider" tabIndex={0} aria-label="Voting trends by date"
      aria-valuemin={0} aria-valuemax={dates.length - 1} aria-valuenow={hover ?? 0}
      aria-valuetext={dateLabel(dates[hover ?? 0]) + data.map(d => ` ${d.topic} ${pct(d.points[hover ?? 0].rates[metric])}`).join(",")}
      onPointerMove={e => {
        const rect = e.currentTarget.getBoundingClientRect();
        setHover(Math.round(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * (dates.length - 1)));
      }} onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
      onFocus={() => setHover(h => h ?? 0)}
      onKeyDown={e => {
        if (e.key === "ArrowRight") setHover(Math.min(dates.length - 1, (hover ?? 0) + 1));
        if (e.key === "ArrowLeft") setHover(Math.max(0, (hover ?? 0) - 1));
        if (e.key === "Escape") setHover(null);
      }}>
      {Array.from({length: (max - min) / step + 1}, (_, i) => {
        const value = min + step * i;
        return <div className="grid-line" style={{top:`${y(value)}%`}} key={value}><span>{value}%</span></div>;
      })}
      {[0, 9, 18, 27, 36, 44].map(i =>
        <span key={i} className="x-axis" style={{left:`${x(i)}%`}}>
          {dateLabel(dates[i]).split(" ")[1]} ’{dates[i].slice(2,4)}
        </span>)}
      <div className="marker" style={{left:`${marker}%`}}>
        <span><i />24 Feb 2022</span>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {data.map(({topic, points}) =>
          <path key={topic} d={path(points) ?? ""} fill="none" stroke={colors[topic]}
            opacity={focus && focus !== topic ? .13 : 1}
            strokeWidth="2.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {hover !== null && <>
        <div className="cursor-line" style={{left:`${x(hover)}%`}}>
          {data.map(({topic, points}) => Number.isFinite(points[hover].rates[metric]) &&
            <i key={topic} style={{background:colors[topic], top:`${y(points[hover].rates[metric])}%`}} />)}
        </div>
        <div className="readout" style={x(hover) > 50 ? {right:`${100 - x(hover)}%`} : {left:`${x(hover)}%`}}>
          <b>{dateLabel(dates[hover])}</b>
          {data.map(({topic, points}) => <div key={topic}><Dot color={colors[topic]} />
            {topic} ({points[hover].calls}) <strong>{pct(points[hover].rates[metric])}</strong></div>)}
        </div>
      </>}
    </div>
  </section>;
}

const positions = [
  {key:"yes", name:"For", color:"#3269ed"},
  {key:"no", name:"Against", color:"#f46b65"},
  {key:"abstain", name:"Abstain", color:"#f5b73e"},
] as const;

// Approximate the chamber with equally spaced dots, then fill by angle.
const dots = Array.from({length: 8}, (_, i) => {
  const radius = 76 + i * 11;
  const n = Math.round(Math.PI * radius / 11);
  return Array.from({length:n}, (_, j) => {
    const angle = Math.PI * j / (n - 1);
    return {angle, x: (160 - radius * Math.cos(angle)).toFixed(2), y: (160 - radius * Math.sin(angle)).toFixed(2)};
  });
}).flat().sort((a,b) => a.angle - b.angle);

export function Distribution({ votes, group }: Selection) {
  const [period, setPeriod] = useState<"before" | "after">("after");
  const [highlight, setHighlight] = useState<number | null>(null);
  const s = compare(votes, group)[period];
  return <section className="card distribution panel">
    <div className="panel-title">
      <h2>Vote distribution</h2>
      <div className="switcher">{(["before", "after"] as const).map(p =>
        <Button size="sm" variant="ghost" key={p} aria-pressed={p === period} onClick={() => setPeriod(p)}>{p}</Button>
      )}</div>
    </div>
    {!s.cast ? <p className="empty">No votes cast by this group in this period.</p> : <><div className="arc">
      <svg viewBox="0 0 320 166" aria-hidden>
        {dots.map(({x,y}, i) => {
          const share = (i + .5) / dots.length * 100;
          const index = share < s.rates.yes ? 0 : share < s.rates.yes + s.rates.no ? 1 : 2;
          return <circle key={i} cx={x} cy={y} r="4.35" fill={positions[index].color}
            opacity={highlight === null || highlight === index ? 1 : .18} />;
        })}
      </svg>
      <div>
        <strong>{highlight === null ? compact(s.cast) : pct(s.rates[positions[highlight].key])}</strong>
        {highlight === null ? "Votes cast" : positions[highlight].name}
      </div>
    </div>
    <div className="shares">
      {positions.map(({key, name, color}, i) =>
        <div key={key} onMouseEnter={() => setHighlight(i)} onMouseLeave={() => setHighlight(null)}>
          <span><Dot color={color}/>{name}</span><span>{num(s[key])}</span><strong>{pct(s.rates[key])}</strong>
        </div>)}
    </div></>}
  </section>;
}

const icons = { Energy: Zap, Politics: Globe2, Economy: ChartNoAxesCombined };

export function Delta({value}: {value: number}) {
  if (!Number.isFinite(value)) return <>—</>;
  const change = Number(value.toFixed(1));
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  return <span className={`delta ${change > 0 ? "positive" : change < 0 ? "negative" : ""}`}>
    <Icon size={15} />{change > 0 && "+"}{change.toFixed(1)} pp
  </span>;
}

export function Comparison({votes, group, metric, topic: selected}: TopicSelection) {
  return <section className="card panel compare">
    <div className="panel-title">
      <h2>Before vs. after <Hint text="Unsmoothed shares on either side of 24 February 2022. Changes shown in percentage points." /></h2>
      <span>{metrics[metric]} by topic</span>
    </div>
    <div className="comparisons">
      {(selected === "all" ? topics : [selected]).map(topic => {
        const subset = votes.filter(v => v.topics.includes(topic));
        if (!subset.length) return null;
        const { before, after } = compare(subset, group);
        const Icon = icons[topic];
        return <article key={topic}>
          <h3><span className="tint" style={{color:colors[topic]}}><Icon /></span>{topic}
            <Delta value={after.rates[metric] - before.rates[metric]} /></h3>
          {[before, after].map((s, i) => <div className="bar" key={i}>
            {i ? "After" : "Before"}
            <div>{Number.isFinite(s.rates[metric]) && <span style={{width:`${s.rates[metric]}%`, background:colors[topic], opacity:i ? 1 : .43}} />}</div>
            <b>{pct(s.rates[metric])}</b>
          </div>)}
          <small>{num(before.calls)} roll calls before · {num(after.calls)} after</small>
        </article>;
      })}
    </div>
  </section>;
}
