"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, CircleCheck, CircleMinus, Clock3, Coins, Globe2, Laptop,
  LoaderCircle, Play, RotateCcw, UsersRound, Vote, X, Zap,
} from "lucide-react";
import { choices, codePattern, cues, maxSeats, proposals, roles, type Action, type Choice, type RoomView } from "@/lib/parliament";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";
import { useRoom } from "./use-room";
import { SessionResults } from "./session-results";

type Controls = {send: (action: Action, code?: string) => void; busy: boolean};
type Props = Controls & {room: RoomView};
const topicIcons = [Zap, Coins, Globe2];
const choiceIcons = [Check, X, CircleMinus];

function Confirm({label, detail, confirm, disabled}: {
  label: string; detail: string; confirm: () => void; disabled: boolean;
}) {
  return <Dialog>
    <DialogTrigger render={<Button variant="ghost" disabled={disabled} />}>{label}</DialogTrigger>
    <DialogContent>
      <DialogTitle>{label}?</DialogTitle>
      <DialogDescription>{detail}</DialogDescription>
      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="outline" />}>Go back</DialogClose>
        <DialogClose render={<Button onClick={confirm} />}>{label}</DialogClose>
      </div>
    </DialogContent>
  </Dialog>;
}

function Entrance({send,busy}: Controls) {
  const [code, setCode] = useState("");
  return <>
    <section className="mp-welcome">
      <div>
        <div className="mp-kicker"><Vote/>Live voting simulation</div>
        <h1>Mini Parliament</h1>
        <p>Would you vote differently after the invasion? Take an MEP’s seat and vote on the same three proposals twice.</p>
        <div className="mp-meta"><span><Clock3/> About 1 minute</span><span><UsersRound/> 2–5 voters</span></div>
      </div>
      <Image src="/chamber.svg" width={490} height={305} alt="" priority />
    </section>
    <div className="mp-entry">
      <section className="card">
        <h2><Laptop/>Host a session</h2>
        <p>Set up the room on one device. You can vote too, or just present the results.</p>
        <Button className="mp-primary" disabled={busy} onClick={() => send({type:"create"})}>Create room <ArrowRight/></Button>
      </section>
      <form className="card" onSubmit={e => { e.preventDefault(); if (codePattern.test(code)) send({type:"join"},code); }}>
        <h2><UsersRound/>Join a room</h2>
        <p>Enter the code on the host’s screen. Use one tablet or computer per voter.</p>
        <div>
          <Input aria-label="Room code" placeholder="Room code" value={code} maxLength={6} autoComplete="off"
            autoCapitalize="characters" spellCheck={false}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""))}/>
          <Button disabled={busy || !codePattern.test(code)} type="submit">Join room <ArrowRight/></Button>
        </div>
        {code.length === 6 && !codePattern.test(code) && <p role="alert">Check the code. It cannot contain 0, 1, I or O.</p>}
      </form>
    </div>
    <p className="mp-note">No names or accounts. Proposals and role cues are fictional. Visitor votes stay separate from Parliament’s records.</p>
  </>;
}

function Seats({room,send,busy}: Props) {
  const lobby = room.phase === "lobby";
  const submitted = room.seats.filter(s => s.voted).length;
  return <div className="mp-seats card">
    <div className="mp-between">
      <h2>{lobby ? "Voters" : "Ballots in"}</h2>
      <b aria-live="polite">{lobby ? `${room.seats.length} / ${maxSeats} seats` : `${submitted} of ${room.seats.length}`}</b>
    </div>
    {room.seats.map(({role,voted}) => <div key={role} className="mp-seat">
      <span className={`mp-number seat-${role}`}>{role+1}</span>
      <strong>{roles[role].group}</strong>
      <span>{roles[role].country}</span>
      {role === room.role && <em>You</em>}
      {!lobby && (voted ? <CircleCheck className="mp-in" aria-label="Submitted"/> : <Clock3 aria-label="Voting"/>)}
      {room.host && role !== room.role && (lobby || (!voted && room.seats.length > 2)) &&
        <Confirm label={`Remove ${roles[role].country}`} disabled={busy}
          detail="This device will lose its seat. Any unfinished votes from it will not count."
          confirm={() => send({type:"remove",role,revision:room.revision})}/>}
    </div>)}
    {!room.seats.length && <p>Waiting for voters to join…</p>}
  </div>;
}

function Lobby(props: Props) {
  const {room,send,busy} = props;
  const participating = room.role !== null;
  return <div className="mp-lobby">
    <section>
      <div className="mp-kicker">Session {room.sessionNumber} · Lobby</div>
      <h1>{room.host ? "Invite your voters" : "You’re in!"}</h1>
      <p>{room.host ? "Open Mini Parliament on each device and enter this room code." : "Your role is highlighted. Voting starts on all screens when the host is ready."}</p>
      <div className="mp-code">{room.code}</div>
      {room.host ? <>
        <div className="switcher" role="group" aria-label="Host device">
          {["Host & vote","Present only"].map((label,i) =>
            <Button key={label} variant="ghost" aria-pressed={participating === !i}
              disabled={busy || (!i && !participating && room.seats.length === maxSeats)}
              onClick={() => { if (participating === !!i) send({type:"toggleHost",revision:room.revision}); }}>{label}</Button>)}
        </div>
        <Button className="mp-primary" disabled={busy || room.seats.length < 2}
          onClick={() => send({type:"start",revision:room.revision})}><Play/> Start voting</Button>
        {room.seats.length < 2 && <p className="mp-note">At least two voters are needed.</p>}
      </> : <Button disabled={busy} variant="outline" onClick={() => send({type:"leave"})}>Leave room</Button>}
    </section>
    <Seats {...props}/>
  </div>;
}

