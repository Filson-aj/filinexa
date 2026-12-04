import { getCurrentWorkspace } from "@/lib/current-workspace";
import { StructureManager } from "@/components/workforce-managers";
export default async function PositionsPage() {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before managing positions.</p>;
  if (!["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "AUDITOR"].includes(role ?? "")) return <p>You do not have permission to view positions.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">WORKFORCE STRUCTURE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Positions</h1><p className="mt-2 text-sm text-[#65746e]">Define positions and optionally associate them with departments.</p><StructureManager organizationId={organization.id} kind="positions" canManage={["OWNER", "ADMIN", "HR_MANAGER"].includes(role ?? "")} /></>;
}
