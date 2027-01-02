import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ClassRoomPage } from "@/features/panel/class-room";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AppShell title="Turma" roleContext="teacher"><ClassRoomPage id={id} view="teacher" /></AppShell>;
}
