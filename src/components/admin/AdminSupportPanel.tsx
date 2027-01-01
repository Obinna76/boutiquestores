"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  deleteSupportChat,
  fetchAdminSupportChat,
  runSupportAction,
  type AdminSupportChat,
} from "@/lib/support/admin-client";
import { useAdminSupport } from "@/components/admin/admin-support";
import { PageHead } from "@/components/partner/workspace";
import type { SupportMessage } from "@/lib/support/client";

const THREAD_MS = 15000;

function timeLabel(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });
  // Unanswered chats stay for days, so older times need their date.
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

const STATUS_STYLE: Record<AdminSupportChat["status"], string> = {
  waiting: "bg-amber-100 text-amber-800",
  live: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-100 text-gray-600",
};

const STATUS_LABEL: Record<AdminSupportChat["status"], string> = {
  waiting: "Waiting",
  live: "Live",
  closed: "Closed",
};

/** The customer ended the chat before anyone joined. They can still be reached by email. */
const leftUnanswered = (chat: AdminSupportChat) => chat.status === "closed" && !chat.answered;

/** Admin inbox for live support. Waiting chats wait for a specialist to join. Chats are removed 24 hours after their last activity, or after 7 days when nobody answered. */
export function AdminSupportPanel() {
  const { chats, loadError, refresh: refreshList } = useAdminSupport();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [chat, setChat] = useState<AdminSupportChat | null>(null);
  const [draft, setDraft] = useState("");
  const [actionError, setError] = useState<string | null>(null);
  const error = actionError ?? loadError;
  const [busy, setBusy] = useState(false);
  const lastAtRef = useRef<string | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);

  async function refreshThread(chatId: string) {
    try {
      const result = await fetchAdminSupportChat(chatId, lastAtRef.current);
      if (result.messages.length) {
        lastAtRef.current = result.messages[result.messages.length - 1].createdAt;
        setMessages((current) => {
          const seen = new Set(current.map((m) => m.id));
          const fresh = result.messages.filter((m) => !seen.has(m.id));
          return fresh.length ? [...current, ...fresh] : current;
        });
      }
      setChat(result.chat);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this chat.");
    }
  }

  useEffect(() => {
    if (!selectedId) return;
    lastAtRef.current = undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the old thread when another chat is selected
    setMessages([]);
    setChat(null);
    refreshThread(selectedId);
    const timer = window.setInterval(() => { if (!document.hidden) refreshThread(selectedId); }, THREAD_MS);
    return () => window.clearInterval(timer);
  }, [selectedId]);

  // Refresh straight away when the tab comes back into view, instead of waiting for the next tick.
  useEffect(() => {
    function onVisible() {
      if (!document.hidden && selectedId) refreshThread(selectedId);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [selectedId]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function removeChat() {
    if (!selectedId) return;
    if (!window.confirm("Delete this chat and all its messages? This cannot be undone.")) return;
    setBusy(true);
    setError(null);
    try {
      await deleteSupportChat(selectedId);
      setSelectedId(null);
      await refreshList(true).catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this chat. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function act(body: Parameters<typeof runSupportAction>[1]) {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await runSupportAction(selectedId, body);
      if (body.action === "reply") setDraft("");
      lastAtRef.current = undefined;
      setMessages([]);
      await refreshThread(selectedId);
      await refreshList().catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const isMine = chat?.status === "live";
  const isWaiting = chat?.status === "waiting";

  return (
    <div className="space-y-6">
      <PageHead title="Live support" subtitle="Join a waiting chat to reply to the customer." />
      <div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
      <section className={`${selectedId ? "hidden lg:block" : ""} rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]`}>
        <header className="border-b border-[#E9E5DC] px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">Support chats</h2>
          <p className="text-sm text-[#6E6A63]">{chats.length} open</p>
        </header>
        {error && <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
        {chats.length === 0 && !error && <p className="px-4 py-6 text-sm text-[#6E6A63]">No open chats. New requests appear here.</p>}
        <ul className="max-h-[70vh] divide-y divide-[#E9E5DC] overflow-y-auto">
          {chats.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => { setError(null); setSelectedId(item.id); }}
                className={`w-full px-4 py-3 text-left hover:bg-[#F7F5F2] ${selectedId === item.id ? "bg-[#F7F5F2]" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-ink">{item.customerName || "Customer"}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[leftUnanswered(item) ? "waiting" : item.status]}`}>
                    {leftUnanswered(item) ? "Left, no reply" : STATUS_LABEL[item.status]}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm text-[#6E6A63]">{item.customerEmail}</p>
                <p className="mt-0.5 text-xs font-medium text-[#9A958C]">
                  {item.customerIsAccount ? "Signed-in account" : "Guest"} · #{item.id.slice(0, 6).toUpperCase()}
                </p>
                <p className="mt-1 truncate text-sm text-[#6E6A63]">{item.lastMessage || "No messages yet"}</p>
                <p className="mt-1 text-xs text-[#9A958C]">{timeLabel(item.updatedAt)}</p>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${selectedId ? "flex" : "hidden lg:flex"} min-h-[60vh] flex-col overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]`}>
        {!selectedId && <p className="m-auto px-6 text-sm text-[#6E6A63]">Select a chat to read it. Join a waiting chat to reply to the customer.</p>}

        {selectedId && (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E5DC] px-4 py-3">
              <div>
                <button type="button" onClick={() => { setError(null); setSelectedId(null); }} className="-ml-2 mb-1 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#4D4942] hover:text-brand lg:hidden">
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  All chats
                </button>
                <h2 className="text-sm font-semibold text-ink">{chat?.customerName || "Customer"}</h2>
                <p className="text-sm text-[#6E6A63]">
                  {chat?.customerEmail && (
                    <a href={`mailto:${chat.customerEmail}`} className="font-semibold text-ink underline">
                      {chat.customerEmail}
                    </a>
                  )}
                  {chat?.customerEmail && " · "}
                  {chat?.customerIsAccount ? "Signed-in account" : "Guest"} · Chat #{selectedId.slice(0, 6).toUpperCase()}
                </p>
                <p className="text-sm text-[#6E6A63]">
                  {isWaiting && "Waiting for a specialist. Join to start replying."}
                  {isMine && "You are with this customer."}
                  {chat?.status === "live" && !isMine && "Another specialist is with this customer."}
                  {chat?.status === "closed" && (leftUnanswered(chat) ? "The customer left before anyone replied. Use their email address to reply." : "This chat is closed.")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 [&>button]:whitespace-nowrap">
                {isWaiting && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act({ action: "join" })}
                    className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Join chat
                  </button>
                )}
                {chat && chat.status !== "closed" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act({ action: "close" })}
                    className="inline-flex items-center justify-center rounded-full border border-[#DED9D0] px-4 h-10 text-sm font-semibold text-ink disabled:opacity-50"
                  >
                    Close chat
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={removeChat}
                  className="inline-flex items-center justify-center rounded-full border border-red-200 px-4 h-10 text-sm font-semibold text-red-700 disabled:opacity-50"
                >
                  Delete chat
                </button>
              </div>
            </header>

            {error && <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F7F5F2] px-4 py-4 text-sm">
              {messages.map((message) => {
                if (message.from === "system") {
                  return (
                    <p key={message.id} className="text-center text-xs text-[#6E6A63]">
                      {message.text}
                    </p>
                  );
                }
                const fromAdmin = message.from === "admin";
                return (
                  <div key={message.id} className={fromAdmin ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 ${fromAdmin ? "bg-brand text-white" : "bg-white text-ink"}`}>
                      <p>{message.text}</p>
                      <p className={`mt-1 text-xs ${fromAdmin ? "text-white/60" : "text-[#9A958C]"}`}>
                        {fromAdmin ? "You" : "Customer"} · {timeLabel(message.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {isMine && (
              <form
                className="flex gap-2 border-t border-[#E9E5DC] p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (draft.trim()) act({ action: "reply", text: draft.trim() });
                }}
              >
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Reply to the customer"
                  maxLength={1000}
                  className="h-11 min-w-0 flex-1 rounded-full border border-[#DED9D0] px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Send
                </button>
              </form>
            )}
          </>
        )}
      </section>
      </div>
    </div>
  );
}
