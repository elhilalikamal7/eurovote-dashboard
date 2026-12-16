import { createHash } from "node:crypto";
import { codePattern, RoomError } from "@/lib/parliament";
import { handleRoom } from "@/lib/room-store";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") return reply({ error: "Open EuroVote directly." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Expected JSON." }, 415);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Missing request." }, 400);
  try {
    let text = "";
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (text.length + value.length > 2048) {
        await reader.cancel();
        return reply({ error: "Request too large." }, 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    const { code, token, action } = JSON.parse(text) ?? {};
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || typeof action?.type !== "string" ||
        (action.type !== "create" && (typeof code !== "string" || !codePattern.test(code)))) {
      return reply({ error: "Check the six-character room code." }, 400);
    }
    const device = createHash("sha256").update(token).digest("hex");
    return reply({ room: await handleRoom(code, device, action) });
  } catch (error) {
    if (error instanceof RoomError) return reply({ error: error.message }, error.status);
    if (error instanceof SyntaxError) return reply({ error: "Invalid request." }, 400);
    return reply({ error: "Cannot connect to the room service. Check the server and retry." }, 503);
  }
}
