# Conferência cruzada (Claude) de INVESTIGACAO-gpt.md

Base lida: cm-pages em `df1a9a5` (HEAD local); Raiz1 em `origin/main` `1efaa5ee9`. SELECT do ALVO refeito (pedido 49413196).
Contagem: CONFIRMO 15 · INCOMPLETO 10 · CONTRADIGO 1 · NÃO ACHEI 0.

## Hoje

**G1 — CONFIRMO.** `medicao-drb.md:10–20` + SELECT refeito: `team_agent.run.pedir_pagina` 18:05:43 → `em_execucao` 18:06:07 → `publicado` 18:07:57.
141 s, 23 s de espera e ~100 s de IA batem. A separação de chaves custa ~4 s (entrega 18:06:07 → IA 18:06:10; IA sai 18:07:50 → importação 18:07:51).

**G2 — CONFIRMO.** Raiz1 `chat.ts:271–315` (salva e manda ao perfil); `run.ts:956` (`capability: traffic.edit`), cobrada no despachante `run.ts:1390–1393`; grava em `run.ts:979`.

**G3 — CONFIRMO.** `site-pages-executor/index.ts:48–52` (empresa pela chave) e filtros `.eq("app_company_id", company)` em 64/70/78; plugin `raiz1-identidade/__init__.py:38–47`.
No chat do app a identidade vem do perfil por pessoa (`chat.ts:211` `deps.endpoint(userId, companyId)`), não do plugin. São barreiras reais.

**G4 — INCOMPLETO.** `executor.sh:14–15` (flock) é uma das três travas. As outras: `pedidos-rai.mjs:513–514` (`pendentes` sai sem fazer nada se há pedido em execução há menos de 30 min) e `index.ts:118` (só reserva pedido sem etapa).
Faltou o que pesa no desenho: um pedido por rodada (`executor.sh:3`) e saída silenciosa quando ocupado. Com fila de N, o último espera até N×2 min.

**G5 — CONFIRMO.** `executor.sh:27–95`; `controlador.mjs:213–223`; `cm-pages-ia.service:9–49`.
Nuance: a IA recebe a chave do PageSpeed (`controlador.mjs:221–222`, `ia.sh:28`). Não é chave de publicação. O pacote do Git leva o repositório inteiro (`controlador.mjs:218`).

**G6 — CONFIRMO, com a causa que faltou.** `medicao-drb.md:15–18`; as fotos vêm de `AGENTS.md:50–53` ("Pronto só com o resultado real visto"), que `prompt-ia.md:10` manda ler inteiro.
`prompt-ia.md` só exige foto no `trocar` com otimização (linhas 20–22). Uma linha a mais no prompt ("alterar de texto: sem preparar nem foto, o controlador confere") cortaria ~68 s sem mudar nenhuma fronteira.

**G7 — INCOMPLETO.** `executor.sh:97–109`, `controlador.mjs:90–109`, `pedidos-rai.mjs:190–245,422–429` conferem.
Porém `.js`, `.html` e `<script>` dentro da pasta da página passam (`controlador.mjs:78–79`, `PAGINA_EXT` inclui `js`). A trava barra código no servidor com a chave, mas não conteúdo ativo para quem visita o site. Isso pesa no G17.

**G8 — INCOMPLETO.** `pedidos-rai.mjs:422–446`, `publicar.sh:190–207` e `controlador.mjs:269–283` conferem. Faltaram três pontos.
1) O envio também espelha no segundo domínio e limpa o cache do Cloudflare (`publicar.sh:213,219`).
2) A conferência no ar tenta 3 vezes, com espera de 15 s entre elas, quando o trecho não aparece (`controlador.mjs:187–188`). Os 6 s são o melhor caso, não um piso: no pior caso vão a ~36 s.

**G9 — CONFIRMO.** `useAndamentoDaPagina.ts:22` (`refetchInterval` de 5 s só com pedido em curso); `controlador.mjs:282`.

