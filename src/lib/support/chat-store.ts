import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";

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
/** A chat is removed this long after its last message or status change. */
export const CHAT_RETENTION_MS = 24 * 60 * 60 * 1000;

/** ISO timestamp before which a chat counts as expired. */
function expiryCutoff(): string {
  return new Date(Date.now() - CHAT_RETENTION_MS).toISOString();
}

export const SYSTEM_TEXT = {
  waiting:
    "Connecting you to a support specialist. Someone will join shortly. Your messages are saved here, so you can keep typing.",
  joined: "A support specialist has joined the conversation.",
  closedByCustomer: "You ended the chat. You're back with the store assistant.",
  closedByAdmin: "The support specialist has closed this chat. You're back with the store assistant.",
} as const;

function db() {
  const firestore = getAdminDb();
  if (!firestore) throw new SupportError("Live support is not available right now.", 503);
  return firestore;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function toSummary(id: string, data: FirebaseFirestore.DocumentData): SupportChatSummary {
  return {
    id,
    status: data.status as SupportStatus,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    lastMessage: data.lastMessage ?? "",
    adminUid: data.adminUid ?? null,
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
  if (String(data.updatedAt) < expiryCutoff()) {
    throw new SupportError("Chat not found.", 404);
  }
  return { ref: snap.ref, data };
}

/** Starts a waiting chat for a customer and returns the token they must keep. */
/** Name for a signed-in customer, from their saved profile. Empty when the profile has no name yet. */
export async function readAccountName(uid: string): Promise<string> {
  const snap = await db().collection("users").doc(uid).get();
  const name = snap.data()?.name;
  return typeof name === "string" ? name.trim() : "";
}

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
  await appendMessage(ref.id, "system", SYSTEM_TEXT.waiting);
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
 * Admin: waiting, live and recently closed chats (within the retention period), newest activity first.
 * With `since`, only chats with activity after that time.
 */
export async function listOpenChats(since?: string): Promise<SupportChatSummary[]> {
  const cutoff = expiryCutoff();
  const snap = await db()
    .collection(CHATS)
    .where("updatedAt", ">=", since && since > cutoff ? since : cutoff)
    .orderBy("updatedAt", "desc")
    .limit(100)
    .get();
  return snap.docs.map((doc) => toSummary(doc.id, doc.data()));
}

/** Admin: permanently deletes one chat and all of its messages. */
export async function deleteChatAsAdmin(chatId: string) {
  const ref = db().collection(CHATS).doc(chatId);
  const snap = await ref.get();
  if (!snap.exists) throw new SupportError("Chat not found.", 404);
  await db().recursiveDelete(ref);
}

/** Removes every chat whose last update is older than the retention period. Returns how many were deleted. */
export async function deleteExpiredChats(): Promise<number> {
  const firestore = db();
  let deleted = 0;
  for (;;) {
    const snap = await firestore
      .collection(CHATS)
      .where("updatedAt", "<", expiryCutoff())
      .limit(50)
      .get();
    if (snap.empty) break;
    for (const doc of snap.docs) {
      await firestore.recursiveDelete(doc.ref);
      deleted += 1;
    }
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
  await ref.update({ status: "closed", updatedAt: new Date().toISOString() });
  await appendMessage(chatId, "system", SYSTEM_TEXT.closedByAdmin);
}
