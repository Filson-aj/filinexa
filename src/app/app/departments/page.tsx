import { getCurrentWorkspace } from "@/lib/current-workspace";
import { StructureManager } from "@/components/workforce-managers";
export default async function DepartmentsPage() {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before managing departments.</p>;
  if (!["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "AUDITOR"].includes(role ?? "")) return <p>You do not have permission to view departments.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">WORKFORCE STRUCTURE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Departments</h1><p className="mt-2 text-sm text-[#65746e]">Maintain the organization’s departments.</p><StructureManager organizationId={organization.id} kind="departments" canManage={["OWNER", "ADMIN", "HR_MANAGER"].includes(role ?? "")} /></>;
}
