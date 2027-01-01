import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { isOpenAt, nextOpening } from "@/lib/support/knowledge";
import { ANSWERED_CHAT_MS, UNANSWERED_CHAT_MS, isChatExpired } from "@/lib/support/retention";

/**
 * Live support chats between customers and store specialists.
 * Stored in Firestore through the Admin SDK only. Firestore rules deny all client access.
 * Customers get a random token when a chat starts. Only its hash is stored, and every
 * customer request must present it, so one customer cannot read another's chat.
 */

export type SupportStatus = "waiting" | "live" | "closed";
export type SupportSender = "customer" | "admin" | "system";

export interface SupportMessage {
  id: string;
  from: SupportSender;
  text: string;
  createdAt: string;
}

export interface SupportChatSummary {
  id: string;
  status: SupportStatus;
  createdAt: string;
  updatedAt: string;
  lastMessage: string;
  /** Admin uid of the specialist who joined, if any. */
  adminUid: string | null;
  /** True once a specialist joined or closed it. A chat nobody answered is kept longer. */
  answered: boolean;
  customerName: string;
  customerEmail: string;
  /** True when the customer was signed in, so their name and email came from their account. */
  customerIsAccount: boolean;
}

export interface CustomerDetails {
  name: string;
  email: string;
  /** Set for signed-in customers. Their name and email were checked from their sign-in token. */
  uid: string | null;
}

export class SupportError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const CHATS = "supportChats";
const MESSAGES = "messages";
export const MAX_MESSAGE_LENGTH = 1000;
/** The most chats the admin list loads. */
const LIST_MAX = 200;
const DELETE_BATCH = 50;

/** What the customer reads after asking for a person. Outside opening hours it says when the team is back. */
export function waitingText(now: Date): string {
  return isOpenAt(now)
    ? "We've told our support team. Someone will reply here when they are free. You can keep typing, and your messages are saved."
    : `We're closed right now and open again ${nextOpening(now)}. Leave your message here and our team will see it when we open.`;
}

export const SYSTEM_TEXT = {
  joined: "A support specialist has joined the conversation.",
  closedByCustomer: "You ended the chat. You're back with the store assistant.",
  closedByAdmin: "The support specialist has closed this chat. You're back with the store assistant.",
} as const;

function db() {
  const firestore = getAdminDb();
  if (!firestore) throw new SupportError("Live support is not available right now.", 503);
  return firestore;
}

/** The key of the admin email for a chat, also the id of its saved record. */
export const supportRequestKey = (chatId: string) => `support_chat__${chatId}`;

const isAnswered = (data: FirebaseFirestore.DocumentData) => Boolean(data.adminUid || data.closedByAdmin);
const isExpired = (data: FirebaseFirestore.DocumentData, now: number) =>
  isChatExpired({ updatedAt: String(data.updatedAt), answered: isAnswered(data) }, now);

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function toSummary(id: string, data: FirebaseFirestore.DocumentData): SupportChatSummary {
  return {
    id,
    status: data.status as SupportStatus,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    lastMessage: data.lastMessage ?? "",
    adminUid: data.adminUid ?? null,
    answered: isAnswered(data),
    customerName: data.customerName ?? "",
    customerEmail: data.customerEmail ?? "",
    customerIsAccount: Boolean(data.customerUid),
  };
}

async function appendMessage(chatId: string, from: SupportSender, text: string): Promise<SupportMessage> {
  const firestore = db();
  const now = new Date().toISOString();
  const chatRef = firestore.collection(CHATS).doc(chatId);
  const messageRef = chatRef.collection(MESSAGES).doc();
  const batch = firestore.batch();
  batch.set(messageRef, { from, text, createdAt: now });
  batch.update(chatRef, { updatedAt: now, lastMessage: text.slice(0, 160) });
  await batch.commit();
  return { id: messageRef.id, from, text, createdAt: now };
}

async function loadChatForCustomer(chatId: string, token: string) {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(chatId) || !token) {
    throw new SupportError("Chat not found.", 404);
  }
  const snap = await db().collection(CHATS).doc(chatId).get();
  const data = snap.data();
  if (!snap.exists || !data || data.tokenHash !== hashToken(token)) {
    throw new SupportError("Chat not found.", 404);
  }
  if (isExpired(data, Date.now())) {
    throw new SupportError("Chat not found.", 404);
  }
  return { ref: snap.ref, data };
}

/** Name for a signed-in customer, from their saved profile. Empty when the profile has no name yet. */
export async function readAccountName(uid: string): Promise<string> {
  const snap = await db().collection("users").doc(uid).get();
  const name = snap.data()?.name;
  return typeof name === "string" ? name.trim() : "";
}

/** Starts a waiting chat for a customer and returns the token they must keep. */
export async function startCustomerChat(details: CustomerDetails, firstMessage?: string) {
  const firestore = db();
  const token = randomBytes(24).toString("base64url");
  const now = new Date().toISOString();
  const ref = firestore.collection(CHATS).doc();
  await ref.set({
    status: "waiting",
    tokenHash: hashToken(token),
    adminUid: null,
    customerName: details.name,
    customerEmail: details.email,
    customerUid: details.uid,
    createdAt: now,
    updatedAt: now,
    lastMessage: "",
  });
  await appendMessage(ref.id, "system", waitingText(new Date()));
  if (firstMessage) await appendMessage(ref.id, "customer", firstMessage);
  const messages = await readMessages(ref.id);
  return { chatId: ref.id, token, status: "waiting" as SupportStatus, messages };
}

