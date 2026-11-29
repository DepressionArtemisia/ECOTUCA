import { AppShell } from "@/components/layout/app-shell";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { CommunityTopics } from "@/features/coursework/community-topics";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function TeacherCommunityPage() {
  if (shouldEnforceAppAccess()) return <AppShell title="Comunidade" roleContext="teacher"><CommunityTopics /></AppShell>;

  return (
    <AppShell title="Comunidade professor">
      <PlaceholderPage title="Moderação e respostas" description="Topicos de dúvidas das aulas, Agenda 2030, oportunidades e avisos da coordenação." area="Professor" />
    </AppShell>
  );
}
