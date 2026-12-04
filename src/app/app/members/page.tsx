import { getCurrentWorkspace } from "@/lib/current-workspace";
import { MembersManager } from "@/components/workforce-managers";
export default async function MembersPage() {
  const { organization, role, session } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before managing its members.</p>;
  if (!["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "AUDITOR"].includes(role ?? "")) return <p>You do not have permission to view organization members.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">ACCESS</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Members & invitations</h1><p className="mt-2 text-sm text-[#65746e]">Organization roles apply only to {organization.displayName || organization.name}.</p><MembersManager organizationId={organization.id} canManage={["OWNER", "ADMIN", "HR_MANAGER"].includes(role ?? "")} actorRole={role ?? "EMPLOYEE"} actorUserId={session.user.id} /></>;
}
