import type { SignupSection } from "@/lib/data/signup-fields";

export const teacherSections = [
  {
    title: "Quem é você",
    description: "Para a coordenação conhecer você e responder.",
    fields: [
      { name: "nomeCompleto", label: "Nome completo", placeholder: "Ex.: Mariana Costa", required: true },
      { name: "email", label: "E-mail", kind: "email" as const, placeholder: "Ex.: mariana@email.com", required: true },
      { name: "telefone", label: "Telefone/WhatsApp", kind: "tel" as const, placeholder: "Ex.: (21) 97777-0000", required: true },
      { name: "instituicao", label: "Instituição/organização", placeholder: "Ex.: escola, universidade, ONG, coletivo" },
      { name: "cidadeUf", label: "Cidade/UF", placeholder: "Ex.: Rio de Janeiro/RJ", required: true },
      { name: "miniBio", label: "Sua trajetória", kind: "textarea" as const, placeholder: "Conte em poucas linhas sua experiência em educação, no território ou em projetos sociais.", required: true }
    ]
  },
  {
    title: "O que você ensina",
    description: "Os assuntos e os formatos em que você pode contribuir.",
    fields: [
      {
        name: "areasAtuacao",
        label: "Área de atuação",
        kind: "checkboxGroup" as const,
        required: true,
        options: ["Educação ambiental", "Turismo", "Agenda 2030", "Empreendedorismo", "Cultura local", "Comunicação", "Tecnologia", "Gestão social", "Outro"]
      },
      { name: "experienciaJovens", label: "Experiência com jovens", kind: "textarea" as const, placeholder: "Ex.: oficinas, aulas, mentoria, projetos de juventude.", required: true },
      { name: "experienciaTerritorio", label: "Experiência com favela, periferia ou projetos sociais", kind: "textarea" as const, placeholder: "Conte experiências com periferia, comunidade ou movimentos locais." },
      {
        name: "trilhaAtuacao",
        label: "Assuntos do curso em que pode atuar",
        kind: "checkboxGroup" as const,
        options: ["Guia local", "Biodiversidade", "Agenda 2030", "Empreendedorismo", "Comunicação", "Hospitalidade", "Outra"],
        required: true
      },
      {
        name: "formatos",
        label: "Formato de contribuição",
        kind: "checkboxGroup" as const,
        options: ["Aula", "Oficina", "Mentoria", "Vídeo", "PDF", "Visita técnica", "Avaliação"],
        required: true
      }
    ]
  },
  {
    title: "Conteúdos e materiais",
    description: "O que você já tem pronto e como pode acompanhar os alunos.",
    fields: [
      { name: "conteudos", label: "Quais conteúdos pode oferecer?", kind: "textarea" as const, placeholder: "Ex.: roteiro de leitura de paisagem, ODS, turismo responsável.", required: true },
      { name: "videosProntos", label: "Tem vídeos prontos?", kind: "radio" as const, options: ["Sim", "Não", "Posso gravar com apoio"], required: true },
      { name: "pdfsProntos", label: "Tem PDFs/apostilas?", kind: "radio" as const, options: ["Sim", "Não", "Tenho rascunhos"], required: true },
      { name: "apoioGravacao", label: "Precisa de apoio para gravar?", kind: "radio" as const, options: ["Sim", "Não", "Talvez"], required: true },
      { name: "podeForum", label: "Pode responder dúvidas dos alunos?", kind: "radio" as const, options: ["Sim", "Com agenda combinada", "Não"], required: true },
      { name: "podeAvaliar", label: "Pode avaliar atividades?", kind: "radio" as const, options: ["Sim", "Com rubrica simples", "Não"], required: true },
      { name: "podeAcompanharTurmas", label: "Pode acompanhar turmas?", kind: "radio" as const, options: ["Sim", "Pontualmente", "Não"], required: true }
    ]
  },
  {
    title: "Horários e combinados",
    description: "Quando você pode e o que precisamos confirmar.",
    fields: [
      { name: "disponibilidade", label: "Disponibilidade", kind: "checkboxGroup" as const, required: true, options: ["Manhã", "Tarde", "Noite", "Fins de semana", "Sob demanda"] },
      { name: "formatoPreferido", label: "Formato", kind: "checkboxGroup" as const, required: true, options: ["Presencial", "Online", "Híbrido"] },
      { name: "aceiteDados", label: "Autorizo o uso dos dados para análise de cadastro e contato da coordenação.", kind: "consent" as const, required: true },
      { name: "cienciaValidacao", label: "Estou ciente de que a participação depende de validação da coordenação.", kind: "consent" as const, required: true },
      { name: "aceiteContato", label: "Aceito receber contato para alinhar turmas, materiais e agenda.", kind: "consent" as const, required: true }
    ]
  }
] satisfies SignupSection[];
