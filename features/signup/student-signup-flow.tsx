import { MultistepSignupFlow } from "@/features/signup/multistep-signup-flow";

import { studentSections } from "@/lib/data/student-signup-fields";

export function StudentSignupFlow() {
  return (
    <MultistepSignupFlow
      applicationRole="student"
      title="Cadastro de aluno"
      eyebrow="Jornada do aluno"
      description="Para estudantes a partir de 16 anos interessados em ecoturismo e no Complexo do Alemão. Se você tem 16 ou 17 anos, informe o contato do seu responsável."
      storageKey="ecotuca:signup:student"
      sections={studentSections}
      asideTitle="Jornada do aluno"
      asideItems={[
        "Cadastro recebido pela coordenação.",
        "Validação de perfil e disponibilidade.",
        "Entrada em trilhas, aulas e comunidade.",
        "Evolucao para certificados e práticas no território.",
        "Possível atuação como guia após formação e validação."
      ]}
      analysisTitle="Depois do envio"
      analysisDescription="Você recebe um comprovante por e-mail. A coordenação analisa a inscrição e, para estudantes de 16 ou 17 anos, confirma a participação diretamente com o responsável."
      submitLabel="Enviar cadastro"
    />
  );
}
