#!/bin/sh
set -eu
umask 077

# O driver JDBC recebe usuário e senha separadamente da URL.
if [ -n "${RENDER_POSTGRES_URL:-}" ]; then
  case "$RENDER_POSTGRES_URL" in
    postgres://*@*/*|postgresql://*@*/*)
      export DB_URL="jdbc:postgresql://${RENDER_POSTGRES_URL##*@}"
      ;;
    *) echo "Confira a conexão interna do PostgreSQL no Render." >&2; exit 1 ;;
  esac
  unset RENDER_POSTGRES_URL
fi

# O cadastro inicial existente lê a senha de um arquivo privado.
if [ -n "${ADMIN_BOOTSTRAP_PASSWORD:-}" ]; then
  ADMIN_BOOTSTRAP_PASSWORD_FILE=$(mktemp)
  printf '%s' "$ADMIN_BOOTSTRAP_PASSWORD" > "$ADMIN_BOOTSTRAP_PASSWORD_FILE"
  unset ADMIN_BOOTSTRAP_PASSWORD
  export ADMIN_BOOTSTRAP_PASSWORD_FILE
fi

exec java -XX:MaxRAMPercentage=45 -XX:ActiveProcessorCount=2 -jar /app/movseg.jar
