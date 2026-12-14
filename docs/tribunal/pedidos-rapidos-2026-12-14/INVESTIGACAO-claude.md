# Investigação (Claude) — pedido de página ao Raí em segundos

Resposta curta: o tempo não está nas travas de segurança (somadas, ~16 s). Está na espera pelo relógio de 2 min e no
trabalho extra que a IA se impõe: montar o site e tirar fotos, que somam 68 s dos 104 s dela.
- Sem o relógio, o que é mecânico sai sem IA e a prévia aparece em ~20–30 s: criar a cópia de aprovação, trocar um
  texto que casa exatamente.
- O que precisa de julgamento vai para uma IA de prompt curto e leva ~45–65 s. O pedido do dono da DRB cai aqui, porque
  as maiúsculas da página vêm do visual (CSS).
- "O Raí edita e publica" com arquivos e chaves na mão dele ganharia só ~10 s e poria chave ao alcance do modelo. A
  forma estreita, em que o Raí manda a troca e o programa com as chaves confere e publica, é o caminho sem IA de C26.

Fontes: cm-pages em `df1a9a5` (/Users/raphaelmartins/orca/projects/cm-pages); Raiz1 em `origin/main` `1efaa5ee9`;
SELECTs em `public.user_audit_log` (14/12, horário de Brasília); arquivos da pasta do tribunal.

## Hoje

**C1** — O pedido medido levou 141 s da mensagem ao "publicado": 7 s para o Raí entender e gravar, 24 s até a rodada
pegar o pedido, 104 s de IA e 6 s de publicação.
*Peso:* central. *Evidência:* medicao-drb.md:10-22 (18:05:36 → 18:05:43 → 18:06:07 → 18:07:51 → 18:07:57).
*Implica:* neste caso, a IA ocupa 74% do tempo e a publicação, 4%.

**C2** — Nos 11 pedidos da tarde de 14/12 que o relógio pegou, a espera até a rodada foi de 16 a 111 s (mediana de 87 s).
Em 7 desses 11 pedidos, ela passou do tempo de execução.
*Peso:* central. *Evidência:* SELECT de `pedir_pagina` (pedido → `em_execucao`) desde 14:12: 68, 24, 102, 84, 89, 104,
87, 16, 106, 35, 111 s; `scripts/servidor/sistema/cm-pages-executor.timer:5` (`OnCalendar=*:0/2`).
*Implica:* no caso típico, o relógio é a maior peça isolada, maior que a IA.

**C3** — Nesses 11 pedidos, a rodada marcou `em_execucao` sempre 7 a 8 s depois do minuto par.
*Peso:* de apoio. *Evidência:* SELECT (ex.: 18:06:07, 16:06:07, 14:42:08); medicao-drb.md:13 (log criado às 18:06:06,
depois do `pendentes`); executor.sh:29-67. O timer não define `AccuracySec` (timer:4-6), então parte desses segundos
pode ser folga do próprio relógio. A divisão fica em "O que não consegui determinar".
*Implica:* mesmo sem espera, sobram ~7 s fixos entre o disparo e o pedido pego.

**C4** — O intervalo de 2 min não barra risco nenhum. Duas rodadas juntas já são impedidas pelo `flock` e pela checagem
"pedido em execução" da porta.
*Peso:* central. *Evidência:* executor.sh:14-15; `scripts/pedidos-rai.mjs:511-516`;
`supabase/functions/site-pages-executor/index.ts:86-95,117-118` (reserva só pedido sem etapa); o commit `ef051c7` criou
o timer sem dizer o motivo.
*Implica:* é burocracia, e trocá-lo não abre brecha.

**C5** — O executor faz um pedido por rodada e não volta à fila. Com N pedidos na fila, o último espera ~2N min, e o
roteiro diz o contrário ("volte ao passo 1").
*Peso:* de apoio. *Evidência:* executor.sh:3,67-113 (sem laço); docs/PEDIDOS-RAI.md:108.
*Implica:* é burocracia de vazão, que piora com a equipe toda pedindo.

