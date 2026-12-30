#!/usr/bin/env bash
# Prepara o banco para o curso completo. Rode na VPS como root, com o commit revisado:
#   bash apply-course.sh ensaiar <sha>   backup e teste em base descartável; não altera a base do site
#   bash apply-course.sh aplicar <sha>   repete o backup e o teste e, se passarem, atualiza a base do site
set -Eeuo pipefail
umask 077

mode=${1:-}
sha=${2:-}
if [[ ! "$mode" =~ ^(ensaiar|aplicar)$ || ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "uso: apply-course.sh ensaiar|aplicar <sha de 40 caracteres>" >&2
  exit 2
fi
root=${ECOTUCA_ROOT:-/opt/ecotuca}
raw="https://raw.githubusercontent.com/DepressionArtemisia/ECOTUCA/$sha"
work=$(mktemp -d)
trial="ecotuca_ensaio_$$"
trap 'docker exec supabase-db psql -X -q -U supabase_admin -d postgres -c "drop database if exists $trial with (force)" >/dev/null 2>&1 || true; rm -rf -- "$work"' EXIT
trap 'echo "PAROU: nada além do que foi listado acima foi concluído." >&2' ERR

run() { docker exec -i supabase-db psql -X -q -At -v ON_ERROR_STOP=1 -U "$1" -d "$2"; }

echo "1/4 Baixando os arquivos do commit $sha"
for path in deploy/backup.sh supabase/migrations/20261230_curso_completo.sql supabase/rehearsal-curso.sql supabase/rehearsal-turmas.sql; do
  curl -fsS --retry 3 "$raw/$path" -o "$work/$(basename "$path")"
done

echo "2/4 Guardando uma cópia do banco e dos arquivos"
bash "$work/backup.sh"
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
for _ in 1 2; do run "$owner" "$trial" < "$work/20261230_curso_completo.sql"; done
run supabase_admin "$trial" < "$work/rehearsal-curso.sql" | tail -n 1
run supabase_admin "$trial" < "$work/rehearsal-turmas.sql" | tail -n 1

if [[ "$mode" == ensaiar ]]; then
  echo "4/4 ENSAIO OK. A base do site não foi alterada."
  exit 0
fi
echo "4/4 Atualizando a base do site"
run "$owner" postgres < "$work/20261230_curso_completo.sql"
run supabase_admin postgres <<< "select 'tabelas novas: ' || count(*) from pg_tables where schemaname = 'public' and tablename in ('lesson_activities','activity_keys','activity_answers','exam_attempts','lesson_materials','conversations','conversation_messages','conversation_reads')"
echo "BANCO ATUALIZADO. Cópia anterior em $backup"
