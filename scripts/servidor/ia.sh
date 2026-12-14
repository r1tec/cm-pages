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

git clone -q --branch main "$ENTRADA/repo.bundle" "$SITE" || exit 1
mkdir -p "$SITE/.build"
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