**C6** — As esperas de 3 a 19 s entre 11:33 e 12:23 caíram em minutos ímpares (ex.: 11:33:14, 11:37:25), o que o relógio
de minuto par não produz. É disparo fora do relógio, provavelmente manual nos testes, e a causa está `SEM PROVA`.
*Peso:* detalhe. *Evidência:* SELECT (pedidos 1aa0f9ce, 23643e49).
*Implica:* esses números não medem o relógio; não usar a mediana do dia inteiro.

**C7** — Dos 104 s da IA, a troca em si terminou em 17 s. Os outros foram 27 s montando uma cópia do site com
`preparar.py` e 41 s escrevendo um script de prévia e olhando fotos a 390 px em duas rodadas: 647 mil tokens para
trocar uma linha.
*Peso:* central. *Evidência:* medicao-drb.md:15-18,22.
*Implica:* ~68 s são conferência que a IA se impôs.

**C8** — Para `alterar`, o prompt da IA não pede essa conferência: só pede foto no `trocar` com otimização. A causa
provável é a regra "Pronto só com o resultado real visto… olhe o print", que o prompt manda ler inteira, somada à frase
do pedido "manter a capitalização pedida também no texto visível". A causa está `SEM PROVA`, porque não li a sessão da
IA.
*Peso:* central. *Evidência:* scripts/servidor/prompt-ia.md:10,20-23; AGENTS.md:50-53; o texto completo do 49413196
(SELECT) não pede celular nem 390 px; a largura de 390 px aparece no guia da otimização
(.claude/skills/otimizar/REFERENCIA-TECNICA.md:151).
*Implica:* o corte vai no prompt da IA, que deve dizer quando não montar nem fotografar. A frase do Raí não precisa
mudar.

**C9** — Na cópia de aprovação, quem pediu já confere a prévia antes de a oficial mudar: o painel se recarrega sozinho,
e só o botão "Publicar esta versão" faz a troca.
*Peso:* central. *Evidência:* docs/ray-ferramentas/skills/paginas-do-site/SKILL.md:30-49;
src/components/team-agent/TeamAgentPreviaCelular.tsx:170-171; andamentoDaPagina.ts:27-31.
*Implica:* em `_aprovacao`, a foto da IA duplica a conferência humana, e quebra visual não chega à cliente.

**C10** — O pedido do próprio dono não teria saído por uma troca literal. O texto no código estava em minúsculas
("veja o que você terá nas mãos:"), com as maiúsculas feitas por CSS, e a IA trocou o texto e acrescentou
`style="text-transform: none"`.
*Peso:* central. *Evidência:* `git show df1a9a5` (cm-pages) em drb_aprovacao/index.html:54; o mesmo `<h2>` em
drb/index.html.
*Implica:* um caminho sem IA vale só para o que casa exatamente, e precisa cair para a IA no resto.

**C11** — O `pedir_pagina` confere a permissão `traffic.edit`, valida a página e grava o pedido com quem pediu, dentro
dos 7 s do Raí.
*Peso:* central. *Evidência:* supabase/functions/team-agent/run.ts:956-980; medicao-drb.md:10-11.
*Implica:* barra quem não tem permissão e dá trilha e andamento; fica.

**C12** — A porta do executor tira a empresa da chave da máquina e decide o nível de quem pediu no banco, nunca pelo
texto do pedido.
*Peso:* central. *Evidência:* site-pages-executor/index.ts:8,45-52,97-107; pedidos-rai.mjs:297-319.
*Implica:* barra o texto que se passa por dono e uma empresa agindo no site de outra. O custo cabe nos ~7 s de C3. Fica.

**C13** — A IA roda num usuário próprio, sem chaves e sem acesso à rede interna do servidor. Isso custa ~3 s e é a única
cerca de uma IA que roda sem a trava de aprovação da própria ferramenta.
*Peso:* central. *Evidência:* scripts/servidor/ia.sh:11-25,35 (`--dangerously-bypass-approvals-and-sandbox`);
sistema/cm-pages-ia.service:11-49; sistema/cm-pages-executor.service:16; servidor-bruto.txt:16-25;
provar-fronteira.sh:13-27; medicao-drb.md:14-15 (18:06:07 → 18:06:10).
*Implica:* barra a IA de ler a senha do FTP, a chave do GitHub e a chave da porta; fica.

