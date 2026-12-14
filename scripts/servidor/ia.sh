#!/usr/bin/env bash
# IA do executor de páginas (usuário Linux `paginas-ia`, unidade cm-pages-ia.service). Só edita uma cópia descartável do
# site em /var/lib/cm-pages/trabalho/site: não tem o .env do site, a chave do GitHub, a porta do banco nem o estado do
# pedido. Quem confere, publica, faz commit e push e conclui é o controlador (usuário `paginas`, controlador.mjs).
# Instalado por root em /usr/local/lib/cm-pages/ia.sh pelo instalar.sh (a IA não consegue mudar este arquivo).
set -uo pipefail
ENTRADA=/var/lib/cm-pages/entrada
SITE=/var/lib/cm-pages/trabalho/site
resultado() { mkdir -p "$SITE/.build" && printf '%s\n' "$1" >"$SITE/.build/resultado.json"; }

rm -rf -- /var/lib/cm-pages/trabalho/site || exit 1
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
