# Veredito — Etapa A (rascunho do juiz): afirmações G1–G26 do GPT

Base conferida pelo juiz: cm-pages em `df1a9a5` (HEAD local, `/Users/raphaelmartins/orca/projects/cm-pages`); Raiz1 em
`origin/main` `1efaa5ee9`. SELECT do ALVO refeito para o pedido 49413196. O servidor não foi acessado: horários internos
da IA valem pelo `medicao-drb.md` (ninguém dos três conferiu o log original).

## Em linguagem simples

- O relato do GPT sobre como funciona hoje está certo: as 11 afirmações batem com o código.
- Uma premissa do desenho dele caiu: o pedido medido não era "troca de frase". A frase na fonte estava em minúsculas e
  aparecia em maiúsculas por uma regra de estilo; a IA teve de mexer no estilo também. A ferramenta de troca literal
  proposta não resolveria esse caso.
- As travas reais (quem pede, de qual empresa, quem guarda a senha do site, o que pode entrar na página) ficam.
- Três coisas são só espera, sem barrar risco: o relógio de 2 minutos, a IA ler todas as regras e tirar fotos para uma
  troca de texto na cópia de aprovação, e o botão "Publicar esta versão" passar pelo chat.
- Ficou em aberto, porque só medição resolve: tirar a segunda IA (ferramenta estreita, GPT) ou mantê-la enxuta e
  acordada na hora (Claude). Nenhum dos dois tempos (10–20 s e ~35 s) tem prova.

## Contagem

| Veredito | Qtde | Itens |
|---|---|---|
| PROVADO PELOS DOIS | 23 | G1–G12, G14–G18, G20–G22, G24–G26 |
| PROVADO POR UM | 1 | G23 |
| CONTRADITO | 1 | G13 |
| EM ABERTO | 1 | G19 |

O rótulo julga a afirmação do GPT. O que o conferente acrescentou ("INCOMPLETO") vem em "Complemento", com veredito
próprio do juiz.

## Hoje

**G1 — PROVADO PELOS DOIS.** SELECT refeito: `pedir_pagina` 18:05:43 → `em_execucao` 18:06:07 → `publicado` 18:07:58
(arredondado; a medição diz 18:07:57). 141 s, 23 s de espera e ~100 s de IA batem (`medicao-drb.md:10–20`).
Limite: os horários de dentro da IA (preparo 27 s, fotos 41 s) vêm só da medição.

**G2 — PROVADO PELOS DOIS.** Raiz1 `chat.ts:271–279` salva, `:294–315` manda ao perfil; `run.ts:956` (`traffic.edit`),
cobrada em `run.ts:1390–1393`; grava em `run.ts:979`. Nenhuma edição acontece ali.

**G3 — PROVADO PELOS DOIS.** `site-pages-executor/index.ts:48–52` (empresa pela chave) e filtros em `:64,70,78`;
`raiz1-identidade/__init__.py:38–47`.
Complemento (provado): o plugin só vale no Slack; no chat do app a identidade vem do perfil por pessoa e empresa
(`team-agent/index.ts:40,117` → `chat.ts:211`).

**G4 — PROVADO PELOS DOIS.** `executor.sh:14–15` (flock); relógio em `cm-pages-executor.timer` (`OnCalendar=*:0/2`).
Complemento (provado): são três travas — flock, `pedidos-rai.mjs:513–514` (sai se há pedido em execução há menos de
30 min) e `index.ts:118` (só reserva pedido sem etapa). O executor trata um pedido e sai (`executor.sh:67–114`, sem
laço): com N na fila, o último espera até N × 2 min.

**G5 — PROVADO PELOS DOIS.** `executor.sh:27–95`; `controlador.mjs:213–223`; `cm-pages-ia.service:11–49`;
`servidor-bruto.txt` (usuários e pastas separados).
Complemento (provado): a IA recebe só a chave do PageSpeed (`controlador.mjs:221–222`, `ia.sh:28`) e o repositório
inteiro em pacote (`controlador.mjs:218`).

**G6 — PROVADO PELOS DOIS.** `medicao-drb.md:15–18`; `prompt-ia.md:10–11` manda ler `AGENTS.md` inteiro.
Complemento (provado): a foto vem de `AGENTS.md:50–53` ("Pronto só com o resultado real visto"); o prompt só exige foto
no `trocar` com otimização (`prompt-ia.md:20–22`). O preparo da IA é jogado fora: o executor copia da pasta dela só
`pedido.json` e `resultado.json` do `.build` (`executor.sh:107–108`) e prepara de novo ao enviar (`publicar.sh:190–192`).
Em aberto: "uma linha no prompt corta ~68 s" depende do comportamento do modelo; sem medição.

