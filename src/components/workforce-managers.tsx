"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/client-api";

type Page<T> = { items: T[]; total: number };
type Member = { id: string; role: string; user: { id: string; name: string; email: string } };
type Invitation = { id: string; email: string; role: string; status: string; expiresAt: string };
type Employee = { id: string; employeeNumber: string; firstName: string; lastName: string; email: string | null; status: string; department: { name: string } | null; position: { name: string } | null };
type EmployeeDetail = Employee & { phone: string | null; startDate: string | null; departmentId: string | null; positionId: string | null };
type Department = { id: string; name: string; code: string | null; status: string };
type Position = { id: string; name: string; code: string | null; status: string; departmentId: string | null; department: { name: string } | null };
const roles = ["ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"];
const cls = "rounded-xl border border-[#dce2dc] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#12634f]";
function Notice({ error, success }: { error?: string; success?: string }) { return <>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}{success && <p role="status" className="text-sm text-[#12634f]">{success}</p>}</>; }

export function MembersManager({ organizationId, canManage, actorRole, actorUserId }: { organizationId: string; canManage: boolean; actorRole: string; actorUserId: string }) {
  const [members, setMembers] = useState<Member[]>([]); const [invites, setInvites] = useState<Invitation[]>([]); const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [acceptUrl, setAcceptUrl] = useState("");
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}`;
  const assignableRoles = actorRole === "OWNER" ? roles : actorRole === "ADMIN" ? roles.filter((r) => r !== "ADMIN") : roles.filter((r) => ["PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"].includes(r));
  const refresh = useCallback(async () => {
    const [m, i] = await Promise.all([
      apiRequest<Page<Member>>(`${base}/members?page=1&pageSize=100&search=${encodeURIComponent(search)}`),
      canManage ? apiRequest<Invitation[]>(`${base}/invitations`) : Promise.resolve([]),
    ]);
    setMembers(m.items); setInvites(i);
  }, [base, canManage, search]);
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<Page<Member>>(`${base}/members?page=1&pageSize=100&search=${encodeURIComponent(search)}`),
      canManage ? apiRequest<Invitation[]>(`${base}/invitations`) : Promise.resolve([]),
    ]).then(([m, i]) => { if (!cancelled) { setMembers(m.items); setInvites(i); setLoading(false); } }).catch((e) => { if (!cancelled) { setError(e instanceof Error ? e.message : "Unable to load members."); setLoading(false); } });
    return () => { cancelled = true; };
  }, [base, canManage, search]);
  async function invite(formData: FormData) {
    setBusy(true); setError(""); setSuccess(""); setAcceptUrl("");
    try {
      const result = await apiRequest<{ invitation: Invitation; acceptanceToken: string }>(`${base}/invitations`, { method: "POST", body: JSON.stringify({ email: formData.get("email"), role: formData.get("role") }) });
      setAcceptUrl(`${window.location.origin}/invitations/accept#token=${encodeURIComponent(result.acceptanceToken)}`); setSuccess(`Invitation created for ${result.invitation.email}. Share the link securely; it expires in seven days.`); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to create invitation."); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) { try { await apiRequest(`${base}/invitations/${id}`, { method: "DELETE" }); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to revoke invitation."); } }
  async function changeRole(id: string, role: string) { try { await apiRequest(`${base}/members/${id}`, { method: "PATCH", body: JSON.stringify({ role }) }); setSuccess("Member role updated."); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to update role."); } }
  async function remove(id: string) { try { await apiRequest(`${base}/members/${id}`, { method: "DELETE" }); setSuccess("Membership deactivated."); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to remove member."); } }
  return <div className="mt-6 grid gap-7">
    <Notice error={error} success={success} />{acceptUrl && <div className="break-all rounded-xl bg-[#edf4ef] p-4 text-sm"><strong>Development acceptance link</strong><p className="mt-2">{acceptUrl}</p><p className="mt-2 text-xs">The secret is shown only here in development. Send it through a trusted channel.</p></div>}
    {canManage && <form action={invite} className="grid gap-3 rounded-2xl border border-[#e2e8e1] bg-white p-5 md:grid-cols-[1fr_220px_auto] md:items-end"><label className="grid gap-1.5 text-sm font-medium">Email<input name="email" type="email" required className={cls} /></label><label className="grid gap-1.5 text-sm font-medium">Organization role<select name="role" className={cls}>{assignableRoles.map((role) => <option key={role}>{role}</option>)}</select></label><button disabled={busy} className="rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white">{busy ? "Creating…" : "Invite member"}</button></form>}
    <section><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-semibold">Members</h2><p className="mt-1 text-sm text-[#65746e]">Active people with Filinexa accounts in this organization.</p></div><input aria-label="Search members" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} className={cls} /></div>
      {loading ? <p className="rounded-2xl bg-white p-6 text-sm text-[#65746e]">Loading members…</p> : members.length === 0 ? <p className="rounded-2xl border border-dashed border-[#dce2dc] p-7 text-sm text-[#65746e]">No members found.</p> : <div className="overflow-x-auto rounded-2xl border border-[#e2e8e1] bg-white"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-[#f6f7f3] text-xs uppercase tracking-wide text-[#65746e]"><tr><th className="p-4">Person</th><th className="p-4">Role</th>{canManage && <th className="p-4">Actions</th>}</tr></thead><tbody>{members.map((m) => { const canManageMember = canManage && m.user.id !== actorUserId && m.role !== "OWNER" && assignableRoles.includes(m.role); return <tr key={m.id} className="border-t border-[#edf0eb]"><td className="p-4"><strong>{m.user.name}</strong>{m.user.id === actorUserId && <span className="ml-2 text-xs text-[#829088]">You</span>}<p className="text-xs text-[#65746e]">{m.user.email}</p></td><td className="p-4">{canManageMember ? <select aria-label={`Role for ${m.user.name}`} value={m.role} onChange={(e) => void changeRole(m.id, e.target.value)} className={cls}>{assignableRoles.map((role) => <option key={role}>{role}</option>)}</select> : m.role.replaceAll("_", " ")}</td>{canManage && <td className="p-4">{canManageMember ? <button onClick={() => void remove(m.id)} className="text-sm font-semibold text-red-700">Deactivate</button> : <span className="text-xs text-[#829088]">—</span>}</td>}</tr>; })}</tbody></table></div>}</section>
    {canManage && <section><h2 className="font-semibold">Pending invitations</h2>{invites.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-[#dce2dc] p-6 text-sm text-[#65746e]">No pending invitations.</p> : <div className="mt-3 grid gap-2">{invites.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8e1] bg-white p-4 text-sm"><div><strong>{invite.email}</strong><span className="ml-2 text-[#65746e]">{invite.role.replaceAll("_", " ")}</span><p className="mt-1 text-xs text-[#829088]">Expires {new Date(invite.expiresAt).toLocaleDateString()}</p></div><button onClick={() => void revoke(invite.id)} className="font-semibold text-red-700">Revoke</button></div>)}</div>}</section>}
  </div>;
}

export function EmployeeManager({ organizationId, canManage }: { organizationId: string; canManage: boolean }) {
  const [employees, setEmployees] = useState<Employee[]>([]); const [departments, setDepartments] = useState<Department[]>([]); const [positions, setPositions] = useState<Position[]>([]); const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(""); const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [busy, setBusy] = useState(false);
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}`;
  const refresh = useCallback(async () => {
    const e = await apiRequest<Page<Employee>>(`${base}/employees?page=1&pageSize=100&search=${encodeURIComponent(search)}`);
    setEmployees(e.items);
    if (canManage) {
      const [d, p] = await Promise.all([apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`), apiRequest<Page<Position>>(`${base}/positions?page=1&pageSize=100`)]);
      setDepartments(d.items.filter((v) => v.status === "ACTIVE")); setPositions(p.items.filter((v) => v.status === "ACTIVE"));
    }
  }, [base, search, canManage]);
  useEffect(() => {
    let cancelled = false;
    const employeeRequest = apiRequest<Page<Employee>>(`${base}/employees?page=1&pageSize=100&search=${encodeURIComponent(search)}`);
    const departmentRequest = canManage ? apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`) : Promise.resolve(null);
    const positionRequest = canManage ? apiRequest<Page<Position>>(`${base}/positions?page=1&pageSize=100`) : Promise.resolve(null);
    Promise.all([employeeRequest, departmentRequest, positionRequest]).then(([e, d, p]) => {
      if (!cancelled) { setEmployees(e.items); if (d && p) { setDepartments(d.items.filter((v) => v.status === "ACTIVE")); setPositions(p.items.filter((v) => v.status === "ACTIVE")); } setLoading(false); }
    }).catch((error) => { if (!cancelled) { setError(error instanceof Error ? error.message : "Unable to load employees."); setLoading(false); } });
    return () => { cancelled = true; };
  }, [base, search, canManage]);
  async function create(formData: FormData) {
    setBusy(true); setError(""); setSuccess("");
    try { const data = Object.fromEntries(formData.entries()); for (const k of ["email", "phone", "departmentId", "positionId"]) if (data[k] === "") delete data[k]; await apiRequest(`${base}/employees`, { method: "POST", body: JSON.stringify(data) }); setSuccess("Employee record created."); (document.querySelector("#employee-create") as HTMLFormElement)?.reset(); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to create employee."); }
    finally { setBusy(false); }
  }
  async function toggle(employee: Employee) { try { await apiRequest(`${base}/employees/${employee.id}`, { method: "PATCH", body: JSON.stringify({ status: employee.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) }); setSuccess("Employee status updated."); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to update employee."); } }
  return <div className="mt-6 grid gap-6"><Notice error={error} success={success} />
    {canManage && <form id="employee-create" action={create} className="grid gap-3 rounded-2xl border border-[#e2e8e1] bg-white p-5 sm:grid-cols-2 lg:grid-cols-3"><h2 className="sm:col-span-2 lg:col-span-3 font-semibold">Add an employee</h2><label className="grid gap-1.5 text-sm">Employee number<input name="employeeNumber" required className={cls} /></label><label className="grid gap-1.5 text-sm">First name<input name="firstName" required className={cls} /></label><label className="grid gap-1.5 text-sm">Last name<input name="lastName" required className={cls} /></label><label className="grid gap-1.5 text-sm">Email<input name="email" type="email" className={cls} /></label><label className="grid gap-1.5 text-sm">Phone<input name="phone" type="tel" className={cls} /></label><label className="grid gap-1.5 text-sm">Start date<input name="startDate" type="date" className={cls} /></label><label className="grid gap-1.5 text-sm">Department<select name="departmentId" className={cls}><option value="">Unassigned</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label className="grid gap-1.5 text-sm">Position<select name="positionId" className={cls}><option value="">Unassigned</option>{positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><p className="sm:col-span-2 lg:col-span-3 text-xs text-[#65746e]">Employee records are separate from Filinexa user accounts. Sensitive identity and banking information is not collected here.</p><button disabled={busy} className="w-fit rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white">{busy ? "Saving…" : "Create employee record"}</button></form>}
    <section><div className="mb-3 flex items-end justify-between"><div><h2 className="font-semibold">Employees</h2><p className="mt-1 text-sm text-[#65746e]">{employees.length} records in this organization.</p></div><input aria-label="Search employees" placeholder="Search employees" value={search} onChange={(e) => setSearch(e.target.value)} className={cls} /></div>{loading ? <p className="rounded-2xl bg-white p-6 text-sm text-[#65746e]">Loading employees…</p> : employees.length === 0 ? <p className="rounded-2xl border border-dashed border-[#dce2dc] p-7 text-sm text-[#65746e]">No employee records yet.</p> : <div className="overflow-x-auto rounded-2xl border border-[#e2e8e1] bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#f6f7f3] text-xs uppercase tracking-wide text-[#65746e]"><tr><th className="p-4">Employee</th><th className="p-4">Department / position</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{employees.map((e) => <tr key={e.id} className="border-t border-[#edf0eb]"><td className="p-4"><strong>{e.firstName} {e.lastName}</strong><p className="text-xs text-[#65746e]">{e.employeeNumber} · {e.email ?? "No email"}</p></td><td className="p-4">{e.department?.name ?? "—"}<p className="text-xs text-[#65746e]">{e.position?.name ?? "—"}</p></td><td className="p-4">{e.status}</td><td className="p-4"><Link className="font-semibold text-[#12634f]" href={`/app/employees/${e.id}`}>View / edit</Link>{canManage && <button onClick={() => void toggle(e)} className="ml-4 text-sm font-semibold">{e.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>}</td></tr>)}</tbody></table></div>}</section>
  </div>;
}

export function EmployeeEditor({ organizationId, employeeId, canManage }: { organizationId: string; employeeId: string; canManage: boolean }) {
  const [employee, setEmployee] = useState<EmployeeDetail | null>(null); const [departments, setDepartments] = useState<Department[]>([]); const [positions, setPositions] = useState<Position[]>([]);
  const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [busy, setBusy] = useState(false); const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}`;
  const refresh = useCallback(async () => { const e = await apiRequest<EmployeeDetail>(`${base}/employees/${employeeId}`); setEmployee(e); if (canManage) { const [d, p] = await Promise.all([apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`), apiRequest<Page<Position>>(`${base}/positions?page=1&pageSize=100`)]); setDepartments(d.items.filter((v) => v.status === "ACTIVE")); setPositions(p.items.filter((v) => v.status === "ACTIVE")); } }, [base, employeeId, canManage]);
  useEffect(() => {
    let cancelled = false;
    const employeeRequest = apiRequest<EmployeeDetail>(`${base}/employees/${employeeId}`);
    const departmentRequest = canManage ? apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`) : Promise.resolve(null);
    const positionRequest = canManage ? apiRequest<Page<Position>>(`${base}/positions?page=1&pageSize=100`) : Promise.resolve(null);
    Promise.all([employeeRequest, departmentRequest, positionRequest]).then(([e, d, p]) => {
      if (!cancelled) { setEmployee(e); if (d && p) { setDepartments(d.items.filter((v) => v.status === "ACTIVE")); setPositions(p.items.filter((v) => v.status === "ACTIVE")); } }
    }).catch((error) => { if (!cancelled) setError(error instanceof Error ? error.message : "Unable to load this employee."); });
    return () => { cancelled = true; };
  }, [base, employeeId, canManage]);
  async function save(formData: FormData) { setBusy(true); setError(""); setSuccess(""); try { const data = Object.fromEntries(formData.entries()); for (const k of ["email", "phone", "departmentId", "positionId", "startDate"]) if (data[k] === "") delete data[k]; await apiRequest(`${base}/employees/${employeeId}`, { method: "PATCH", body: JSON.stringify(data) }); setSuccess("Employee record updated."); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to save changes."); } finally { setBusy(false); } }
  if (!employee) return <p className="mt-6 text-sm text-[#65746e]">{error || "Loading employee…"}</p>;
  return <><div className="mt-5"><Link href="/app/employees" className="text-sm font-semibold text-[#12634f]">← Employees</Link></div><form action={save} className="mt-5 grid gap-4 rounded-2xl border border-[#e2e8e1] bg-white p-6 sm:grid-cols-2"><label className="grid gap-1.5 text-sm">Employee number<input value={employee.employeeNumber} disabled className={`${cls} bg-[#f6f7f3]`} /></label><label className="grid gap-1.5 text-sm">Status<select name="status" defaultValue={employee.status} disabled={!canManage} className={cls}><option>ACTIVE</option><option>INACTIVE</option></select></label><label className="grid gap-1.5 text-sm">First name<input name="firstName" required defaultValue={employee.firstName} disabled={!canManage} className={cls} /></label><label className="grid gap-1.5 text-sm">Last name<input name="lastName" required defaultValue={employee.lastName} disabled={!canManage} className={cls} /></label><label className="grid gap-1.5 text-sm">Email<input name="email" type="email" defaultValue={employee.email ?? ""} disabled={!canManage} className={cls} /></label><label className="grid gap-1.5 text-sm">Phone<input name="phone" defaultValue={employee.phone ?? ""} disabled={!canManage} className={cls} /></label><label className="grid gap-1.5 text-sm">Start date<input name="startDate" type="date" defaultValue={employee.startDate?.slice(0, 10) ?? ""} disabled={!canManage} className={cls} /></label><label className="grid gap-1.5 text-sm">Department<select name="departmentId" defaultValue={employee.departmentId ?? ""} disabled={!canManage} className={cls}><option value="">Unassigned</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label className="grid gap-1.5 text-sm">Position<select name="positionId" defaultValue={employee.positionId ?? ""} disabled={!canManage} className={cls}><option value="">Unassigned</option>{positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><p className="sm:col-span-2 text-xs text-[#65746e]">User account association is available through the API only and requires an exact email match.</p><Notice error={error} success={success} />{canManage && <button disabled={busy} className="w-fit rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white">{busy ? "Saving…" : "Save employee"}</button>}</form></>;
}

export function StructureManager({ organizationId, canManage, kind }: { organizationId: string; canManage: boolean; kind: "departments" | "positions" }) {
  const [items, setItems] = useState<(Department | Position)[]>([]); const [departments, setDepartments] = useState<Department[]>([]); const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true);
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}`; const url = `${base}/${kind}`;
  const refresh = useCallback(async () => { const page = await apiRequest<Page<Department | Position>>(`${url}?page=1&pageSize=100`); setItems(page.items); if (kind === "positions") { const d = await apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`); setDepartments(d.items.filter((x) => x.status === "ACTIVE")); } }, [url, base, kind]);
  useEffect(() => {
    let cancelled = false;
    const pageRequest = apiRequest<Page<Department | Position>>(`${url}?page=1&pageSize=100`);
    const departmentRequest = kind === "positions" ? apiRequest<Page<Department>>(`${base}/departments?page=1&pageSize=100`) : Promise.resolve(null);
    Promise.all([pageRequest, departmentRequest]).then(([page, depts]) => {
      if (!cancelled) { setItems(page.items); if (depts) setDepartments(depts.items.filter((x) => x.status === "ACTIVE")); setLoading(false); }
    }).catch((error) => { if (!cancelled) { setError(error instanceof Error ? error.message : "Unable to load records."); setLoading(false); } });
    return () => { cancelled = true; };
  }, [url, base, kind]);
  async function create(formData: FormData) { setBusy(true); setError(""); setSuccess(""); try { const data = Object.fromEntries(formData.entries()); for (const k of ["code", "description", "departmentId"]) if (data[k] === "") delete data[k]; await apiRequest(url, { method: "POST", body: JSON.stringify(data) }); setSuccess(kind === "departments" ? "Department created." : "Position created."); (document.querySelector("#structure-create") as HTMLFormElement)?.reset(); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to create record."); } finally { setBusy(false); } }
  async function update(item: Department | Position, data: Record<string, string | null>) { setError(""); setSuccess(""); try { await apiRequest(`${url}/${item.id}`, { method: "PATCH", body: JSON.stringify(data) }); setSuccess("Changes saved."); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to save changes."); } }
  return <div className="mt-6 grid gap-6"><Notice error={error} success={success} />{canManage && <form id="structure-create" action={create} className="grid gap-3 rounded-2xl border border-[#e2e8e1] bg-white p-5 sm:grid-cols-2"><h2 className="sm:col-span-2 font-semibold">Add {kind === "departments" ? "department" : "position"}</h2><label className="grid gap-1.5 text-sm">Name<input name="name" required className={cls} /></label><label className="grid gap-1.5 text-sm">Code<input name="code" className={cls} /></label>{kind === "positions" && <label className="grid gap-1.5 text-sm">Department<select name="departmentId" className={cls}><option value="">No department</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}<label className="grid gap-1.5 text-sm sm:col-span-2">Description<input name="description" className={cls} /></label><button disabled={busy} className="w-fit rounded-xl bg-[#12634f] px-5 py-3 text-sm font-semibold text-white">{busy ? "Saving…" : "Create"}</button></form>}
    <section><h2 className="font-semibold">{kind === "departments" ? "Departments" : "Positions"}</h2>{loading ? <p className="mt-3 rounded-2xl bg-white p-6 text-sm text-[#65746e]">Loading {kind}…</p> : items.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-[#dce2dc] p-7 text-sm text-[#65746e]">No {kind} yet.</p> : <div className="mt-3 grid gap-2">{items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8e1] bg-white p-4"><form onSubmit={(e) => { e.preventDefault(); const values = new FormData(e.currentTarget); void update(item, { name: String(values.get("name") ?? ""), code: String(values.get("code") ?? "") || null }); }} className="flex flex-wrap items-center gap-2"><input aria-label={`${kind === "departments" ? "Department" : "Position"} name`} name="name" required defaultValue={item.name} disabled={!canManage} className={`${cls} w-44`} /><input aria-label="Code" name="code" defaultValue={item.code ?? ""} disabled={!canManage} className={`${cls} w-32`} />{"department" in item && item.department && <span className="text-xs text-[#65746e]">{item.department.name}</span>}{canManage && <button className="rounded-lg border border-[#dce2dc] px-3 py-2 text-sm">Save</button>}</form>{canManage && <div className="flex flex-wrap items-center gap-2">{kind === "positions" && <select aria-label={`Department for ${item.name}`} value={(item as Position).departmentId ?? ""} onChange={(e) => void update(item, { departmentId: e.target.value || null })} className={cls}><option value="">No department</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}<button onClick={() => void update(item, { status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })} className="rounded-lg border border-[#dce2dc] px-3 py-2 text-sm">{item.status === "ACTIVE" ? "Deactivate" : "Activate"}</button></div>}</div>)}</div>}</section>
  </div>;
}
