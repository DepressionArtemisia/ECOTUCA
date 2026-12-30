import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { CourseView } from "@/features/course/course-view";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function TeacherCoursePage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AppShell title="Trilha" roleContext="teacher"><CourseView trackId={id} /></AppShell>;
}
