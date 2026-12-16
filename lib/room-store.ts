import { randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import { act, createRoom, RoomError, view, type Action, type Room } from "./parliament";

// One small, fixed-size record per exhibition room. The revision acts as a
// compare-and-swap guard across parallel arrivals, ballots and server workers.
const schema = `CREATE TABLE IF NOT EXISTS eurovote_rooms (
  code TEXT PRIMARY KEY, revision INTEGER NOT NULL, expires BIGINT NOT NULL, payload TEXT NOT NULL
)`;
const lifetime = 12 * 60 * 60 * 1000;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const sql = postgres(url, { max: 3, prepare: false, idle_timeout: 20, connect_timeout: 8 });
    await sql.unsafe(schema);
    return {
      async get(code: string) {
        const [row] = await sql`SELECT payload FROM eurovote_rooms WHERE code=${code} AND expires>${Date.now()}`;
        return row?.payload as string | undefined;
      },
      async insert(room: Room) {
        await sql`DELETE FROM eurovote_rooms WHERE expires<=${Date.now()}`;
        const result = await sql`INSERT INTO eurovote_rooms
          SELECT ${room.code}, 1, ${Date.now()+lifetime}::bigint, ${JSON.stringify(room)}
          WHERE (SELECT COUNT(*) FROM eurovote_rooms)<1000 ON CONFLICT DO NOTHING`;
        return result.count === 1;
      },
      async save(room: Room, previous: number) {
        const result = await sql`UPDATE eurovote_rooms SET revision=${room.revision}, payload=${JSON.stringify(room)}
          WHERE code=${room.code} AND revision=${previous}`;
        return result.count === 1;
      },
      async remove(code: string, revision: number) {
        return (await sql`DELETE FROM eurovote_rooms WHERE code=${code} AND revision=${revision}`).count === 1;
      },
    };
  }
  if (process.env.VERCEL) {
    throw new RoomError("Live rooms need a Postgres connection on Vercel. Add DATABASE_URL and redeploy, or run the dashboard on a laptop over Wi-Fi.", 503);
  }
  const { DatabaseSync } = await import("node:sqlite");
  const db: DatabaseSync = new DatabaseSync(".eurovote.sqlite");
  db.exec(`PRAGMA busy_timeout = 3000; ${schema}`);
  return {
    async get(code: string) {
      const row = db.prepare("SELECT payload FROM eurovote_rooms WHERE code=? AND expires>?").get(code, Date.now());
      return row?.payload as string | undefined;
    },
    async insert(room: Room) {
      db.prepare("DELETE FROM eurovote_rooms WHERE expires<=?").run(Date.now());
      return db.prepare(`INSERT OR IGNORE INTO eurovote_rooms SELECT ?,1,?,?
        WHERE (SELECT COUNT(*) FROM eurovote_rooms)<1000`).run(room.code, Date.now()+lifetime, JSON.stringify(room)).changes === 1;
    },
    async save(room: Room, previous: number) {
      return db.prepare("UPDATE eurovote_rooms SET revision=?, payload=? WHERE code=? AND revision=?")
        .run(room.revision, JSON.stringify(room), room.code, previous).changes === 1;
    },
    async remove(code: string, revision: number) {
      return db.prepare("DELETE FROM eurovote_rooms WHERE code=? AND revision=?").run(code, revision).changes === 1;
    },
  };
}

let connection: ReturnType<typeof connect> | undefined;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export async function handleRoom(code: string, device: string, action: Action) {
  connection ??= connect().catch(error => {
    connection = undefined;
    throw error;
  });
  const store = await connection;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (action.type === "create") {
      const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
      const room = createRoom(code, device);
      if (await store.insert(room)) return view(room, device);
      continue;
    }
    const payload = await store.get(code);
    if (!payload) throw new RoomError("Room not found. Check the code or create a new room.", 404);
    const room: Room = JSON.parse(payload);
    const previous = room.revision;
    if (action.type === "read") return view(room, device);
    if (action.type === "close") {
      if (room.host !== device) throw new RoomError("Only the host can close the room.", 403);
      if (action.revision !== previous) throw new RoomError("The room changed. Try again.");
      if (await store.remove(code, previous)) return null;
      continue;
    }
    act(room, device, action);
    if (room.revision !== previous && !await store.save(room, previous)) continue;
    return action.type === "leave" ? null : view(room, device);
  }
  throw new RoomError("The room service is busy. Try again.", 503);
}
