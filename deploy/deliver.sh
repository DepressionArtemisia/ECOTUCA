#!/usr/bin/env bash
# Prepara a VPS para a nova versão do site, antes de publicar o código. Rode como root:
#   bash deliver.sh <sha>
# Atualiza o banco (com cópia e ensaio), instala os modelos de e-mail e cria as contas de avaliação.
# Pode ser repetido. Repetir gera senhas novas para as contas de avaliação.
set -Eeuo pipefail
umask 077

sha=${1:-}
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "uso: deliver.sh <sha de 40 caracteres>" >&2; exit 2; }
root=${ECOTUCA_ROOT:-/opt/ecotuca}
raw="https://raw.githubusercontent.com/DepressionArtemisia/ECOTUCA/$sha/deploy"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
trap 'echo "PAROU. Mande uma foto desta tela para a conversa." >&2' ERR
for file in apply-db.sh test-access.py mail-templates.json; do curl -fsS --retry 3 "$raw/$file" -o "$work/$file"; done

echo "== CONEXÃO COM O GOOGLE"
read -r port _ < "$root/current"
docker exec "ecotuca-app-$port" node -e '
  fetch("https://www.googleapis.com/oauth2/v3/certs", { signal: AbortSignal.timeout(8000) })
    .then((r) => r.json()).then((d) => { if (!d.keys.length) throw 0; console.log("ok"); })
    .catch(() => { console.log("FALHOU: o site não alcança o Google"); process.exit(1); })'

echo "== BANCO"
bash "$work/apply-db.sh" aplicar "$sha"

echo "== MODELOS DE E-MAIL"
python3 -c 'import json, sys; assert {"receipt", "coordination", "rejected", "welcome"} <= json.load(open(sys.argv[1])).keys()' "$work/mail-templates.json"
target="$root/mail/templates.json"
cp -p "$target" "$target.$(date -u +%Y%m%dT%H%M%SZ).bak"
cat "$work/mail-templates.json" > "$target"
echo "ok"

echo "== CONTAS DE AVALIAÇÃO"
python3 "$work/test-access.py" criar
echo
echo "TUDO PRONTO NO SERVIDOR."
