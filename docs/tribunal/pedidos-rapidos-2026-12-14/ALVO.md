# Tribunal — modo investigação: pedidos de página do Raí

Pasta: /Users/raphaelmartins/raiz1-lovable/tmp/tribunal/paginas-rapidas-20261214-1820/

## A pergunta (uma frase)

Qual é o jeito mais simples e seguro de uma mudança pedida ao Raí (ex.: "troca a frase X por Y" na prévia de uma página
do site) aparecer em segundos: precisamos mesmo das peças que existem hoje entre o pedido e o site, ou dá para tirar
etapas sem abrir brecha?

Falas do dono, 14/12/2026, verbatim:
- "se cada mudança demorar esse tempo tudo que fizemos foi inútil."
- "Mas que jeito burro nao? por que esse engenhoca toda? por que o proprio rai nao altera a página, já que rodam no mesmo ambiente?"
- "Precisamos mesmo de um programa? como eliminar essa burocracia com segurança? nao estou convencido. pra mim isso ainda é remendo. ... a gente ta dando muita volta na minha opiniao pra algo que é simples de fazer e resolver."

## Por que importa

O dono vai decidir a arquitetura do caminho "pedido no chat → página no site" com a sua resposta. Ele quer o mais simples
que seja seguro, sem remendo. Responda em duas partes:
1. **Como funciona hoje e por quê:** cada peça entre a mensagem e o site, quanto tempo ela custa (use a medição) e o que
   ela impede de ruim (qual risco concreto ela barra). Peça que não barra nada real é burocracia — diga.
2. **O desenho mais simples e seguro:** o que você tiraria, juntaria ou trocaria, e o tempo esperado. Para cada mudança:
   o risco que ela abre ou mantém fechado, e por quê. Compare pelo menos com a opção "o próprio Raí edita e publica".
   Se a resposta for "manter como está", prove por que cada peça precisa ficar.

## Fatos medidos (já levantados; confira o que puder)

- Medição real do último pedido, etapa por etapa: /Users/raphaelmartins/raiz1-lovable/tmp/tribunal/paginas-rapidas-20261214-1820/medicao-drb.md
- Servidor (você não tem acesso a ele; trechos coletados sem segredos):
  - unidades systemd, usuários Linux, permissões de pastas: /Users/raphaelmartins/raiz1-lovable/tmp/tribunal/paginas-rapidas-20261214-1820/servidor-bruto.txt
  - ferramentas desligadas do Raí (Hermes) e regra do polkit: /Users/raphaelmartins/raiz1-lovable/tmp/tribunal/paginas-rapidas-20261214-1820/servidor-ferramentas-rai.txt
  - unidades: cm-pages-executor.service (usuário `paginas`, com EnvironmentFile /etc/cm-pages/executor.env), cm-pages-executor.timer (OnCalendar=*:0/2), cm-pages-ia.service (usuário `paginas-ia`, gpt-6.2-sol medium); o Raí roda como usuário `ray` (hermes gateway). Os três no mesmo servidor.

## Portas de entrada (sem dizer a resposta)

Site (repositório cm-pages, atualizado): /Users/raphaelmartins/orca/projects/cm-pages
- docs/PEDIDOS-RAI.md — o roteiro e quem pode o quê
- scripts/pedidos-rai.mjs — pegar, conferir, concluir pedidos
- scripts/servidor/executor.sh, scripts/servidor/controlador.mjs, scripts/servidor/ia.sh, scripts/servidor/prompt-ia.md,
  scripts/servidor/instalar.sh, scripts/servidor/provar-fronteira.sh, scripts/servidor/sistema/
- publicar.sh, preparar.py, AGENTS.md, .claude/CLAUDE.md

App Raiz1: /Users/raphaelmartins/raiz1-lovable — ATENÇÃO: a pasta está numa branch antiga. Leia SEMPRE da main remota:
`git -C /Users/raphaelmartins/raiz1-lovable show origin/main:<caminho>` e `git -C /Users/raphaelmartins/raiz1-lovable grep -n <padrão> origin/main -- <pasta>`.
- supabase/functions/team-agent/run.ts (ação pedir_pagina, latestPageOrder), supabase/functions/team-agent/chat.ts (como o chat do app chega ao Raí)
- supabase/functions/site-pages-executor/ (a porta do banco que o executor usa)
- docs/ray-ferramentas/skills/paginas-do-site/SKILL.md (o que o Raí sabe sobre páginas)
- docs/ray-ferramentas/plugins/ (plugins do Raí no servidor)
- src/components/team-agent/TeamAgentPreviaCelular.tsx, src/components/team-agent/useAndamentoDaPagina.ts, src/components/team-agent/andamentoDaPagina.ts (painel de prévia)

Banco (só SELECT, se precisar):
`DO_NOT_TRACK=1 SUPABASE_TELEMETRY_DISABLED=1 supabase db query --workdir /Users/raphaelmartins/raiz1-lovable --linked --read-only -- "<SELECT>"`
Ex.: pedidos de página: `select created_at, action, entity_id, entity_data from public.user_audit_log where entity_type='pedir_pagina' or action like 'team_agent.pagina.%' order by created_at desc limit 30`.

## Régua (decisões do dono que valem)

- Multi-tenant, sem cravar nada de uma empresa (12/12): o desenho serve qualquer empresa do Raiz1.
- Várias pessoas da equipe usam o mesmo Raí (Slack e chat do app), cada uma com sua permissão (ver "Quem pode o quê" em docs/PEDIDOS-RAI.md).
- Fluxo aprovado pelo dono em 14/12: toda mudança numa página no ar vai primeiro para a cópia de aprovação `<pagina>_aprovacao`; botão "Publicar esta versão" troca a oficial; "volta como estava" desfaz a última troca.
- Sem remendo (03/12, dono): "gambiarra (esconde erro, pula trava, só funciona hoje), o que deixa vulnerável e o que barra expansão previsível, gerando retrabalho, não são simples nem se entregam".
- Caminho mais simples (28/11, dono): "existe um jeito mais rápido, barato e simples de chegar ao mesmo objetivo, sem falhar a função nem abrir brecha de segurança?"
- Linhas vermelhas: chave ou senha nunca vaza; nada que apague o que não volta.

## Regras desta investigação

- Somente leitura. Não edite nenhum arquivo além do seu relatório. Sem commit, push, deploy, ssh ou rede (só o SELECT acima).
- Nunca abra .env, chaves, auth.json nem histórico de terminal.
- Formato: lista de afirmações numeradas, nunca narrativa. Cada uma: a afirmação em 1 frase + peso (central / de apoio /
  detalhe) + evidência obrigatória (`arquivo:linha`, SELECT com resultado, ou linha da medição) — sem evidência, marque
  `SEM PROVA` e mantenha — + o que ela implica para a pergunta. Detalhe em 1 linha.
- Separe em duas seções: `## Hoje` e `## Desenho recomendado` (este com o tempo esperado e o risco de cada mudança).
- Feche com `## O que não consegui determinar` (obrigatório) e `## Defeitos vistos de passagem` (1 linha cada, se houver).
