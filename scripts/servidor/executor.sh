#!/usr/bin/env bash
# Executor dos pedidos de página do Raí no servidor (usuário Linux `paginas`, que tem as chaves: .env do site, chave do
# GitHub e a porta do banco). Quem chama: o ouvinte do aviso de pedido (na hora) e o cm-pages-executor.timer (30 em 30 min,
# rede de segurança). Um pedido de cada vez (flock); com mais na fila, a rodada segue para o próximo:
#   1. pega o pedido mais antigo; 2. entrega à IA uma cópia do site (controlador.mjs entregar);
#   3. acorda a IA (cm-pages-ia.service: usuário paginas-ia, sem chave nenhuma), que só edita a cópia;
#   4. copia o que ela deixou e o controlador importa só o que cabe no pedido, confere, publica, faz commit e push e conclui.
# Registro em ~/logs.
set -uo pipefail
REPO="${REPO:-$HOME/cm-pages}"
LOGS="$HOME/logs"
TROCA="${TROCA:-/var/lib/cm-pages}"
AREA="$HOME/area"
mkdir -p "$LOGS"
exec 9>"$LOGS/.executor.lock"
flock -n 9 || exit 0
cd "$REPO" || exit 1
agora() { date '+%Y-%m-%d %H:%M:%S'; }
id_de() { node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{try{process.stdout.write(JSON.parse(s).pedido_id||"")}catch{}})'; }
# O pedido mais antigo da fila volta como falhou, com o motivo: quem pediu vê pelo Raí, em vez de esperar sem resposta.
devolver() {
  echo "$(agora) devolvo o pedido mais antigo como falhou: $1" >>"$LOGS/erros.log"
  local id
  id="$(node scripts/pedidos-rai.mjs pegar 2>>"$LOGS/erros.log" | id_de)"
  [ -n "$id" ] && node scripts/pedidos-rai.mjs concluir "$id" falhou "$1" >>"$LOGS/erros.log" 2>&1
}

# Sobra de uma rodada anterior (envio que falhou no meio): vai inteira para um stash nomeado, nada se perde, e a árvore
# volta ao Git. Assim o próximo pedido não leva mudança alheia e o servidor segue atualizando.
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

# Rotinas que rodam com a fila vazia, cada uma ligada por uma variável no ambiente da unidade (nunca junto com a automação
# igual do Mac): a aprovação das mudanças do designer (a cada rodada) e a decisão de terça da IA líder (ela mesma confere o dia).
rotinas() {
  [ -z "$parado" ] || return 0
  [ "${ROTINA_DESIGN:-}" != 1 ] || timeout 10m node scripts/servidor/design.mjs >>"$LOGS/rotinas.log" 2>&1
  [ "${ROTINA_LIDER:-}" != 1 ] || timeout 45m node scripts/servidor/lider.mjs >>"$LOGS/rotinas.log" 2>&1
}

saida="$(node scripts/pedidos-rai.mjs pendentes 2>&1)"; rc=$?
if [ "$rc" -ne 0 ]; then
  if [ "$rc" -eq 1 ]; then rotinas; else echo "$(agora) pendentes falhou ($rc): $saida" >>"$LOGS/erros.log"; fi
  exit 0
fi
[ -z "$parado" ] || { devolver "$parado"; exit 0; }

LOG="$LOGS/$(date +%Y%m%d-%H%M%S).log"
echo "$(agora) $saida" >"$LOG"
inicio="$(date +%s%3N)"
pedido="$(node scripts/pedidos-rai.mjs pegar 2>>"$LOG")" || { echo "$(agora) pegar falhou (ver $LOG)" >>"$LOGS/erros.log"; exit 0; }
id="$(printf '%s' "$pedido" | id_de)"
[ -n "$id" ] || exit 0  # fila vazia: os que havia eram cancelados ou recusados no pegar
echo "$(agora) pedido $id" >>"$LOG"
concluir() { node scripts/pedidos-rai.mjs concluir "$id" "$1" "$2" >>"$LOG" 2>&1; }
# Fim do pedido: com mais na fila, a mesma rodada recomeça para o próximo (o aviso que chegou durante este pedido achou o
# executor ocupado e não se perde). No máximo 20 seguidos; o resto fica para o próximo aviso ou o relógio.
fim() {
  if [ "${RODADA:-1}" -lt 20 ] && node scripts/pedidos-rai.mjs pendentes >/dev/null 2>&1; then
    export RODADA=$(( ${RODADA:-1} + 1 ))
    exec "$0"
  fi
  exit 0
}
# Pedido pego e não concluído (o controlador quebrou no meio): volta como falhou.
fechar_abertos() {
  for aberto in $(node scripts/pedidos-rai.mjs abertos "$inicio" 2>>"$LOGS/erros.log"); do
    echo "$(agora) pedido $aberto ficou sem concluir: devolvo como falhou" >>"$LOGS/erros.log"
    node scripts/pedidos-rai.mjs concluir "$aberto" falhou "O executor do servidor parou antes de terminar este pedido ($1). Peça de novo." >>"$LOGS/erros.log" 2>&1
  done
}
tipo="$(printf '%s' "$pedido" | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>process.stdout.write(JSON.parse(s).tipo))')"

