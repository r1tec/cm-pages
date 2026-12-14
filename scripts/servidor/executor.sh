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
# O pedido mais antigo da fila volta como falhou, com o motivo: quem pediu vê pelo Raí, em vez de esperar sem resposta.
devolver() {
  echo "$(agora) devolvo o pedido mais antigo como falhou: $1" >>"$LOGS/erros.log"
  local id
  id="$(node scripts/pedidos-rai.mjs pegar 2>>"$LOGS/erros.log" | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{try{process.stdout.write(JSON.parse(s).pedido_id||"")}catch{}})')"
  [ -n "$id" ] && node scripts/pedidos-rai.mjs concluir "$id" falhou "$1" >>"$LOGS/erros.log" 2>&1
}

# Sobra de uma rodada anterior (IA que parou no meio, envio que falhou): vai inteira para um stash nomeado, nada se
# perde, e a árvore volta ao Git. Assim o próximo pedido não leva mudança alheia e o servidor segue atualizando.
parado=""
if [ -n "$(git status --porcelain)" ]; then
  git stash push --include-untracked --quiet -m "sobra $(agora)" 2>>"$LOGS/erros.log" \
    && echo "$(agora) sobra de rodada anterior guardada no stash (git stash list)" >>"$LOGS/erros.log"
  [ -z "$(git status --porcelain)" ] || parado="O executor de páginas do servidor tem arquivos que não consegue guardar e parou. Avise o Raphael."
fi
# Atualiza pela main. Se ela andou durante um pedido (push do Mac), junta sem reescrever nada; conflito desfaz a
# junção e para, porque publicar de uma cópia velha passaria por cima do que foi publicado depois.
if [ -z "$parado" ] && git fetch --quiet origin main 2>>"$LOGS/erros.log"; then
  if ! git merge --ff-only --quiet origin/main 2>/dev/null; then
    if ! git merge --no-edit --quiet origin/main >>"$LOGS/erros.log" 2>&1; then
      git merge --abort 2>/dev/null
      parado="O executor de páginas do servidor tem um conflito no Git com o GitHub e parou. Avise o Raphael."
    fi
  fi
fi
# Commit que ficou só aqui (push recusado numa rodada anterior) sobe agora.
if [ -z "$parado" ] && [ -n "$(git log --oneline origin/main..HEAD 2>/dev/null)" ]; then
  git push --quiet origin HEAD:main 2>>"$LOGS/erros.log" || echo "$(agora) push pendente falhou" >>"$LOGS/erros.log"
fi

# Pedido que uma rodada anterior pegou e não fechou (o próprio executor foi interrompido: reinício, serviço parado):
# volta como falhou. Só conta estado com `pego_em` (gravado desde 14/12) e sem `concluido`.
for id in $(node scripts/pedidos-rai.mjs abertos 0 2>>"$LOGS/erros.log"); do
  echo "$(agora) pedido $id de rodada interrompida: devolvo como falhou" >>"$LOGS/erros.log"
  node scripts/pedidos-rai.mjs concluir "$id" falhou "O executor do servidor parou antes de terminar este pedido. Peça de novo." >>"$LOGS/erros.log" 2>&1
done

saida="$(node scripts/pedidos-rai.mjs pendentes 2>&1)"; rc=$?
if [ "$rc" -ne 0 ]; then
  [ "$rc" -eq 1 ] || echo "$(agora) pendentes falhou ($rc): $saida" >>"$LOGS/erros.log"
  exit 0
fi

[ -z "$parado" ] || { devolver "$parado"; exit 0; }
# IA sem login (nunca feito ou vencido): o dono religa com scripts/servidor/ligar.sh.
if ! codex login status >/dev/null 2>&1; then
  devolver "O executor de páginas do servidor está sem o login da IA. Avise o Raphael: ele roda bash scripts/servidor/ligar.sh no Mac."
  exit 0
fi

inicio="$(date +%s%3N)"
LOG="$LOGS/$(date +%Y%m%d-%H%M%S).log"
echo "$(agora) $saida" >"$LOG"
modelo=()
[ -n "${MODELO:-}" ] && modelo=(-m "$MODELO")
timeout 50m codex exec --cd "$REPO" --dangerously-bypass-approvals-and-sandbox \
  -c model_reasoning_effort="${ESFORCO:-medium}" "${modelo[@]}" \
  -o "$LOG.fim" - <scripts/servidor/prompt.md >>"$LOG" 2>&1
rc_ia=$?
echo "$(agora) codex saiu com $rc_ia" >>"$LOG"
# Pedido pego e não concluído (a IA estourou o tempo, perdeu a cota ou parou antes do concluir): volta como falhou.
for id in $(node scripts/pedidos-rai.mjs abertos "$inicio" 2>>"$LOGS/erros.log"); do
  echo "$(agora) pedido $id ficou sem concluir: devolvo como falhou" >>"$LOGS/erros.log"
  node scripts/pedidos-rai.mjs concluir "$id" falhou \
    "A IA do servidor parou antes de terminar este pedido (código $rc_ia). Peça de novo." >>"$LOGS/erros.log" 2>&1
done
# A IA saiu com erro sem pegar pedido nenhum (cota da conta ou erro antes de começar): o mais antigo volta como falhou.
# Saída 0 sem pedido é fila que esvaziou (pedido cancelado ou recusado no pegar): não devolve nada.
[ "$rc_ia" -ne 0 ] && [ "$(node scripts/pedidos-rai.mjs pegos "$inicio" 2>>"$LOGS/erros.log")" = "0" ] &&
  devolver "A IA do servidor não começou o pedido (código $rc_ia: cota da conta ou erro). Peça de novo mais tarde; se repetir, avise o Raphael."
find "$LOGS" -name '*.log*' -mtime +30 -delete
