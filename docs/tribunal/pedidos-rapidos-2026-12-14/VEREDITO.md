# Veredito — pedidos de página do Raí (tribunal, modo investigação)

Juiz: Claude, contexto limpo. Base conferida: cm-pages em `df1a9a5` (`/Users/raphaelmartins/orca/projects/cm-pages`);
Raiz1 em `origin/main` `1efaa5ee9`; SELECTs refeitos em `public.user_audit_log` (14/12, horário de Brasília).
O servidor não foi acessado: os horários de dentro da IA valem pelo `medicao-drb.md`. Nada foi medido no desenho novo.

## Em linguagem simples

- A demora não vem das travas de segurança. Vem de duas esperas: o relógio que só olha a fila a cada 2 minutos, e a
  segunda IA montando o site inteiro e tirando fotos para trocar uma frase.
- As travas que protegem a senha do site e a permissão de cada pessoa ficam. Nenhum dos dois lados achou uma que possa
  sair sem abrir brecha.
- "O próprio Raí edita e publica" foi derrubado pelos dois lados: poria a senha do site ao alcance de qualquer conversa.
- "Trocar a frase sem IA" não resolve o pedido que motivou tudo: a frase estava em minúsculas no arquivo e aparecia em
  maiúsculas por estilo. Sobra só como atalho para casos exatos, com uso real ainda não demonstrado.
- O que os dois sustentam: acordar o executor na hora e enxugar a IA. Tempo esperado da mensagem à prévia: cerca de
  45 a 65 segundos, contra 141 hoje. É estimativa; "em poucos segundos" não tem prova para mudança que precisa de IA.
- Antes de enxugar, dois defeitos precisam de trava no código: pedido na cópia de aprovação pode publicar a oficial, e
  arquivar a cópia de aprovação tira a oficial do ar.

## 1. Afirmações e vereditos

Contagem das 58 afirmações (G1–G26, C1–C32): PROVADO PELOS DOIS 46 · PROVADO POR UM 2 · CONTRADITO 7 (todos em
parte) · EM ABERTO 3. O rótulo julga o núcleo da afirmação; a parte que caiu ou ficou sem prova vem na razão.

