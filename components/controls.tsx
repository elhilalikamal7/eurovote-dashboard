import { BookOpen, Info, type LucideIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Button } from "./ui/button";

export function Picker<K extends string>({ label, options, value, change, icon: Icon }: {
  label: string; options: Partial<Record<K, string>>; value: K;
  change: (v: K) => void; icon?: LucideIcon;
}) {
  return <Select items={options} value={value} onValueChange={v => v && change(v)}>
    <SelectTrigger className="picker" aria-label={`${label}: ${options[value]}`}>
      {Icon && <Icon />}<SelectValue />
    </SelectTrigger>
    <SelectContent align="end" alignItemWithTrigger={false} className="w-max min-w-(--anchor-width) p-1">
      {(Object.keys(options) as K[]).map(key =>
        <SelectItem value={key} key={key} className="cursor-pointer px-3 py-2 pr-9 text-[13px]">{options[key]}</SelectItem>
      )}
    </SelectContent>
  </Select>;
}

export function Hint({ text }: { text: string }) {
  return <Tooltip>
    <TooltipTrigger className="hint" aria-label={text}><Info size={15} /></TooltipTrigger>
    <TooltipContent className="max-w-64 leading-5">{text}</TooltipContent>
  </Tooltip>;
}

export function Methodology({ isAnalysis }: { isAnalysis: boolean }) {
  return <Dialog>
    <DialogTrigger render={<Button variant="ghost" className="method" aria-label="Methodology" />}>
      <BookOpen /><span>Methodology</span>
    </DialogTrigger>
    <DialogContent className="method-dialog sm:max-w-xl">
      <DialogTitle className="text-xl font-semibold">Methodology</DialogTitle>
      <DialogDescription>{isAnalysis ? "Term Project · Notebook analysis" : "How we compare voting behavior in the 9th European Parliament"}</DialogDescription>
      <section>
        <h3>From the chamber to the dashboard</h3>
        <p>MEPs vote in plenary on texts, paragraphs and amendments. For roll calls, Parliament publishes individual positions. <a href="https://github.com/HowTheyVote/data/releases/tag/2026-12-12" target="_blank" rel="noreferrer">HowTheyVote.eu</a> links these records to political groups and legislative subjects. We aggregate by roll call and group at the time of the vote.</p>
        {isAnalysis ? <>
          <h3>Two ways to compare periods</h3>
          <p>“Both terms” reproduces the notebook: 11,962 roll calls before Russia’s full-scale invasion of Ukraine and 14,000 from 24 February 2022 through the December 2026 data release. “9th term only” stops before 16 July 2024 to exclude the newly elected Parliament. Neither comparison isolates the effect of the invasion.</p>
          <h3>Roll calls versus member votes</h3>
          <p>Russia / Ukraine uses all roll calls. It flags Russia, Ukraine or Belarus by geographic tag, EuroVoc keyword, relations with Russia code or title. The remaining charts use the three topic flags. Energy includes OEIL 3.60 and energy keywords. Economy adds industry, trade, budget and other economic subjects to code 5. Politics includes citizenship, international relations and EU institutions.</p>
          <p>Unlike Overview, even “9th term only” uses these broader categories. Each roll call counts in every applicable topic but only once in the overall alignment and correlation results.</p>
          <h3>Alignment and correlations</h3>
          <p>For, against and abstention count as votes cast. For each roll call the notebook picks a most frequent choice in each political group and country, including the member’s own vote. Ties use the notebook’s first top-ranked choice. A different vote is not necessarily opposition.</p>
          <p>As in the notebook, non-attached MEPs form one comparison category, and ID and PfE share a label. These are analytical conventions, not claims of party continuity or a common political position. Country alignment measures agreement with other MEPs, not national interest.</p>
          <p>The matrix uses Pearson correlations on seven binary indicators for cast votes. RU/UA is the geographic flag, Final denotes a main vote, and Group and Country denote alignment. Positive and negative views mask entries of the opposite sign. Changes are in percentage points (pp).</p>
        </> : <>
        <h3>Two periods, one parliamentary term</h3>
        <p>Before: 2 July 2019 – 23 February 2022. After: 24 February 2022 – 15 July 2024. The cutoff marks Russia’s full-scale invasion of Ukraine. Keeping one term reduces the effect of the 2024 elections. The proposals and membership still change, so these differences do not establish causation.</p>
        <h3>What counts as a topic?</h3>
        <p>We use Legislative Observatory (OEIL) codes and their subcategories: Energy policy (3.60), Politics — common foreign and security policy (6.10), and Economics — economic and monetary system (5). A roll call can belong to multiple topics but counts only once in combined totals.</p>
        <h3>Reading the charts</h3>
        <p>Votes cast include for, against and abstention. Participation divides votes cast by all member records, including “did not vote”. A vote in favor supports the specific item on the floor, not necessarily the final law or a position on Ukraine.</p>
        <p>Cohesion is the sum of the largest position counts for each group on each roll call divided by all affiliated votes cast. Non-attached MEPs have no group, so they are excluded from cohesion only.</p>
        <p>Trend points use up to 50 preceding roll calls per topic, sampled every two months. A window can span the cutoff. The comparison bars use the actual dates, with no smoothing. Changes are in percentage points (pp). Summary sparklines show calendar quarters. The dotted chamber shows proportions, not seats.</p>
        </>}
      </section>
    </DialogContent>
  </Dialog>;
}
