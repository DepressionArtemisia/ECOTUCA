# Auditoria do fluxo pedagógico

A auditoria encontrou telas de exemplo na sessão oficial e a falta de tabelas de turmas no banco de produção. Também reproduziu o retorno do login à página inicial do perfil quando a pessoa chegava de um link interno.

## Fluxos revisados

- A coordenação cria turmas, vincula alunos e professores aprovados e escolhe uma trilha publicada, quando já houver uma adequada. O vínculo do aluno preserva matrículas existentes.
- O professor publica atividades com orientações e prazo opcional. O aluno envia ou revisa uma resposta escrita. A devolutiva aparece na atividade e gera aviso no painel.
- A fila de revisão filtra por turma no banco e consulta apenas o nome do aluno, sem carregar sua ficha. O banco impede envios fora do prazo e protege uma resposta atualizada de avaliações feitas sobre uma versão anterior.
- A página de trilhas administrativas mostra o catálogo real. A comunidade consulta tópicos publicados. As telas oferecem estado vazio e tentativa de recarregamento.
- O login retorna ao caminho interno quando o perfil tem permissão. A lista de aulas carrega o texto de uma aula somente ao abri-la. Os estados de carregamento foram ajustados para leitores de tela.

## Operação

Após checar os arquivos do backup, restaure o PostgreSQL em banco descartável. Aplique, nesta ordem, `supabase/migrations/20261128_turmas_entregas.sql` e `supabase/migrations/20261129_fluxo_pedagogico.sql`. Rode `supabase/rehearsal-turmas.sql` somente no banco descartável. O ensaio verifica matrícula, limites entre turmas, prazo, reenvio, devolutiva e aviso. Guarde um dump antes de aplicar as migrações na VPS. A publicação do frontend continua separada da operação de banco.

As inscrições públicas permanecem condicionadas às definições de privacidade e da turma. A coordenação ainda precisa fornecer conteúdo pedagógico, definir a emissão de certificados e aprovar a operação da comunidade, incluindo publicação e moderação. Configure também a cópia cifrada do backup fora da VPS.
