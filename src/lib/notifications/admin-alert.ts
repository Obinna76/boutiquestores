import "server-only";
import { createHash } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { sendEmail } from "@/lib/notifications/send";
import { adminProblem } from "@/lib/notifications/templates";

const ALREADY_EXISTS = 6;

/**
 * Emails the store admin about something that needs a person. The same key is sent once a day.
 * It is still sent when the database is down, because that is when it matters most. Never throws.
 */
export async function alertAdmin(key: string, title: string, lines: string[]): Promise<void> {
  console.error("[admin-alert]", title, lines.join(" | "));
  const to = process.env.ADMIN_NOTIFY_EMAIL?.trim();
  if (!to) return;
  const day = new Date().toISOString().slice(0, 10);
  const id = `admin_alert__${createHash("sha256").update(key).digest("hex").slice(0, 32)}__${day}`;
  const record = getAdminDb()?.collection("notifications").doc(id);
  try {
    await record?.create({ key: id, status: "sent", createdAt: new Date().toISOString() });
  } catch (error) {
    if ((error as { code?: number }).code === ALREADY_EXISTS) return;
  }
  const sent = await sendEmail(adminProblem({ to, title, lines }));
  // Forget it when sending failed, so the next time the problem shows up the email is tried again.
  if (!sent) await record?.delete().catch(() => undefined);
}

export function errorText(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 300);
}
