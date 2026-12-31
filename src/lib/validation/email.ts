import emailSpellChecker from "@zootools/email-spell-checker";

const PROVIDERS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com"];

/** Real domains spelled almost like a provider. */
const REAL_LOOKALIKES = new Set(["mail.com", "ymail.com", "email.com", "email.co", "fmail.com", "zmail.com", "cloud.com"]);

/** Real endings that start with "com", so an address using one is not treated as a typing mistake. */
const REAL_COM_ENDINGS = new Set(["community", "company", "compare", "computer", "comsec", "commbank"]);

const SHAPE = /^[^\s@,;:<>()[\]"\\]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i;

/**
 * The provider a domain is a misspelling of, such as icloudd.com. The library is limited to our providers,
 * because its own lists treat Nigerian domains (.ng, .com.ng, .edu.ng) as mistakes.
 */
function misspelledProvider(domain: string): string | null {
  if (REAL_LOOKALIKES.has(domain)) return null;
  const suggestion = emailSpellChecker.run({
    email: `name@${domain}`,
    domains: PROVIDERS,
    secondLevelDomains: [],
    topLevelDomains: ["com"],
  });
  return suggestion && PROVIDERS.includes(suggestion.domain) ? suggestion.domain : null;
}

/** The domain the person most likely meant, or null when it does not look like a typing mistake. */
function intendedDomain(domain: string): string | null {
  if (PROVIDERS.includes(domain)) return null;
  const labels = domain.split(".");
  const [name, ending] = labels;
  // Gmail only exists as gmail.com, so gmail.co, gmail.con and gmail.com.ng are all mistakes.
  if (name === "gmail") return "gmail.com";
  if (labels.length !== 2) return null;
  // Extra letters after ".com", for example yahoo.comabc.
  const provider = PROVIDERS.find((p) => p === `${name}.com`);
  if (provider && (["co", "cm", "om", "con", "cim"].includes(ending) || (ending.startsWith("com") && !REAL_COM_ENDINGS.has(ending)))) {
    return provider;
  }
  if (ending.startsWith("co") && !REAL_COM_ENDINGS.has(ending)) {
    const misspelled = misspelledProvider(domain);
    if (misspelled) return misspelled;
  }
  // ".con" is not a real ending.
  return ending === "con" ? `${name}.com` : null;
}

/** What is wrong with an email address, in words for the person typing it, or null when it looks right. */
export function emailProblem(input: string): string | null {
  const email = input.trim();
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  if (email.length > 200 || !SHAPE.test(email) || local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return "Enter a valid email address.";
  }
  const meant = intendedDomain(email.slice(at + 1).toLowerCase());
  return meant ? `This email looks wrong. Did you mean ${local}@${meant}?` : null;
}
