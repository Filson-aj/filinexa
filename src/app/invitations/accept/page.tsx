import { InvitationAcceptance } from "@/components/invitation-acceptance";
import Link from "next/link";
export default function AcceptInvitationPage() {
  return <main className="grid min-h-screen place-items-center px-6"><section className="w-full max-w-xl rounded-3xl border border-[#e2e8e1] bg-[#f6f7f3] p-8"><Link href="/" className="text-lg font-bold">Filinexa</Link><p className="mt-8 text-sm font-semibold text-[#12634f]">ORGANIZATION INVITATION</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Join your organization</h1><InvitationAcceptance /></section></main>;
}