function RoundScreen(props: Props) {
  const {room,busy,send} = props;
  const [answers, setAnswers] = useState<(Choice | null)[]>(() => proposals.map(() => null));
  const before = room.phase === "before";
  const seat = room.role;
  const count = answers.filter(Boolean).length;
  const waiting = room.submitted || seat === null;
  return <>
    <div className="mp-round">
      <div>
        <div className="mp-kicker">Round {before ? "1" : "2"} of 2</div>
        <h1>{before ? "Before the invasion" : "After the invasion"}</h1>
      </div>
      {seat !== null && <div className="mp-role"><span className={`mp-number seat-${seat}`}>{seat+1}</span>
        {roles[seat].group} · {roles[seat].country}</div>}
    </div>
    <div className={`mp-context ${before ? "" : "mp-after"}`}>
      {before ? <><b>2021.</b> Imagine you’re an MEP. Your group and country disagree. Their positions are fictional. You decide.</>
        : <><b>24 February 2022.</b> Russia launches its full-scale invasion of Ukraine. Energy supplies and prices are uncertain. Vote again on the same proposals.</>}
    </div>
    {waiting ? <div className="mp-wait">
      <section>
        {room.submitted ? <CircleCheck/> : <Vote/>}
        <h2>{room.submitted ? "Ballot submitted" : "Voting is open"}</h2>
        <p>{before ? "Round two starts" : "Results appear"} automatically when everyone has voted.</p>
      </section>
      <Seats {...props}/>
    </div> : <>
      <div className="mp-ballot">
        {proposals.map(({topic,text},i) => {
          const Icon = topicIcons[i];
          const cue = cues(seat,i);
          return <section key={topic} className="card">
            <div>
              <h2><Icon/>{topic}</h2>
              <p>{text}</p>
              <span className="mp-cues">Group: <b>{cue.group}</b> · Country: <b>{cue.country}</b></span>
            </div>
            <div className="mp-options" role="group" aria-label={topic}>
              {choices.map((choice,j) => {
                const Symbol = choiceIcons[j];
                return <Button key={choice} disabled={busy} variant="outline" className={`option-${choice}`}
                  aria-pressed={answers[i] === choice} onClick={() => setAnswers(old => old.map((a,k) => k === i ? choice : a))}>
                  <Symbol/>{choice}
                </Button>;
              })}
            </div>
          </section>;
        })}
      </div>
    </>}
    <div className={waiting ? "mp-actions" : "mp-send"}>
      {room.host && <Confirm label="Restart in lobby" detail="Discard this unfinished session only. Previous results and seats will stay."
        disabled={busy} confirm={() => send({type:"cancel",revision:room.revision})}/>}
      {!waiting && <>
        <span>{count} of 3 selected</span>
        <Button className="mp-primary" disabled={busy || count !== proposals.length}
          onClick={() => send({type:"submit", session:room.session, round:before ? "before" : "after", ballot:answers as Choice[]})}>
          Submit ballot <ArrowRight/>
        </Button>
      </>}
    </div>
  </>;
}

export function MiniParliament() {
  const controls = useRoom();
  const {room,send,busy,error,restoring,offline,forget} = controls;
  return <div className="mp">
    <header>
      <div className="container-shell mp-between">
        <Link href="/" className="brand"><Image src="/eurovote.svg" width={40} height={31} alt=""/>EuroVote</Link>
        {room && <div className="mp-status"><i/>Room {room.code} · {room.host ? "Host" : "Voter"}</div>}
        <div className="flex items-center gap-3">
          {room?.host && (room.phase === "lobby" || room.phase === "results") &&
            <Confirm label="Close room" detail="This ends the room on every device and deletes its results. Use Next session to keep the totals."
              disabled={busy} confirm={() => send({type:"close",revision:room.revision})}/>}
          <Link className="mp-back" href="/"><ArrowLeft/> Dashboard</Link>
        </div>
      </div>
    </header>
    <main className="mp-shell">
      {error && <p className="mp-warning" role="alert">{error}</p>}
      {offline && <div className="mp-warning" role="status">Reconnecting to your room…
        <Button variant="link" onClick={forget}>Return to start</Button></div>}
      {restoring ? <p className="mp-loading"><LoaderCircle className="animate-spin"/>Opening Mini Parliament…</p>
        : !room ? <Entrance {...controls}/>
        : room.phase === "lobby" ? <Lobby {...controls} room={room}/>
        : room.results ? <>
          <SessionResults results={room.results}>
            {room.host && <Button disabled={busy} onClick={() => send({type:"next",revision:room.revision})}>
              <RotateCcw/> Next session</Button>}
          </SessionResults>
          {!room.host && <p className="mp-note">The host can start a new session on these devices.</p>}
        </>
        : <RoundScreen key={`${room.session}-${room.phase}`} {...controls} room={room}/>}
    </main>
  </div>;
}