| Afirmação | Veredito | Razão |
|---|---|---|
| G1 × C1 — 141 s: 7 Raí, 24 espera, 104 IA, 6 publicação | PROVADO PELOS DOIS | SELECT refeito: 18:05:43 → 18:06:07 → 18:07:58; `medicao-drb.md:10–20` |
| C2 — espera de 16 a 111 s, mediana 87 s, em 11 pedidos | PROVADO PELOS DOIS | SELECT refeito: 16, 24, 35, 68, 84, 87, 89, 102, 104, 106, 111 s; em 7 a espera passa da execução |
| C3 — rodada marca "em execução" 7–8 s após o minuto par | PROVADO PELOS DOIS | SELECT: todos em :07 ou :08. "7 s fixos" não foi isolado (relógio, fetch e porta misturados) |
| G4 × C4 — o relógio de 2 min não barra risco | PROVADO PELOS DOIS | `executor.sh:14–15`, `pedidos-rai.mjs:513–514`, `index.ts:118`. Ressalva: a reserva não é atômica (`index.ts:118–125`) |
| C5 — um pedido por rodada, sem voltar à fila | PROVADO PELOS DOIS | `executor.sh:67–114` sem laço; o roteiro diz o contrário (`PEDIDOS-RAI.md:108`) |
| C6 — rodadas de 11:33 a 12:23 fora do relógio | PROVADO POR UM | Juiz conferiu: esperas de 3 a 19 s em minutos ímpares. Causa sem prova |
| G6 × C7 — 68 s da IA em montar o site e fotografar | PROVADO PELOS DOIS | `medicao-drb.md:15–18`. Os 647 mil tokens são de entrada, 616 mil em cache |
| C8 — o prompt não pede foto no `alterar` | PROVADO PELOS DOIS | `prompt-ia.md:10,20–22`; `AGENTS.md:50–53`. Por que a IA fotografou segue sem prova (sessão não lida) |
| C9 — na cópia de aprovação a quebra não chega à cliente | CONTRADITO em parte | Pedido na `_aprovacao` pode mudar e publicar a oficial (`pedidos-rai.mjs:95,207`); aprovar também vale por frase (`run.ts:947`) |
| C10 — o pedido do dono não era troca literal | PROVADO PELOS DOIS | Diff de `df1a9a5`: fonte em minúsculas, CSS `text-transform:uppercase`, IA acrescentou `style` |
| G13 — contrato de troca literal "do exemplo" | CONTRADITO em parte | A premissa cai por C10; a conferência no ar ignora maiúsculas (`controlador.mjs:183`) |
| G2 × C11 — o Raí só registra, com permissão conferida | PROVADO PELOS DOIS | `run.ts:956,979,1390–1393` |
| G3 × C12 — empresa pela chave, nível pelo banco | PROVADO PELOS DOIS | `index.ts:48–52,97–107`; `pedidos-rai.mjs:297–319` |
| G5 — executor entrega cópia sem as chaves de publicação | PROVADO PELOS DOIS | `controlador.mjs:213–223`; `cm-pages-ia.service:11–49` |
| C13 — IA "sem chaves", "única cerca" | CONTRADITO em parte | Recebe a chave do PageSpeed e guarda o login do Codex, com internet (`controlador.mjs:221–222`, `ia.sh:28–29`); o filtro de importação é outra cerca |
| G7 × C14 — o controlador só deixa entrar a página do pedido | CONTRADITO em parte | Aceita qualquer pasta de página (`controlador.mjs:100,127`); o escopo por página é pulado no nível dono (`pedidos-rai.mjs:199`). O bloqueio de código, link e `.htaccess` está provado |
| C15 — a cerca recusou os três testes | PROVADO PELOS DOIS | SELECT refeito. O 64eaff29 foi falha do controlador da época, corrigida às 11:35 (`73a649a`), não da IA |
| C16 — link de compra novo só com funil e oferta ativos | CONTRADITO em parte | Nível dono pula a conferência (`pedidos-rai.mjs:199`); o detector só vê URL `pay.*` (`pedidos-rai.mjs:41,111`) |
| C17 — página nova só em endereço 404 | PROVADO PELOS DOIS | `pedidos-rai.mjs:255–268,322`; SELECT 75fce6c7 |
| G8 × G11 × C18 — cauda sem IA em 6 s; desfazer em 7 s | PROVADO PELOS DOIS | `medicao-drb.md:19–20,29`. É o melhor caso: a conferência no ar repete até 3 vezes com 15 s (`controlador.mjs:187–188`) |
| C19 — commit e push guardam o histórico do desfazer | PROVADO PELOS DOIS | `controlador.mjs:297–305`. Só o commit local é dependência; push que falha é tolerado (`:166–168`) |
| G9 × C20 — painel consulta a cada 5 s | PROVADO PELOS DOIS | `andamentoDaPagina.ts:29`; `useAndamentoDaPagina.ts:22` |
| G10 × C21 — o Raí não edita a página hoje | PROVADO PELOS DOIS | `servidor-ferramentas-rai.txt`; `/home/paginas` fechado para `ray` (`servidor-bruto.txt`) |
| C22 — arquivos e terminal no Raí expõem chaves | PROVADO PELOS DOIS | Caminho da chave na casa dele (`raiz1-servidor/__init__.py:29–30`). A presença da chave no servidor não foi conferida |
| C23 — no chat do app a identidade vem do perfil escolhido pela edge | PROVADO PELOS DOIS | Perfil e chave por pessoa e empresa (migration `20261121150000_team_agent.sql:251–257`); o plugin aceita Slack e terminal (`:119–129`) |
| G23 — isolamento da prévia | PROVADO POR UM | Só link do domínio de venda da empresa com `_aprovacao` (`TeamAgentPreviaCelular.tsx:44–54`), `sandbox` em `:338`. Cookies e CSP do site seguem sem conferência |
| C24 — "o Raí edita e publica" ganharia só ~10 s | EM ABERTO | Soma de trechos não isolados; a alternativa nunca rodou |
| G14 × C25 — acordar na hora no lugar do relógio | PROVADO PELOS DOIS | `executor.sh:37` (fetch) vem antes de `:57` (fila). Mecanismo e o "0–5 s" seguem sem prova |
| G12 × C26 — troca estreita de texto sem IA, com queda para a IA | PROVADO PELOS DOIS | Falta o campo `de`/`para` (`run.ts:957`); `copiarGuardada` omite o `seo.json` (`pedidos-rai.mjs:397`). Cobertura e "~1 s" sem prova |
| G16 — validação pequena para troca de texto | PROVADO PELOS DOIS | `publicar.sh:190–192` prepara de novo; o preparo da IA é descartado (`executor.sh:107–108`) |
| C27 — IA de prompt curto no `alterar` da `_aprovacao` | CONTRADITO em parte | O corte se sustenta; a premissa "a oficial não muda" não é cobrada pelo código (`pedidos-rai.mjs:95,207`) |
| C28 — manter as peças C11–C19 | PROVADO PELOS DOIS | Os dois mantêm. Os "~16 s" são teto observado, não custo isolado; C14 e C16 têm as exceções acima |
| G18 × C29 — não dar arquivos e chaves ao Raí | PROVADO PELOS DOIS | `servidor-ferramentas-rai.txt`; `cm-pages-executor.service:16`; `publicar.sh:204` |
| G19 × C30 — tempo esperado do desenho novo | EM ABERTO | GPT: 10–20 s (troca literal). Claude: 20–30 s sem IA, 45–65 s com IA curta. A parte "hoje" está provada: mediana de 142 s nos 8 publicados |
| G15 — destino forçado para a cópia de aprovação | PROVADO PELOS DOIS | `pedidos-rai.mjs:207`. A exceção "direto no ar" é proposital (`run.ts:943–945`): decisão do dono |
| G17 — Raí lê a página e manda patch | PROVADO PELOS DOIS (evidência) | O desenho não sobrevive: ver seção 2 |
| G24 — aprovação obrigatória não é cobrada pelo código | PROVADO PELOS DOIS | `run.ts:960–979`; `pedidos-rai.mjs:95,207`; o teste `pedidos-rai.test.mjs:150` aceita as duas pastas |
| C31 — arquivar a `_aprovacao` tira a oficial do ar | PROVADO PELOS DOIS | `pedidos-rai.mjs:430,434–436`; `controlador.mjs:174–175`; SELECT ddfa5624: só a IA recusou |
| G20 × C32 — serve qualquer empresa | PROVADO PELOS DOIS | Porta por chave (`index.ts:8,48–52`). O cm-pages é de uma empresa só (`config/rai-pedidos.json`, `publicar.sh:213`) |
| G21, G22 — limites da medição | PROVADO PELOS DOIS | Banco refeito pelos três; log do servidor por nenhum; amostra pequena |
| G25, G26 — fetch que falha segue; "publicado" sem o trecho | PROVADO PELOS DOIS | `executor.sh:37`; `controlador.mjs:281–283` |

