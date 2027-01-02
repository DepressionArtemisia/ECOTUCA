import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { PersonPage } from "@/features/panel/person";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AdminShell><PersonPage id={id} view="admin" /></AdminShell>;
}
