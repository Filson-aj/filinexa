import { getCurrentWorkspace } from "@/lib/current-workspace";
import { EmployeeManager } from "@/components/workforce-managers";
export default async function EmployeesPage() {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before managing employees.</p>;
  if (!["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "AUDITOR"].includes(role ?? "")) return <p>You do not have permission to view employee records.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">WORKFORCE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Employees</h1><p className="mt-2 text-sm text-[#65746e]">Manage employee records for {organization.displayName || organization.name}.</p><EmployeeManager organizationId={organization.id} canManage={["OWNER", "ADMIN", "HR_MANAGER"].includes(role ?? "")} /></>;
}
