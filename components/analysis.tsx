import { useState } from "react";
import { ArrowRight, ChartColumn, Globe2, UsersRound, Flag, Map } from "lucide-react";
import { alignmentTopics, attributes, periodNames, policies, rate, windows, type Analysis } from "@/lib/analysis";
import { num, pct } from "@/lib/votes";
import { Delta, Dot } from "./charts";
import { Button } from "./ui/button";
import { Hint, Picker } from "./controls";
import { GroupsAndCountries, RussiaUkraine } from "./insights";

const periodColors = { before: "#9bbcfb", after: "#245ce5" };
const positions = [
  ["yes", "For", "#2864ef"],
  ["no", "Against", "#e95e5a"],
  ["abstain", "Abstain", "#eeaa29"],
] as const;

function PeriodKey() {
  return <div className="analysis-key">{windows.map(period =>
    <span key={period}><Dot color={periodColors[period]} />{periodNames[period]}</span>)}</div>;
}

function Agenda({ data }: { data: Analysis }) {
  const [share, setShare] = useState(false);
  const value = (period: typeof windows[number], topic: typeof policies[number]) => {
    const n = data[period].rows[topic].calls;
    return share ? rate(n, data[period].calls) : n;
  };
  const step = share ? 10 : 1000;
  const largest = Math.max(...policies.flatMap(topic => windows.map(period => value(period, topic))));
  const ceiling = Math.ceil(largest / step) * step;
  const label = (n: number) => share ? pct(n) : num(n);
  return <section className="card panel">
    <div className="panel-title">
      <h2>Roll calls by topic <Hint text="The same roll call can have more than one topic. Share divides each topic count by all roll calls in that period." /></h2>
      <div className="switcher">
        {["Count", "Share"].map((name, i) =>
          <Button key={name} size="sm" variant="ghost" aria-pressed={share === !!i} onClick={() => setShare(!!i)}>{name}</Button>)}
      </div>
    </div>
    <PeriodKey />
    <div className="volume">
      {Array.from({length: ceiling / step + 1}, (_, i) => <div className="grid-line" key={i}
        style={{bottom:`${rate(i * step, ceiling)}%`}}><span>{share ? `${i * step}%` : num(i * step)}</span></div>)}
      {policies.map(topic => <div className="volume-set" key={topic}>
        {windows.map(p => <div key={p} style={{height:`${rate(value(p, topic), ceiling)}%`,background:periodColors[p]}}>
          <span><span className="sr-only">{periodNames[p]}: </span>{label(value(p, topic))}</span>
        </div>)}
        <b>{topic}</b>
      </div>)}
    </div>
    <p className="note">Topics overlap. Select Share to account for the different numbers of roll calls in each period.</p>
  </section>;
}

function Related({ data }: { data: Analysis }) {
  const shares = windows.map(p => rate(data[p].related, data[p].calls));
  return <section className="card panel related">
    <div className="panel-title">
      <h2>Russia / Ukraine <Hint text="All roll calls flagged by the notebook’s geography, subject, keyword or title rules, including Belarus. A flag is not a position on the invasion." /></h2>
      <Delta value={shares[1] - shares[0]} />
    </div>
    <div className="analysis-key">
      <span><Dot color="#245ce5" />Related</span><span><Dot color="#dfe7f6" />Other roll calls</span>
    </div>
    <div className="rings">
      {windows.map((p, i) => <div key={p}>
        <div className="ring" style={{background:`conic-gradient(#245ce5 ${shares[i]}%, #e5ecf9 0)`}}>
          <strong>{pct(shares[i])}</strong>
        </div>
        <b>{periodNames[p]}</b>
        <span>{num(data[p].related)} of {num(data[p].calls)}</span>
      </div>)}
    </div>
    <p className="note">The share of all roll calls tagged for Russia, Ukraine or Belarus grew from {pct(shares[0])} to {pct(shares[1])}.</p>
  </section>;
}

function Alignment({ data }: { data: Analysis }) {
  const [topic, setTopic] = useState<typeof alignmentTopics[number]>("Overall");
  const [match, setMatch] = useState(true);
  const rows = windows.map(p => data[p].rows[topic]);
  const gap = (r: typeof rows[number]) => rate(r.group - r.country, r.cast);
  return <section className="card panel alignment">
    <div className="panel-title">
      <h2>Political group or country? <Hint text="For each roll call, compare the MEP’s position to the most common position in their group and separately in their national delegation. Both can match." /></h2>
      <div className="analysis-tools">
        <Picker label="Alignment topic" options={{Overall:"All topics", Energy:"Energy", Economy:"Economy", Politics:"Politics"}} value={topic} change={setTopic} />
        <div className="switcher">
          {["Aligned","Differed"].map((label,i) =>
            <Button key={label} size="sm" variant="ghost" aria-pressed={match === !i} onClick={() => setMatch(!i)}>{label}</Button>)}
        </div>
      </div>
    </div>
    <div className="alignment-grid">
      {(["group","country"] as const).map(key => {
        const Icon = key === "group" ? UsersRound : Globe2;
        const values = rows.map(r => rate(match ? r[key] : r.cast - r[key], r.cast));
        return <div key={key}>
          <h3><Icon size={18} />{key === "group" ? "Political group" : "National delegation"}
            <Delta value={values[1] - values[0]}/></h3>
          {windows.map((p,i) => <div className="bar" key={p}>
            {periodNames[p]}<div><span style={{width:`${values[i]}%`,background:periodColors[p]}} /></div>
            <b>{pct(values[i])}</b>
          </div>)}
        </div>;
      })}
    </div>
    <p className="insight"><ChartColumn size={17} /> Group alignment exceeded country alignment by {gap(rows[0]).toFixed(1)} percentage points before the invasion and {gap(rows[1]).toFixed(1)} points after.</p>
  </section>;
}

