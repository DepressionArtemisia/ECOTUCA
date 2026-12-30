import { notFound } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { CertificatePage } from "@/features/certificates/certificate-page";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function AdminCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AdminShell><CertificatePage id={id} /></AdminShell>;
}