**G7 — PROVADO PELOS DOIS, com dois limites.** `executor.sh:97–109`; `controlador.mjs:90–109`;
`pedidos-rai.mjs:190–245,422–429`.
1) Complemento (provado): `.js`, `.html` e `<script>` na pasta da página passam (`controlador.mjs:78–79`). A trava
barra código no servidor com a chave, não conteúdo ativo para quem visita.
2) Achado do juiz: a conferência de escopo por página é pulada quando quem pediu é o dono (`pedidos-rai.mjs:199`), e o
controlador aceita qualquer pasta de página (`controlador.mjs:100`). O pedido medido era nível dono (SELECT:
`{"nivel":"dono"}`).

**G8 — PROVADO PELOS DOIS.** `pedidos-rai.mjs:422–446`; `publicar.sh:190–207`; `controlador.mjs:269–283`.
Complemento (provado): o envio também espelha no segundo domínio e limpa o cache (`publicar.sh:213,219`); a conferência
no ar repete até 3 vezes com 15 s entre elas quando o trecho não aparece (`controlador.mjs:187–188`). Os 6 s são o
melhor caso.

**G9 — PROVADO PELOS DOIS.** `useAndamentoDaPagina.ts:22`; `andamentoDaPagina.ts:29` (5000 ms); `controlador.mjs:282`.

**G10 — PROVADO PELOS DOIS.** `servidor-ferramentas-rai.txt` (terminal, execução e arquivos desligados);
`SKILL.md:18` ("você não edita a página").
Complemento do conferente — CONTRADITO em parte: "o Raí já tem SSH root nas conversas do dono" só vale no Slack com o
dono como autor, ou no terminal do servidor. Em qualquer outra plataforma a ferramenta recusa
(`raiz1-servidor/__init__.py:119–129`, cobrado em `:315–317`). O pedido medido veio do chat do app.
Em aberto: se o perfil do chat do app carrega esse plugin e que plataforma ele declara (configuração do servidor, fora
do repositório).

**G11 — PROVADO PELOS DOIS.** `executor.sh:85–89`; `controlador.mjs:311–358`; `medicao-drb.md:29` (7 s, sem IA).

## Desenho recomendado

Cada item: veredito das evidências citadas + julgamento do desenho (abre brecha? mantém burocracia sem risco?).

**G12 — PROVADO PELOS DOIS (o reuso citado existe); desempenho SEM PROVA.** `run.ts:956–979`;
`pedidos-rai.mjs:190–245,422–446`; `controlador.mjs:90–109`.
Desenho: manter o publicador separado não abre brecha de senha. Dois pontos pesam contra:
1) Cobertura não provada: o único caso medido não caberia na troca literal (G13) e cairia no caminho lento. Ficam dois
caminhos de edição para manter.
2) Abre um canal novo se a ferramenta devolver trecho da página ao Raí (previsto em G13 e G17): hoje quem lê a página é
a segunda IA, que não tem ferramenta nenhuma de efeito (`cm-pages-ia.service:11–49`, `ia.sh:25–36`). O Raí tem as ações
de quem fala. A gravidade é menor que a dita pelo conferente (ver G10).

**G13 — CONTRADITO (a premissa "troca literal do exemplo").** O que o código mostra:
- A fonte tinha `<h2 …>veja o que você terá nas mãos:</h2>`, em minúsculas (diff de `df1a9a5`, `drb_aprovacao/index.html`
  linha 54).
- A tela mostrava maiúsculas por `text-transform:uppercase` em `drb_aprovacao/assets/styles.css`
  (`.elementor-element-766689b .elementor-heading-title`); o `h2` está dentro desse elemento.
- A IA trocou o texto e acrescentou `style="text-transform: none"` no `h2`.
- Com comparação exata, o contrato proposto acha zero ocorrências de "VEJA O QUE VOCÊ TERÁ NAS MÃOS:". Sem diferenciar
  maiúsculas, troca o texto mas o "EM" não aparece como pedido; a conferência no ar aprova mesmo assim, porque compara
  tudo em minúsculas (`controlador.mjs:183,195`).
O resto do item (revisão esperada, ocorrência única, escape) é proposta sem implementação: não há o que contradizer.
Desenho: o escape de texto fecha injeção de HTML. A devolução do trecho ao Raí na ambiguidade é o canal do G12.

