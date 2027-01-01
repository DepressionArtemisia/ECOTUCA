#!/usr/bin/env bash
# Atualiza o banco do site. Rode na VPS como root, com o commit revisado:
#   bash apply-db.sh ensaiar <sha>   backup e teste em base descartável; não altera a base do site
#   bash apply-db.sh aplicar <sha>   repete o backup e o teste e, se passarem, atualiza a base do site
# Aplica, em ordem de data, todas as migrações a partir de 20261230. Elas podem ser repetidas sem efeito.
set -Eeuo pipefail
umask 077

mode=${1:-}
sha=${2:-}
if [[ ! "$mode" =~ ^(ensaiar|aplicar)$ || ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "uso: apply-db.sh ensaiar|aplicar <sha de 40 caracteres>" >&2
  exit 2
fi
root=${ECOTUCA_ROOT:-/opt/ecotuca}
work=$(mktemp -d)
trial="ecotuca_ensaio_$$"
trap 'docker exec supabase-db psql -X -q -U supabase_admin -d postgres -c "drop database if exists $trial with (force)" >/dev/null 2>&1 || true; rm -rf -- "$work"' EXIT
trap 'echo "PAROU: nada além do que foi listado acima foi concluído." >&2' ERR

run() { docker exec -i -e PGOPTIONS=-cclient_min_messages=warning supabase-db psql -X -q -At -v ON_ERROR_STOP=1 -U "$1" -d "$2"; }

echo "1/4 Baixando os arquivos do commit $sha"
curl -fsSL --retry 3 "https://codeload.github.com/DepressionArtemisia/ECOTUCA/tar.gz/$sha" -o "$work/source.tar.gz"
mkdir "$work/source"
tar -xzf "$work/source.tar.gz" -C "$work/source" --strip-components=1
migrations=() rehearsals=()
for file in "$work"/source/supabase/migrations/*.sql; do
  [[ "$(basename "$file")" < 20261230 ]] || migrations+=("$file")
done
for file in "$work"/source/supabase/rehearsal-*.sql; do rehearsals+=("$file"); done
(( ${#migrations[@]} && ${#rehearsals[@]} ))
printf '    migração: %s\n' "${migrations[@]##*/}"

echo "2/4 Guardando uma cópia do banco e dos arquivos"
bash "$work/source/deploy/backup.sh"
backup=$(find "$root/backups" -mindepth 1 -maxdepth 1 -type d | sort | tail -n 1)
(cd "$backup" && sha256sum -c --quiet SHA256SUMS)
echo "    cópia conferida em $backup"

# A migração roda com o dono das tabelas atuais, como as anteriores.
owner=$(run supabase_admin postgres <<< "select tableowner from pg_tables where schemaname = 'public' and tablename = 'lessons'")
[[ "$owner" =~ ^[a-z_]+$ ]]
database_owner=$(run supabase_admin postgres <<< "select pg_get_userbyid(datdba) from pg_database where datname = current_database()")
[[ "$database_owner" =~ ^[a-z_]+$ ]]
can_create=$(run supabase_admin postgres <<< "select has_schema_privilege('$owner', 'public', 'CREATE')")
echo "    dono das tabelas: $owner; dono do banco: $database_owner; cria tabelas na base do site: $can_create"
if [[ "$can_create" != t ]]; then
  echo "PAROU: o dono das tabelas não pode criar tabelas na base do site. Nada foi alterado." >&2
  exit 1
fi

echo "3/4 Testando em uma base descartável"
# Mesmo dono da base do site: no PostgreSQL 15+, é ele quem pode criar tabelas em public.
run supabase_admin postgres <<< "create database $trial owner $database_owner template template0"
docker exec -i supabase-db pg_restore -U supabase_admin -d "$trial" < "$backup/database.dump"
for _ in 1 2; do
  for file in "${migrations[@]}"; do run "$owner" "$trial" < "$file"; done
done
for file in "${rehearsals[@]}"; do run supabase_admin "$trial" < "$file" | tail -n 1; done

if [[ "$mode" == ensaiar ]]; then
  echo "4/4 ENSAIO OK. A base do site não foi alterada."
  exit 0
fi
echo "4/4 Atualizando a base do site"
for file in "${migrations[@]}"; do run "$owner" postgres < "$file"; done
echo "BANCO ATUALIZADO. Cópia anterior em $backup"
