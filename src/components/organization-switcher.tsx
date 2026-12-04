"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Org = { id: string; name: string; displayName: string | null };
export function OrganizationSwitcher({ organizations, activeId }: { organizations: Org[]; activeId: string | null }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function change(organizationId: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/organizations/selection", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error?.message ?? "Unable to switch organization.");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to switch organization."); }
    finally { setBusy(false); }
  }
  return <div className="flex min-w-0 flex-col"><label className="sr-only" htmlFor="organization-switcher">Selected organization</label><select id="organization-switcher" disabled={busy || organizations.length < 2} value={activeId ?? ""} onChange={(e) => void change(e.target.value)} className="max-w-56 truncate rounded-lg border border-[#e2e8e1] bg-white px-3 py-2 text-sm font-medium disabled:opacity-70">
    {organizations.length === 0 ? <option value="">No organization yet</option> : organizations.map((org) => <option key={org.id} value={org.id}>{org.displayName || org.name}</option>)}
  </select>{error && <span role="alert" className="mt-1 text-xs text-red-700">{error}</span>}</div>;
}
