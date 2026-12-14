#!/usr/bin/env bash
# Parte do dono no executor de páginas do servidor. Rode UMA vez, no Terminal do Mac, na pasta do cm-pages:
#   bash scripts/servidor/ligar.sh
# Faz só o que a trava de segurança deixa para o dono: o login da IA (usuário `paginas-ia`, Codex, conta ChatGPT) e a
# chave do executor (usuário `paginas`) no GitHub (escrita só no cm-pages). Desde 14/12 a IA não tem chave nenhuma. NÃO liga o relógio do servidor nem desliga o Mac: depois diga à
# sessão "rodei"; ela prova um pedido de teste no servidor e só então troca (desliga o Mac, liga o servidor).
# Pode rodar de novo sem estrago: cada passo pula o que já está feito.
set -euo pipefail
REPO_GH=r1tec/cm-pages
# `ssh -n`: sem a entrada do Terminal (o `codex exec` lê a entrada até o fim e travava esperando).
como_ia() {
  ssh -n ray "systemd-run --uid=paginas-ia --gid=paginas-ia --wait --pipe --quiet -p WorkingDirectory=/tmp -E HOME=/home/paginas-ia bash -lc $(printf '%q' "$1")"
}
como_paginas() {
  ssh -n ray "systemd-run --uid=paginas --gid=paginas --wait --pipe --quiet -p WorkingDirectory=/home/paginas -E HOME=/home/paginas bash -lc $(printf '%q' "$1")"
}

echo "1/3  Login da IA do servidor (Codex, sua conta ChatGPT)."
if como_ia 'codex login status' >/dev/null 2>&1; then
  echo "     já está logada."
else
  echo "     Abra o link que aparecer, entre na sua conta ChatGPT e digite o código."
  ssh -t ray "systemd-run --uid=paginas-ia --gid=paginas-ia --pty --quiet -E HOME=/home/paginas-ia codex login --device-auth"
fi
resp="$(como_ia 'f=$(mktemp); timeout 300 codex exec --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox -o "$f" "Responda só a palavra: ok" </dev/null >/dev/null 2>&1; cat "$f"; rm -f "$f"')"
case "$resp" in
  *ok*) echo "     a IA respondeu." ;;
  *) echo "     a IA não respondeu. Rode de novo; se repetir, avise a sessão."; exit 1 ;;
esac

echo "2/3  Chave do servidor no GitHub (escrita só no $REPO_GH)."
pub="$(como_paginas '
  set -e; mkdir -p ~/.ssh; chmod 700 ~/.ssh
  [ -f ~/.ssh/id_ed25519 ] || ssh-keygen -q -t ed25519 -N "" -C "paginas@ray-hermes (cm-pages)" -f ~/.ssh/id_ed25519
  curl -fsS https://api.github.com/meta | python3 -c "import json,sys; [print(\"github.com\", k) for k in json.load(sys.stdin)[\"ssh_keys\"]]" > ~/.ssh/known_hosts
  chmod 600 ~/.ssh/known_hosts; cat ~/.ssh/id_ed25519.pub')"
chave="$(echo "$pub" | awk '{print $1" "$2}')"
if gh api "repos/$REPO_GH/keys" --jq '.[].key' | grep -qxF "$chave"; then
  echo "     já cadastrada."
else
  gh api "repos/$REPO_GH/keys" -f title="servidor paginas (ray-hermes)" -f key="$chave" -F read_only=false --silent
  echo "     cadastrada."
fi

echo "3/3  O servidor entra no GitHub com a chave nova?"
como_paginas 'git -C ~/cm-pages ls-remote --exit-code "$(git -C ~/cm-pages remote get-url --push origin)" HEAD >/dev/null'
echo "     entra."
echo "Pronto. Diga à sessão: rodei."
