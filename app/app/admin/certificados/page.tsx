import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { CertificateDirectory } from "@/features/admin/certificate-directory";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminCertificatesPage() {
  if (!shouldEnforceAppAccess()) notFound();
  return <AdminShell><CertificateDirectory /></AdminShell>;
}
