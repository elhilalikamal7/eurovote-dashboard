import { useState } from "react";
import { agreement, change, finalPositions, periodNames, rate, windows, type Analysis } from "@/lib/analysis";
import boundaries from "@/lib/europe.json";
import { num, pct } from "@/lib/votes";
import { Delta, Dot } from "./charts";
import { Hint, Picker } from "./controls";
import { Button } from "./ui/button";

type Props = {data: Analysis};
const measures = { group: "Political group", country: "National delegation" };
const bands = [
  {color: "#cd5059", label: "−3 pp or less"},
  {color: "#f3a8a0", label: "Above −3 to −1"},
  {color: "#bcc9dc", label: "Within ±1"},
  {color: "#189b83", label: "+1 pp or more"},
];
const band = (pp: number) => bands[pp <= -3 ? 0 : pp <= -1 ? 1 : pp < 1 ? 2 : 3];
const paths: Record<string, string> = boundaries;

function CountryMap({data}: Props) {
  const [metric, setMetric] = useState<keyof typeof measures>("group");
  const [country, setCountry] = useState("Slovenia");
  const options = Object.fromEntries(data.countries.map(c => [c.name, c.name]));
  const selected = data.countries.find(c => c.name === country)!;
  const ranked = [...data.countries].sort((a,b) => change(a[metric]) - change(b[metric]));
  const biggest = ranked[0];
  return <section className="card panel country-map">
    <div className="panel-title">
      <h2>Alignment by country <Hint text="Change in the share of votes matching the most common choice, in percentage points (pp). Select a country for both measures." /></h2>
      <Picker label="Map measure" value={metric} options={measures} change={setMetric}/>
    </div>
    <p className="note">Change after the invasion · {measures[metric].toLowerCase()} match</p>
    <svg viewBox="0 0 530 517" aria-label="Change in alignment across 27 EU countries" role="group">
      <path d={boundaries.background} fill="#edf1f7" stroke="white" />
      {data.countries.map(c => {
        const delta = change(c[metric]);
        const label = `${c.name}: ${delta > 0 ? "+" : ""}${delta} pp`;
        return <path key={c.name} d={paths[c.name]} fill={band(delta).color} stroke="white"
          role="button" aria-label={label} aria-pressed={country === c.name} tabIndex={0}
          onClick={() => setCountry(c.name)}
          onKeyDown={e => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCountry(c.name);
            }
          }}>
          <title>{label}</title>
        </path>;
      })}
      <path d={paths[country]} fill="none" stroke="#193261" strokeWidth={2.5} pointerEvents="none"/>
    </svg>
    <div className="analysis-key">{bands.map(b => <span key={b.color}><Dot color={b.color}/>{b.label}</span>)}</div>
    <div className="country-detail" aria-live="polite">
      <Picker label="Country" value={country} options={options} change={setCountry}/>
      {(Object.keys(measures) as (keyof typeof measures)[]).map(k => <div key={k}>
        <b>{measures[k]}</b><span>{pct(selected[k].before)} → {pct(selected[k].after)}</span>
        <Delta value={change(selected[k])}/>
      </div>)}
    </div>
    <p className="note">{biggest.name} saw the largest drop in {measures[metric].toLowerCase()} alignment ({pct(biggest[metric].before)} to {pct(biggest[metric].after)}). Group matches exclude non-attached MEPs. National matches include them.</p>
  </section>;
}

function Unity({data}: Props) {
  const rows = data.after.groups.filter(g => g.unity !== null);
  const x = (n: number) => `${(n - 70) / 30 * 100}%`;
  return <section className="card panel unity">
    <div className="panel-title">
      <h2>Political group unity <Hint text="For each roll call, take the share voting with their group’s most common position. Average those shares, weighting each roll call equally." /></h2>
    </div>
    <p className="note">Average share voting together across the three topics</p>
    <div className="analysis-key"><span><Dot color="#9bbcfb"/>Before</span><span><Dot color="#245ce5"/>After</span></div>
    <div className="unity-row unity-axis"><span>Group</span><div>{[70,80,90,100].map(t =>
      <span key={t} style={{left:x(t)}}>{t}%</span>)}</div><span>Before</span><span>After</span><span>Change</span></div>
    {rows.map(group => {
      const before = data.before.groups.find(g => g.name === group.name)?.unity;
      const after = group.unity!;
      return <div className="unity-row" key={group.name}>
        <b>{group.name}</b>
        <div aria-hidden>
          {before != null && <>
            <i style={{left:x(Math.min(before,after)),width:`${Math.abs(before-after)/30*100}%`}}/>
            <span style={{left:x(before),background:"#9bbcfb"}}/>
          </>}
          <span style={{left:x(after),background:"#245ce5"}}/>
        </div>
        <span>{pct(before ?? NaN)}</span><strong>{pct(after)}</strong>
        {before == null ? <span aria-label="No earlier comparison">—</span> : <Delta value={after - before}/>}
      </div>;
    })}
    <p className="insight">Unity fell in five of the seven comparable groups. ID / PfE had the largest increase, including when the comparison stops before the 2024 election.</p>
    <p className="note">ID and PfE are combined as in the notebook. {rows.some(g => g.name === "ESN") && "ESN formed in 2024 and has no earlier value."} Non-attached MEPs are excluded.</p>
  </section>;
}

