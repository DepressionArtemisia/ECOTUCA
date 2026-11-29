#!/usr/bin/env bash
# Troca o endereço público da ECOTUCA na VPS (Caddy, Supabase Auth e build do app).
# Uso, como root na VPS: bash switch-domain.sh ecotuca.com.br
# O que faz:
#   1. confere se o domínio já aponta para este servidor;
#   2. guarda cópia de host.env, supabase/.env e do Caddyfile do edge;
#   3. grava o Caddyfile com o novo domínio e redireciona o endereço antigo (e o www, se resolver);
#   4. atualiza as URLs do Supabase Auth e recria só o serviço auth;
#   5. grava o novo domínio em host.env, que o próximo release usa no build.
# Se o HTTPS ou o Auth falhar, a configuração anterior volta.
set -euo pipefail
umask 077

root=/opt/ecotuca
edge_dir="$root/edge"
new=${1:?uso: switch-domain.sh dominio}
[[ "$new" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] || { echo "Domínio inválido: $new" >&2; exit 2; }
[[ $EUID -eq 0 ]] || { echo "Rode como root." >&2; exit 2; }

exec 9>"$root/deploy.lock"
flock -w 900 9
source "$root/host.env"
old="$ECOTUCA_HOST"
[[ "$old" != "$new" ]] || { echo "O domínio já é $new."; exit 0; }

server_ips=" $(hostname -I) "
points_here() {
  local addresses ip
  addresses=$(getent ahostsv4 "$1" | awk '{print $1}' | sort -u) || return 1
  [[ -n "$addresses" ]] || return 1
  while read -r ip; do
    [[ "$server_ips" == *" $ip "* ]] || return 1
  done <<< "$addresses"
}
if ! points_here "$new"; then
  echo "$new ainda não aponta para este servidor ($(hostname -I | xargs))." >&2
  echo "Crie o registro A de $new para o IP da VPS, espere a propagação e rode de novo." >&2
  exit 3
fi
points_here "www.$new" || { echo "www.$new também precisa apontar para a VPS." >&2; exit 3; }

docker container inspect ecotuca-edge >/dev/null
[[ -f "$edge_dir/Caddyfile" ]] || { echo "Não achei $edge_dir/Caddyfile. Confira onde o Caddy do edge lê a configuração." >&2; exit 4; }

stamp=$(date -u +%Y%m%dT%H%M%SZ)
cp -p "$root/host.env" "$root/host.env.$stamp.bak"
cp -p "$root/supabase/.env" "$root/supabase/.env.$stamp.bak"
cp -p "$edge_dir/Caddyfile" "$edge_dir/Caddyfile.$stamp.bak"
echo "Cópias de segurança com o sufixo .$stamp.bak"

supabase_compose() {
  (cd "$root/supabase" && docker compose -p ecotuca-db -f docker-compose.yml -f docker-compose.kong.yml -f ecotuca.override.yml "$@")
}

auth_changed=false
restore() {
  local status=$?
  trap - EXIT
  if (( status != 0 )); then
    cp -p "$root/host.env.$stamp.bak" "$root/host.env"
    cp -p "$root/supabase/.env.$stamp.bak" "$root/supabase/.env"
    cp -p "$edge_dir/Caddyfile.$stamp.bak" "$edge_dir/Caddyfile"
    docker exec ecotuca-edge caddy reload --config /etc/ecotuca/Caddyfile --adapter caddyfile || echo "Confira a restauração do Caddy." >&2
    if "$auth_changed"; then
      supabase_compose up -d --wait --wait-timeout 300 auth api-gw storage studio || echo "Confira a restauração do Supabase." >&2
    fi
    echo "Confirme a configuração restaurada nos backups .$stamp.bak." >&2
  fi
  rm -f "$edge_dir/Caddyfile.new" "$root/host.env.new"
  exit "$status"
}
trap restore EXIT

cat > "$edge_dir/Caddyfile.new" <<CADDY
{
  admin 127.0.0.1:2019
}

$new {
  encode zstd gzip
  header {
    X-Content-Type-Options nosniff
    Referrer-Policy strict-origin-when-cross-origin
    X-Frame-Options DENY
    -Server
  }

  @private path /auth/v1/admin /auth/v1/admin/* /auth/v1/signup /storage/v1/s3 /storage/v1/s3/*
  handle @private {
    respond 404
  }

  @supabase path /auth/v1/* /rest/v1/* /storage/v1/*
  handle @supabase {
    reverse_proxy 127.0.0.1:8100
  }

  handle {
    import /etc/ecotuca/upstream.caddy
  }
}

www.$new {
  redir https://$new{uri} permanent
}

$old {
  # Builds antigos ainda chamam a API pelo endereço anterior: ela continua respondendo aqui.
  @private path /auth/v1/admin /auth/v1/admin/* /auth/v1/signup /storage/v1/s3 /storage/v1/s3/*
  handle @private {
    respond 404
  }
  @supabase path /auth/v1/* /rest/v1/* /storage/v1/*
  handle @supabase {
    reverse_proxy 127.0.0.1:8100
  }
  handle {
    redir https://$new{uri} permanent
  }
}
CADDY
chmod --reference="$edge_dir/Caddyfile" "$edge_dir/Caddyfile.new"

docker exec ecotuca-edge caddy validate --config /etc/ecotuca/Caddyfile.new --adapter caddyfile
mv "$edge_dir/Caddyfile.new" "$edge_dir/Caddyfile"
docker exec ecotuca-edge caddy reload --config /etc/ecotuca/Caddyfile --adapter caddyfile

for attempt in {1..24}; do
  if curl -fsS --max-time 5 "https://$new/api/health" >/dev/null 2>&1 &&
    [[ $(curl -fsS --max-time 5 -o /dev/null -w '%{redirect_url}' "https://www.$new/") == "https://$new/" ]]; then
    break
  fi
  if [[ $attempt == 24 ]]; then
    echo "HTTPS ou redirecionamento do www ainda indisponível." >&2
    exit 5
  fi
  sleep 5
done

sed -i \
  -e "s|^SUPABASE_PUBLIC_URL=.*|SUPABASE_PUBLIC_URL=https://$new|" \
  -e "s|^API_EXTERNAL_URL=.*|API_EXTERNAL_URL=https://$new/auth/v1|" \
  -e "s|^SITE_URL=.*|SITE_URL=https://$new|" \
  -e "s|^ADDITIONAL_REDIRECT_URLS=.*|ADDITIONAL_REDIRECT_URLS=https://$new/nova-senha,https://$old/nova-senha|" \
  "$root/supabase/.env"
auth_changed=true
supabase_compose up -d --wait --wait-timeout 300 auth api-gw storage studio
anon_key=$(sed -n 's/^ANON_KEY=//p' "$root/supabase/.env")
[[ -n "$anon_key" ]]
curl -fsS --max-time 10 -H "apikey: $anon_key" "https://$new/auth/v1/settings" >/dev/null
printf 'ECOTUCA_HOST=%s\n' "$new" > "$root/host.env.new"
mv "$root/host.env.new" "$root/host.env"

cat <<NEXT

Pronto. Falta reconstruir o app com as URLs novas, porque elas entram no build:
  - publique um commit novo na main (o GitHub Actions faz o resto), ou
  - rode de novo o workflow "CI e deploy ECOTUCA" depois de um commit.
Até lá, o app publicado continua chamando a API por https://$old, que segue respondendo.
Para desfazer: copie de volta os arquivos .$stamp.bak e recarregue o Caddy e o auth.
NEXT
