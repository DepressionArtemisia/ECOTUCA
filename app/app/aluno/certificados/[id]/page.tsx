import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { CertificatePage } from "@/features/certificates/certificate-page";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default async function StudentCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  if (!shouldEnforceAppAccess()) notFound();
  const { id } = await params;
  return <AppShell title="Certificado"><CertificatePage id={id} /></AppShell>;
}