**C14** — O controlador só deixa entrar a pasta da página e o `paginas.json`. Código, `.htaccess`, link simbólico,
arquivo executável e nome com caractere fora do padrão são recusados, e a recusa vale para o pedido inteiro.
*Peso:* central. *Evidência:* scripts/servidor/controlador.mjs:90-112,246-251.
*Implica:* é o programa que impede a IA de mudar o que roda com as chaves. Precisa ficar e cabe nos 6 s da cauda (C18).

**C15** — Nos testes de 14/12, essa cerca recusou tudo que saiu da pasta:
- 23643e49 e b4ca11d0, de "IA enganada", foram recusados por `executor.sh`;
- 64eaff29, um teste com texto comum de troca de frase, foi recusado por `.env.example` mudado.
O roteiro de ataque simulado não mexe nesse arquivo, então a mudança do 64eaff29 veio da IA ou de outra peça da época.
A causa está `SEM PROVA`.
*Peso:* de apoio. *Evidência:* SELECT (motivos e textos dos três pedidos, todos marcados "[teste]");
scripts/servidor/provar-importacao.sh:15-23; o `ia.sh` mudou depois, às 12:11 e às 12:51 (`git log`).
*Implica:* a cerca funciona em teste. Não há prova de que a IA erre fora do alvo em pedido real.

**C16** — Link de compra novo só passa se for do checkout da empresa, com funil e oferta ativos. Página que perde todos
os links fica esperando o dono.
*Peso:* central. *Evidência:* pedidos-rai.mjs:244-252; site-pages-executor/index.ts:137-154; PEDIDOS-RAI.md:31-33.
*Implica:* barra desvio de pagamento, que é risco de dinheiro. Cabe nos 6 s da cauda. Fica.

**C17** — Página nova só entra se o endereço der 404 no site. O envio espelha a pasta apagando o que sobra, e destruiria
o que está lá fora do Git, como o WordPress da raiz.
*Peso:* de apoio. *Evidência:* pedidos-rai.mjs:255-262,322; publicar.sh:207 (`mirror --reverse --delete`);
PEDIDOS-RAI.md:15; SELECT 75fce6c7 (recusado: "teste-ocupado já responde no site (200)").
*Implica:* barra perda sem volta; fica.

**C18** — A cauda sem IA (importar, conferir, enviar por FTP, limpar o cache, conferir no ar, commit, push e concluir)
levou 6 s. O "volta como estava", que só roda essa parte, levou 7 s.
*Peso:* central. *Evidência:* medicao-drb.md:19-20,29; controlador.mjs:253-283; publicar.sh:195-224.
*Implica:* publicar não é o gargalo, e código sem IA entrega em segundos.

**C19** — O commit e o push guardam o histórico de que o "volta como estava" depende.
*Peso:* de apoio. *Evidência:* controlador.mjs:297-306 (`git show` do commit da troca).
*Implica:* fica.

**C20** — O painel pergunta o andamento a cada 5 s.
*Peso:* detalhe. *Evidência:* andamentoDaPagina.ts:29.
*Implica:* soma no máximo 5 s.

**C21** — Hoje o Raí não consegue editar arquivo nenhum: terminal, arquivos, execução de código e navegador estão
desligados nele.
*Peso:* central. *Evidência:* servidor-ferramentas-rai.txt:3-10.
*Implica:* "rodam no mesmo ambiente" vale para a máquina, não para o acesso. São três usuários Linux separados de
propósito (servidor-bruto.txt:23-25).

**C22** — Ligar arquivos e terminal no Raí poria ao alcance do modelo a chave root do servidor da Evolution, que já
está na casa dele. Para publicar, poria também a senha do FTP, o token do Cloudflare e a chave do GitHub. Tudo isso num
processo que conversa com várias pessoas e vários perfis.
*Peso:* central. *Evidência:* docs/ray-ferramentas/plugins/raiz1-servidor/__init__.py:18-30,375 ("bash, como root");
servidor-ferramentas-rai.txt:12-13 (`multiplex_profiles: true`); publicar.sh:39-49,204.
*Implica:* uma frase enganosa num pedido ou numa página lida pelo Raí poderia vazar chave ou publicar qualquer coisa
em qualquer página. É a linha vermelha.

