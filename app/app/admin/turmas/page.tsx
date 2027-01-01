import { AdminShell } from "@/components/layout/admin-shell";
import { AdminClasses } from "@/features/panel/classes";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function AdminCohortsPage() {
  return <AdminShell>{shouldEnforceAppAccess() ? <AdminClasses /> :
    <section className="brand-card p-5"><h1 className="text-display-lg">Turmas</h1><p className="mt-3">A gestão de turmas está disponível na plataforma conectada ao banco.</p></section>}
  </AdminShell>;
}
