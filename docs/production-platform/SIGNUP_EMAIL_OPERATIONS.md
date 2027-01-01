# Inscrições, atendimento e e-mails

- Atendimento público e remetente transacional em `contato@ecotuca.com.br`. O Gmail da coordenação recebe o nome, perfil e protocolo. A leitura das respostas e contatos fica no painel autenticado.
- Estudantes a partir de 16 anos. Aos 16 ou 17, a coordenação conversa com o responsável antes de aprovar. O registro da aprovação inclui o operador e a confirmação registrada no banco.
- O formulário grava a inscrição e enfileira recibo para o candidato e alerta para a coordenação na mesma transação. A aprovação enfileira o primeiro acesso. A recusa enfileira um aviso. A recuperação é emitida pelo Supabase após solicitação.

## Instalação

1. Faça backup e aplique separadamente `supabase/migrations/20261129_inscricoes_email.sql`. A migração mantém os cadastros anteriores e cria a fila apenas para inscrições feitas por este fluxo.
2. Gere `deploy/mail-templates.json` com `node --import tsx scripts/render-mail-templates.ts > deploy/mail-templates.json`. Ele vira `templates.json` na VPS, e `deploy/deliver.sh` o instala com cópia do anterior. Instale esse arquivo e `deploy/signup-mail.py` em `/opt/ecotuca/mail`. Instale `deploy/ecotuca-signup-mail.{service,timer}` no systemd e habilite o timer. O processamento é executado aproximadamente a cada minuto.
3. Configure o SMTP da Hostinger na configuração privada do Supabase (`smtp.hostinger.com`, SSL na porta 465). No override do Auth configure `GOTRUE_MAILER_TEMPLATES_RECOVERY` para `https://ecotuca.com.br/mail/recovery` e `GOTRUE_MAILER_SUBJECTS_RECOVERY` com o título no modelo. Recrie apenas o serviço auth. Mantenha o registro direto do Auth desativado.
4. Em `/opt/ecotuca/app-runtime.env`, configure `ECOTUCA_CONTACT_EMAIL`, `ECOTUCA_ADMIN_MAIL_TO`, `SUPABASE_SERVICE_ROLE_KEY` e uma chave aleatória forte para `ECOTUCA_SIGNUP_FINGERPRINT_KEY`. O app só escuta o proxy local e usa o IP que o Caddy escreve em `X-Forwarded-For`. Preserve esse comportamento ao mudar o edge.
5. Depois dos testes com caixas autorizadas, configure `ECOTUCA_PASSWORD_EMAIL_ENABLED=true`. Para abrir o cadastro, aprove a política e as regras da turma, confirme a operação com responsáveis e configure `ENABLE_SUPABASE_SIGNUP_WRITES=true`. O runtime entra em vigor quando o slot é recriado. `deploy/open-signup.sh conferir` mostra o que falta sem exibir segredos, `abrir` liga as inscrições depois da conferência e `fechar` as desliga.

## Acompanhamento

O status da fila está em `public.signup_mail_queue`. A aceitação SMTP é registrada em `delivered_at`. Consulte o journal de `ecotuca-signup-mail.service` e as caixas de destino para validar entrega. Falhas temporárias têm até seis tentativas com espera progressiva. Antes de reenfileirar, investigue a causa e confirme se a última mensagem chegou. Conta já vinculada a outra inscrição precisa de revisão pela coordenação para preservar perfil e permissões. Casos de recuperação, abertura de conta, resultado e retorno de coordenação devem ser verificados com contas próprias de teste.

[Configuração da Hostinger](https://www.hostinger.com/support/1575756-how-to-get-email-account-configuration-details-for-hostinger-email/) · [Modelos de e-mail em Supabase autogerenciado](https://supabase.com/docs/guides/self-hosting/custom-email-templates)
