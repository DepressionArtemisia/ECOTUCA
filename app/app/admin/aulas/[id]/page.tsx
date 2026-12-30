import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { LessonView } from "@/features/course/lesson-view";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function AdminLessonPage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AdminShell><LessonView lessonId={id} /></AdminShell>;
}
