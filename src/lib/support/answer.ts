import { bestMatch } from "@/lib/support/matcher";
import {
  FALLBACK_ANSWER,
  FALLBACK_LINKS,
  SUPPORT_ENTRIES,
  type SupportEntry,
  type SupportLink,
} from "@/lib/support/knowledge";

export interface SupportAnswer {
  /** The matched entry id, or "fallback" when no answer was found. */
  intent: string;
  text: string;
  links: SupportLink[];
  /** True when the customer should be offered a live specialist. */
  handoff: boolean;
}

const SMALL_TALK = new Set(["greeting", "thanks"]);

/** Answers one customer question using only the local knowledge base. */
export function answerQuestion(question: string, now: Date = new Date()): SupportAnswer {
  const trimmed = question.trim();
  const { entry, score } = trimmed ? bestMatch<SupportEntry>(trimmed, SUPPORT_ENTRIES) : { entry: null, score: 0 };

  if (!entry) {
    return { intent: "fallback", text: FALLBACK_ANSWER(), links: FALLBACK_LINKS, handoff: true };
  }
  return {
    intent: entry.id,
    text: entry.answer(now),
    links: entry.links ?? [],
    // One matching word is a weak guess, so a person is offered with it.
    handoff: entry.id === "human" || Boolean(entry.handoff) || (score < 2 && !SMALL_TALK.has(entry.id)),
  };
}
