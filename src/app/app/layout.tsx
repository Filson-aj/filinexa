import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { OrganizationSwitcher } from "@/components/organization-switcher";

export default async function ApplicationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const memberships = await db.membership.findMany({ where: { userId: session.user.id, status: "ACTIVE", organization: { status: "ACTIVE" } }, select: { organization: { select: { id: true, name: true, displayName: true } } }, orderBy: { organization: { name: "asc" } } });
  const organizations = memberships.map((item) => item.organization);
  const selected = (await cookies()).get("filinexa-active-organization")?.value;
  const activeId = organizations.some((organization) => organization.id === selected) ? selected! : organizations[0]?.id ?? null;
  return <div className="min-h-screen md:grid md:grid-cols-[250px_1fr]">
    <aside className="border-b border-[#e4e9e2] bg-white p-5 md:min-h-screen md:border-b-0 md:border-r md:p-6">
      <Link href="/" className="flex items-center gap-3 text-lg font-bold"><span className="grid size-8 place-items-center rounded-lg bg-[#12634f] text-xs text-white">F</span>Filinexa</Link>
      <p className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#98a49e]">Workspace</p>
      <nav className="mt-3 grid gap-1"><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app">Overview</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/settings">Organization settings</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/members">Members & invitations</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/employees">Employees</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/departments">Departments</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/positions">Positions</Link><Link className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#edf4ef]" href="/app/payroll">Payroll</Link></nav>
      <div className="mt-10 rounded-2xl bg-[#f5f7f3] p-4"><p className="text-xs font-semibold">People, in one place</p><p className="mt-2 text-xs leading-5 text-[#65746e]">Manage your organization, memberships, and team records.</p></div>
      <p className="mt-8 truncate px-3 text-xs text-[#65746e]">{session.user.email}</p>
    </aside>
    <div><header className="flex items-center justify-between gap-4 border-b border-[#e4e9e2] bg-white px-6 py-4 md:px-10"><OrganizationSwitcher organizations={organizations} activeId={activeId} /><Link href="/app/organizations/new" className="text-sm font-semibold text-[#12634f]">+ New organization</Link><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#edf4ef] text-sm font-semibold text-[#12634f]">{session.user.name.slice(0, 1).toUpperCase()}</span></header><main className="mx-auto max-w-6xl p-6 md:p-10">{children}</main></div>
  </div>;
}
