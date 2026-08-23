#!/bin/sh
# =============================================================================
# cron-tick — dispara o ciclo de monitoramento de domínios do codetools-app.
#
# POST $CRON_URL com bearer $CRON_SECRET. O endpoint roda a verificação dos
# domínios monitorados E processa a fila de email (outbox) na mesma chamada.
# Exit != 0 marca o Job como failed no Kubernetes (visível em kubectl/Argo).
#
# Env:
#   CRON_URL              obrigatório — ex: http://codetools-app/api/domain-tools/monitoring/cron
#   CRON_SECRET           obrigatório — DOMAIN_MONITORING_CRON_SECRET do app
#   CRON_TIMEOUT_SECONDS  opcional   — timeout por tentativa (default 120)
#   CRON_MAX_ATTEMPTS     opcional   — tentativas antes de falhar (default 3)
# =============================================================================
set -eu

: "${CRON_URL:?CRON_URL is required}"
: "${CRON_SECRET:?CRON_SECRET is required}"

TIMEOUT="${CRON_TIMEOUT_SECONDS:-120}"
MAX="${CRON_MAX_ATTEMPTS:-3}"
RESPONSE=/tmp/cron-response.json

attempt=1
while :; do
  code=$(curl -sS -o "$RESPONSE" -w '%{http_code}' \
    -X POST \
    -H "Authorization: Bearer ${CRON_SECRET}" \
    --max-time "$TIMEOUT" \
    "$CRON_URL") || code="000"

  if [ "$code" -ge 200 ] && [ "$code" -lt 300 ]; then
    echo "cron tick OK (HTTP ${code}): $(cat "$RESPONSE")"
    exit 0
  fi

  echo "attempt ${attempt}/${MAX} failed (HTTP ${code})"
  [ -s "$RESPONSE" ] && cat "$RESPONSE"

  if [ "$attempt" -ge "$MAX" ]; then
    echo "cron tick FAILED after ${MAX} attempts"
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 10
done
