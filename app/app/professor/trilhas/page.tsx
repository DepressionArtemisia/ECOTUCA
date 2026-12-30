import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { CourseList } from "@/features/course/course-view";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function TeacherCoursesPage() {
  if (!shouldEnforceAppAccess()) notFound();
  return <AppShell title="Trilhas" roleContext="teacher"><CourseList /></AppShell>;
}
