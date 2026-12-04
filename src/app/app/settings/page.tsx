import { getCurrentWorkspace } from "@/lib/current-workspace";
import { OrganizationSettingsForm } from "@/components/organization-forms";
export default async function OrganizationSettingsPage() {
  const { organization, role } = await getCurrentWorkspace();
  if (!organization) return <p>Create an organization to manage its settings.</p>;
  if (!["OWNER", "ADMIN"].includes(role ?? "")) return <><h1 className="text-2xl font-semibold">Organization settings</h1><p className="mt-3 text-sm text-[#65746e]">You need an owner or administrator role to change settings.</p></>;
  return <><p className="text-sm font-semibold text-[#12634f]">ORGANIZATION</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Settings</h1><p className="mt-2 text-sm text-[#65746e]">Manage basic contact and regional details for {organization.name}.</p><OrganizationSettingsForm organization={organization} /></>;
}
