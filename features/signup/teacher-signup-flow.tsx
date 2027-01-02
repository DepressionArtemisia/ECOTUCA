import { MultistepSignupFlow } from "@/features/signup/multistep-signup-flow";

import { teacherSections } from "@/lib/data/teacher-signup-fields";

export function TeacherSignupFlow() {
  return (
    <MultistepSignupFlow
      applicationRole="teacher"
      title="Quero ensinar na ECOTUCA"
      description="Conte quem você é e o que pode ensinar. A coordenação lê a inscrição e responde por e-mail."
      storageKey="ecotuca:signup:teacher"
      sections={teacherSections}
      asideTitle="Depois do envio"
      asideItems={[
        "A coordenação lê sua inscrição e responde por e-mail.",
        "Com a aprovação, o seu painel de professor abre.",
        "Turmas e horários são combinados com você.",
        "Só envie materiais que você pode compartilhar."
      ]}
      submitLabel="Enviar inscrição"
    />
  );
}
