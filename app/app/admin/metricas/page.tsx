import dynamic from "next/dynamic";
import { AdminShell } from "@/components/layout/admin-shell";
import { AdminMetrics } from "@/features/panel/metrics";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

const Preview = dynamic(() => import("@/features/admin/admin-dashboard").then((module) => module.AdminDashboard));

export default function AdminMetricsPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <AdminMetrics /> : <Preview indicatorsOnly />}</AdminShell>;
}
