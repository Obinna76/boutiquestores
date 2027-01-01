"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageCircle, Send, X } from "lucide-react";
import { answerQuestion, type SupportAnswer } from "@/lib/support/answer";
import { QUICK_QUESTIONS, STORE_WHATSAPP_HREF, isOpenAt } from "@/lib/support/knowledge";
import {
  endSupportChat,
  isSignedInCustomer,
  loadStoredChat,
  pollSupportChat,
  saveStoredChat,
  sendSupportMessage,
  startSupportChat,
  type StoredChat,
  type SupportMessage,
  type SupportStatus,
} from "@/lib/support/client";

type Sender = "bot" | "customer" | "admin" | "system";

interface Message {
  id: string;
  from: Sender;
  text: string;
  links?: SupportAnswer["links"];
  /** Bot answer that can offer a live specialist. */
  offerHandoff?: boolean;
  /** Server timestamp, for messages that came from the live chat. */
  at?: string;
}

const SEEN_KEY = "9ja-support-seen";

const POLL_MS = 15000;
/** During opening hours, WhatsApp is offered after waiting this long for a reply. */
const WHATSAPP_OFFER_MS = 5 * 60_000;

const GREETING: Message = {
  id: "bot-greeting",
  from: "bot",
  text: "Hi, I'm the 9ja Boutique assistant. Ask me about orders, delivery, returns, refunds or store hours. You can also talk to a support specialist at any time.",
};

const CLOSED_BOT: Message = {
  id: "bot-back",
  from: "bot",
  text: "You're back with the store assistant. What else can I help with?",
};

const WHATSAPP_FALLBACK: Message = {
  id: "bot-unavailable",
  from: "bot",
  text: "Our specialists are unavailable right now. You can WhatsApp us and we'll reply.",
  links: [{ label: "Chat on WhatsApp", href: STORE_WHATSAPP_HREF }],
};

function fromServer(message: SupportMessage): Message {
  return { id: `s:${message.id}`, from: message.from, text: message.text, at: message.createdAt };
}

/** Adds server messages to the list, skipping any already shown. */
function mergeMessages(current: Message[], incoming: SupportMessage[]): Message[] {
  const seen = new Set(current.map((m) => m.id));
  const added = incoming.map(fromServer).filter((m) => !seen.has(m.id));
  return added.length ? [...current, ...added] : current;
}

