import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { AdminNotices } from "@/features/panel/notices";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminNoticesPage() {
  if (!shouldEnforceAppAccess()) notFound();
  return <AdminShell><AdminNotices /></AdminShell>;
}