export function GroupsAndCountries({data}: Props) {
  return <div className="breakdown"><Unity data={data}/><CountryMap data={data}/></div>;
}

function Consensus({data}: Props) {
  const [counts, setCounts] = useState(false);
  return <section className="card panel consensus">
    <div className="panel-title">
      <h2>Agreement after the invasion <Hint text="For each roll call, measure the largest share among for, against and abstention. Consensus: at least 80%. Clear majority: 60% to under 80%. Divided: below 60%." /></h2>
      <div className="switcher">{["Share","Count"].map((label,i) =>
        <Button variant="ghost" size="sm" key={label} aria-pressed={counts === !!i} onClick={() => setCounts(!!i)}>{label}</Button>)}</div>
    </div>
    <div className="analysis-key">{agreement.map(([key,label,color]) =>
      <span key={key}><Dot color={color}/>{label}</span>)}</div>
    <div className="breakdown">
      {data.consensus.map(row => <div key={row.name}>
        <h3>{row.name}<span>{num(row.calls)} roll calls</span></h3>
        <div className="stack">{agreement.map(([key,label,color]) =>
          <span key={key} style={{background:color,width:`${rate(row[key],row.calls)}%`}}>
            <span className="sr-only">{label}: </span>{counts ? num(row[key]) : pct(rate(row[key],row.calls))}
          </span>)}</div>
      </div>)}
    </div>
    <p className="note">Among the three topics, related roll calls reached consensus more often. Consensus means at least 80% chose the same option, including against or abstain. A clear majority means 60% to under 80%; divided means under 60%.</p>
  </section>;
}

export function RussiaUkraine({data}: Props) {
  return <>
    <Consensus data={data}/>
    <section className="card panel finals">
      <div className="panel-title">
        <h2>Final votes on Russia / Ukraine <Hint text="Individual votes on whole texts in the three topics flagged for Russia, Ukraine or Belarus. Amendments and non-voters are excluded." /></h2>
        <div className="analysis-key">{finalPositions.map(([key,label,color]) =>
          <span key={key}><Dot color={color}/>{label}</span>)}</div>
      </div>
      <div className="breakdown">
        {windows.map(p => <div key={p}>
          <h3>{periodNames[p]} the invasion <span>{data[p].finalCalls} final votes</span></h3>
          {data.after.groups.map(({name}) => {
            const row = data[p].groups.find(g => g.name === name);
            if (!row) return <div className="final-row" key={name}><b>{name}</b>Not yet formed</div>;
            const cast = row.yes + row.no + row.abstain;
            return <div className="final-row" key={name}>
              <b>{name}</b>
              <div className="stack" aria-hidden>{finalPositions.map(([k,,color]) =>
                <span key={k} style={{background:color,width:`${rate(row[k],cast)}%`}} />)}</div>
              <div className="choice-labels">{finalPositions.map(([k,label,color]) =>
                <span key={k} title={`${label}: ${num(row[k])} of ${num(cast)}`}><Dot color={color}/>
                  <span className="sr-only">{label}: </span>{pct(rate(row[k],cast))}</span>)}</div>
            </div>;
          })}
        </div>)}
      </div>
      <p className="insight">ECR’s share of votes in favor fell sharply. The earlier comparison covers only {data.before.finalCalls} final votes. These texts include sanctions, aid, energy and human rights, so a “For” vote is not a direct measure of support for Ukraine.</p>
    </section>
  </>;
}