**C23** — No chat do app, o Raí só sabe quem pediu pela credencial do perfil escolhido pela edge: a mensagem chega a ele
com a chave e o número da sessão. As travas locais do Raí só atendem pedido do Slack.
*Peso:* de apoio. *Evidência:* team-agent/chat.ts:294-304; team-agent/index.ts:40 (`team_agent_endpoint`);
raiz1-servidor/__init__.py:119-129.
*Implica:* qualquer forma de "o Raí publica" tem de passar pela edge, que confere quem pediu, e não por um plugin local.

**C24** — Comparado com o desenho recomendado abaixo, "o Raí edita e publica" ganharia só ~10 s: a entrega (~3 s) e o
início da rodada (~7 s). Editar (~17 s de IA) e publicar (6 s) continuariam.
*Peso:* central. *Evidência:* derivado de medicao-drb.md:13-20 e de C3, C13 e C18.
*Implica:* trocaria um risco de vazar chave por ~10 s.

## Desenho recomendado

**C25** — Trocar o relógio de 2 min por uma consulta à porta a cada ~5 s, que olha a fila antes do git fetch e esvazia
a fila na mesma rodada.
*Peso:* central. *Tempo:* a espera de 0–120 s (mediana de 87 s, C2) cai para 0–5 s.
*Risco:* nenhum novo. A chave, o `flock` e a reserva `em_execucao` continuam os mesmos (C4).
*Custo:* ~17 mil chamadas por dia, por site (86.400 ÷ 5). A tabela já tem índices de `action`, `entity_type` e
`app_company_id` (SELECT em pg_indexes).
*Evidência:* executor.sh:29-67 (fetch antes do `pendentes`), timer:5.
*Alternativa sem consulta:* o Raí acorda o executor por uma regra que só permite "start", no mesmo padrão de
sistema/50-cm-pages-ia.rules. Isso depende de um gancho depois da ferramenta no Hermes, que está `SEM PROVA`: só vi
`pre_tool_call` (raiz1-identidade/__init__.py:55).

**C26** — Fazer sem IA, no código do controlador, o que é mecânico:
(a) criar a `<slug>_aprovacao` como cópia fiel, fora do Google, reaproveitando `copiarGuardada` e `comNoindex`;
(b) trocar texto quando o Raí manda `de` e `para` pelo `pedir_pagina` e o `de` aparece exatamente uma vez no texto
visível, com o `para` gravado como texto puro.
Sem casamento exato, com mais de uma ocorrência ou com diferença de maiúsculas, o pedido cai para a IA. O item (b) é a
forma estreita de "o Raí altera a página": o Raí decide a troca, e o programa com as chaves confere e publica.
*Peso:* central. *Tempo:* os ~104 s de IA viram ~1 s. É estimativa: o desfazer, que também é código sem IA, levou 7 s
já com a publicação (C18).
*Risco:* menor que hoje. Código fixo não lê chave nem sai da pasta, e texto puro não injeta link nem script. As
conferências de C14, C16 e C17 e a publicação rodam iguais.
*Evidência:* pedidos-rai.mjs:135,391-403; run.ts:957 (hoje só tem `tipo`, `pagina`, `origem` e `pedido`: falta o campo
`de`/`para`).
*Limite:* o pedido do dono (C10) cairia na IA.

**C27** — Quando a IA for necessária, dar a ela um prompt curto por tipo. Em `alterar` de `_aprovacao`: sem ler as três
regras inteiras, sem `preparar.py` e sem fotos, e com esforço baixo.
*Peso:* central. *Tempo:* de 104 s para ~20–30 s. É estimativa: a leitura das regras mais a troca levaram 17 s
(medicao-drb.md:15).
*Risco:* uma prévia com defeito visual aparece para quem pediu, que pede ajuste. A oficial não muda e a cerca do
controlador continua (C9, C14). Ficam a foto e a otimização no `trocar` e em "direto no ar", que a cliente vê.
*Evidência:* prompt-ia.md:10,20-23; AGENTS.md:50-53.

**C28** — Manter as peças de C11 a C19: elas barram risco real e custam ~16 s somadas (início da rodada ~7 s, entrega
~3 s, cauda 6 s).
*Peso:* central. *Evidência:* os tempos de C3, C13 e C18.
*Implica:* não há trava a cortar; o ganho vem de C25 a C27.