if [ "$tipo" = estrutura ]; then
  concluir recusado "Estrutura do site não muda pelo servidor (a IA daqui só edita páginas). Peça ao Claude no Mac."
  fim
fi
# Publicar a prévia do app não usa a IA: o controlador aplica os trechos que a pessoa viu, monta, confere e publica.
if [ "$tipo" = publicar ]; then
  node scripts/servidor/controlador.mjs publicar "$id" >>"$LOG" 2>&1
  fechar_abertos "ao publicar a prévia"
  fim
fi
# Desfazer a última troca não edita nada: o controlador volta o commit da troca, confere e publica, sem acordar a IA.
if [ "$tipo" = desfazer ]; then
  node scripts/servidor/controlador.mjs voltar "$id" >>"$LOG" 2>&1
  fechar_abertos "ao voltar a versão"
  fim
fi
if ! node scripts/servidor/controlador.mjs entregar "$id" "$TROCA/entrada" >>"$LOG" 2>&1; then
  concluir falhou "O executor do servidor não conseguiu preparar a cópia para a IA. Peça de novo; se repetir, avise o Raphael."
  fim
fi
systemctl start cm-pages-ia.service >>"$LOG" 2>&1; rc_ia=$?
echo "$(agora) IA saiu com $rc_ia" >>"$LOG"
# O login da IA não sai: o root conferiu tudo que ela deixou (sem-login.mjs, na unidade dela) e só "limpo" segue.
msg_login="$(node scripts/servidor/sem-login.mjs conferir 2>>"$LOG")"; rc_login=$?
if [ "$rc_login" -ne 0 ]; then
  echo "$(agora) conferência do login: $rc_login" >>"$LOG"
  if [ "$rc_login" -eq 3 ]; then concluir recusado "$msg_login"; else concluir falhou "${msg_login:-A conferência do login da IA não rodou, então nada foi publicado. Peça de novo; se repetir, avise o Raphael.}"; fi
  fim
fi
# Cópia do que a IA deixou, numa pasta só deste usuário: links continuam links (o controlador recusa) e nada que a IA
# deixe rodando depois muda o que é conferido.
rm -rf -- "$HOME/area"
mkdir -p "$AREA"
# A pasta da IA tem de ser pasta de verdade (se ela a trocar por um link, o rsync copiaria o que o link aponta).
if [ ! -d "$TROCA/trabalho/site" ] || [ -L "$TROCA/trabalho/site" ]; then
  concluir falhou "A IA do servidor deixou a cópia num estado inválido (código $rc_ia). Peça de novo; se repetir, avise o Raphael."
  fim
fi
# Sem copiar dono nem permissões especiais (a unidade proíbe o bit setgid das pastas da IA).
if rsync -rlt --no-D --chmod=D755,F644 --exclude=/.git --exclude=/.env --include=/.build/ --include=/.build/pedido.json \
     --include=/.build/resultado.json --exclude='/.build/*' "$TROCA/trabalho/site/" "$AREA/copia/" >>"$LOG" 2>&1; then
  node scripts/servidor/controlador.mjs finalizar "$id" "$AREA/copia" "$rc_ia" >>"$LOG" 2>&1
else
  concluir falhou "O executor do servidor não conseguiu ler o que a IA fez (código $rc_ia). Peça de novo; se repetir, avise o Raphael."
fi
fechar_abertos "código $rc_ia"
find "$LOGS" -name '*.log*' -mtime +30 -delete
fim
