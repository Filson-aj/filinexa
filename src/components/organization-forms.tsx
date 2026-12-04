"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/client-api";

type Values = { id: string; name: string; displayName: string | null; contactEmail: string | null; contactPhone: string | null; addressLine1: string | null; addressLine2: string | null; city: string | null; state: string | null; postalCode: string | null; country: string; currency: string; timeZone: string };
const fields: { name: keyof Values; label: string; type?: string }[] = [
  { name: "name", label: "Legal organization name" }, { name: "displayName", label: "Display name" },
  { name: "contactEmail", label: "Contact email", type: "email" }, { name: "contactPhone", label: "Contact phone", type: "tel" },
  { name: "addressLine1", label: "Address line 1" }, { name: "addressLine2", label: "Address line 2" },
  { name: "city", label: "City" }, { name: "state", label: "State" }, { name: "postalCode", label: "Postal code" },
  { name: "country", label: "Country code (ISO 3166-1 alpha-2)" }, { name: "currency", label: "Currency code (ISO 4217)" }, { name: "timeZone", label: "Time zone (IANA)" },
];
function Input({ name, label, type = "text", defaultValue = "" }: { name: string; label: string; type?: string; defaultValue?: string | null }) { return <label className="grid gap-1.5 text-sm font-medium">{label}<input name={name} type={type} defaultValue={defaultValue ?? ""} required={name === "name"} className="rounded-xl border border-[#dce2dc] bg-white px-3 py-2.5 outline-none focus:border-[#12634f]" /></label>; }

export function OrganizationCreateForm() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const router = useRouter();
  async function submit(formData: FormData) {
    setBusy(true); setError("");
    try {
      const data: Record<string, unknown> = Object.fromEntries(formData.entries());
      for (const key of ["displayName", "contactEmail", "contactPhone", "addressLine1", "addressLine2", "city", "state", "postalCode"]) if (data[key] === "") data[key] = null;
      const org = await apiRequest<{ id: string }>("/api/v1/organizations", { method: "POST", body: JSON.stringify(data) });
      await apiRequest("/api/v1/organizations/selection", { method: "POST", body: JSON.stringify({ organizationId: org.id }) });
      router.push("/app"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to create organization."); }
    finally { setBusy(false); }
  }
  return <form action={submit} className="mt-7 grid gap-4 rounded-2xl border border-[#e2e8e1] bg-white p-6 sm:grid-cols-2">{fields.map((field) => <Input key={field.name} {...field} defaultValue={field.name === "country" ? "NG" : field.name === "currency" ? "NGN" : field.name === "timeZone" ? "Africa/Lagos" : ""} />)}<p className="sm:col-span-2 text-xs text-[#65746e]">Country, currency, and time-zone defaults are Nigeria (NG), Nigerian naira (NGN), and Africa/Lagos. You can adjust them for your organization.</p>{error && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{error}</p>}<button disabled={busy} className="rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Creating…" : "Create organization"}</button></form>;
}

export function OrganizationSettingsForm({ organization }: { organization: Values }) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  async function submit(formData: FormData) {
    setBusy(true); setMessage(""); setError("");
    try {
      const data: Record<string, unknown> = Object.fromEntries(formData.entries());
      for (const key of ["displayName", "contactEmail", "contactPhone", "addressLine1", "addressLine2", "city", "state", "postalCode"]) if (data[key] === "") data[key] = null;
      await apiRequest(`/api/v1/organizations/${encodeURIComponent(organization.id)}`, { method: "PATCH", body: JSON.stringify(data) }); setMessage("Organization settings saved.");
    }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to save settings."); }
    finally { setBusy(false); }
  }
  return <form action={submit} className="mt-7 grid gap-4 rounded-2xl border border-[#e2e8e1] bg-white p-6 sm:grid-cols-2">{fields.map((field) => <Input key={field.name} {...field} defaultValue={organization[field.name]} />)}{message && <p role="status" className="sm:col-span-2 text-sm text-[#12634f]">{message}</p>}{error && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{error}</p>}<button disabled={busy} className="rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save settings"}</button></form>;
}
