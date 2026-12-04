"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/client-api";

type Settings = { frequency: string; currency: string; minorUnitDigits: number; periodStartDay: number };
type Component = { id: string; name: string; type: "EARNING" | "DEDUCTION"; method: "FIXED" | "PERCENTAGE_OF_BASE" | "MANUAL"; amountMinor: string | null; rateBasisPoints: number | null; status: string; effectiveFrom: string; effectiveTo: string | null };
type Employee = { id: string; employeeNumber: string; firstName: string; lastName: string; status: string };
type Compensation = { id: string; employeeId: string; baseSalaryMinor: string; currency: string; effectiveFrom: string; effectiveTo: string | null; employee: Employee; components: Array<{ component: Component }> };
type Period = { id: string; startDate: string; endDate: string; payDate: string | null; status: string; run: { id: string; status: string } | null };
type PayrollRun = { id: string; status: string; currency: string; calculationVersion: number; period: Period };
type Result = { id: string; employeeNumber: string; employeeName: string; basePayMinor: string; earningsMinor: string; grossPayMinor: string; deductionsMinor: string; netPayMinor: string; breakdown: Array<{ componentId: string; name: string; type: string; method: string; amountMinor: number }> };
type ManualInput = { id: string; employee: Employee; component: { name: string; type: string }; amountMinor: string; note: string };
type AuditEvent = { id: string; action: string; actor: { name: string; email: string }; reason: string | null; createdAt: string };
type RunDetail = PayrollRun & { results: Result[]; manualInputs: ManualInput[]; auditEvents: AuditEvent[]; snapshots: Array<{ version: number; createdAt: string; inputs: unknown; totals: unknown }> };

const cls = "w-full rounded-xl border border-[#dce2dc] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#12634f]";
const label = "grid gap-1.5 text-sm font-medium text-[#33433b]";
function toMinor(text: string, digits: number) {
  if (!/^\d+(?:\.\d*)?$/.test(text)) throw new Error("Enter a non-negative amount.");
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > digits) throw new Error(`This currency allows at most ${digits} decimal places.`);
  const value = BigInt(whole) * (BigInt(10) ** BigInt(digits)) + BigInt((fraction + "0".repeat(digits)).slice(0, digits) || "0");
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Amount is above the supported calculation limit.");
  return Number(value);
}
function toBasisPoints(text: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error("Enter a percentage with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const value = BigInt(whole) * BigInt(100) + BigInt((fraction + "00").slice(0, 2));
  if (value > BigInt(100_000)) throw new Error("Percentage cannot exceed 1000%.");
  return Number(value);
}
function money(value: string | number, currency: string, digits: number) {
  const integer = BigInt(value); const scale = BigInt(10) ** BigInt(digits); const whole = integer / scale;
  const decimal = digits ? `.${(integer % scale).toString().padStart(digits, "0")}` : "";
  return `${currency} ${whole.toLocaleString("en-NG")}${decimal}`;
}
function sumMinor(values: Array<string | number>) { return values.reduce((sum, value) => sum + BigInt(value), BigInt(0)).toString(); }
function Message({ error, success }: { error: string; success: string }) { return <>{error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}{success && <p role="status" className="rounded-xl bg-[#edf4ef] p-3 text-sm text-[#12634f]">{success}</p>}</>; }
function dateOnly(value: string) { return new Date(value).toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "UTC" }); }