Revisão da Etapa A: G7 passou de PROVADO PELOS DOIS para CONTRADITO em parte, à luz de C14 e da conferência do GPT.

## 2. Desenho que sobrevive

Mudanças que os dois lados sustentam depois da conferência, na ordem em que precisam entrar.

| # | Mudança | Tempo | Risco que mantém fechado | Custo |
|---|---|---|---|---|
| 1 | Travar no código: pedido na `_aprovacao` só muda e publica a `_aprovacao` | 0 s | Fecha o furo de publicar a oficial sem aprovação (G24) | Uma conferência em `pedidos-rai.mjs` e um teste |
| 2 | Travar no código: arquivar a `_aprovacao` tira do ar a `_aprovacao`, nunca a oficial | 0 s | Hoje só a recusa da IA segura (C31) | Correção em `pedidos-rai.mjs:430–436` e `controlador.mjs:175` |
| 3 | Acordar o executor na hora, olhar a fila antes do `git fetch` e esvaziar a fila na mesma rodada | Espera medida hoje: 16–111 s, mediana 87 s. Esperado: 0–5 s com executor livre (estimativa) | As três travas contra rodada dupla ficam; continua um executor ativo só | Mudança em `executor.sh` e no relógio. Por consulta a cada 5 s: ~17 mil chamadas por dia por site, até 4 consultas cada |
| 4 | Prompt curto para a IA no `alterar` da `_aprovacao`: sem ler as regras inteiras, sem montar o site, sem fotos | Hoje, de "em execução" a "publicado": 110 s e 113 s nos dois pedidos reais. Medido no mesmo dia em 6 `alterar` de páginas de teste (pequenas, mudanças variadas): 36–53 s, já com a publicação. Esperado: ~20–30 s de IA (estimativa) | IA continua sem as chaves de publicação e o controlador continua filtrando. Quebra visual aparece na prévia, antes da oficial — só vale depois da mudança 1 | Um arquivo (`prompt-ia.md`). Foto e otimização ficam no `trocar` e no "direto no ar" |
| 5 | Manter todas as peças da seção 3 | — | Ver seção 3 | Nenhum |

