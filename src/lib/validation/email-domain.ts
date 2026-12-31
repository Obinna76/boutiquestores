import "server-only";
import { Resolver } from "node:dns/promises";
import { emailProblem } from "@/lib/validation/email";

type Lookup = Pick<Resolver, "resolveMx" | "resolve4" | "resolve6">;

const codeOf = (error: unknown) => (error as { code?: string } | null)?.code;

/**
 * False only when the internet says the domain does not exist or cannot receive email.
 * A slow or failed lookup counts as fine, so a network problem never stops a real person.
 */
async function canReceiveEmail(domain: string, dns: Lookup): Promise<boolean> {
  try {
    const records = await dns.resolveMx(domain);
    // A single empty mail server is how a domain says it accepts no email.
    return records.length === 0 || records.some((record) => record.exchange !== "" && record.exchange !== ".");
  } catch (error) {
    if (codeOf(error) === "ENOTFOUND") return false;
    if (codeOf(error) !== "ENODATA") return true;
  }
  // No mail server listed: email then goes to the domain's own address, if it has one.
  const results = await Promise.allSettled([dns.resolve4(domain), dns.resolve6(domain)]);
  return results.some((r) => r.status === "fulfilled" || !["ENODATA", "ENOTFOUND"].includes(codeOf(r.reason) ?? ""));
}

/** The full check for a new account: spelling first, then whether the domain can receive email. */
export async function newEmailProblem(
  email: string,
  dns: Lookup = new Resolver({ timeout: 2000, tries: 1 }),
): Promise<string | null> {
  const problem = emailProblem(email);
  if (problem) return problem;
  const domain = email.trim().split("@").pop() ?? "";
  if (await canReceiveEmail(domain, dns)) return null;
  return `"${domain}" cannot receive email. Check the part after the @ and try again.`;
}