**G10 — CONFIRMO.** `servidor-ferramentas-rai.txt:3–10`; `SKILL.md:18` ("você não edita a página").
Nuance: já existe um caminho para ferramenta estreita no servidor, o plugin `raiz1-servidor/__init__.py:141–151,392` (`register_tool` + `subprocess`). Ele dá ao dono comando livre por SSH root no servidor da Evolution (`:373`). Isso mostra que o Raí já tem poder alto nas conversas do dono; ver G17.

**G11 — CONFIRMO.** `executor.sh:85–89`; `controlador.mjs:308–358`; `medicao-drb.md:29` (desfazer em 7 s, sem IA).

## Desenho recomendado

**G12 — INCOMPLETO (o risco declarado subestima dois pontos).** Reaproveitar a ação autenticada (`run.ts:956–979`) e o controlador está certo, mas há duas falhas.
1) O próprio caso medido não seria uma troca literal (ver G13), então cairia no caminho lento.
2) Para o Raí "formular a edição" de algo além do texto ditado, ele precisa ler a página. Isso põe conteúdo não confiável no contexto do agente que, nas conversas do dono, tem SSH root e anúncios (G10). A 2ª IA de hoje não tem nenhuma ferramenta que cause dano, e esse isolamento é real.

**G13 — CONTRADIGO (premissa "troca literal do exemplo").** `git show df1a9a5`: a fonte tinha `<h2 …>veja o que você terá nas mãos:</h2>`, em minúsculas. A tela mostrava maiúsculas por causa de `text-transform:uppercase` em `drb_aprovacao/assets/styles.css` (`.elementor-element-766689b .elementor-heading-title`).
A IA trocou o texto e também acrescentou `style="text-transform: none"` para o "EM" aparecer.
- Com comparação exata ("VEJA…" contra "veja…"), o contrato proposto acha zero ocorrências.
- Sem diferenciar maiúsculas, aplica a troca, mas a tela mostra "VEJA O QUE VOCÊ TERÁ EM MÃOS". A conferência no ar ainda aprova, porque `normal()` passa tudo para minúsculas (`controlador.mjs:183`): erro silencioso.

**G14 — INCOMPLETO.** Acordar logo após o registro está certo, mas o desenho tem quatro buracos.
1) Despertar perdido: com outro pedido rodando, `flock -n` (`executor.sh:15`) e `pendentes` (`pedidos-rai.mjs:514`) saem com 0 e o pedido novo volta a esperar o relógio. O executor tem de repetir até a fila esvaziar, como o roteiro do Mac já faz (`PEDIDOS-RAI.md:108`).
2) O `git fetch` roda antes do `pendentes` (`executor.sh:37` antes de `:57`); com relógio curto, cada toque com fila vazia vai ao GitHub.
3) O mecanismo não foi definido. Um ponto de entrada vindo da internet para o servidor abriria uma porta nova.
4) Saídas sem porta nova: uma regra do polkit só de `start` para `ray`, como já existe em `50-cm-pages-ia.rules`, ou o executor perguntando a fila a cada poucos segundos (só saída).

**G15 — INCOMPLETO.** `TeamAgentPreviaCelular.tsx:221,310` confere, mas faltam quatro pontos.
1) Hoje o botão "Publicar esta versão" não é determinístico: escreve "Aprovo a …" no chat (`TeamAgentChat.tsx:293`) e passa pelo Raí. Isso custa um turno do modelo e põe interpretação na aprovação; é uma burocracia que o GPT não apontou.
2) O `trocar` hoje passa pela 2ª IA (`executor.sh:86` só pula a IA no desfazer; medido em 105 s em `medicao-drb.md:29`). "Promoção determinística" é peça nova, não reuso.
3) Forçar a cópia de aprovação no código elimina a exceção "direto no ar / sem prévia" que `run.ts` (descrição de `pedir_pagina`) e `PEDIDOS-RAI.md:26` permitem. Isso é decisão do dono.
4) Prender a aprovação à revisão vista é caso raro numa equipe pequena: vira linha de risco para o dono, não requisito.

**G16 — CONFIRMO.** `publicar.sh:28` (reaproveita o build) e `:190` (`--reusar`); `medicao-drb.md:16–17` (27 + 41 = 68 s). O preparo da IA é feito em dobro, porque o executor prepara de novo ao enviar.

