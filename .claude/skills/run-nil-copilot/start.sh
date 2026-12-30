#!/usr/bin/env bash
# Start (or stop) the app for an agent: local Supabase, the canned-answer AI
# mock from the e2e suite, and next dev. Paid and analytics keys are overridden
# so a run can never spend API credits, whatever .env.local holds.
#
#   start.sh          start in the background, return once /login serves
#   start.sh stop     stop what this script started (Supabase stays up)
set -euo pipefail
cd "$(dirname "$0")/../../.."

PORT="${PORT:-3100}"
MOCK_PORT="${MOCK_ANTHROPIC_PORT:-4110}"
# Outside .next, which `next build` clears.
OUT="${TMPDIR:-/tmp}/nil-copilot-run"
mkdir -p "$OUT"

# Only our own recorded processes, and only if the pid still is one of them.
stop() {
  for name in app mock; do
    pid=$(cat "$OUT/$name.pid" 2>/dev/null) || continue
    if ps -o command= -p "$pid" 2>/dev/null | grep -qE 'next|mock-anthropic'; then
      pkill -P "$pid" 2>/dev/null || true
      kill "$pid" 2>/dev/null || true
    fi
    rm -f "$OUT/$name.pid"
  done
}

if [ "${1:-}" = stop ]; then stop; echo "stopped"; exit 0; fi

docker info > /dev/null 2>&1 || { echo "Docker isn't running: start Docker Desktop first" >&2; exit 1; }
stop
for p in "$PORT" "$MOCK_PORT"; do
  if lsof -ti "tcp:$p" -sTCP:LISTEN > /dev/null; then
    echo "Port $p is in use by something this script didn't start" >&2; exit 1
  fi
done

MOCK_ANTHROPIC_PORT="$MOCK_PORT" nohup node tests/e2e/mock-anthropic.mjs > "$OUT/mock.log" 2>&1 &
echo $! > "$OUT/mock.pid"
PORT="$PORT" ANTHROPIC_BASE_URL="http://127.0.0.1:$MOCK_PORT" ANTHROPIC_API_KEY=mock \
  TAVILY_API_KEY= NEXT_PUBLIC_SENTRY_DSN= POSTHOG_KEY= \
  nohup bash scripts/dev-local.sh > "$OUT/app.log" 2>&1 &
echo $! > "$OUT/app.pid"

for _ in $(seq 1 120); do
  if curl -sf -o /dev/null "http://localhost:$PORT/login"; then
    echo "ready: http://localhost:$PORT (logs in $OUT/)"; exit 0
  fi
  kill -0 "$(cat "$OUT/app.pid")" 2>/dev/null || break
  sleep 1
done
echo "The app didn't start. Last lines of $OUT/app.log:" >&2
tail -20 "$OUT/app.log" >&2
stop
exit 1
