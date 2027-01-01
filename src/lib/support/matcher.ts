/**
 * Local question matcher for the support assistant. No network calls, no AI API.
 * Each knowledge entry lists keywords. Multi-word keywords ("track my order") score
 * higher than single words, and single words also match close typos.
 */

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "am", "i", "me", "my", "we", "our", "you", "your",
  "to", "of", "for", "on", "in", "at", "it", "do", "does", "can", "how", "what", "be",
  "this", "that", "please", "pls", "plz", "if", "so", "and", "or", "with", "any",
]);

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9₦\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Very small stemmer: "orders" -> "order", "deliveries" -> "deliveri" (close enough to match). */
function stem(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function tokenize(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((word) => word && !STOP_WORDS.has(word))
    .map(stem);
}

/** Every word, filler included. */
const stemAll = (text: string) => normalize(text).split(" ").map(stem).join(" ");

function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,
        prev[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return prev[b.length];
}

export interface Scorable {
  keywords: string[];
  /** Words that decide the topic when they appear together, in any order. For money and safety questions. */
  together?: string[][];
}

const TOGETHER_SCORE = 20;

/** Scores one entry against a question. Higher is a better match. */
export function scoreEntry(question: string, entry: Scorable): number {
  const tokens = tokenize(question);
  // Phrases compare as stemmed token sequences, so filler words ("a", "the") do not break them.
  const tokenText = ` ${tokens.join(" ")} `;
  const fullText = ` ${stemAll(question)} `;
  let phraseScore = 0;
  // Each question word counts once per entry, so near-duplicate keywords ("deliver", "delivery") do not stack.
  const matchedWords = new Set<number>();

  for (const keyword of entry.keywords) {
    const keywordTokens = tokenize(keyword);
    if (keywordTokens.length >= 2) {
      if (tokenText.includes(` ${keywordTokens.join(" ")} `)) phraseScore += 3;
      continue;
    }
    if (normalize(keyword).includes(" ")) {
      // One content word with filler, such as "how to order": match it as written, or "order" alone would match everything.
      if (fullText.includes(` ${stemAll(keyword)} `)) phraseScore += 2;
      continue;
    }
    const target = keywordTokens[0] ?? stem(normalize(keyword));
    tokens.forEach((token, index) => {
      if (token === target || (target.length >= 5 && token.length >= 5 && editDistance(token, target) <= 1)) {
        matchedWords.add(index);
      }
    });
  }
  const words = new Set(fullText.trim().split(" "));
  if (entry.together?.some((group) => group.every((word) => words.has(word)))) phraseScore += TOGETHER_SCORE;
  return phraseScore + matchedWords.size;
}

export interface MatchResult<T> {
  entry: T | null;
  score: number;
}

/** Returns the best entry, or null when nothing scores at least `threshold`. */
export function bestMatch<T extends Scorable>(
  question: string,
  entries: readonly T[],
  threshold = 1,
): MatchResult<T> {
  let best: T | null = null;
  let bestScore = 0;
  for (const entry of entries) {
    const score = scoreEntry(question, entry);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return bestScore >= threshold ? { entry: best, score: bestScore } : { entry: null, score: bestScore };
}