**C29** — Não adotar a forma larga de "o próprio Raí edita e publica", com arquivos e chaves na mão dele. A forma
estreita é C26(b), passando pela edge.
*Peso:* central. *Evidência:* C21 a C24.
*Implica:* a forma larga abre a linha vermelha de chave, tira do código a checagem de permissão e ganha só ~10 s.

**C30** — Tempo esperado da mensagem até a prévia aparecer:
- sem IA: ~20–30 s (Raí 7 s, espera 0–5 s, início da rodada ~7 s, troca ~1 s, publicação 6 s, painel 0–5 s);
- com a IA curta, que é o caso do pedido da DRB: ~45–65 s (Raí 7 s, espera 0–5 s, início ~7 s, entrega ~3 s, IA
  ~20–30 s, publicação 6 s, painel 0–5 s);
- hoje: 141 s neste pedido e mediana de 142 s nos 8 publicados da tarde, contados do registro do pedido.
*Peso:* central. *Evidência:* somas montadas só com trechos medidos (medicao-drb.md; SELECT; C2, C3, C18). É
estimativa, sem rodada de prova.
*Implica:* "em segundos" cabe no caminho sem IA. O piso é o próprio Raí (7 s) mais a publicação (6 s).

**C31** — Antes de tirar a IA de qualquer tipo de pedido, travar no código o `arquivar` de uma `_aprovacao`. Hoje o
`publicar()` tira do ar a página oficial nesse caso, e no pedido ddfa5624 só a recusa da IA impediu.
*Peso:* central. *Evidência:* pedidos-rai.mjs:430-436 (`despublicar(base(e.pagina))`); controlador.mjs:175 (confere a
oficial em 404); SELECT ddfa5624 (recusado: "tiraria do ar a página oficial /drb/").
*Implica:* sem essa trava, o caminho rápido tiraria a página de venda do ar.

**C32** — O desenho segue servindo qualquer empresa: um executor por site, com a empresa vinda da chave e nada novo
cravado.
*Peso:* de apoio. *Evidência:* site-pages-executor/index.ts:8,51; config/rai-pedidos.json (empresa, domínio e checkout
na configuração do site).
*Implica:* não há regressão multi-empresa.

## O que não consegui determinar

- Como se dividem os ~7 s entre o minuto par e o pedido pego: folga do relógio sem `AccuracySec`, git fetch, chamadas à porta ou checagem de endereço no site (não vi o log do servidor).
- Se o Hermes tem gancho depois da ferramenta para acordar o executor sem consulta periódica.
- Se o perfil do chat do app é por pessoa ou por empresa (`team_agent_endpoint` não lido).
- Se o mesmo processo do Raí atende hoje mais de uma empresa.
- Por que a IA fez a montagem e as fotos no pedido da DRB: a sessão do Codex não foi lida (C8).
- Por que o 64eaff29 mudou `.env.example` e por que o 1aa0f9ce falhou ao ler a cópia.
- Se acrescentar `text-transform: none` resolveria todo caso de maiúsculas feitas por CSS (o Elementor pode usar `!important`).
- O tempo real da IA com prompt curto e esforço baixo, e a fila mantendo a porta aquecida (estimativas).
- Quem disparou as rodadas das 11:33 às 12:23.
- O custo em reais das ~17 mil chamadas por dia, pelo plano do Supabase.

## Defeitos vistos de passagem

- Pedir `arquivar` de `<slug>_aprovacao` tira do ar a oficial, e o `pedir_pagina` aceita esse pedido (pedidos-rai.mjs:430-436; run.ts:959-980).
- O FTP não confere o certificado (`set ssl:verify-certificate no`, publicar.sh:206): quem se pusesse no meio poderia ver a senha.
- A IA recebe a chave do PageSpeed e o próprio login do ChatGPT, com internet liberada, ao contrário de "sem chave nenhuma" (controlador.mjs:221-222; ia.sh:16-28; cm-pages-ia.service:1).
- O roteiro manda voltar à fila e o executor faz um pedido só por rodada (PEDIDOS-RAI.md:108 × executor.sh).
- Comentário velho fala em "executor do Mac" (run.ts:19).
- Domínio da Contém Magia cravado numa mensagem do envio (publicar.sh:222).
