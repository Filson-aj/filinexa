"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "@/lib/client-api";

export function InvitationAcceptance() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    const saved = fromLink || window.sessionStorage.getItem("filinexa-invitation-token") || "";
    queueMicrotask(() => setToken(saved));
    if (fromLink) {
      window.sessionStorage.setItem("filinexa-invitation-token", fromLink);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  async function accept() {
    setBusy(true); setError(""); setNeedsSignIn(false);
    try {
      const result = await apiRequest<{ organizationId: string }>("/api/v1/invitations/accept", { method: "POST", body: JSON.stringify({ token }) });
      window.sessionStorage.removeItem("filinexa-invitation-token");
      await apiRequest("/api/v1/organizations/selection", { method: "POST", body: JSON.stringify({ organizationId: result.organizationId }) });
      router.push("/app"); router.refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to accept invitation.";
      setError(message); setNeedsSignIn(message === "Sign in to continue.");
    } finally { setBusy(false); }
  }
  return <section className="mt-6 max-w-lg rounded-2xl border border-[#e2e8e1] bg-white p-6">
    <p className="text-sm leading-6 text-[#65746e]">Accepting adds the signed-in account to the organization associated with this invitation. The account email must match.</p>
    {!token && <p className="mt-3 text-sm text-amber-800">No invitation token was found in this link.</p>}
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    <div className="mt-5 flex flex-wrap items-center gap-4"><button onClick={() => void accept()} disabled={busy || token.length < 32} className="rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Accepting…" : "Accept invitation"}</button>{needsSignIn && <Link href="/sign-in" className="text-sm font-semibold text-[#12634f]">Sign in or create your account</Link>}</div>
  </section>;
}
