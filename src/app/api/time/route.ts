import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The server's time, so a computer with a wrong clock can still save correct times. Reads no database. */
export function GET() {
  return NextResponse.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