**G17 — INCOMPLETO (abre brecha que o autor não pesou).** "Leitura restrita da página" pelo Raí leva HTML/texto escrito por terceiros ou por IA ao agente de privilégio alto. Uma injeção agiria com o poder de quem fala, inclusive o dono (G10/G12).
Além disso, o corpo das páginas Elementor vem numa linha só: o diff de `df1a9a5` é `@@ -54 +54 @@`, uma linha de dezenas de KB. Um "patch" escrito por um modelo sem ferramenta de arquivo é frágil; precisaria de busca e troca, não de diff por linha.

**G18 — INCOMPLETO.** A comparação esquece a opção mais simples: manter a 2ª IA isolada, mas enxuta e acordada na hora.
- Enxuta: sem ler as regras inteiras e sem preparar ou tirar fotos no `alterar` (ver G6).
- Ganho: tira ~23 s de relógio, ~68 s de preparo e fotos e boa parte dos 17 s de leitura.
- Estimativa derivada da medição, SEM PROVA: ~7 + ~2 + ~20 + ~6 ≈ 35 s. Não exige peça nova nem passa conteúdo ao Raí, e resolveu o caso do G13 certo.
- Com o caminho rápido, ficam dois caminhos de edição para manter.

**G19 — INCOMPLETO.** 10–20 s é plausível só para a troca literal pura. O exemplo que motivou o pedido não cairia nesse caminho (G13), e a conferência no ar pode somar até 30 s quando o cache atrasa (G8).

**G20 — CONFIRMO.** `index.ts:8,51–52` (empresa pela chave, várias chaves aceitas).
Complemento: o cm-pages é de uma empresa só (`config/rai-pedidos.json`: `empresa`, `dominio`, `checkout` fixos; `publicar.sh:222` com o domínio escrito à mão). Configurar por empresa ou destino é de fato o mínimo.

## O que não consegui determinar (GPT)

**G21 — CONFIRMO.** Fechei a parte do banco com o SELECT (ver G1). Os registros do servidor seguem sem conferência independente.

**G22 — CONFIRMO.** `medicao-drb.md:28–30` (7 a 105 s, um pedido por tipo).

**G23 — INCOMPLETO (parte dava para determinar).**
- `TeamAgentPreviaCelular.tsx:338`: `sandbox="allow-scripts allow-same-origin allow-forms"` com `src` no domínio do site. É outra origem, distinta do app, então o script da prévia não alcança o app.
- A identidade no chat do app vem do perfil do Hermes por pessoa (`chat.ts:211,294`).
- Continuam sem conferência: os cookies do domínio do site e o CSP.

## Defeitos de passagem (GPT)

**G24 — CONFIRMO, e é mais amplo.** `run.ts:960–979` aceita a página oficial. `pedidos-rai.mjs:207` aceita mexer em `<raiz>/` mesmo quando o pedido é na `<raiz>_aprovacao`, e `:95` publica as duas. Ou seja, até um ajuste na cópia de aprovação pode publicar a oficial.
O destino só é seguro pela orientação ao modelo, mas a exceção "direto no ar" é intencional (ver G15).

**G25 — CONFIRMO.** `executor.sh:37`: se o `git fetch` falha, o bloco é pulado e `parado` fica vazio. A rodada publica a partir do HEAD local, que pode estar atrasado, e o envio espelhado com `--delete` passaria por cima do que foi publicado do Mac.

**G26 — CONFIRMO (detalhe).** `controlador.mjs:281–283`; antes de concluir, tenta 3 vezes (`:187`).

## Achados desta conferência (não estavam no GPT)

- O caso medido envolvia regra de estilo, não só texto (G13). Qualquer caminho rápido sem IA precisa tratar "texto que a tela mostra ≠ texto da fonte" ou devolver para a IA.
- A conferência no ar aprova um trecho comparando tudo em minúsculas (`controlador.mjs:183`), então não detecta perda de maiúsculas pedida.
- O `pedir_pagina` registra para qualquer empresa com `traffic.edit` e responde "publica em alguns minutos" (`run.ts`, mensagem de retorno). Sem chave de executor para aquela empresa, o pedido fica na fila até sair da janela de 7 dias (`logic.ts:11`) sem aviso.
