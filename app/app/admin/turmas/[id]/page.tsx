import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { ClassRoomPage } from "@/features/panel/class-room";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AdminShell><ClassRoomPage id={id} view="admin" /></AdminShell>;
}
