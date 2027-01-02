import { AppShell } from "@/components/layout/app-shell";
import { AccountSummary } from "@/features/auth/account-summary";
import { StaffProfile } from "@/features/panel/staff-profile";
import { ProfileView } from "@/features/student/profile-view";

export default function ProfilePage() {
  return <AppShell title="Meu perfil"><ProfileView fallback={<AccountSummary />} staff={<StaffProfile />} /></AppShell>;
}
