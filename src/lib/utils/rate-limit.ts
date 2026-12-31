import "server-only";
import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";

const LIMITS = "requestLimits";
const HOUR_MS = 60 * 60 * 1000;

/** The visitor's network address. Vercel sets this header itself, so a visitor cannot fake it. */
function networkOf(request: Request): string {
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

function tooMany(): NextResponse {
  return NextResponse.json({ error: "Too many tries. Please wait a while and try again." }, { status: 429 });
}

const recent = new Map<string, { count: number; until: number }>();

/**
 * Slows down repeated requests from one network, without using the database. Each server keeps its own count,
 * so this is a brake, not an exact limit. Returns the answer to send when there were too many.
 */
export function limitRequests(request: Request, action: string, max: number, windowMs = 10 * 60 * 1000): NextResponse | null {
  const now = Date.now();
  if (recent.size > 5000) for (const [key, entry] of recent) if (entry.until <= now) recent.delete(key);
  const key = `${action}:${networkOf(request)}`;
  const entry = recent.get(key);
  if (!entry || entry.until <= now) {
    recent.set(key, { count: 1, until: now + windowMs });
    return null;
  }
  entry.count += 1;
  return entry.count > max ? tooMany() : null;
}

/**
 * An exact hourly limit shared by every server, for actions that hold stock. Uses one write and one read.
 * `reached` is true only for the first request over the limit. A database problem lets the request through.
 */
export async function limitPerHour(request: Request, action: string, max: number): Promise<{ blocked: NextResponse | null; reached: boolean }> {
  const db = getAdminDb();
  if (!db) return { blocked: null, reached: false };
  const hour = Math.floor(Date.now() / HOUR_MS);
  // The address is scrambled before it is stored.
  const id = createHash("sha256").update(`${action}:${networkOf(request)}:${hour}:${process.env.FIREBASE_PRIVATE_KEY ?? ""}`).digest("hex");
  try {
    const ref = db.collection(LIMITS).doc(id);
    await ref.set({ count: FieldValue.increment(1), expiresAt: new Date((hour + 2) * HOUR_MS).toISOString() }, { merge: true });
    const count = ((await ref.get()).data()?.count as number | undefined) ?? 0;
    return { blocked: count > max ? tooMany() : null, reached: count === max + 1 };
  } catch (error) {
    console.error("[rate-limit]", error);
    return { blocked: null, reached: false };
  }
}

/** Daily job: removes counters that are no longer used. */
export async function clearOldLimits(): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  const snap = await db.collection(LIMITS).where("expiresAt", "<=", new Date().toISOString()).limit(400).get();
  const batch = db.batch();
  snap.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
  return snap.size;
}
