#!/usr/bin/env bash
# Abre ou fecha o formulário público de inscrição. Rode na VPS como root:
#   open-signup.sh conferir   só mostra o que está pronto, sem exibir segredos
#   open-signup.sh abrir      confere, guarda a configuração anterior e liga as inscrições
#   open-signup.sh fechar     desliga as inscrições
# A mudança vale quando a próxima publicação recriar o aplicativo.
set -Eeuo pipefail
umask 077

mode=${1:-}
[[ "$mode" =~ ^(conferir|abrir|fechar)$ ]] || { echo "uso: open-signup.sh conferir|abrir|fechar" >&2; exit 2; }
root=${ECOTUCA_ROOT:-/opt/ecotuca}
app="$root/app-runtime.env"
auth="$root/supabase/.env"
trap 'echo "PAROU por um erro inesperado." >&2' ERR

value() { sed -n "s/^$2=//p" "$1" | tail -n 1 | sed "s/^'\(.*\)'$/\1/"; }
set_flag() {
  local copy
  copy="$app.$(date -u +%Y%m%dT%H%M%SZ).bak"
  cp -p "$app" "$copy"
  { grep -v '^ENABLE_SUPABASE_SIGNUP_WRITES=' "$app" || true; printf 'ENABLE_SUPABASE_SIGNUP_WRITES=%s\n' "$1"; } > "$app.new"
  chmod --reference="$app" "$app.new"
  chown --reference="$app" "$app.new"
  mv "$app.new" "$app"
  echo "Configuração anterior em $copy"
}

if [[ "$mode" == fechar ]]; then
  set_flag false
  echo "INSCRIÇÕES DESLIGADAS na próxima publicação."
  exit 0
fi

missing=0
check() { if "${@:2}" >/dev/null 2>&1; then echo "ok     $1"; else echo "FALTA  $1"; missing=1; fi; }
filled() { [[ -n "$(value "$1" "$2")" ]]; }
is() { [[ "$(value "$1" "$2")" == "$3" ]]; }
real_smtp() { filled "$auth" SMTP_HOST && ! is "$auth" SMTP_HOST 127.0.0.1; }
query() { docker exec -i supabase-db psql -X -q -At -v ON_ERROR_STOP=1 -U supabase_admin -d postgres -c "$1"; }
has_function() { [[ "$(query "select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('submit_signup_with_receipt', 'claim_signup_mail')")" == 2 ]]; }

check "chave privada do aplicativo" filled "$app" SUPABASE_SERVICE_ROLE_KEY
check "proteção contra envios repetidos" filled "$app" ECOTUCA_SIGNUP_FINGERPRINT_KEY
check "e-mail de contato" filled "$app" ECOTUCA_CONTACT_EMAIL
check "e-mail da coordenação para avisos" filled "$app" ECOTUCA_ADMIN_MAIL_TO
check "recuperação de senha por e-mail" is "$app" ECOTUCA_PASSWORD_EMAIL_ENABLED true
check "servidor de e-mail" real_smtp
check "usuário e senha do e-mail" eval 'filled "$auth" SMTP_USER && filled "$auth" SMTP_PASS && filled "$auth" SMTP_ADMIN_EMAIL'
check "envio automático de e-mails ligado" systemctl is-active ecotuca-signup-mail.timer
check "modelos de e-mail" test -s "$root/mail/templates.json"
check "funções de inscrição no banco" has_function
check "login com Google ligado" is "$app" ECOTUCA_GOOGLE_LOGIN_ENABLED true
echo "inscrições no formulário agora: $(value "$app" ENABLE_SUPABASE_SIGNUP_WRITES)"
pending=$(query "select count(*) from public.signup_mail_queue where delivered_at is null" 2>/dev/null || echo "?")
echo "e-mails de inscrição sem entrega registrada: $pending"

if (( missing )); then
  echo "PAROU: resolva os itens marcados com FALTA. Nada foi alterado."
  exit 1
fi
if [[ "$mode" == conferir ]]; then
  echo "TUDO PRONTO para abrir. Nada foi alterado."
  exit 0
fi
set_flag true
echo "INSCRIÇÕES LIGADAS. Elas abrem quando a próxima publicação terminar."
