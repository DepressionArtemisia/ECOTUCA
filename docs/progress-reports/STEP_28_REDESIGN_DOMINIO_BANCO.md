# STEP 28 | Redesign "Morro de cor" e revisão do banco

**Data:** 28/11/2026. Proposta visual aprovada no canvas do Claude e levada para o código.

## Interface

- **Fontes e cores.** Títulos em Lilita One (`@fontsource/lilita-one`, servida pelo site), substituta da Troika até haver licença web. Texto continua em DM Sans. Base branca, tinta marrom e as seis cores do manual com função fixa: amarelo para ação, azul para links e Guia local, menta para progresso e Meio ambiente, laranja para Agenda 2030, coral para alertas. Rótulos em maiúsculas saíram.
- **Home.** Reescrita com a composição de casas empilhadas em volta da foto aérea, que é a única animação de entrada e respeita a preferência por menos movimento. Inclui as trilhas em faixas de cor, o bloco do território, os 4 passos da inscrição, a Perifa Ecotour com os roteiros marcados "em validação com a comunidade" e os convites para educadores e parceiros.
- **Cabeçalho, rodapé e menu.** O site ganhou a faixa de seis cores, um logo maior e o botão "Quero estudar" fixo. O menu do celular abre de baixo com os destinos agrupados (Formação, Território, Ajuda), ícones coloridos, linha inteira tocável, a página atual marcada, botões de conta e troca de tema.
- **Copy.** Foi revisada com base no escopo real, na pesquisa do território e nas regras éticas do projeto. Não há números inventados. O teleférico aparece como memória e não como passeio. Os roteiros dependem de validação local. A entrada é por inscrição com análise.
- **Painel do aluno.** Lê do Supabase as matrículas, aulas publicadas, progresso, certificados e avisos. Tem estados próprios para carregando, sem matrícula, erro com "Tentar de novo" e tudo concluído. Na prévia sem banco, mostra o exemplo com aviso.
- **Painel da coordenação.** Mostra os números reais do momento: inscrições para analisar, alunos e professores com acesso, matrículas e certificados. Os gráficos de exemplo ficam só na prévia.
- **Painel do professor.** Lista as turmas e as entregas para revisar, usando a migração nova. Antes de a migração ser aplicada, mostra que as turmas ainda não foram criadas, em vez de erro.

Verificação: lint, tipos, build no modo `enforce` e `npm audit` (0 vulnerabilidades). Uma varredura automática cobriu 8 rotas em 320, 390, 768, 1.024, 1.440, 1.920, 2.560 e 3.840 px, nos temas claro e escuro, com axe WCAG A/AA. Resultado: 128 combinações sem rolagem lateral, sem erro de console, sem imagem quebrada e sem violação de acessibilidade.

## Banco de dados

**O que está pronto.** Perfis, inscrições, revisão auditada, trilhas, módulos, aulas, progresso, matrículas por trilha, certificados, avisos e Storage, com RLS. O ensaio original (`supabase/rehearsal.sql`) passou de novo em PGlite.

**Por que o cadastro ainda não grava.** Quatro travas, todas intencionais:

1. `ENABLE_SUPABASE_SIGNUP_WRITES=false` em `/opt/ecotuca/app-runtime.env`. O formulário mostra "As inscrições estão temporariamente indisponíveis."
2. O Supabase Auth está com `DISABLE_SIGNUP=true` e o Caddy bloqueia `/auth/v1/signup`. As contas são criadas pela coordenação depois da aprovação, como previsto.
3. Não há SMTP real (`SMTP_HOST=127.0.0.1`). Recuperação de senha e convites não chegam por e-mail.
4. Falta proteção contra envio abusivo do formulário, como limite por IP ou um desafio anti-robô.

Para abrir as inscrições: configurar o SMTP, testar a recuperação de senha no domínio novo, decidir a proteção contra abuso, revisar a política de privacidade (inclui dados de menores e responsáveis) e então mudar a variável 1 para `true` e reiniciar o app.

**Lacuna para os painéis.** Não existiam turmas, matrícula por turma, atividades nem entregas, e o professor não enxergava o progresso dos alunos. A migração `supabase/migrations/20261128_turmas_entregas.sql` cria:

- `cohorts`, `cohort_teachers`, `cohort_students`, `assignments` e `submissions`;
- índices nas chaves usadas pelos painéis;
- as funções `is_cohort_teacher`, `is_cohort_student` e `teaches_student`;
- a função `review_submission` para a devolutiva;
- RLS por vínculo de turma;
- permissão de coluna: o aluno escreve só o conteúdo da própria entrega.

O ensaio `supabase/rehearsal-turmas.sql` confere o isolamento entre turmas, alunos, professores e perfil pendente, e reverte tudo no fim. Ele passou em PGlite, e uma regra enfraquecida de propósito foi detectada. A migração é idempotente.

Aplicar na VPS: fazer backup, rodar no banco isolado o SQL combinado, a migração e os dois ensaios, e só então aplicar a migração na base real pelo túnel SSH.

Ainda falta, para os painéis ficarem completos:

- as telas de criar turma, matricular aluno, publicar atividade, enviar entrega e escrever devolutiva;
- a emissão de certificado;
- o envio de convite de conta após a aprovação.

## Domínio

O domínio confirmado pelo responsável para publicação é `ecotuca.com.br`. Consulte o procedimento atual em [DEPLOY.md](../../DEPLOY.md#configurar-ecotucacombr).

O DNS aponta para a VPS. O HTTPS e as regras de redirecionamento de `www` e do endereço temporário foram verificados no domínio oficial. O ensaio Auth e Storage passou via HTTPS com três contas temporárias, removidas ao final. A auditoria visual local conferiu home, entrada e painel do aluno em 320, 390, 1.440 e 3.840 px nos dois temas. O menu público passou nos testes de abertura, fechamento e retorno de foco em 390 px. A quebra do título foi validada em nove larguras de 320 a 3.840 px.