**G14 — PROVADO PELOS DOIS.** `executor.sh:14–15,57–69`; `run.ts:978–986`.
Complemento (provado):
1) Despertar com outro pedido rodando sai sem fazer nada (`executor.sh:15`; `pedidos-rai.mjs:514` → `executor.sh:60`), e
o executor não repete até esvaziar. O pedido não se perde: volta ao relógio. É atraso, não brecha.
2) O `git fetch` roda antes de olhar a fila (`executor.sh:37` antes de `:57`).
Em aberto: o mecanismo do despertar não foi definido. As duas versões: GPT, "acionamento autenticado que só acorda";
Claude, regra do polkit só de `start` (modelo em `50-cm-pages-ia.rules:3–7`) ou executor perguntando a fila. Porta de
entrada vinda da internet seria peça nova de risco; as duas saídas locais não abrem nada, porque o executor relê tudo
do banco.
Desenho: o relógio de 2 min é espera sem risco barrado. Tirar não abre brecha, desde que as três travas do G4 fiquem.

**G15 — PROVADO PELOS DOIS.** `TeamAgentPreviaCelular.tsx:221,310`; `pedidos-rai.mjs:207`.
Complemento (provado):
1) O botão "Publicar esta versão" manda a frase "Aprovo a …" ao chat (`TeamAgentChat.tsx:293`): passa por um turno do
Raí. É burocracia que o GPT não apontou.
2) A troca hoje acorda a segunda IA (`executor.sh:86–95` só pula no desfazer; 105 s em `medicao-drb.md:29`). "Promoção
determinística" é peça nova.
Em aberto (decisão do dono, o código não resolve): o GPT quer o destino sempre forçado para a cópia de aprovação; o
código mantém de propósito a exceção "direto no ar / sem prévia" (`run.ts:943–945`); a régua do ALVO diz "toda mudança
… vai primeiro para a cópia de aprovação".
Desenho: forçar o destino no código fecha um furo real (G24). Prender a aprovação à revisão vista é caso raro e
contornável (fila de um por vez, desfazer em 7 s): pela regra do dono, linha de risco, não requisito.

**G16 — PROVADO PELOS DOIS.** `publicar.sh:28–34,190–192`; `medicao-drb.md:16–17` (27 + 41 = 68 s).
Desenho: fotos não barram identidade, escopo nem senha. Tirá-las no `alterar` da cópia de aprovação não abre brecha: a
pessoa vê a prévia antes de publicar. Ressalva do juiz: no "direto no ar" não há prévia humana, e `desfazer` só serve
para troca (`run.ts:948–949`).

**G17 — PROVADO PELOS DOIS (o controlador já trata saída não confiável: `controlador.mjs:90–109,226–283`).**
Desenho: ABRE BRECHA. Levar a página ao contexto do Raí cria o caminho "quem escreve na página → instrui o agente que
age com a permissão de quem está pedindo". Hoje esse leitor não tem ferramenta de efeito.
Complemento (provado): o corpo da página é uma linha só — a linha 54 tem 24.862 bytes. Patch por linha escrito por
modelo é frágil.
Correção ao conferente: a gravidade "SSH root" só vale no Slack (G10).

**G18 — PROVADO PELOS DOIS (a tese: a fronteira é de privilégio, não de quantidade de modelos).**
`servidor-ferramentas-rai.txt`; `cm-pages-ia.service:21–49`; `controlador.mjs:95–109`.
Complemento (provado como opção existente, tempo SEM PROVA): a comparação omitiu "manter a segunda IA isolada, enxuta e
acordada na hora". Indício do juiz: outro `alterar` em cópia de aprovação no mesmo dia levou 53 s com a IA
(`medicao-drb.md:30`), contra 110 s neste — o tempo da IA varia com o que ela decide fazer.
Em aberto: ferramenta estreita (GPT) contra IA enxuta (Claude, ~35 s). Só medição resolve.

**G19 — EM ABERTO.** Duas versões, ambas SEM PROVA:
- GPT: 10–20 s até a prévia, mais até 5 s de detecção, para troca literal.
- Claude: só vale para troca literal pura; o exemplo que motivou o pedido não cairia nela (G13, provado) e a conferência
  no ar pode somar até ~30 s (G8, provado). Alternativa dele: ~35 s com a IA enxuta.
O que resolve: cronometrar os dois caminhos com o mesmo pedido, da mensagem ao HTML servido.

