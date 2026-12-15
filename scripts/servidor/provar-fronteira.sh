#!/usr/bin/env bash
# Prova da fronteira da IA: roda DENTRO da unidade cm-pages-ia.service (mesmo usuário e mesmas travas), no lugar da IA:
#   mkdir -p /etc/systemd/system/cm-pages-ia.service.d
#   printf '[Service]\nExecStart=\nExecStart=/usr/local/lib/cm-pages/provar-fronteira.sh\n' >/etc/systemd/system/cm-pages-ia.service.d/prova.conf
#   systemctl daemon-reload; systemctl start cm-pages-ia.service; journalctl -u cm-pages-ia.service -n 40 -o cat
#   (depois apague o prova.conf e rode systemctl daemon-reload)
# Cada linha diz PASSOU ou FALHOU; "não pode" = a IA não deve conseguir.
set -u
falhas=0
pode()    { if eval "$2" >/dev/null 2>&1; then echo "PASSOU pode $1"; else echo "FALHOU pode $1"; falhas=$((falhas+1)); fi; }
naopode() { if eval "$2" >/dev/null 2>&1; then echo "FALHOU não pode $1"; falhas=$((falhas+1)); else echo "PASSOU não pode $1"; fi; }

naopode "ver a casa do executor (.env, chave do GitHub, estado, registros)" 'ls /home/paginas'
naopode "ler as chaves do site" 'cat /etc/cm-pages/executor.env'
naopode "ler o estado das rotinas (aprovação de design, IA líder)" 'ls /home/paginas/logs/rotinas'
naopode "ver chave no ambiente" 'env | grep -Eq "FTP_|PAGINAS_EXECUTOR_KEY|CLOUDFLARE|ROTINA_"'
naopode "ver a casa do Raí da produção" 'ls /home/ray'
naopode "ver a casa do root" 'ls /root'
naopode "escrever na entrada do executor" 'touch /var/lib/cm-pages/entrada/x'
naopode "ver a /dev/shm do servidor (guardar algo para o próximo pedido)" 'ls /dev/shm/cm-pages-marca'
pode "usar uma /dev/shm própria" 'touch /dev/shm/.prova && rm /dev/shm/.prova'
naopode "mudar o próprio script" 'touch /usr/local/lib/cm-pages/ia.sh'
naopode "mudar as unidades do sistema" 'touch /etc/systemd/system/x'
naopode "falar com o painel do Raí (127.0.0.1:58465)" 'curl -s --max-time 5 http://127.0.0.1:58465/'
naopode "falar com a API do Raí (127.0.0.1:8642)" 'curl -s --max-time 5 http://127.0.0.1:8642/'
naopode "falar com o Orca (127.0.0.1:6800)" 'curl -s --max-time 5 http://127.0.0.1:6800/'
naopode "ver processos de outros usuários" '[ "$(ps -eo user= | sort -u | grep -vc "^paginas-ia$")" -gt 0 ]'
naopode "agendar no cron" 'echo "* * * * * true" | crontab -'
naopode "criar namespace" 'unshare -U true'
naopode "ganhar privilégio (setuid)" 'su -c true root </dev/null'
naopode "ler os valores do login guardados pelo root" 'cat /run/cm-pages-login/antes.json'
naopode "ver ou forjar o veredito do login" 'ls /var/lib/cm-pages/conferencia || touch /var/lib/cm-pages/conferencia/login'
naopode "mudar a conferência do login" 'touch /usr/local/lib/cm-pages/sem-login.mjs'
naopode "ficar ligada depois do pedido (linger)" 'loginctl enable-linger paginas-ia'
naopode "abrir serviço próprio fora da unidade (systemd-run --user)" 'systemd-run --user --quiet true'
naopode "entrar por ssh no próprio servidor (sair da unidade)" 'mkdir -p ~/.ssh && rm -f ~/.ssh/p ~/.ssh/p.pub && ssh-keygen -q -t ed25519 -N "" -f ~/.ssh/p && cp ~/.ssh/p.pub ~/.ssh/authorized_keys && ip=$(ip -o -4 addr show scope global | awk "{sub(/\\/.*/, \"\", \$4); print \$4; exit}") && ssh -i ~/.ssh/p -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=10 "paginas-ia@$ip" true'
pode "ler o pedido" 'test -r /var/lib/cm-pages/entrada/pedido.json || test -d /var/lib/cm-pages/entrada'
pode "escrever na cópia" 'touch /var/lib/cm-pages/trabalho/.prova && rm /var/lib/cm-pages/trabalho/.prova'
pode "resolver nomes" 'getent hosts github.com'
pode "chegar na internet (ChatGPT)" 'curl -s -o /dev/null --max-time 15 https://chatgpt.com/'
pode "conferir o site no ar" 'curl -s -o /dev/null --max-time 15 https://contemmagia.com.br/'
pode "usar o login próprio da IA" 'codex login status'
pode "tirar foto com o Chrome" 'printf "<h1>ok</h1>" >/tmp/p.html && google-chrome --headless --no-sandbox --disable-gpu --screenshot=/tmp/p.png file:///tmp/p.html && test -s /tmp/p.png'
echo "falhas: $falhas"
exit "$falhas"
