"use client";

import { useState } from "react";
import { useAccountStore } from "@/lib/store/account-store";

/** Subscribe opens the sign-up form with this email already filled in. */
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const openAuth = useAccountStore((s) => s.openAuth);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    openAuth("signup", trimmed);
    setEmail("");
  }

  return (
    <div className="w-full max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          aria-label="Email address"
          className="h-12 w-full shrink-0 rounded-full border border-[#9FD4BF] bg-white px-5 text-base text-ink placeholder:text-ink-muted focus:border-[#0F7A56] focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none sm:w-auto sm:flex-1 sm:shrink sm:text-sm"
        />
        <button
          type="submit"
          className="h-12 shrink-0 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
        >
          Subscribe
        </button>
      </form>
    </div>
  );
}
