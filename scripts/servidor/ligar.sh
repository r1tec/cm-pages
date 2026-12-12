#!/usr/bin/env bash
# Liga o executor de páginas no servidor. Rode UMA vez, no Terminal do Mac: bash scripts/servidor/ligar.sh
# Faz o que só o dono pode: o login da IA do usuário `paginas` e a chave dele no GitHub (com escrita só no cm-pages).
# Depois liga o relógio do servidor e desliga a automação do Mac (que fica de reserva, desligada).
# Pode rodar de novo sem estrago: cada passo pula o que já está feito.
set -euo pipefail
REPO_GH=r1tec/cm-pages
AUTOMACAO_MAC=42bbdca7-570b-47bb-95b0-a800811b373f
como_paginas() { ssh ray "sudo -u paginas -H bash -lc $(printf '%q' "$1")"; }

echo "1/5  Login da IA do servidor (Codex, conta ChatGPT do dono)."
if como_paginas 'codex login status' >/dev/null 2>&1; then
  echo "     já está logada."
else
  echo "     Abra o link que aparecer, entre na sua conta ChatGPT e digite o código."
  ssh -t ray "sudo -u paginas -H codex login --device-auth"
fi
como_paginas 'cd ~/cm-pages && timeout 180 codex exec --dangerously-bypass-approvals-and-sandbox "Responda só: ok"' | tail -1

echo "2/5  Chave do servidor no GitHub (escrita só no $REPO_GH)."
pub="$(como_paginas '
  set -e; mkdir -p ~/.ssh; chmod 700 ~/.ssh
  [ -f ~/.ssh/id_ed25519 ] || ssh-keygen -q -t ed25519 -N "" -C "paginas@ray-hermes (cm-pages)" -f ~/.ssh/id_ed25519
  curl -fsS https://api.github.com/meta | python3 -c "import json,sys; [print(\"github.com\", k) for k in json.load(sys.stdin)[\"ssh_keys\"]]" > ~/.ssh/known_hosts
  chmod 600 ~/.ssh/known_hosts; cat ~/.ssh/id_ed25519.pub')"
if gh api "repos/$REPO_GH/keys" --jq '.[].key' | grep -qF "$(echo "$pub" | awk '{print $1" "$2}')"; then
  echo "     já cadastrada."
else
  echo "$pub" | gh repo deploy-key add - --repo "$REPO_GH" --allow-write --title "servidor paginas (ray-hermes)"
fi
como_paginas 'cd ~/cm-pages && git push --dry-run origin HEAD:main 2>&1 | tail -1'

echo "3/5  Relógio do servidor (a cada 2 min)."
ssh ray 'systemctl enable --now cm-pages-executor.timer && systemctl is-active cm-pages-executor.timer'

echo "4/5  Automação do Mac desligada (fica de reserva)."
orca automations edit "$AUTOMACAO_MAC" --disabled >/dev/null && echo "     desligada."

echo "5/5  Conferência."
ssh ray 'systemctl list-timers cm-pages-executor.timer --no-pager | sed -n 2p'
echo "Pronto: os pedidos de página do Raí agora rodam no servidor, com o Mac desligado."
