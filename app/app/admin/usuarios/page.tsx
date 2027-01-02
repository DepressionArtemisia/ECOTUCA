import { Suspense } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { UsersDirectory } from "@/features/admin/users-directory";
import { PeopleDirectory } from "@/features/panel/people";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminUsersPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <Suspense><PeopleDirectory /></Suspense> : <UsersDirectory />}</AdminShell>;
}