function Choices({ data }: { data: Analysis }) {
  return <section className="card panel choices">
    <div className="panel-title"><h2>How MEPs voted</h2>
      <Hint text="Share of individual votes cast on each topic, including amendments. For means in favor of the specific item, not support for Ukraine." />
    </div>
    <div className="analysis-key">{positions.map(([key, name, color]) =>
      <span key={key}><Dot color={color}/>{name}</span>)}</div>
    {policies.map(topic => <div className="choice" key={topic}>
      <h3>{topic}</h3>
      {windows.map(p => {
        const row = data[p].rows[topic];
        return <div className="choice-row" key={p}>
          {periodNames[p]}
          <div className="stack" aria-hidden>{positions.map(([key,,color]) =>
            <span key={key} style={{background:color,width:`${rate(row[key], row.cast)}%`}} />)}</div>
          <div className="choice-labels">{positions.map(([key, name, color]) =>
            <span key={key} title={`${name}: ${num(row[key])} of ${num(row.cast)}`}><Dot color={color}/>
              <span className="sr-only">{name}: </span>{pct(rate(row[key], row.cast))}</span>)}</div>
        </div>;
      })}
    </div>)}
    <p className="note">Excludes non-voters. A “For” vote applies to the proposal or amendment on the floor.</p>
  </section>;
}

const signs = {all: "All values", positive: "Positive", negative: "Negative"};
const shortNames = ["Energy", "Economy", "Politics", "RU/UA", "Final", "Group", "Country"];

function Matrix({ data }: { data: Analysis }) {
  const [sign, setSign] = useState<keyof typeof signs>("all");
  const [pair, setPair] = useState([5, 6]);
  const [a,b] = pair;
  return <section className="card panel matrix-panel">
    <div className="panel-title">
      <h2>Voting correlations <Hint text="Pearson correlation between two yes/no indicators over all cast MEP votes in the three topics. Select a cell to see the variables. Correlation does not imply causation." /></h2>
      <Picker label="Correlation sign" value={sign} options={signs} change={s => {
        setSign(s); setPair(s === "negative" ? [1,2] : [5,6]);
      }} />
    </div>
    <div className="matrix">
      <span />
      {shortNames.map(name => <b key={name}>{name}</b>)}
      {data.correlations.map((row, i) => <div key={i} className="contents">
        <b>{shortNames[i]}</b>
        {row.map((r, j) => {
          if ((sign === "positive" && r < 0) || (sign === "negative" && r >= 0)) return <span key={j} />;
          const color = r < 0 ? "#2257bd" : "#c0383f";
          return <Button key={j} size="sm" variant="ghost" aria-pressed={a === i && b === j}
            aria-label={`${attributes[i]} and ${attributes[j]}: ${r.toFixed(3)}`}
            style={{background:`color-mix(in srgb, ${color} ${Math.abs(r)*96 + 4}%, #f5f7fb)`,color:Math.abs(r) > .65 ? "white" : "#182641"}}
            onClick={() => setPair([i,j])}>{r.toFixed(3)}</Button>;
        })}
      </div>)}
    </div>
    <div className="scale">−1 <i/> +1</div>
    <p className="correlation-detail">{attributes[a]} <ArrowRight size={14}/> {attributes[b]}
      <b>r = {data.correlations[a][b].toFixed(3)}</b></p>
  </section>;
}

const sections = [
  {label: "Voting patterns", icon: ChartColumn},
  {label: "Groups & countries", icon: Map},
  {label: "Russia / Ukraine", icon: Flag},
];

export function NotebookAnalysis({data}: {data: Analysis}) {
  const [section, setSection] = useState(0);
  const total = data.before.rows.Overall.calls + data.after.rows.Overall.calls;
  const cast = data.before.rows.Overall.cast + data.after.rows.Overall.cast;
  return <div className="analysis">
    <div className="analysis-nav">
      <div role="group" aria-label="Analysis section">
        {sections.map(({label, icon: Icon},i) => <Button key={label} variant="ghost"
          aria-pressed={section === i} onClick={() => setSection(i)}><Icon/>{label}</Button>)}
      </div>
      <span>{num(total)} topic roll calls · {num(cast)} votes cast</span>
    </div>
    {section === 0 && <>
      <div className="agenda"><Agenda data={data} /><Related data={data} /></div>
      <Alignment data={data} />
      <div className="breakdown"><Choices data={data} /><Matrix data={data} /></div>
    </>}
    {section === 1 && <GroupsAndCountries data={data}/>}
    {section === 2 && <RussiaUkraine data={data}/>}
    <p className="note">Analysis by Silla and Dyland · MIAGE 2IS. These comparisons describe voting patterns, not what caused them.</p>
  </div>;
}
