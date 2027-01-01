# Curso completo na plataforma

O aluno percorre o curso etapa por etapa, faz atividades variadas, revisões e provas, conversa com o professor e com a coordenação e recebe um certificado com o próprio nome. A migração foi aplicada em produção e a interface foi publicada pelo PR 17 em 30/12/2026. Falta importar e publicar o curso.

## O que mudou

- **Aulas:** texto formatado, vídeo, áudio, PDF, imagem e links. Cada tipo de aula tem uma forma clara de concluir. O banco decide a conclusão, e o navegador do aluno não consegue marcá-la.
- **Atividades:** escolha única, várias respostas, verdadeiro ou falso, relacionar, classificar, ordenar, completar, caso com decisões, lista de tarefa, diário e resposta escrita para o professor. O rascunho fica no aparelho.
- **Provas:** nota mínima, intervalo entre tentativas e questões críticas de segurança, que reprovam mesmo com média suficiente. O gabarito fica em tabela sem acesso para alunos.
- **Professor:** corrige respostas escritas, vê o progresso da turma e responde dúvidas.
- **Coordenação:** importa o curso por arquivo, confere, edita, anexa materiais, publica, acompanha conversas, corrige nomes e cancela certificados.
- **Certificado:** sai quando todas as etapas obrigatórias estão concluídas. Tem código e conferência pública em `/certificado`. A impressão sai em uma página A4 deitada.

## Como colocar no ar

1. Na VPS, como root, rode `deploy/apply-db.sh ensaiar <sha>`. O script guarda uma cópia do banco, restaura em base descartável, aplica as migrações a partir de `supabase/migrations/20261230_curso_completo.sql` e roda os ensaios SQL. A base do site não muda.
2. Com o ensaio aprovado, rode `deploy/apply-db.sh aplicar <sha>`. Ele repete a cópia e o teste antes de atualizar a base do site.
3. A migração é aditiva e pode ser repetida. Depende de `20261128_turmas_entregas.sql` e `20261129_fluxo_pedagogico.sql`.
4. Só depois integre a branch em `main`. A interface nova depende das tabelas e funções da migração.
5. Em `/app/admin/trilhas`, importe o pacote do curso, confira as aulas e publique.
6. Crie a turma com essa trilha e vincule professor e alunos.

Se a interface precisar voltar, use o rollback do aplicativo. As tabelas novas podem permanecer. A importação do mesmo pacote atualiza o curso e preserva o progresso, desde que os `ref` não mudem.

O pacote do curso contém os gabaritos. Como este repositório é público, guarde o arquivo fora do Git. O formato está em [FORMATO_CURSO.md](../production-platform/FORMATO_CURSO.md), e a validação roda com `npx tsx scripts/validate-course.ts arquivo.json`.

## O que foi verificado

- Ensaios SQL do curso e das turmas em Postgres 16 isolado, com permissões, correção, prova, mensagens, certificado e reaplicação da migração.
- Percurso completo no navegador com aluna, professora e coordenação fictícias, sem erro de console.
- Importação da versão de trabalho do curso de formação: 11 módulos, 67 etapas e 295 atividades. As 67 etapas foram abertas em 320, 768 e 1440 px e concluídas com o gabarito do pacote, até o certificado. As respostas desse percurso foram enviadas direto às funções do banco.
- Varredura de 228 telas entre 320 e 3840 px, nos temas claro e escuro, sem rolagem lateral.
- `tsc`, `eslint` e build sem erros. `npm audit --omit=dev` sem vulnerabilidades.

O ensaio usou Postgres e PostgREST reais e uma simulação de Auth e Storage. Falta repetir o login, o envio e a leitura de arquivos no Supabase da VPS.

O ensaio antigo `supabase/rehearsal.sql` falha na leitura de aula por perfil sem matrícula. A causa provável é a exigência de matrícula criada em `20261129_fluxo_pedagogico.sql`; isso não foi confirmado sem a migração nova.

## Decisões da coordenação

- Confirmar a carga horária impressa no certificado. O pacote traz 40 horas, soma das durações.
- Aprovar o conteúdo e o texto do certificado antes de publicar o curso.
- Definir regras antes de aceitar fotos ou áudios dos alunos, incluindo menores de idade. As respostas são escritas por enquanto.
- Gravar o áudio das aulas com voz humana, se desejado. O anexo de áudio já funciona.
