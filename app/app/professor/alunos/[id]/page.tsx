import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PersonPage } from "@/features/panel/person";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AppShell title="Ficha do aluno" roleContext="teacher"><PersonPage id={id} view="teacher" /></AppShell>;
}
