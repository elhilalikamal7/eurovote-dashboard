import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Action, RoomView } from "@/lib/parliament";

const storageKey = "eurovote-seat";
type Connection = {code: string; token: string};
class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request(connection: Connection, action: Action): Promise<RoomView | null> {
  const response = await fetch("/api/parliament", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...connection, action }),
    signal: AbortSignal.timeout(10000),
  });
  const result = await response.json();
  if (!response.ok) throw new RequestError(result.error, response.status);
  return result.room;
}

function subscribe(callback: () => void) {
  window.addEventListener(storageKey, callback);
  return () => window.removeEventListener(storageKey, callback);
}

function save(connection: Connection | null) {
  if (connection) sessionStorage.setItem(storageKey, JSON.stringify(connection));
  else sessionStorage.removeItem(storageKey);
  window.dispatchEvent(new Event(storageKey));
}

export function useRoom() {
  // Keep a seat through refreshes but not on other devices. The server
  // snapshot is undefined until the tab's storage can be read.
  const saved = useSyncExternalStore(subscribe, () => sessionStorage.getItem(storageKey), () => undefined);
  const connection: Connection | null = useMemo(() => saved ? JSON.parse(saved) : null, [saved]);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [busy, setBusy] = useState(false);
  const restoring = saved === undefined || (!!connection && !room);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const token = useRef("");

  useEffect(() => {
    if (!connection) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function sync(seat: Connection) {
      try {
        const next = await request(seat, {type:"read"});
        if (!active || !next) return;
        setRoom(old => !old || next.revision > old.revision ? next : old);
        setOffline(false);
      } catch (e) {
        if (!active) return;
        if (e instanceof RequestError && [403,404].includes(e.status)) {
          save(null);
          setRoom(null);
          setOffline(false);
          setError(e.status === 404 ? "This room has closed or expired. Join a new room to continue." : e.message);
          return;
        }
        setOffline(true);
      }
      timer = setTimeout(() => sync(seat), document.hidden ? 3500 : 1000);
    }
    sync(connection);
    return () => { active = false; clearTimeout(timer); };
  }, [connection]);

  function forget() {
    save(null);
    setRoom(null);
    setOffline(false);
    setError("");
    token.current = "";
  }

  async function send(action: Action, code = "") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      // getRandomValues also works over a local, non-HTTPS hotspot.
      if (!token.current) token.current = Array.from(crypto.getRandomValues(new Uint8Array(32)),
        n => n.toString(16).padStart(2,"0")).join("");
      const seat = connection ?? { code, token: token.current };
      const next = await request(seat, action);
      if (!next) {
        forget();
        return;
      }
      if (!connection) save({ ...seat, code: next.code });
      setOffline(false);
      setRoom(old => !old || next.revision >= old.revision ? next : old);
    } catch (e) {
      setError(e instanceof RequestError ? e.message : "Couldn’t reach the room. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return {room, send, busy, error, restoring, offline, forget};
}
