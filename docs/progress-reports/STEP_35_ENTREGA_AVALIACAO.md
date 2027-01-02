# Entrega para avaliação

## O que mudou

- **Visual:** títulos em Londrina Solid, texto em Gabarito, recortes de papel e casas do morro como unidade de progresso. Veja `DESIGN_SYSTEM.md`.
- **Entrada do aluno:** quem usa Google abre a conta na hora, e quem usa e-mail recebe um link. Três perguntas antes da primeira aula e o restante da ficha no perfil. Professor continua com análise da coordenação.
- **Idade:** de 12 a 17 anos, a ficha exige o contato de um responsável e o estudo começa na hora. Com menos de 12, as aulas abrem depois que a coordenação confirma o responsável. A idade fica em `student_direct_age()`.
- **Turmas:** entrada automática em turmas de até 30 pessoas, com professor. Quando todas enchem, outra turma abre.
- **Painéis:** coordenação e professor acompanham pessoas, turmas, dúvidas, entregas, tempo de estudo e andamento. Os dados são consultados de novo a cada poucos segundos.
- **Curso:** pacote com 15 trechos, 95 etapas, 364 atividades e 42 horas. O arquivo tem gabarito e fica fora do Git. As figuras estão em `public/curso/`.

## Publicação

1. Na VPS, como root, rode `deploy/deliver.sh <sha>`. Ele confere a conexão com o Google, guarda uma cópia do banco, ensaia e aplica as migrações, instala os modelos de e-mail e cria as contas de avaliação. As senhas aparecem só no terminal.
2. Faça o merge em `main`. O site anterior funciona com o banco novo, então a ordem é banco e depois código.
3. Entre como coordenação, importe o pacote em Trilhas e publique.

`DISABLE_SIGNUP=true` permanece. O servidor do site confere a assinatura da credencial do Google e cria a conta de aluno pela chave privada.

## Contas de avaliação

`deploy/test-access.py criar|conferir|encerrar` cuida das contas de coordenação, professor e aluno e da "Turma de avaliação". Encerre depois da avaliação: as contas são bloqueadas, as senhas trocadas e a turma deixa de receber pessoas novas.

## Conferido em ambiente isolado

- Migrações aplicadas duas vezes, com dono do banco sem superpoderes, e cinco ensaios SQL (aluno, avisos, curso, painéis e turmas).
- Comando completo `deliver.sh` duas vezes em PostgreSQL 17, com cópia e restauração, e com o serviço Auth v2.198.0, a mesma versão do servidor.
- Com esse Auth: entrada das três contas de avaliação, cadastro de aluno e de professor até o painel, link de e-mail de uso único e recuperação de senha. O link de recuperação era recusado por causa do prefixo `pkce_`; foi corrigido.
- Acessos indevidos pela API pública: visitante, aluno e professor não leram nem alteraram dados de outros perfis.
- As 94 etapas obrigatórias concluídas até o certificado, sem as etapas e atividades opcionais.
- Site anterior com o banco novo: curso inteiro, painéis e perfil.
- Cadastro por e-mail, limite de pedidos, resposta igual para endereço já cadastrado, dúvida do aluno no painel do professor.
- Aula lida em partes, atividades pela tela e páginas públicas sem link quebrado.
- Telas da coordenação, do professor e do aluno em 1280, 768, 390 e 320 px, sem rolagem lateral nem erro no console.

## Falta conferir em produção

- Google com uma conta real, entrega de e-mail e envio de arquivos.
- Marca no Google Auth Platform. O login usa só nome, e-mail e perfil, então [funciona para qualquer conta](https://support.google.com/cloud/answer/15549945) mesmo antes de publicar o aplicativo. O nome e o logotipo na tela do Google podem depender da verificação da marca.
- Carga horária, texto do certificado, responsável pelos dados e política de privacidade com a coordenação.

### Ajustes depois do teste em um computador de verdade (2027-01-02)

- O progresso do aluno aparecia como "22 de 95" para ele e "21 de 94" nos painéis. Agora todos contam as etapas obrigatórias concluídas. A etapa opcional e as que esperam o professor são ditas à parte.
- Com falha de conexão, a tela ficava mais de 30 segundos em "Carregando": o cliente do banco repetia cada leitura em silêncio e a tela repetia por cima. Agora o aviso com "Tentar novamente" aparece em cerca de 2 segundos. A leitura do perfil de acesso continua insistindo, para uma oscilação não tirar a pessoa da conta.