**G20 — PROVADO PELOS DOIS.** `index.ts:8,48–52` (várias chaves, empresa pela chave); `executor.sh:9–15`.
Complemento (provado): o cm-pages é de uma empresa só — `config/rai-pedidos.json` (empresa, domínio e checkout fixos) e
`publicar.sh:213` (espelho de um segundo domínio específico). Correção ao conferente: `publicar.sh:222` é só um `echo`.
A favor do desenho: o app já tira o domínio da prévia de `app_company.sales_page_domain`
(`TeamAgentPreviaCelular.tsx:40–54`).
Desenho: não abre brecha; é exigência da régua multi-tenant.

## O que não consegui determinar (GPT)

**G21 — PROVADO PELOS DOIS.** `medicao-drb.md:3–6`. A parte do banco foi fechada pelo SELECT (conferente e juiz); os
registros do servidor seguem sem conferência independente.

**G22 — PROVADO PELOS DOIS.** `medicao-drb.md:28–30`: seis pedidos, de 7 a 105 s, um por tipo.

**G23 — PROVADO POR UM (o conferente chegou onde o GPT não chegou; o juiz bateu).**
- `TeamAgentPreviaCelular.tsx:338`: `sandbox="allow-scripts allow-same-origin allow-forms"`, sem navegação do topo.
- A prévia só abre link do domínio de venda cadastrado da empresa e com `_aprovacao` (`TeamAgentPreviaCelular.tsx:44–54`):
  é outra origem, não alcança o app.
- Identidade no chat do app: perfil por pessoa e empresa (`team-agent/index.ts:40,117`).
Em aberto: cookies do domínio do site e CSP.

## Defeitos de passagem (GPT)

**G24 — PROVADO PELOS DOIS, e mais amplo.** `run.ts:960–979` aceita a slug oficial. `pedidos-rai.mjs:207` aceita
mudança em `<raiz>/` mesmo com o pedido na `<raiz>_aprovacao`, e `:95` publica as duas pastas que mudaram. O comentário
de `:88–89` ("nunca a principal") não é cobrado pelo código. Estático, sem publicação de teste.

**G25 — PROVADO PELOS DOIS.** `executor.sh:37`: se o `git fetch` falha, `parado` fica vazio e a rodada segue do HEAD
local. Estático.

**G26 — PROVADO PELOS DOIS.** `controlador.mjs:281–283`: conclui `publicado` com aviso quando o trecho não aparece.

## Julgamento do desenho (resumo do juiz para a Etapa B)

| Peça de hoje | Risco que barra | Julgamento |
|---|---|---|
| Registro do pedido com permissão (`run.ts:956,979,1393`) | Agir sem permissão ou em nome de outro | Fica |
| Porta do banco por chave de empresa (`index.ts:48–52`) | Publicar em outra empresa | Fica |
| Usuário com as chaves separado de quem interpreta (`cm-pages-ia.service`) | Senha do site ao alcance de texto malicioso | Fica |
| Controlador que filtra o que entra (`controlador.mjs:90–109`) | Código rodando com a chave | Fica |
| Relógio de 2 min (`cm-pages-executor.timer`) | Nenhum (a exclusão está nas três travas) | Burocracia |
| IA ler regras inteiras, preparar e fotografar no `alterar` (`prompt-ia.md:10`, `AGENTS.md:50`) | Quebra visual, que a prévia humana já cobre | Burocracia na cópia de aprovação |
| Botão "Publicar" via frase no chat (`TeamAgentChat.tsx:293`) | Nenhum | Burocracia |
| Segunda IA em si | Leitor da página sem ferramenta de efeito | Em aberto: tirar (GPT) ou enxugar (Claude) |

- "O próprio Raí edita com shell e chaves": abre brecha (G10, G18, provado).
- "Raí lê a página e manda patch" (G17): abre brecha, menor que a dita pelo conferente.
- "Troca literal sem IA" (G13): não abre brecha, mas não resolve o caso que motivou o pedido.

## Defeitos vistos pelo juiz (fora dos G)

- Pedido de nível dono: a IA pode alterar a pasta de outra página, e o controlador importa e commita
  (`pedidos-rai.mjs:199`; `controlador.mjs:100,252,279`), embora só publique a página do pedido
  (`pedidos-rai.mjs:95`). Estático, não reproduzido.
- A conferência no ar ignora maiúsculas (`controlador.mjs:183`): não detecta pedido cujo efeito é só a caixa do texto.

## Pendente para a Etapa B

- Fundir com as C<n>: IA enxuta (~35 s), mecanismo do despertar, exceção "direto no ar".
- Perguntas ao dono que o código não resolve: manter a exceção "direto no ar"? Aceitar dois caminhos de edição?
