import { AdminShell } from "@/components/layout/admin-shell";
import { AdminPreview } from "@/features/admin/admin-preview";
import { AdminHome } from "@/features/panel/admin-home";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <AdminHome /> : <AdminPreview />}</AdminShell>;
}
