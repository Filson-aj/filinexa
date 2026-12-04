import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export default async function ApplicationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  return <div className="min-h-screen md:grid md:grid-cols-[250px_1fr]">
    <aside className="border-b border-[#e4e9e2] bg-white p-5 md:min-h-screen md:border-b-0 md:border-r md:p-6">
      <Link href="/" className="flex items-center gap-3 text-lg font-bold"><span className="grid size-8 place-items-center rounded-lg bg-[#12634f] text-xs text-white">F</span>Filinexa</Link>
      <p className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#98a49e]">Workspace</p>
      <nav className="mt-3 grid gap-1"><Link className="rounded-xl bg-[#edf4ef] px-3 py-2.5 text-sm font-semibold text-[#12634f]" href="/app">Overview</Link><span className="rounded-xl px-3 py-2.5 text-sm text-[#65746e]">Organization setup</span><span className="rounded-xl px-3 py-2.5 text-sm text-[#65746e]">Team & access</span></nav>
      <div className="mt-10 rounded-2xl bg-[#f5f7f3] p-4"><p className="text-xs font-semibold">Phase 1 foundation</p><p className="mt-2 text-xs leading-5 text-[#65746e]">Core workspace, identity, and access controls are being prepared.</p></div>
      <p className="mt-8 truncate px-3 text-xs text-[#65746e]">{session.user.email}</p>
    </aside>
    <div><header className="flex items-center justify-between border-b border-[#e4e9e2] bg-white px-6 py-4 md:px-10"><p className="text-sm font-medium">Organization <span className="ml-2 text-[#829088]">Select organization</span></p><span className="grid size-9 place-items-center rounded-full bg-[#edf4ef] text-sm font-semibold text-[#12634f]">{session.user.name.slice(0, 1).toUpperCase()}</span></header><main className="mx-auto max-w-6xl p-6 md:p-10">{children}</main></div>
  </div>;
}
