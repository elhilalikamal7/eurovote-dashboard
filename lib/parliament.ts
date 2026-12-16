export const proposals = [
  { topic: "Energy", text: "Should EU countries buy gas together instead of negotiating separately?" },
  { topic: "Economy", text: "Should each country pay into an EU fund to help households with rising prices?" },
  { topic: "Politics", text: "Should a majority of EU countries be able to approve sanctions without unanimity?" },
];

export const roles = [
  { group: "EPP", country: "France" },
  { group: "S&D", country: "Germany" },
  { group: "Greens/EFA", country: "Spain" },
  { group: "ECR", country: "Poland" },
  { group: "Renew", country: "Italy" },
];
export const choices = ["For", "Against", "Abstain"] as const;
export type Choice = typeof choices[number];
export type Round = "before" | "after";
type Phase = "lobby" | Round | "results";
export const codePattern = /^[A-HJ-NP-Z2-9]{6}$/;
export const maxSeats = roles.length;

// Fictional, deliberately conflicting prompts. The same person sees the
// same cues in both rounds. They are not historical policy positions.
export function cues(seat: number, topic: number) {
  const index = (seat + topic) % 2;
  return { group: choices[index], country: choices[1 - index] };
}

type Seat = { device: string; role: number; before?: Choice[]; after?: Choice[] };
type Tally = Record<Choice, number>;
const tally = (): Tally => ({ For: 0, Against: 0, Abstain: 0 });
function emptyResults() {
  return {
    sessions: 0, participants: 0, changed: 0,
    alignment: { before: { group: 0, country: 0 }, after: { group: 0, country: 0 } },
    topics: proposals.map(() => ({ before: tally(), after: tally(), changed: 0 })),
  };
}
export type Results = ReturnType<typeof emptyResults>;

export function outcome(counts: Tally) {
  const total = counts.For + counts.Against + counts.Abstain;
  const share = Math.max(...Object.values(counts)) / total;
  return {
    passed: counts.For > counts.Against,
    agreement: share >= .8 ? "Consensus" : share >= .6 ? "Clear majority" : "Divided",
  };
}

export type Room = {
  code: string; host: string; phase: Phase; revision: number; session: number;
  seats: Seat[]; current: Results; all: Results;
};

export type Action =
  | { type: "create" | "join" | "read" | "leave" }
  | { type: "start" | "toggleHost" | "next" | "cancel" | "close"; revision: number }
  | { type: "remove"; role: number; revision: number }
  | { type: "submit"; session: number; round: Round; ballot: Choice[] };

export class RoomError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

export function createRoom(code: string, host: string): Room {
  return {
    code, host, phase: "lobby", revision: 1, session: 1,
    seats: [{ device: host, role: 0 }], current: emptyResults(), all: emptyResults(),
  };
}

// Only completed pairs count. Fold them into aggregate counters once and
// immediately discard the ballots. No individual choices leave the server.
function finish(room: Room) {
  for (const result of [room.current, room.all]) {
    result.sessions++;
    result.participants += room.seats.length;
    for (const seat of room.seats) {
      let changed = false;
      result.topics.forEach((topic, i) => {
        const cue = cues(seat.role, i);
        for (const round of ["before", "after"] as const) {
          const vote = seat[round]![i];
          topic[round][vote]++;
          if (vote === cue.group) result.alignment[round].group++;
          if (vote === cue.country) result.alignment[round].country++;
        }
        if (seat.before![i] !== seat.after![i]) {
          topic.changed++;
          changed = true;
        }
      });
      if (changed) result.changed++;
    }
  }
  room.phase = "results";
  clearBallots(room);
}

function clearBallots(room: Room) {
  room.seats = room.seats.map(({ device, role }) => ({ device, role }));
}

function advance(room: Room) {
  if (room.phase === "before" && room.seats.every(s => s.before)) room.phase = "after";
  if (room.phase === "after" && room.seats.every(s => s.after)) finish(room);
}

function addSeat(room: Room, device: string) {
  if (room.phase !== "lobby") throw new RoomError("Voting has started. Join when the host opens the next session.");
  const role = roles.findIndex((_, i) => !room.seats.some(s => s.role === i));
  if (role < 0) throw new RoomError("All five seats are taken.");
  room.seats.push({ device, role });
}

export function view(room: Room, device: string) {
  const host = room.host === device;
  const me = room.seats.find(s => s.device === device);
  if (!host && !me) throw new RoomError("This device no longer has a seat. Join again from the lobby.", 403);
  const { code, revision, session, phase } = room;
  const round = phase === "before" || phase === "after" ? phase : null;
  return {
    // session is an attempt ID to reject old ballots, even after a restart.
    code, revision, session, sessionNumber: room.all.sessions + (phase === "results" ? 0 : 1),
    phase, host, role: me?.role ?? null,
    seats: room.seats.map(s => ({ role: s.role, voted: round ? !!s[round] : false })),
    submitted: !!(round && me?.[round]),
    results: phase === "results" ? { current: room.current, all: room.all } : null,
  };
}
export type RoomView = ReturnType<typeof view>;

export function act(room: Room, device: string, action: Action) {
  const host = room.host === device;
  const me = room.seats.find(s => s.device === device);
  const lobby = room.phase === "lobby";
  if (action.type === "join") {
    if (host || me) return;
    addSeat(room, device);
  } else if (action.type === "submit") {
    if (!me) throw new RoomError("Only a seated participant can vote.", 403);
    const { round, ballot, session } = action;
    if ((round !== "before" && round !== "after") || room.phase !== round || session !== room.session)
      throw new RoomError("That round has ended.");
    if (me[round]) throw new RoomError("Your ballot is already in.");
    if (!Array.isArray(ballot) || ballot.length !== proposals.length || !ballot.every(v => choices.includes(v)))
      throw new RoomError("Choose one option for each proposal.", 400);
    me[round] = ballot;
    advance(room);
  } else if (action.type === "leave") {
    if (host || !me || !lobby) throw new RoomError("Only guests in the lobby can leave their seat.");
    room.seats = room.seats.filter(s => s !== me);
  } else {
    if (!host) throw new RoomError("Only the host can do that.", 403);
    if (!("revision" in action) || action.revision !== room.revision)
      throw new RoomError("The room changed. Check the seats and try again.");
    switch (action.type) {
      case "toggleHost":
        if (!lobby) throw new RoomError("Change host mode in the lobby.");
        if (me) room.seats = room.seats.filter(s => s !== me);
        else addSeat(room, device);
        break;
      case "start":
        if (!lobby || room.seats.length < 2) throw new RoomError("Start with 2–5 voters in the lobby.");
        room.phase = "before";
        break;
      case "remove": {
        const seat = room.seats.find(s => s.role === action.role);
        if (!seat || seat === me || room.phase === "results") throw new RoomError("Cannot remove that seat.");
        if (!lobby && room.seats.length <= 2) throw new RoomError("Restart in the lobby to change these seats.");
        room.seats = room.seats.filter(s => s !== seat);
        advance(room);
        break;
      }
      case "cancel":
      case "next":
        if (action.type === "cancel" ? lobby || room.phase === "results" : room.phase !== "results")
          throw new RoomError("That session is no longer active.");
        room.session++;
        room.current = emptyResults();
        room.phase = "lobby";
        clearBallots(room);
        break;
      default:
        throw new RoomError("Unknown action.", 400);
    }
  }
  room.revision++;
}
