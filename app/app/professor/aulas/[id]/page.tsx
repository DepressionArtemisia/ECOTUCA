import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { LessonView } from "@/features/course/lesson-view";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function TeacherLessonPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AppShell title="Etapa" roleContext="teacher"><LessonView lessonId={id} /></AppShell>;
}