export function PayrollManager({ organizationId, role, organizationCurrency }: { organizationId: string; role: string; organizationCurrency: string }) {
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}/payroll`;
  const canRead = ["OWNER", "ADMIN", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR"].includes(role);
  const canSettings = ["OWNER", "ADMIN", "PAYROLL_OFFICER"].includes(role);
  const canCompensation = ["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER"].includes(role);
  const canPrepare = ["OWNER", "ADMIN", "PAYROLL_OFFICER"].includes(role);
  const canReview = ["OWNER", "ADMIN", "PAYROLL_OFFICER", "APPROVER"].includes(role);
  const canApprove = ["OWNER", "ADMIN", "APPROVER"].includes(role);
  const canAudit = ["OWNER", "ADMIN", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR"].includes(role);
  const [settings, setSettings] = useState<Settings>({ frequency: "MONTHLY", currency: organizationCurrency, minorUnitDigits: 2, periodStartDay: 1 });
  const [components, setComponents] = useState<Component[]>([]); const [employees, setEmployees] = useState<Employee[]>([]); const [compensations, setCompensations] = useState<Compensation[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]); const [runs, setRuns] = useState<PayrollRun[]>([]); const [detail, setDetail] = useState<RunDetail | null>(null);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState("");

  const refresh = useCallback(async () => {
    const tasks: Promise<void>[] = [];
    if (canRead) tasks.push(apiRequest<Settings>(`${base}/settings`).then(setSettings));
    if (canRead || canCompensation) tasks.push(apiRequest<Component[]>(`${base}/components`).then(setComponents));
    if (canCompensation) {
      tasks.push(apiRequest<{ items: Employee[] }>(`/api/v1/organizations/${encodeURIComponent(organizationId)}/employees?page=1&pageSize=100&status=ACTIVE`).then((result) => setEmployees(result.items)));
      tasks.push(apiRequest<Compensation[]>(`${base}/compensations`).then(setCompensations));
    }
    if (canRead) {
      tasks.push(apiRequest<Period[]>(`${base}/periods`).then(setPeriods));
      tasks.push(apiRequest<{ items: PayrollRun[] }>(`${base}/runs?page=1&pageSize=100`).then((result) => setRuns(result.items)));
    }
    await Promise.all(tasks);
  }, [base, canRead, canCompensation, organizationId]);

  useEffect(() => {
    let cancelled = false;
    refresh().catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Unable to load payroll workspace."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [refresh]);

  async function perform(work: () => Promise<unknown>, message: string, reload = true) {
    setBusy(true); setError(""); setSuccess("");
    try { await work(); if (reload) await refresh(); setSuccess(message); }
    catch (e) { setError(e instanceof Error ? e.message : "The payroll action failed."); }
    finally { setBusy(false); }
  }

  async function openRun(runId: string) {
    setError(""); setSuccess(""); setDetail(null);
    try { setDetail(await apiRequest<RunDetail>(`${base}/runs/${runId}`)); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load payroll run."); }
  }

  async function addComponent(form: FormData) {
    await perform(() => {
      const method = String(form.get("method")) as Component["method"];
      const amountValue = method === "FIXED" ? toMinor(String(form.get("amount")), settings.minorUnitDigits) : null;
      const rate = method === "PERCENTAGE_OF_BASE" ? toBasisPoints(String(form.get("rate"))) : null;
      return apiRequest(`${base}/components`, { method: "POST", body: JSON.stringify({ name: form.get("name"), type: form.get("type"), method, amountMinor: amountValue, rateBasisPoints: rate, effectiveFrom: form.get("effectiveFrom") }) });
    }, "Pay component created.");
  }

  async function addCompensation(form: FormData) {
    const assigned = components.filter((component) => component.status === "ACTIVE" && component.method !== "MANUAL" && form.getAll("componentId").includes(component.id));
    await perform(() => apiRequest(`${base}/compensations`, { method: "POST", body: JSON.stringify({ employeeId: form.get("employeeId"), baseSalaryMinor: toMinor(String(form.get("baseSalary")), settings.minorUnitDigits), effectiveFrom: form.get("effectiveFrom"), components: assigned.map((component) => ({ componentId: component.id })) }) }), "Compensation version added.");
  }

  async function addPeriod(form: FormData) {
    await perform(() => apiRequest(`${base}/periods`, { method: "POST", body: JSON.stringify({ startDate: form.get("startDate"), endDate: form.get("endDate"), payDate: form.get("payDate") || null }) }), "Payroll period created.");
  }

  async function addManual(form: FormData) {
    if (!detail) return;
    await perform(async () => {
      const amountMinor = toMinor(String(form.get("amount")), settings.minorUnitDigits);
      await apiRequest(`${base}/runs/${detail.id}/manual-inputs`, { method: "POST", body: JSON.stringify({ employeeId: form.get("employeeId"), componentId: form.get("componentId"), amountMinor, note: form.get("note") }) });
      await openRun(detail.id);
    }, "Payroll input saved.", false);
  }

  async function action(actionName: string, confirmation?: string, reason?: string) {
    if (!detail) return;
    if (confirmation && !window.confirm(confirmation)) return;
    await perform(async () => {
      await apiRequest(`${base}/runs/${detail.id}/${actionName}`, { method: "POST", body: JSON.stringify(reason ? { reason } : {}) });
      await openRun(detail.id);
    }, ({ calculate: "calculated", review: "moved to review", submit: "submitted for approval", approve: "approved", reject: "rejected", finalize: "finalized", reopen: "returned to draft", cancel: "cancelled" } as Record<string, string>)[actionName] ?? "updated");
  }

  if (loading) return <p className="mt-6 rounded-2xl bg-white p-6 text-sm text-[#65746e]">Loading payroll workspace…</p>;
  return <div className="mt-7 grid gap-8">
    <Message error={error} success={success} />
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950"><strong>Manual payroll rules only.</strong> No Nigerian tax, pension, statutory deduction, wallet, bank transfer, or disbursement calculations are implemented. Confirm legal, accounting, and employee eligibility rules before relying on these results.</section>

    {canRead && <section className="grid gap-5 rounded-2xl border border-[#e2e8e1] bg-white p-5">
      <div><h2 className="text-lg font-semibold">Payroll settings</h2><p className="mt-1 text-sm text-[#65746e]">Currency amounts are stored as integer minor units; this precision setting controls their display.</p></div>
      <div className="grid gap-2 text-sm sm:grid-cols-2"><p>Frequency: <strong>{settings.frequency}</strong></p><p>Currency: <strong>{settings.currency}</strong></p><p>Minor unit digits: <strong>{settings.minorUnitDigits}</strong></p><p>Monthly cycle starts: <strong>day {settings.periodStartDay}</strong></p></div>
      {canSettings && <form action={(form) => perform(() => apiRequest(`${base}/settings`, { method: "PATCH", body: JSON.stringify({ frequency: form.get("frequency"), currency: String(form.get("currency")).toUpperCase(), minorUnitDigits: Number(form.get("minorUnitDigits")), periodStartDay: Number(form.get("periodStartDay")) }) }), "Payroll settings saved.")} className="grid gap-3 md:grid-cols-4 md:items-end">
        <label className={label}>Frequency<select name="frequency" defaultValue={settings.frequency} className={cls}><option>MONTHLY</option><option>SEMIMONTHLY</option><option>BIWEEKLY</option><option>WEEKLY</option></select></label>
        <label className={label}>Currency<input name="currency" defaultValue={settings.currency} maxLength={3} required className={cls} /></label>
        <label className={label}>Minor unit digits<input name="minorUnitDigits" type="number" min="0" max="4" defaultValue={settings.minorUnitDigits} required className={cls} /></label>
        <label className={label}>Monthly start day<input name="periodStartDay" type="number" min="1" max="28" defaultValue={settings.periodStartDay} required className={cls} /></label>
        <button disabled={busy} className="rounded-xl bg-[#12634f] px-4 py-2.5 text-sm font-semibold text-white md:col-span-4 md:justify-self-start">Save settings</button>
      </form>}
    </section>}

    {(canSettings || canCompensation) && <section className="grid gap-5 rounded-2xl border border-[#e2e8e1] bg-white p-5">
      <div><h2 className="text-lg font-semibold">Pay components</h2><p className="mt-1 text-sm text-[#65746e]">Percentages use base salary only. Manual components are entered per employee for each draft period.</p></div>
      <div className="grid gap-2 sm:grid-cols-2">{components.map((component) => <div key={component.id} className="rounded-xl bg-[#f6f7f3] p-3 text-sm"><strong>{component.name}</strong><span className="ml-2 text-xs text-[#65746e]">{component.type} · {component.method} · {component.status}</span>{component.amountMinor != null && <p className="mt-1 text-xs text-[#65746e]">Default {money(component.amountMinor, settings.currency, settings.minorUnitDigits)}</p>}{canSettings && <button disabled={busy} onClick={() => void perform(() => apiRequest(`${base}/components/${component.id}`, { method: "PATCH", body: JSON.stringify({ status: component.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) }), `Component ${component.status === "ACTIVE" ? "deactivated" : "activated"}.`)} className="mt-2 block text-xs font-semibold text-[#12634f]">{component.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>}</div>)}</div>
      {canSettings && <form action={addComponent} className="grid gap-3 rounded-xl border border-[#edf0eb] p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <label className={`${label} lg:col-span-2`}>Name<input name="name" required maxLength={100} className={cls} /></label>
        <label className={label}>Type<select name="type" className={cls}><option>EARNING</option><option>DEDUCTION</option></select></label>
        <label className={label}>Method<select name="method" className={cls}><option>FIXED</option><option>PERCENTAGE_OF_BASE</option><option>MANUAL</option></select></label>
        <label className={label}>Fixed amount<input name="amount" type="text" inputMode="decimal" placeholder={`0.${"0".repeat(settings.minorUnitDigits)}`} className={cls} /></label>
        <label className={label}>Percent<input name="rate" type="number" min="0" max="1000" step="0.01" placeholder="0.00" className={cls} /></label>
        <label className={`${label} lg:col-span-2`}>Effective from<input name="effectiveFrom" type="date" required className={cls} /></label>
        <button disabled={busy} className="rounded-xl bg-[#12634f] px-4 py-2.5 text-sm font-semibold text-white">Add component</button>
      </form>}
    </section>}

    {canCompensation && <section className="grid gap-5 rounded-2xl border border-[#e2e8e1] bg-white p-5">
      <div><h2 className="text-lg font-semibold">Employee compensation</h2><p className="mt-1 text-sm text-[#65746e]">A new effective-dated record preserves the previous version. Compensation must cover a full payroll period; mid-period proration is not supported.</p></div>
      {employees.length === 0 ? <p className="rounded-xl bg-[#f6f7f3] p-4 text-sm text-[#65746e]">Add active employee records before assigning compensation.</p> : <form action={addCompensation} className="grid gap-3 rounded-xl border border-[#edf0eb] p-4 md:grid-cols-3 md:items-end">
        <label className={label}>Employee<select name="employeeId" required className={cls}>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employeeNumber} · {employee.firstName} {employee.lastName}</option>)}</select></label>
        <label className={label}>Base salary for each payroll period<input name="baseSalary" type="text" inputMode="decimal" required className={cls} /></label>
        <label className={label}>Effective from<input name="effectiveFrom" type="date" required className={cls} /></label>
        <fieldset className="grid gap-2 md:col-span-3"><legend className="text-sm font-medium">Recurring components</legend>{components.filter((component) => component.status === "ACTIVE" && component.method !== "MANUAL").map((component) => <label key={component.id} className="flex items-center gap-2 text-sm"><input name="componentId" type="checkbox" value={component.id} />{component.name} · {component.type} · {component.method}</label>)}</fieldset>
        <button disabled={busy} className="rounded-xl bg-[#12634f] px-4 py-2.5 text-sm font-semibold text-white md:col-span-3 md:justify-self-start">Add compensation version</button>
      </form>}
      <div className="grid gap-2">{compensations.map((record) => <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f6f7f3] p-3 text-sm"><span>{record.employee.employeeNumber} · {record.employee.firstName} {record.employee.lastName}: <strong>{money(record.baseSalaryMinor, record.currency, settings.minorUnitDigits)}</strong> from {dateOnly(record.effectiveFrom)}{record.effectiveTo ? ` through ${dateOnly(record.effectiveTo)}` : " onward"}</span>{canCompensation && !record.effectiveTo && <button disabled={busy} onClick={() => { const end = window.prompt("Last effective date for this compensation version (YYYY-MM-DD):"); if (end) void perform(() => apiRequest(`${base}/compensations/${record.id}`, { method: "PATCH", body: JSON.stringify({ effectiveTo: end }) }), "Compensation version closed."); }} className="text-xs font-semibold text-[#12634f]">Close version</button>}</div>)}</div>
    </section>}

    {canRead && <section className="grid gap-5 rounded-2xl border border-[#e2e8e1] bg-white p-5">
      <div><h2 className="text-lg font-semibold">Periods and payroll runs</h2><p className="mt-1 text-sm text-[#65746e]">An overlapping period is rejected. Each period may have one run; cancelled runs remain attached and auditable.</p></div>
      {canPrepare && <form action={addPeriod} className="grid gap-3 rounded-xl border border-[#edf0eb] p-4 sm:grid-cols-4 sm:items-end"><label className={label}>Start date<input name="startDate" type="date" required className={cls} /></label><label className={label}>End date<input name="endDate" type="date" required className={cls} /></label><label className={label}>Pay date<input name="payDate" type="date" className={cls} /></label><button disabled={busy} className="rounded-xl bg-[#12634f] px-4 py-2.5 text-sm font-semibold text-white">Create period</button></form>}
      <div className="grid gap-2">{periods.map((period) => <div key={period.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f6f7f3] p-3 text-sm"><div><strong>{dateOnly(period.startDate)} – {dateOnly(period.endDate)}</strong><span className="ml-2 text-xs text-[#65746e]">{period.status}{period.run ? ` · Run ${period.run.status}` : " · No run"}</span></div>{canPrepare && !period.run && period.status === "OPEN" && <button disabled={busy} onClick={() => void perform(() => apiRequest(`${base}/runs`, { method: "POST", body: JSON.stringify({ periodId: period.id }) }), "Draft payroll run created.")} className="font-semibold text-[#12634f]">Create run</button>}{canPrepare && period.run?.status && ["FINALIZED", "CANCELLED"].includes(period.run.status) && period.status === "OPEN" && <button disabled={busy} onClick={() => void perform(() => apiRequest(`${base}/periods/${period.id}`, { method: "POST" }), "Payroll period closed.")} className="font-semibold text-[#12634f]">Close period</button>}</div>)}</div>
      <div className="grid gap-2">{runs.map((run) => <button key={run.id} onClick={() => void openRun(run.id)} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm ${detail?.id === run.id ? "border-[#12634f] bg-[#edf4ef]" : "border-[#e2e8e1] bg-white"}`}><span>{dateOnly(run.period.startDate)} – {dateOnly(run.period.endDate)} · {run.currency}</span><strong>{run.status.replaceAll("_", " ")}</strong></button>)}</div>
    </section>}

    {detail && <section className="grid gap-5 rounded-2xl border border-[#e2e8e1] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#12634f]">Payroll run</p><h2 className="mt-1 text-xl font-semibold">{dateOnly(detail.period.startDate)} – {dateOnly(detail.period.endDate)}</h2><p className="mt-1 text-sm text-[#65746e]">Status: <strong>{detail.status.replaceAll("_", " ")}</strong> · Calculation version {detail.calculationVersion} · {detail.currency}</p></div><div className="flex flex-wrap gap-2">
        {detail.status === "DRAFT" && canPrepare && <button disabled={busy} onClick={() => void action("calculate", "Calculate this draft from its current compensation and manual inputs?")} className="rounded-xl bg-[#12634f] px-4 py-2 text-sm font-semibold text-white">Calculate</button>}
        {detail.status === "CALCULATED" && canReview && <button disabled={busy} onClick={() => void action("review")} className="rounded-xl bg-[#12634f] px-4 py-2 text-sm font-semibold text-white">Start review</button>}
        {detail.status === "IN_REVIEW" && canReview && <button disabled={busy} onClick={() => void action("submit")} className="rounded-xl bg-[#12634f] px-4 py-2 text-sm font-semibold text-white">Submit for approval</button>}
        {detail.status === "PENDING_APPROVAL" && canApprove && <><button disabled={busy} onClick={() => void action("approve", "Approve this payroll calculation?")} className="rounded-xl bg-[#12634f] px-4 py-2 text-sm font-semibold text-white">Approve</button><button disabled={busy} onClick={() => { const reason = window.prompt("Reason for rejection (required):"); if (reason) void action("reject", undefined, reason); }} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">Reject</button></>}
        {detail.status === "APPROVED" && canApprove && <button disabled={busy} onClick={() => void action("finalize", "Finalize and lock this payroll record? This does not pay employees.")} className="rounded-xl bg-[#12634f] px-4 py-2 text-sm font-semibold text-white">Finalize</button>}
        {detail.status === "REJECTED" && canPrepare && <button disabled={busy} onClick={() => void action("reopen", "Return this rejected run to draft for correction?")} className="rounded-xl border border-[#12634f] px-4 py-2 text-sm font-semibold text-[#12634f]">Return to draft</button>}
        {detail.status === "DRAFT" && canPrepare && <button disabled={busy} onClick={() => { const reason = window.prompt("Reason for cancellation (required):"); if (reason) void action("cancel", "Cancel this uncalculated draft?", reason); }} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">Cancel draft</button>}
      </div></div>
      {detail.status === "DRAFT" && canPrepare && <form action={addManual} className="grid gap-3 rounded-xl border border-[#edf0eb] p-4 md:grid-cols-4 md:items-end"><p className="text-sm font-semibold md:col-span-4">Manual period entries</p><label className={label}>Employee<select name="employeeId" required className={cls}>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employeeNumber} · {employee.firstName} {employee.lastName}</option>)}</select></label><label className={label}>Manual component<select name="componentId" required className={cls}>{components.filter((component) => component.status === "ACTIVE" && component.method === "MANUAL").map((component) => <option key={component.id} value={component.id}>{component.name} · {component.type}</option>)}</select></label><label className={label}>Amount<input name="amount" type="text" inputMode="decimal" required className={cls} /></label><label className={label}>Reason / note<input name="note" minLength={3} maxLength={500} required className={cls} /></label><button disabled={busy} className="rounded-xl border border-[#12634f] px-4 py-2.5 text-sm font-semibold text-[#12634f] md:col-span-4 md:justify-self-start">Save manual entry</button></form>}
      {detail.results.length > 0 && <><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[["Base pay", sumMinor(detail.results.map((item) => item.basePayMinor))], ["Earnings", sumMinor(detail.results.map((item) => item.earningsMinor))], ["Gross pay", sumMinor(detail.results.map((item) => item.grossPayMinor))], ["Deductions", sumMinor(detail.results.map((item) => item.deductionsMinor))], ["Net pay", sumMinor(detail.results.map((item) => item.netPayMinor))]].map(([title, amount]) => <div key={title} className="rounded-xl bg-[#f6f7f3] p-4"><p className="text-xs text-[#65746e]">{title}</p><p className="mt-2 font-semibold">{money(amount, detail.currency, settings.minorUnitDigits)}</p></div>)}</div><div className="overflow-x-auto rounded-xl border border-[#e2e8e1]"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-[#f6f7f3] text-xs uppercase text-[#65746e]"><tr>{["Employee", "Base", "Earnings", "Gross", "Deductions", "Net"].map((heading) => <th key={heading} className="p-3">{heading}</th>)}</tr></thead><tbody>{detail.results.map((result) => <tr key={result.id} className="border-t border-[#edf0eb]"><td className="p-3"><strong>{result.employeeName}</strong><p className="text-xs text-[#65746e]">{result.employeeNumber}</p>{result.breakdown.map((line) => <p key={line.componentId} className="mt-1 text-xs text-[#65746e]">{line.name} · {line.type.toLowerCase()} · {line.method === "MANUAL" ? "manual input" : "organization-defined"}: {money(line.amountMinor, detail.currency, settings.minorUnitDigits)}</p>)}</td><td className="p-3">{money(result.basePayMinor, detail.currency, settings.minorUnitDigits)}</td><td className="p-3">{money(result.earningsMinor, detail.currency, settings.minorUnitDigits)}</td><td className="p-3">{money(result.grossPayMinor, detail.currency, settings.minorUnitDigits)}</td><td className="p-3">{money(result.deductionsMinor, detail.currency, settings.minorUnitDigits)}</td><td className="p-3 font-semibold">{money(result.netPayMinor, detail.currency, settings.minorUnitDigits)}</td></tr>)}</tbody></table></div><p className="text-xs text-[#65746e]">Results are calculated records only. Filinexa has not initiated payment or marked anyone paid.</p></>}
      {detail.manualInputs.length > 0 && <div><h3 className="font-semibold">Manual input history</h3>{detail.manualInputs.map((item) => <p key={item.id} className="mt-2 text-sm">{item.employee.employeeNumber} · {item.employee.firstName} {item.employee.lastName}: {item.component.name} {money(item.amountMinor, detail.currency, settings.minorUnitDigits)} — {item.note}</p>)}</div>}
      {canAudit && <div><h3 className="font-semibold">Run audit history</h3><ol className="mt-2 grid gap-2">{detail.auditEvents.map((event) => <li key={event.id} className="rounded-lg bg-[#f6f7f3] p-3 text-sm"><strong>{event.action}</strong> · {event.actor.name} · {new Date(event.createdAt).toLocaleString()}{event.reason && <p className="mt-1 text-xs text-[#65746e]">{event.reason}</p>}</li>)}</ol>{detail.snapshots.map((snapshot) => <details key={snapshot.version} className="mt-2 rounded-lg border border-[#e2e8e1] p-3 text-sm"><summary>Calculation input snapshot version {snapshot.version} · {new Date(snapshot.createdAt).toLocaleString()}</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(snapshot.inputs, null, 2)}</pre></details>)}</div>}
    </section>}
  </div>;
}
