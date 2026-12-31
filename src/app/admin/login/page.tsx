"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { ArrowRight, Lock } from "lucide-react";
import { STORE_INFO } from "@/lib/constants/store";
import { shopLink } from "@/lib/utils/shop-link";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";

function describeAuthError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Incorrect email or password.";
    case "auth/missing-password":
      return "Enter your password.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    default:
      return "Sign-in failed. Please try again.";
  }
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!isFirebaseClientConfigured()) {
      setError("Firebase is not configured. Add the NEXT_PUBLIC_FIREBASE_* keys to .env.");
      return;
    }

    setSubmitting(true);
    const auth = getClientAuth();
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const result = await credential.user.getIdTokenResult(true);
      if (result.claims.admin === true) {
        router.replace(adminPath());
        return;
      }
      await signOut(auth);
      setError("This account does not have admin access.");
    } catch (caught) {
      setError(describeAuthError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5F2] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#E9E5DC] bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-8">
        <p className="font-sans text-base font-extrabold tracking-tight text-[#111111]">{STORE_INFO.name}</p>
        <p className="text-sm text-[#6E6A63]">Store admin</p>

        <h1 className="mt-6 font-sans text-2xl font-extrabold text-[#111111]">
          Sign in
        </h1>
        <p className="mt-1 text-sm text-[#5D5952]">Orders, payments, delivery and stock in one place.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-semibold text-[#111111]">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@boutiquestores.ng"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base text-[#111111] focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-semibold text-[#111111]">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base text-[#111111] focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none sm:text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <a
          href={shopLink("/")}
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#111111] hover:underline"
        >
          Back to the store
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </main>
  );
}
