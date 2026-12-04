import Link from "next/link";

export default function Home() {
  return <main className="min-h-screen overflow-hidden bg-[#f6f7f3]">
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7 md:px-10">
      <Link href="/" className="flex items-center gap-3 text-xl font-bold tracking-tight"><span className="grid size-9 place-items-center rounded-xl bg-[#12634f] text-sm text-white">F</span>Filinexa</Link>
      <Link href="/app" className="rounded-full border border-[#dce2dc] px-5 py-2.5 text-sm font-semibold">Sign in <span aria-hidden="true">↗</span></Link>
    </nav>
    <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-14 md:grid-cols-[1fr_0.88fr] md:px-10 md:pb-32 md:pt-24">
      <div>
        <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#e5eee9] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#12634f]"><span className="size-2 rounded-full bg-[#70a48d]" /> Workforce finance, made clear</p>
        <h1 className="max-w-3xl text-5xl font-semibold leading-[1.08] tracking-[-0.055em] md:text-7xl">A better foundation for <span className="text-[#12634f]">work and pay.</span></h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-[#65746e]">Filinexa is building a thoughtful home for employee operations and payroll, starting with the needs of Nigerian businesses.</p>
        <div className="mt-9 flex flex-wrap gap-3"><Link href="/app" className="rounded-full bg-[#12634f] px-6 py-3.5 text-sm font-semibold text-white shadow-sm">Open your workspace <span aria-hidden="true">→</span></Link><a href="#foundation" className="rounded-full border border-[#dce2dc] px-6 py-3.5 text-sm font-semibold">Explore the foundation</a></div>
        <p className="mt-5 text-xs text-[#829088]">A new platform, built with care for the people behind every business.</p>
      </div>
      <div className="relative mx-auto w-full max-w-lg">
        <div className="absolute -right-12 -top-10 size-52 rounded-full bg-[#e4ece2] blur-3xl" />
        <div className="relative rounded-[2rem] border border-[#e4e9e2] bg-white p-6 shadow-[0_25px_80px_-45px_rgba(23,50,44,0.28)] md:p-8">
          <div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Your organization</p><p className="mt-1 text-xs text-[#829088]">A simple place to begin</p></div><span className="rounded-full bg-[#edf4ef] px-3 py-1.5 text-xs font-semibold text-[#12634f]">Foundation</span></div>
          <div className="mt-8 rounded-2xl bg-[#f5f7f3] p-5"><p className="text-xs font-medium text-[#829088]">WELCOME TO FILINEXA</p><p className="mt-3 text-2xl font-semibold tracking-tight">Good work starts<br />with a clear view.</p><div className="mt-6 h-px bg-[#e1e7e0]"/><div className="mt-4 flex items-center justify-between text-sm"><span className="text-[#65746e]">Workspace status</span><span className="font-semibold">Ready to set up</span></div></div>
          <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-2xl border border-[#e9ede8] p-4"><p className="text-xs text-[#829088]">Designed for</p><p className="mt-2 font-semibold">Growing teams</p></div><div className="rounded-2xl border border-[#e9ede8] p-4"><p className="text-xs text-[#829088]">Starting in</p><p className="mt-2 font-semibold">Nigeria 🇳🇬</p></div></div>
        </div>
      </div>
    </section>
    <section id="foundation" className="border-t border-[#e7ebe5] bg-white py-12"><div className="mx-auto grid max-w-7xl gap-6 px-6 md:grid-cols-3 md:px-10"><Feature title="Built for organizations" text="Separate workspaces with roles and permissions for every team."/><Feature title="Ready to grow" text="A secure foundation for web today and mobile experiences in the future."/><Feature title="Thoughtful by design" text="Financial accuracy and clear accountability are part of the architecture."/></div></section>
  </main>;
}

function Feature({ title, text }: { title: string; text: string }) { return <article className="rounded-2xl bg-[#f7f8f5] p-6"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-[#65746e]">{text}</p></article>; }
