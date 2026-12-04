"use client";

import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import Link from "next/link";

const client = createAuthClient();
export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(formData: FormData) {
    setBusy(true); setMessage("");
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "");
    const callbackURL = window.sessionStorage.getItem("filinexa-invitation-token") ? "/invitations/accept" : "/app";
    const result = mode === "signin"
      ? await client.signIn.email({ email, password, callbackURL })
      : await client.signUp.email({ name, email, password, callbackURL });
    setBusy(false);
    if (result.error) { setMessage(result.error.message ?? "Unable to authenticate."); return; }
    window.location.assign(callbackURL);
  }
  return <section className="w-full max-w-md rounded-3xl border border-[#e2e8e1] bg-white p-8 shadow-sm">
    <Link href="/" className="text-lg font-bold">Filinexa</Link><h1 className="mt-8 text-2xl font-semibold">{mode === "signin" ? "Sign in to your workspace" : "Create your Filinexa account"}</h1>
    <form action={submit} className="mt-6 grid gap-4">{mode === "signup" && <label className="grid gap-2 text-sm font-medium">Full name<input name="name" required minLength={2} autoComplete="name" className="rounded-xl border border-[#dce2dc] px-3 py-2.5 outline-none focus:border-[#12634f]" /></label>}
      <label className="grid gap-2 text-sm font-medium">Email<input name="email" type="email" required autoComplete="email" className="rounded-xl border border-[#dce2dc] px-3 py-2.5 outline-none focus:border-[#12634f]" /></label>
      <label className="grid gap-2 text-sm font-medium">Password<input name="password" type="password" required minLength={12} autoComplete={mode === "signin" ? "current-password" : "new-password"} className="rounded-xl border border-[#dce2dc] px-3 py-2.5 outline-none focus:border-[#12634f]" /><span className="text-xs font-normal text-[#829088]">Use at least 12 characters.</span></label>
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      <button disabled={busy} className="mt-2 rounded-xl bg-[#12634f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
    </form>
    <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }} className="mt-5 text-sm font-medium text-[#12634f]">{mode === "signin" ? "New to Filinexa? Create an account" : "Already have an account? Sign in"}</button>
    <p className="mt-5 text-xs leading-5 text-[#829088]">Account recovery and email verification delivery are not configured in Phase 1.</p>
  </section>;
}
