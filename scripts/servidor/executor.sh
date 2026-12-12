#!/usr/bin/env bash
# Executor dos pedidos de página do Raí no servidor (usuário Linux `paginas`). O cm-pages-executor.timer chama a
# cada 2 min; só acorda a IA quando `pedidos-rai.mjs pendentes` acha pedido. Uma rodada por vez (flock).
# A IA é o Codex com o login do próprio usuário `paginas` (nunca o do Raí da produção). Registro em ~/logs.
set -uo pipefail
REPO="${REPO:-$HOME/cm-pages}"
LOGS="$HOME/logs"
mkdir -p "$LOGS"
exec 9>"$LOGS/.executor.lock"
flock -n 9 || exit 0
cd "$REPO" || exit 1
agora() { date '+%Y-%m-%d %H:%M:%S'; }

# Atualiza só por avanço rápido; árvore suja ou main divergente fica como está (nada se descarta) e vira aviso.
if git fetch --quiet origin main 2>>"$LOGS/erros.log"; then
  if [ -z "$(git status --porcelain --untracked-files=no)" ]; then
    git merge --ff-only --quiet origin/main 2>/dev/null || echo "$(agora) main local divergiu de origin/main" >>"$LOGS/erros.log"
  else
    echo "$(agora) árvore com mudança sem commit: sigo sem atualizar" >>"$LOGS/erros.log"
  fi
fi
# Commit que ficou só aqui (push falhou numa rodada anterior) sobe agora.
if [ -n "$(git log --oneline origin/main..HEAD 2>/dev/null)" ]; then
  git push --quiet origin HEAD:main 2>>"$LOGS/erros.log" || echo "$(agora) push pendente falhou" >>"$LOGS/erros.log"
fi

saida="$(node scripts/pedidos-rai.mjs pendentes 2>&1)"; rc=$?
if [ "$rc" -ne 0 ]; then
  [ "$rc" -eq 1 ] || echo "$(agora) pendentes falhou ($rc): $saida" >>"$LOGS/erros.log"
  exit 0
fi

# IA sem login (nunca feito ou vencido): o pedido mais antigo volta como falhou, com o motivo, em vez de ficar na fila
# sem ninguém saber. Quem pediu vê pelo Raí; o dono religa com scripts/servidor/ligar.sh.
if ! codex login status >/dev/null 2>&1; then
  echo "$(agora) IA sem login: devolvo o pedido mais antigo como falhou" >>"$LOGS/erros.log"
  id="$(node scripts/pedidos-rai.mjs pegar 2>>"$LOGS/erros.log" | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{try{process.stdout.write(JSON.parse(s).pedido_id||"")}catch{}})')"
  [ -n "$id" ] && node scripts/pedidos-rai.mjs concluir "$id" falhou \
    "O executor de páginas do servidor está sem o login da IA. Avise o Raphael: ele roda bash scripts/servidor/ligar.sh no Mac." >>"$LOGS/erros.log" 2>&1
  exit 0
fi

LOG="$LOGS/$(date +%Y%m%d-%H%M%S).log"
echo "$(agora) $saida" >"$LOG"
modelo=()
[ -n "${MODELO:-}" ] && modelo=(-m "$MODELO")
timeout 50m codex exec --cd "$REPO" --dangerously-bypass-approvals-and-sandbox \
  -c model_reasoning_effort="${ESFORCO:-medium}" "${modelo[@]}" \
  -o "$LOG.fim" - <scripts/servidor/prompt.md >>"$LOG" 2>&1
echo "$(agora) codex saiu com $?" >>"$LOG"
find "$LOGS" -name '*.log*' -mtime +30 -delete
