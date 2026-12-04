import { getCurrentWorkspace } from "@/lib/current-workspace";
import { EmployeeEditor } from "@/components/workforce-managers";
export default async function EmployeePage({ params }: { params: Promise<{ employeeId: string }> }) {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before managing employees.</p>;
  if (!["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "AUDITOR"].includes(role ?? "")) return <p>You do not have permission to view employee records.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">WORKFORCE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Employee record</h1><EmployeeEditor organizationId={organization.id} employeeId={(await params).employeeId} canManage={["OWNER", "ADMIN", "HR_MANAGER"].includes(role ?? "")} /></>;
}