Tempo esperado do conjunto, da mensagem à prévia: ~45–65 s quando precisa de IA (estimativa do Claude, montada com
trechos medidos; o GPT não mediu outra). Hoje: 141 s neste pedido, mediana de 142 s nos 8 publicados da tarde.

Candidatas com apoio dos dois, ainda sem prova de uso ou de tempo:
- Criar a cópia de aprovação sem IA. Hoje levou 113 s e 66 s com IA; sem IA, estimativa de ~7 s (o desfazer). Pede
  função própria: `copiarGuardada` omite o `seo.json`, e o roteiro exige canonical apontando para a oficial
  (`PEDIDOS-RAI.md:47–49`).
- Troca de texto sem IA quando o texto casa exatamente uma vez, caindo para a IA no resto. Não abre brecha se gravar
  texto puro. Dos 4 pedidos reais do dia, nenhum caberia: 2 eram criar cópia, 1 dependia de estilo, 1 era arquivar.

O que foi derrubado:
- **"O próprio Raí edita e publica" com arquivos e chaves.** Os dois rejeitam: poria senha do FTP, token do Cloudflare
  e chave do GitHub ao alcance de um processo que conversa com a equipe toda (G18, C22, C29).
- **"O Raí lê a página e manda patch" (G17).** Só o GPT propôs. Leva o conteúdo da página ao agente que age com a
  permissão de quem pede; hoje quem lê a página não tem ferramenta nenhuma. O corpo da página é uma linha de
  24.862 bytes: patch por linha é frágil.
- **"Troca literal resolve o pedido do dono em 10–20 s" (G13, G19).** O caso medido não era literal (C10).
- **"A IA roda sem chave nenhuma" (C13).** Recebe a chave do PageSpeed e guarda o login do Codex, com internet.
- **"Na cópia de aprovação a oficial nunca muda" (C9, C27).** É orientação à IA, não trava do código.
- **Números sem prova usados como argumento:** "ganha só ~10 s" (C24) e "as travas custam ~16 s" (C28). A recusa de dar
  chaves ao Raí se sustenta sem eles.
- **"O Raí já tem SSH root nas conversas do dono" (conferente Claude).** Só no Slack com o dono como autor, ou no
  terminal do servidor (`raiz1-servidor/__init__.py:119–129`).

## 3. Peças que ficam e o que cada uma impede

- **Registro do pedido com permissão** (`run.ts:956,979,1390–1393`): impede pedir sem `traffic.edit` e dá trilha de quem pediu.
- **Identidade fora do texto** (`raiz1-identidade/__init__.py:38–47`; perfil por pessoa no app): impede agir em nome de outra pessoa.
- **Porta do banco por chave de empresa** (`index.ts:48–52`): impede o executor de um site mexer em pedidos de outra empresa.
- **Nível de quem pediu decidido no banco** (`index.ts:100–106`): impede o texto do pedido se passar por dono.
- **Usuário das chaves separado da IA** (`cm-pages-executor.service:16`, `cm-pages-ia.service:11–49`): impede a IA de ler a senha do FTP, a chave do GitHub e a chave da porta.
- **Filtro de importação do controlador** (`controlador.mjs:90–109`): impede código, link simbólico e `.htaccess` novo de rodarem com as chaves.
- **Conferência de link de compra** (`pedidos-rai.mjs:244–251`): impede link de checkout sem funil e oferta ativos, para quem não é dono.
- **Endereço novo só com 404** (`pedidos-rai.mjs:263–268`): impede o envio de apagar o que existe no site fora do Git.
- **Três travas contra rodada dupla** (`executor.sh:15`, `pedidos-rai.mjs:514`, `index.ts:118`): impedem dois pedidos no mesmo repositório ao mesmo tempo.
- **Commit de cada pedido** (`controlador.mjs:279`): impede perder a versão anterior; o "volta como estava" depende dele.
- **Conferência no ar** (`controlador.mjs:184–200`): impede dar "publicado" para endereço que não respondeu.

Burocracia, sem risco barrado: o relógio de 2 min; a IA ler as regras inteiras, montar o site e fotografar no `alterar`
da cópia de aprovação; o preparo da IA, que o executor descarta e refaz.

## 4. Defeitos vistos de passagem (confirmados pelo juiz, estáticos, sem reprodução em produção)