/** Customer posts a message into their chat. Rejected once the chat is closed. */
export async function postCustomerMessage(chatId: string, token: string, text: string) {
  const { data } = await loadChatForCustomer(chatId, token);
  if (data.status === "closed") throw new SupportError("This chat has ended.", 409);
  return appendMessage(chatId, "customer", text);
}

/** Customer ends the chat and returns to the bot. */
export async function endCustomerChat(chatId: string, token: string) {
  const { ref, data } = await loadChatForCustomer(chatId, token);
  if (data.status === "closed") return;
  await ref.update({ status: "closed", updatedAt: new Date().toISOString() });
  await appendMessage(chatId, "system", SYSTEM_TEXT.closedByCustomer);
}

/** Customer poll: status plus messages after a timestamp. */
export async function pollCustomerChat(chatId: string, token: string, after?: string) {
  const { data } = await loadChatForCustomer(chatId, token);
  const messages = await readMessages(chatId, after);
  return { status: data.status as SupportStatus, messages };
}

async function readMessages(chatId: string, after?: string): Promise<SupportMessage[]> {
  let query: FirebaseFirestore.Query = db()
    .collection(CHATS)
    .doc(chatId)
    .collection(MESSAGES)
    .orderBy("createdAt", "asc");
  if (after) query = query.where("createdAt", ">", after);
  const snap = await query.limit(200).get();
  return snap.docs.map((doc) => {
    const data = doc.data();
    return { id: doc.id, from: data.from as SupportSender, text: data.text as string, createdAt: data.createdAt as string };
  });
}

/**
 * Admin: every chat that has not expired, newest activity first.
 * With `since`, only chats with activity after that time.
 */
export async function listOpenChats(since?: string): Promise<SupportChatSummary[]> {
  const now = Date.now();
  const cutoff = new Date(now - UNANSWERED_CHAT_MS).toISOString();
  const snap = await db()
    .collection(CHATS)
    .where("updatedAt", ">=", since && since > cutoff ? since : cutoff)
    .orderBy("updatedAt", "desc")
    .limit(LIST_MAX)
    .get();
  return snap.docs.filter((doc) => !isExpired(doc.data(), now)).map((doc) => toSummary(doc.id, doc.data()));
}

/** Removes a chat, its messages, and the saved copy of the email that told the admin about it. */
async function removeChat(ref: FirebaseFirestore.DocumentReference): Promise<void> {
  await db().recursiveDelete(ref);
  await db().collection("notifications").doc(supportRequestKey(ref.id)).delete();
}

/** Admin: permanently deletes one chat and all of its messages. */
export async function deleteChatAsAdmin(chatId: string) {
  const ref = db().collection(CHATS).doc(chatId);
  const snap = await ref.get();
  if (!snap.exists) throw new SupportError("Chat not found.", 404);
  await removeChat(ref);
}

/** Removes every expired chat. Returns how many were deleted. */
export async function deleteExpiredChats(): Promise<number> {
  const now = Date.now();
  const query = db()
    .collection(CHATS)
    .where("updatedAt", "<", new Date(now - ANSWERED_CHAT_MS).toISOString())
    .orderBy("updatedAt", "asc")
    .limit(DELETE_BATCH);
  let deleted = 0;
  let page = await query.get();
  while (!page.empty) {
    for (const doc of page.docs) {
      if (!isExpired(doc.data(), now)) continue; // Nobody answered it yet, so it stays longer.
      await removeChat(doc.ref);
      deleted += 1;
    }
    page = await query.startAfter(page.docs[page.docs.length - 1]).get();
  }
  return deleted;
}

/** Admin: one chat's details and messages after a timestamp. */
export async function getAdminChat(chatId: string, after?: string) {
  const snap = await db().collection(CHATS).doc(chatId).get();
  if (!snap.exists || !snap.data()) throw new SupportError("Chat not found.", 404);
  return { chat: toSummary(snap.id, snap.data()!), messages: await readMessages(chatId, after) };
}

/** Admin: a specialist joins a waiting chat. The customer sees a system message. */
export async function joinChat(chatId: string, adminUid: string) {
  const ref = db().collection(CHATS).doc(chatId);
  const snap = await ref.get();
  const data = snap.data();
  if (!snap.exists || !data) throw new SupportError("Chat not found.", 404);
  if (data.status === "closed") throw new SupportError("This chat has ended.", 409);
  if (data.status === "live" && data.adminUid !== adminUid) {
    throw new SupportError("Another specialist has already joined this chat.", 409);
  }
  if (data.status === "waiting") {
    await ref.update({ status: "live", adminUid, updatedAt: new Date().toISOString() });
    await appendMessage(chatId, "system", SYSTEM_TEXT.joined);
  }
}

/** Admin: a specialist replies. Only allowed on a live chat they joined. */
export async function replyAsAdmin(chatId: string, adminUid: string, text: string) {
  const snap = await db().collection(CHATS).doc(chatId).get();
  const data = snap.data();
  if (!snap.exists || !data) throw new SupportError("Chat not found.", 404);
  if (data.status !== "live" || data.adminUid !== adminUid) {
    throw new SupportError("Join the chat before replying.", 409);
  }
  return appendMessage(chatId, "admin", text);
}

/** Admin: closes the chat and hands the customer back to the bot. */
export async function closeChatAsAdmin(chatId: string) {
  const ref = db().collection(CHATS).doc(chatId);
  const snap = await ref.get();
  if (!snap.exists) throw new SupportError("Chat not found.", 404);
  if (snap.data()?.status === "closed") return;
  await ref.update({ status: "closed", closedByAdmin: true, updatedAt: new Date().toISOString() });
  await appendMessage(chatId, "system", SYSTEM_TEXT.closedByAdmin);
}
