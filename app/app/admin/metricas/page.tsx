import { AdminShell } from "@/components/layout/admin-shell";
import { AdminPreview } from "@/features/admin/admin-preview";
import { AdminMetrics } from "@/features/panel/metrics";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminMetricsPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <AdminMetrics /> : <AdminPreview indicatorsOnly />}</AdminShell>;
}
