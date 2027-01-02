import dynamic from "next/dynamic";
import { AppShell } from "@/components/layout/app-shell";
import { TeacherHome } from "@/features/panel/teacher-home";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

const Preview = dynamic(() => import("@/features/teacher/teacher-dashboard").then((module) => module.TeacherDashboard));

export default function TeacherPage() {
  return <AppShell title="Professor" roleContext="teacher">{shouldEnforceAppAccess() ? <TeacherHome /> : <Preview />}</AppShell>;
}
