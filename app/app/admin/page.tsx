import dynamic from "next/dynamic";
import { AdminShell } from "@/components/layout/admin-shell";
import { AdminHome } from "@/features/panel/admin-home";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

// A prévia sem banco mantém os dados de exemplo.
const Preview = dynamic(() => import("@/features/admin/admin-dashboard").then((module) => module.AdminDashboard));

export default function AdminPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <AdminHome /> : <Preview />}</AdminShell>;
}
