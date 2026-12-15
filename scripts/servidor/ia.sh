#!/usr/bin/env bash
# IA do executor de páginas (usuário Linux `paginas-ia`, unidade cm-pages-ia.service). Só edita uma cópia descartável do
# site em /var/lib/cm-pages/trabalho/site: não tem as chaves do site, a chave do GitHub, a porta do banco nem o estado
# do pedido. Quem confere, publica, faz commit e push e conclui é o controlador (usuário `paginas`, controlador.mjs).
# Instalado por root em /usr/local/lib/cm-pages/ia.sh pelo instalar.sh (a IA não consegue mudar este arquivo).
set -uo pipefail
ENTRADA=/var/lib/cm-pages/entrada
SITE=/var/lib/cm-pages/trabalho/site
resultado() { mkdir -p "$SITE/.build" && printf '%s\n' "$1" >"$SITE/.build/resultado.json"; }

# Casa e pasta de trabalho limpas a cada pedido: nada que um pedido anterior deixou (memória e histórico do Codex,
# configuração, ganchos do Git, pacotes do Python) chega a este. Só o login fica.
cd /home/paginas-ia || exit 1
# A IA pode trocar ~/.codex ou o auth.json por um atalho para fora da casa, que a limpeza abaixo não seguiria: o atalho
# sai e a pasta volta de verdade (sem login, o pedido sai "sem_login" e o dono roda o ligar.sh).
if [ -L /home/paginas-ia/.codex ] || [ ! -d /home/paginas-ia/.codex ]; then rm -rf -- /home/paginas-ia/.codex; fi
mkdir -p -m 700 /home/paginas-ia/.codex
if [ -L /home/paginas-ia/.codex/auth.json ] || { [ -e /home/paginas-ia/.codex/auth.json ] && [ ! -f /home/paginas-ia/.codex/auth.json ]; }; then
  rm -rf -- /home/paginas-ia/.codex/auth.json
fi
find /home/paginas-ia -mindepth 1 -maxdepth 1 ! -name .codex -exec rm -rf -- {} +
find /home/paginas-ia/.codex -mindepth 1 -maxdepth 1 ! -name auth.json -exec rm -rf -- {} +
find /var/lib/cm-pages/trabalho -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +

# Painel da IA líder de teste (lider.mjs): 3 ângulos e o juiz, cada um numa conversa nova, com a casa limpa entre elas.
# Não há cópia do site: os pedidos já vêm com o dossiê e o texto das páginas, e só a resposta de cada um sai daqui.
if [ -f "$ENTRADA/painel.json" ]; then
  SAIDA=/var/lib/cm-pages/trabalho/painel
  mkdir -p "$SAIDA"
  codex login status >/dev/null 2>&1 || { echo "a IA do servidor está sem login" >&2; exit 1; }
  for a in numbers copy funnel juiz; do
    find /home/paginas-ia -mindepth 1 -maxdepth 1 ! -name .codex -exec rm -rf -- {} +
    find /home/paginas-ia/.codex -mindepth 1 -maxdepth 1 ! -name auth.json -exec rm -rf -- {} +
    vazia="$(mktemp -d)"
    pedido="$(mktemp)"
    cat "$ENTRADA/painel-$a.md" >"$pedido" || exit 1
    if [ "$a" = juiz ]; then
      for b in numbers copy funnel; do printf '\n<angulo nome="%s">\n' "$b"; cat "$SAIDA/$b.json"; printf '\n</angulo>\n'; done >>"$pedido"
    fi
    timeout 10m codex exec --cd "$vazia" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox \
      -c model_reasoning_effort=high ${MODELO:+-m "$MODELO"} --output-last-message "$SAIDA/$a.json" - <"$pedido" || exit 1
  done
  node -e 'process.stdout.write(require(process.argv[1]).test_id)' "$ENTRADA/painel.json" >"$SAIDA/test_id.json"
  exit 0
fi
git clone -q --branch main "$ENTRADA/repo.bundle" "$SITE" || exit 1
mkdir -p "$SITE/.build"
# Página desafiante (IA líder): parte de uma cópia da campeã; o executor só aproveita o index.html e o porquê.
if [ -f "$ENTRADA/desafiante.json" ]; then
  campo() { node -e 'process.stdout.write(String(require(process.argv[1])[process.argv[2]]))' "$ENTRADA/desafiante.json" "$1"; }
  campea="$(campo campea)" nova="$(campo nova)"
  mkdir -p "$SITE/$nova" && cp "$SITE/$campea/index.html" "$SITE/$nova/index.html" || exit 1
  codex login status >/dev/null 2>&1 || { echo "a IA do servidor está sem login" >&2; exit 1; }
  timeout 30m codex exec --cd "$SITE" --dangerously-bypass-approvals-and-sandbox \
    -c model_reasoning_effort=high ${MODELO:+-m "$MODELO"} - <"$ENTRADA/desafiante.md"
  exit $?
fi
cp "$ENTRADA/pedido.json" "$SITE/.build/pedido.json" || exit 1
[ -f "$ENTRADA/psi.env" ] && cp "$ENTRADA/psi.env" "$SITE/.env"
if ! codex login status >/dev/null 2>&1; then
  resultado '{"decisao":"sem_login","detalhe":"a IA do servidor está sem login"}'
  exit 0
fi
modelo=()
[ -n "${MODELO:-}" ] && modelo=(-m "$MODELO")
timeout 45m codex exec --cd "$SITE" --dangerously-bypass-approvals-and-sandbox \
  -c model_reasoning_effort="${ESFORCO:-medium}" "${modelo[@]}" - <"$SITE/scripts/servidor/prompt-ia.md"
rc=$?
echo "codex saiu com $rc"
exit "$rc"
