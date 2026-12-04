import { headers, cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function getCurrentWorkspace() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const selectedId = (await cookies()).get("filinexa-active-organization")?.value;
  const membership = selectedId ? await db.membership.findFirst({
    where: { userId: session.user.id, organizationId: selectedId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    include: { organization: true },
  }) : null;
  const current = membership ?? await db.membership.findFirst({
    where: { userId: session.user.id, status: "ACTIVE", organization: { status: "ACTIVE" } },
    orderBy: { organization: { name: "asc" } }, include: { organization: true },
  });
  return { session, organization: current?.organization ?? null, role: current?.role ?? null };
}
