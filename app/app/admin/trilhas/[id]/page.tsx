import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { CourseView } from "@/features/course/course-view";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function AdminCoursePage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AdminShell><CourseView trackId={id} /></AdminShell>;
}