- **Alta** — Arquivar `<slug>_aprovacao` despublica a oficial e confere o 404 dela: `pedidos-rai.mjs:430,434–436`, `controlador.mjs:174–175`; aceito em `run.ts:959–980` e `pedidos-rai.mjs:321`. No pedido ddfa5624 só a recusa da IA segurou.
- **Alta** — Pedido na `_aprovacao` pode mudar e publicar a oficial: `pedidos-rai.mjs:207` aceita, `:95` publica as duas; o comentário de `:88–89` diz o contrário.
- **Média** — Nível dono: sem conferência de escopo por página nem de link de compra (`pedidos-rai.mjs:199`), e o controlador aceita qualquer pasta de página e commita (`controlador.mjs:100,252,279`). O pedido medido era nível dono.
- **Média** — O detector de link de compra só vê URL `pay.*` (`pedidos-rai.mjs:41,111`): botão novo para outro domínio não é conferido.
- **Média** — `git fetch` que falha não para a rodada (`executor.sh:37`): publica do HEAD local, possivelmente atrasado.
- **Média** — O FTP não confere o certificado (`publicar.sh:206`): a senha trafega sem garantia de destino.
- **Média** — Pedido de empresa sem executor fica na fila até 7 dias, com a resposta "publica em alguns minutos" (`run.ts:985`, `logic.ts:11`).
- **Baixa** — Reserva do pedido não é atômica (`index.ts:118–125`): só segura com um executor ativo (`PEDIDOS-RAI.md:20–21`).
- **Baixa** — "Publicado" sai mesmo sem o trecho no ar, e a comparação ignora maiúsculas (`controlador.mjs:183,281–283`).
- **Baixa** — A IA recebe a chave do PageSpeed e mantém o login do Codex, com internet (`controlador.mjs:221–222`, `ia.sh:22,28`).
- **Baixa** — Um pedido por rodada, contra o roteiro (`executor.sh:67–114`, `PEDIDOS-RAI.md:108`).
- **Baixa** — `.js` e `<script>` na pasta da página passam pelo filtro (`controlador.mjs:78–79`): protege o servidor, não quem visita.
- **Baixa** — cm-pages com dados de uma empresa: `config/rai-pedidos.json`, `publicar.sh:213,222`.
- **Detalhe** — Comentário velho "executor do Mac" (`run.ts:19`).

## 5. Em aberto

| Ponto | As duas versões | O que fecha | Tipo |
|---|---|---|---|
| Tempo real do desenho novo | GPT: 10–20 s para troca literal. Claude: 20–30 s sem IA, 45–65 s com IA curta | Cronometrar o mesmo pedido da DRB, da mensagem ao HTML servido, com as mudanças 3 e 4 | Medição |
| Tirar a segunda IA ou só enxugar | GPT: ferramenta estreita no lugar dela. Claude: mantê-la curta; atalho sem IA só para o que é mecânico | Medir a IA curta; contar quantos pedidos reais cabem no atalho | Medição, depois decisão do dono |
| Exceção "direto no ar" | Código e skill permitem (`run.ts:943–945`). Régua de 14/12: "toda mudança … vai primeiro para a cópia de aprovação" | O dono dizer se a exceção continua | Decisão do dono |
| Como acordar o executor | Consulta a cada ~5 s (Claude) ou despertar local só de "start" (os dois citam) | Ver se o Hermes tem gancho depois da ferramenta; só há `pre_tool_call` no repositório | Leitura do Hermes no servidor |
| Os ~7 s entre o minuto par e o pedido pego | Claude: custo fixo. GPT: mistura relógio, fetch e porta | Ler o log do executor com horário por passo | Medição |
| Por que a IA montou o site e fotografou | Claude: regra "Pronto só com o resultado visto". GPT: hipótese | Ler a sessão do Codex daquele pedido | Leitura no servidor |
| Chave root da Evolution na casa do Raí | Claude: já está lá. GPT: o código só prova o caminho | Conferir no servidor, sem abrir a chave | Leitura no servidor |
| Botão "Publicar esta versão" passa pelo chat | Só o conferente Claude levantou (`TeamAgentChat.tsx:293`); a troca ainda acorda a IA (105 s) | Decidir se a promoção vira chamada direta, que é peça nova | Decisão do dono |
| Prender a aprovação à versão vista | GPT: requisito. Claude: caso raro, linha de risco | O dono dizer se blinda | Decisão do dono |
| Cookies e CSP do domínio do site na prévia | Nenhum dos dois conferiu | Olhar os cabeçalhos do site | Leitura |
