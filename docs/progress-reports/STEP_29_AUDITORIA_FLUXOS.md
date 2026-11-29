# Auditoria de fluxos | 29/11/2026

## Situação inicial

- O formulário público aceitava o preenchimento e exibia indisponibilidade só no envio. O site estava com gravação fechada, sem chave privilegiada no ambiente da aplicação e sem SMTP configurado.
- A coordenação via contato e um destaque da inscrição. As demais respostas gravadas não apareciam na fila.
- O upload do professor escrevia um objeto privado sem registrar a entrega. A tela da coordenação mostrava cartões de exemplo.
- O painel do aluno apontava para UUIDs reais de matrícula, mas as páginas de trilha e aula buscavam apenas dados da demonstração.

## Correções e evidência

- Em ambiente aplicado, a rota apresenta a indisponibilidade antes de pedir dados pessoais quando a escrita está fechada. Quando aberta, a gravação retorna um protocolo confirmado, limpa o formulário e orienta os próximos passos. A validação identifica datas inexistentes e telefones malformados. A repetição do mesmo pedido usa o mesmo protocolo quando o conteúdo confere.
- A fila da coordenação apresenta as respostas registradas e recarrega após cada decisão. Um perfil pendente com conta criada pode atualizar sua situação e entrar no painel após liberação.
- Um PDF válido é armazenado com caminho privado e registrado para consulta pelo admin. O reenvio do mesmo arquivo na mesma seleção reutiliza o mesmo identificador. O admin baixa pela sessão, sujeito às regras do Storage.
- As páginas de trilha e aula consultam a matrícula e resolvem UUIDs reais no modo aplicado. O player continua atendendo vídeo do YouTube e a aula pode mostrar material textual.
- Quando a configuração de recuperação por e-mail está inativa, o site informa a indisponibilidade. A interface de troca de senha usa o mínimo de 12 caracteres configurado no Auth.
- Notificações e certificados da conta usam os registros do Supabase. O relatório da coordenação exporta os totais atuais em CSV. A série mensal continua indisponível e os exemplos ficam no modo de demonstração.
- O teste em produção encontrou um envio nativo do login antes de o JavaScript estar pronto. Os formulários declaram POST, e login, recuperação e inscrição aguardam a hidratação para habilitar o envio. A reprodução usou somente uma conta sintética, removida depois do teste.

## Homologação

Versão do app compilada em Docker, com acesso por túnel SSH e flag de inscrição ligada apenas no contêiner de teste. A instância utilizou o Supabase da VPS com contas e dados descartáveis. No navegador, o teste confirmou dois formulários reais, os protocolos persistidos, as respostas da inscrição de menor e do responsável, uma aprovação, uma recusa, o histórico de decisões, a liberação de perfil, a abertura de trilha e aula vinculadas à matrícula, a rejeição de arquivo sem cabeçalho PDF, o upload de PDF pelo professor e o download byte a byte pela coordenação. Um aluno recebeu bloqueio ao abrir a tela administrativa. O ensaio de API também passou para Auth, permissões e Storage privado. Os registros e arquivos de teste foram removidos.

## Dependências para abertura

Provisione `contato@ecotuca.com.br`, valide envio e recebimento, configure o Auth com SMTP e teste recuperação usando uma caixa de teste controlada. A coordenação precisa ter uma conta operacional e um procedimento para comunicar o acesso após aprovação. Antes de abrir inscrições, revise a coleta de dados e a retenção, em especial para menores e responsáveis, e proteja o formulário contra envios automatizados.

O ensaio confirma o fluxo entre inscrição, fila e decisão. Criação de conta a partir da decisão, entrega de e-mail, emissão de certificados e operação de atividades e devolutivas dependem de integração e homologação próprias. A migração de turmas segue separada da publicação do site.