/** Floating help button and chat panel. Answers run in the browser. Live chats use the server. */
export function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState("");
  const [chat, setChat] = useState<StoredChat | null>(null);
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const [sending, setSending] = useState(false);
  /** Set while a guest is asked for their name and email before a specialist is connected. */
  const [guestForm, setGuestForm] = useState<{ message?: string } | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestError, setGuestError] = useState<string | null>(null);

  /** Time of the newest specialist message the customer has seen. Specialist messages after it are unread. */
  const [seenAt, setSeenAt] = useState<string | null>(null);

  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<StoredChat | null>(null);
  const lastAtRef = useRef<string | undefined>(undefined);
  const busyRef = useRef(false);

  const liveActive = status === "waiting" || status === "live";

  function setActiveChat(next: StoredChat | null, nextStatus: SupportStatus | null) {
    chatRef.current = next;
    setChat(next);
    setStatus(nextStatus);
    saveStoredChat(next);
  }

  /** Shows new messages. `ownShown` leaves out the customer's own, when they are already on screen. */
  function absorb(incoming: SupportMessage[], ownShown = false) {
    if (incoming.length) lastAtRef.current = incoming[incoming.length - 1].createdAt;
    setMessages((current) => mergeMessages(current, ownShown ? incoming.filter((m) => m.from !== "customer") : incoming));
  }

  /** Pulls new messages and status. Clears the chat when it has been closed or can no longer be found. */
  async function pollOnce() {
    const active = chatRef.current;
    if (!active || busyRef.current) return;
    busyRef.current = true;
    try {
      const result = await pollSupportChat(active, lastAtRef.current);
      absorb(result.messages);
      if (result.status === "closed") {
        setActiveChat(null, null);
        lastAtRef.current = undefined;
        setMessages((current) => [...current, CLOSED_BOT]);
      } else {
        setStatus(result.status);
      }
    } catch (error) {
      if ((error as { status?: number }).status === 404) {
        setActiveChat(null, null);
        lastAtRef.current = undefined;
      }
    } finally {
      busyRef.current = false;
    }
  }

  // Remember which specialist messages were seen, so a refresh does not count them as unread again.
  const latestSpecialistAt = [...messages].reverse().find((m) => m.from === "admin")?.at ?? null;
  const unreadCount = messages.filter((m) => m.from === "admin" && m.at && (!seenAt || m.at > seenAt)).length;

  function markSeen(at: string) {
    setSeenAt(at);
    try {
      window.sessionStorage.setItem(SEEN_KEY, at);
    } catch {
      // Storage can be blocked. Unread counts reset on reload.
    }
  }

  /** Opening or closing the panel marks the specialist's latest message as seen. */
  function setPanelOpen(next: boolean) {
    if (latestSpecialistAt) markSeen(latestSpecialistAt);
    setOpen(next);
  }

  // Restore a chat started earlier in this browser session. sessionStorage exists only in the browser, so this must run after mount.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only state on mount
      setSeenAt(window.sessionStorage.getItem(SEEN_KEY));
    } catch {
      // Storage blocked. Nothing to restore.
    }
    const stored = loadStoredChat();
    if (!stored) return;
    chatRef.current = stored;
    setChat(stored);
    setStatus("waiting");
    pollOnce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll while a live chat is waiting or active.
  useEffect(() => {
    if (!chat || !liveActive) return;
    const timer = window.setInterval(() => { if (!document.hidden) pollOnce(); }, POLL_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.chatId, liveActive]);

  // Check straight away when the tab comes back into view, instead of waiting for the next tick.
  useEffect(() => {
    if (!chat || !liveActive) return;
    function onVisible() {
      if (!document.hidden) pollOnce();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.chatId, liveActive]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  // Offer WhatsApp while nobody has joined: after five minutes, or at once when the boutique is closed.
  // While waiting, the newest system message is the one that started this chat.
  const askedAt = status === "waiting" ? [...messages].reverse().find((m) => m.from === "system")?.at : undefined;
  useEffect(() => {
    if (!chat || !askedAt) return;
    const asked = new Date(askedAt);
    const isOpen = isOpenAt(asked);
    const id = `bot-whatsapp-${chat.chatId}`;
    const timer = window.setTimeout(() => {
      const offer: Message = {
        id,
        from: "bot",
        text: isOpen ? "Sorry for the wait. You can stay here, or message us on WhatsApp." : "You can also message us on WhatsApp.",
        links: WHATSAPP_FALLBACK.links,
      };
      setMessages((current) => (current.some((m) => m.id === id) ? current : [...current, offer]));
    }, isOpen ? Math.max(0, asked.getTime() + WHATSAPP_OFFER_MS - Date.now()) : 0);
    return () => window.clearTimeout(timer);
  }, [chat, askedAt]);

  /** `firstMessage` is a question already on screen. It is sent along so the specialist can see it. */
  async function startLiveChat(firstMessage?: string, guest?: { name: string; email: string }) {
    if (chatRef.current) return;
    // Guests give their name and email first, so the specialist knows who they are.
    if (!guest && !isSignedInCustomer()) {
      setGuestError(null);
      setGuestForm({ message: firstMessage });
      return;
    }
    setSending(true);
    try {
      const result = await startSupportChat(firstMessage, guest);
      setGuestForm(null);
      setActiveChat({ chatId: result.chatId, token: result.token }, result.status);
      absorb(result.messages, true);
    } catch (error) {
      const err = error as { status?: number; message?: string };
      if (err.status === 400) {
        setGuestError(err.message ?? "Check your details.");
      } else {
        setGuestForm(null);
        setMessages((current) => [...current, { ...WHATSAPP_FALLBACK, id: `bot-unavailable-${nextId.current++}` }]);
      }
    } finally {
      setSending(false);
    }
  }

  function submitGuestForm(event: React.FormEvent) {
    event.preventDefault();
    const pending = guestForm;
    if (!pending) return;
    startLiveChat(pending.message, { name: guestName.trim(), email: guestEmail.trim() });
  }

  async function ask(question: string) {
    const text = question.trim();
    if (!text || sending) return;
    setDraft("");

    // Once a specialist is in the conversation, messages go to them, not the bot.
    if (chatRef.current && liveActive) {
      setSending(true);
      try {
        await sendSupportMessage(chatRef.current, text);
        await pollOnce();
      } catch (error) {
        if ((error as { status?: number }).status === 409) {
          await pollOnce();
        } else {
          setMessages((current) => [...current, { id: `bot-retry-${nextId.current++}`, from: "bot", text: "That message didn't send. Please try again." }]);
        }
      } finally {
        setSending(false);
      }
      return;
    }

    const answer = answerQuestion(text);
    const customerMessage: Message = { id: `local-${nextId.current++}`, from: "customer", text };
    const botMessage: Message = {
      id: `local-${nextId.current++}`,
      from: "bot",
      text: answer.text,
      links: answer.links,
      offerHandoff: answer.handoff && answer.intent !== "human",
    };
    setMessages((current) => [...current, customerMessage, botMessage]);

    if (answer.intent === "human") {
      await startLiveChat(text);
    }
  }

  async function endChat() {
    const active = chatRef.current;
    setActiveChat(null, null);
    lastAtRef.current = undefined;
    setMessages((current) => [...current, CLOSED_BOT]);
    if (active) {
      try {
        await endSupportChat(active);
      } catch {
        // The chat is already closed on this device. The team can still see it closed on their side.
      }
    }
  }

  const lastQuestion = [...messages].reverse().find((m) => m.from === "customer")?.text;

  const headerSubtitle =
    status === "live"
      ? "A support specialist is with you"
      : status === "waiting"
        ? "Waiting for a support specialist"
        : "Answers about orders, delivery and returns";

  return (
    <>
      {open && (
        <section
          aria-label="Store assistant"
          className="fixed bottom-20 right-4 z-40 flex h-[min(520px,70vh)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#DED9D0] bg-white shadow-xl"
        >
          <header className="flex items-center justify-between bg-ink px-4 py-3 text-white">
            <div>
              <p className="text-sm font-semibold">{status === "live" ? "Support specialist" : "Store assistant"}</p>
              <p className="text-[11px] text-white/70">{headerSubtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              {chat && (
                <button
                  type="button"
                  onClick={endChat}
                  className="rounded-full border border-white/30 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/10"
                >
                  Back to assistant
                </button>
              )}
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close assistant"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
            {messages.map((message) => {
              if (message.from === "system") {
                return (
                  <p key={message.id} className="text-center text-[11px] font-medium text-[#6E6A63]">
                    {message.text}
                  </p>
                );
              }
              const mine = message.from === "customer";
              return (
                <div key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                  <div className={mine ? "max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3 py-2 text-white" : "max-w-[90%] rounded-2xl rounded-bl-sm bg-[#F3F1EC] px-3 py-2 text-ink"}>
                    {message.from === "admin" && (
                      <p className="mb-0.5 text-[11px] font-semibold text-[#6E6A63]">Support specialist</p>
                    )}
                    <p>{message.text}</p>
                    {(message.links?.length || message.offerHandoff) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {message.links?.map((link) =>
                          link.href.startsWith("/") ? (
                            <Link
                              key={link.href}
                              href={link.href}
                              onClick={() => setOpen(false)}
                              className="rounded-full border border-[#DED9D0] bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface"
                            >
                              {link.label}
                            </Link>
                          ) : (
                            <a
                              key={link.href}
                              href={link.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-white ${link.href === STORE_WHATSAPP_HREF ? "bg-[#25D366] hover:bg-[#1EBE5A]" : "bg-ink hover:bg-ink/90"}`}
                            >
                              {link.label}
                            </a>
                          ),
                        )}
                        {message.offerHandoff && !chat && (
                          <button
                            type="button"
                            onClick={() => startLiveChat(lastQuestion)}
                            className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-ink/90"
                          >
                            Talk to a specialist
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {guestForm && !chat && (
            <form onSubmit={submitGuestForm} className="space-y-2 border-t border-[#DED9D0] px-3 py-3">
              <p className="text-xs font-semibold text-ink">Before we connect you, who should the specialist speak to?</p>
              <input
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                placeholder="Your full name"
                aria-label="Your name"
                required
                maxLength={80}
                className="w-full rounded-full border border-[#DED9D0] px-3 py-2 text-sm outline-none focus:border-ink"
              />
              <input
                type="email"
                value={guestEmail}
                onChange={(event) => setGuestEmail(event.target.value)}
                placeholder="Your email"
                aria-label="Your email"
                required
                maxLength={120}
                className="w-full rounded-full border border-[#DED9D0] px-3 py-2 text-sm outline-none focus:border-ink"
              />
              {guestError && <p className="text-xs text-red-700">{guestError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={sending}
                  className="flex-1 rounded-full bg-ink px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Connect me
                </button>
                <button
                  type="button"
                  onClick={() => setGuestForm(null)}
                  className="rounded-full border border-[#DED9D0] px-3 py-2 text-xs font-semibold text-ink"
                >
                  Not now
                </button>
              </div>
            </form>
          )}

          {messages.length === 1 && !chat && !guestForm && (
            <div className="flex flex-wrap gap-1.5 border-t border-[#DED9D0] px-3 py-2">
              {QUICK_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => ask(question)}
                  className="rounded-full border border-[#DED9D0] px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface"
                >
                  {question}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex items-center gap-2 border-t border-[#DED9D0] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              ask(draft);
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={liveActive ? "Message the specialist" : "Type your question"}
              aria-label="Your question"
              maxLength={1000}
              className="flex-1 rounded-full border border-[#DED9D0] px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!draft.trim() || sending}
              className="rounded-full bg-ink p-2 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setPanelOpen(!open)}
        aria-label={open ? "Close store assistant" : `Open store assistant${unreadCount ? `, ${unreadCount} new message${unreadCount > 1 ? "s" : ""}` : ""}`}
        aria-expanded={open}
        className="fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-lime shadow-lg ring-4 ring-lime/40 transition hover:scale-105 hover:bg-brand-hover"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        {!open && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    </>
  );
}
