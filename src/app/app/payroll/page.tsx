import { getCurrentWorkspace } from "@/lib/current-workspace";
import { PayrollManager } from "@/components/payroll-manager";

const payrollRoles = ["OWNER", "ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR"];
export default async function PayrollPage() {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization before configuring payroll.</p>;
  if (!payrollRoles.includes(role ?? "")) return <p>You do not have permission to manage or view payroll in this organization.</p>;
  return <><p className="text-sm font-semibold text-[#12634f]">PAYROLL ENGINE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Payroll</h1><p className="mt-2 text-sm text-[#65746e]">Configure compensation, calculate a period, and route the result through review and approval for {organization.displayName || organization.name}.</p><PayrollManager organizationId={organization.id} role={role ?? "EMPLOYEE"} organizationCurrency={organization.currency} /></>;
}
