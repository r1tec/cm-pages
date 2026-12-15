#!/usr/bin/env bash
# Instala no servidor a separação entre a IA e as chaves (roda como root, com os arquivos vindos do Mac, nunca da cópia
# do repositório no servidor, que o usuário paginas pode mudar):
#   tar -C scripts/servidor -cf - instalar.sh ia.sh provar-fronteira.sh sem-login.mjs sistema | ssh ray 'd=$(mktemp -d) && tar -C "$d" -xf - && bash "$d/instalar.sh"'
# Cria o usuário paginas-ia (a IA, sem chave nenhuma), as pastas de troca, a unidade da IA, a regra que deixa o executor
# só ACORDAR a IA, e passa o login do ChatGPT do paginas para o paginas-ia (move, nunca copia: duas cópias se invalidam).
# Pode rodar de novo: cada passo pula o que já está feito. Não liga o relógio.
set -euo pipefail
ORIGEM="$(cd "$(dirname "$0")" && pwd)"
[ "$(id -u)" = 0 ] || { echo "rode como root" >&2; exit 1; }

id paginas-ia >/dev/null 2>&1 || useradd --create-home --user-group --shell /bin/bash paginas-ia
passwd -l paginas-ia >/dev/null
chmod 750 /home/paginas-ia

install -d -o root -g root -m 755 /var/lib/cm-pages /usr/local/lib/cm-pages
install -d -o paginas -g paginas-ia -m 2750 /var/lib/cm-pages/entrada
install -d -o paginas-ia -g paginas -m 2750 /var/lib/cm-pages/trabalho
install -o root -g root -m 755 "$ORIGEM/ia.sh" "$ORIGEM/provar-fronteira.sh" /usr/local/lib/cm-pages/
# Conferência do login da IA (roda como root na unidade) e a pasta do veredito: o executor lê, a IA não alcança.
install -o root -g root -m 644 "$ORIGEM/sem-login.mjs" /usr/local/lib/cm-pages/
install -d -o root -g paginas -m 750 /var/lib/cm-pages/conferencia
# A IA não entra por ssh no próprio servidor (pelo IP público, que a unidade não bloqueia, com uma chave que ela mesma
# grava na casa): um processo assim ficaria fora da unidade, das travas dela e da conferência do login.
printf '# cm-pages (instalar.sh): a IA das páginas nunca entra por ssh\nDenyUsers paginas-ia\n' >/etc/ssh/sshd_config.d/40-cm-pages-ia.conf
chmod 644 /etc/ssh/sshd_config.d/40-cm-pages-ia.conf
sshd -t || { rm -f /etc/ssh/sshd_config.d/40-cm-pages-ia.conf; echo "sshd recusou a configuração: nada mudou no ssh" >&2; exit 1; }
systemctl is-active --quiet ssh && systemctl reload ssh
install -o root -g root -m 644 "$ORIGEM/sistema/cm-pages-executor.service" "$ORIGEM/sistema/cm-pages-executor.timer" \
  "$ORIGEM/sistema/cm-pages-ia.service" "$ORIGEM/sistema/cm-pages-ouvinte.service" /etc/systemd/system/
install -d -m 755 /etc/polkit-1/rules.d
install -o root -g root -m 644 "$ORIGEM/sistema/50-cm-pages-ia.rules" /etc/polkit-1/rules.d/
for f in /etc/cron.deny /etc/at.deny; do grep -qx paginas-ia "$f" 2>/dev/null || echo paginas-ia >>"$f"; done

if [ -d /home/paginas/.codex ] && [ ! -e /home/paginas-ia/.codex ]; then
  mv /home/paginas/.codex /home/paginas-ia/.codex
  chown -R paginas-ia:paginas-ia /home/paginas-ia/.codex
  echo "login da IA passado para paginas-ia"
fi
# Chaves do site saem do repositório (onde o executor e o Chrome dele leriam) para um arquivo só do root, que a unidade
# carrega no ambiente. O .env antigo vai para /root (cópia, não apaga).
install -d -o root -g root -m 700 /etc/cm-pages
ENV_REPO=/home/paginas/cm-pages/.env
if [ ! -e /etc/cm-pages/executor.env ]; then
  [ -f "$ENV_REPO" ] && [ ! -L "$ENV_REPO" ] || { echo "sem $ENV_REPO comum para levar as chaves" >&2; exit 1; }
  install -o root -g root -m 600 "$ENV_REPO" /etc/cm-pages/executor.env
fi
if [ -f "$ENV_REPO" ] && [ ! -L "$ENV_REPO" ]; then
  mv "$ENV_REPO" "/root/cm-pages-env-antes-$(date +%Y%m%d%H%M%S)"
  chmod 600 /root/cm-pages-env-antes-*
  echo "chaves do site agora em /etc/cm-pages/executor.env (cópia do .env antigo em /root)"
fi
systemctl daemon-reload
# Ouvinte do aviso de pedido (acorda o executor na hora): liga e fica ligado. O relógio já ligado relê o intervalo novo.
systemctl enable --now cm-pages-ouvinte.service
systemctl restart cm-pages-ouvinte.service
systemctl is-enabled --quiet cm-pages-executor.timer && systemctl restart cm-pages-executor.timer
echo "instalado (relógio: $(systemctl is-enabled cm-pages-executor.timer 2>/dev/null || true); ouvinte: $(systemctl is-active cm-pages-ouvinte.service 2>/dev/null || true))"
