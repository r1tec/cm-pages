# VEREDITO — etapa A (itens C da crítica do Claude)

Juiz em contexto limpo, 14/12/2026. Raiz1 lido em `origin/main` (894987412, de 14/12 21h26); cm-pages na pasta
(e0be9fa); banco só com SELECT; site só com GET em https://contemmagia.com.br/drb/. Cada item foi conferido no
código, sem contar votos.

## Em linguagem simples

- A ideia do brief se sustenta: prévia guardada no sistema, trava no Publicar.
- Três furos são sérios e precisam entrar no brief antes de construir:
  1. A conversa com o Raí ainda consegue mudar o site no ar por sete caminhos que o brief não fecha.
  2. O quadro da prévia, se for copiado do jeito que está hoje, deixa a página ler o login de quem abre.
  3. A conferência "nenhum código novo entra" não existe hoje; o brief a trata como se existisse.
- A troca da campainha por uma consulta a cada 3 s bate de frente com o que o dono disse em 14/12 e não vira regra.
  Fica de pé só a parte do item que aponta que a campainha não tem mecanismo definido.
- Publicar já leva 6 a 7 s medidos, não 40 a 60 s. O tempo que sobra está em acordar o programa.

## Contagem

| Veredito | Itens | Quantos |
|---|---|---|
| PROCEDE | C1, C2, C3, C4 (em parte), C5, C6, C7, C8, C9, C10, C11, C12, C13, C14, C15, C16, C17, C18, C19, C20, C23 | 21 |
| JÁ RESPONDIDO | C22 (e a recomendação de consulta periódica dentro do C4) | 1 |
| DERRUBADO | C21 | 1 |

Gravidade final dos 21 que procedem: 3 altos (C1, C2, C3), 10 médios (C4, C6, C7, C8, C9, C10, C11, C12, C13, C18),
8 baixos (C5, C14, C15, C16, C17, C19, C20, C23). Mudei duas: C5 desce de médio para baixo, C18 sobe de baixo para
médio.

## Vereditos

### C1 — PROCEDE · alto
- **Razão:** o brief decide o princípio ("só o Publicar põe no ar"), mas nenhum build tira do Raí os tipos que mudam
  o site por conversa; o build 6 é só texto de skill e docs.
- **Evidência:** `run.ts:20` lista 8 tipos e `run.ts:959–980` grava qualquer um na fila; a skill manda `trocar` ao
  ouvir "Aprovo a X_aprovacao" (`SKILL.md:41–43`); a porta do servidor devolve só o nível de quem pediu
  (`site-pages-executor/index.ts:97–107`). SELECT em `user_audit_log`, `metadata.via = team_agent`: 21 pedidos reais
  de 02 a 14/12, 12 fora do `alterar` (promover 3, arquivar 3, trocar 2, mover 2, estrutura 1, desfazer 1).
- **Sobre a refutação (JÁ RESPONDIDO):** não acompanho. "Direto no ar" é o nome de uma exceção específica do
  `alterar` na página oficial (`run.ts:943–945`), deixada em aberto no veredito anterior (`VEREDITO.md:148`). A
  pergunta 3 do brief responde essa exceção, e o exemplo dela é mudança de preço. A refutação mesma admite que o
  build 6 não basta.
- **O que já está decidido (sem pergunta nova):** `trocar`, `promover` e `mover` publicam conteúdo; saem da conversa.
  Sem isso, página nova pelo caminho antigo (C11) mais `mover` para o endereço oficial contorna o Publicar inteiro.
- **O que sobra para o dono:** `arquivar`, `restaurar`, `desfazer` e `estrutura` continuam por conversa ou passam a
  pedir clique? Recomendo clique para todos, num botão só de confirmar: a fila já tem o estado `aguardando_dono`
  (`site-pages-executor/logic.ts:6`).
- **Ressalva aceita da refutação:** a marca "veio do painel" tem de ser gravada pelo servidor na rota de usuário,
  nunca enviada pelo navegador.

### C2 — PROCEDE · alto
- **Razão:** os dois quadros que o brief aponta como modelo não servem como estão; um lê a sessão se virar `srcDoc`,
  o outro deixa abrir janela fora do isolamento.
- **Evidência:** `TeamAgentPreviaCelular.tsx:338` tem `sandbox="allow-scripts allow-same-origin allow-forms"` com
  `src` remoto; `pagina-html-node.tsx:53–54` tem `allow-popups-to-escape-sandbox`, `allow-forms`, `allow-modals`,
  `allow-downloads`; a prova do brief usou só `allow-scripts` (`previa-teste/previa.html`, primeira linha). GET na
  drb: 7 links para o checkout, os 7 com `target="_blank"`.
- **Encaminhamento:** sem pergunta ao dono. Entra em "Não pode acontecer" do build 2, com teste: `sandbox` igual a
  `allow-scripts`. Assumido que acompanha: na prévia o botão de compra não abre; o link é conferido no Publicar.
- **Limite do achado:** o roubo de sessão depende de o build manter `allow-same-origin`; não é falha da tela de hoje.

### C3 — PROCEDE · alto
- **Razão:** não existe conferência de código dentro do HTML; o brief lista "nenhum código novo entra" como trava
  que continua, e comparar o que vai ao ar com o rascunho não pega código que já veio no rascunho.
- **Evidência:** `pedidos-rai.mjs:109` barra só extensão de arquivo que o servidor executa; `:240–246` manda `.html`,
  `.json` e `.js` apenas para `conferirLinks`. Busca por `<script`, `javascript:`, `on*=` e `iframe` em
  `pedidos-rai.mjs` e `controlador.mjs`: nenhuma ocorrência. `controlador.mjs:78` aceita `js` e `svg` como arquivo
  de página.
- **Encaminhamento:** sem pergunta ao dono. Build 3 ganha a regra: o conjunto ativo da página nova é igual ao da
  página no ar, comparado com leitor de HTML e não com busca de texto.
- **Correção à crítica (ressalva da refutação procede):** `storage.googleapis.com` cravado fere a regra multi-empresa.
  Os endereços de mídia permitidos saem da própria página no ar e do domínio de venda da empresa.

### C4 — PROCEDE em parte · médio
- **Procede:** a campainha não tem mecanismo definido. "Um serviço que recebe o aviso" pode virar porta de entrada na
  máquina que guarda a senha do site, e a linha de reuso não avalia os candidatos.
- **Evidência:** brief:102 e :120–123; veredito anterior já apontava a porta nova (`CONFERENCIA-claude.md:53–54`).
  O executor faz `git fetch` (`executor.sh:37`) antes de olhar a fila (`:57`): olhar a fila primeiro vale em
  qualquer desenho.
- **JÁ RESPONDIDO pelo dono:** a consulta a cada 3 s. Fala de 14/12: "fazer um sistema ficar vigiando a cada
  10segundos, isso é inteligente?". O brief:102 já reflete isso. "Descarta sem dar motivo" não se sustenta.
- **É a melhor opção mesmo assim? Não ficou demonstrado.** São ~29 mil chamadas por dia para ~2 pedidos reais por
  dia (21 em 12 dias). Existem caminhos por evento sem porta nova, ainda sem prova:
  - conexão de saída do servidor (proposta da refutação). Conferido: o Realtime está ligado em 4 tabelas, e
    `user_audit_log` não é uma delas (SELECT em `pg_publication_tables`); o executor hoje só tem a chave da porta.
    Falta provar a autenticação.
  - a ponte que já leva a conversa do app ao servidor de agentes (`team-agent/chat.ts:178`, endereço e chave por
    empresa). Não conferi no servidor se serve para acordar o executor.
- **Encaminhamento:** build 4 fica, com o mecanismo escrito e "nenhuma porta nova" em "Não pode acontecer". Consulta
  periódica só volta como ponto aberto ao dono se os dois caminhos por evento falharem na prova, com os números.

### C5 — PROCEDE · baixo (era médio)
- **Razão:** a base da estimativa está errada; os 27 s são da IA do servidor montando uma cópia, não do Publicar.
- **Evidência:** `medicao-drb.md:16` (IA monta, 18:06:32–18:06:59), `:19–20` (importa e publica em 6 s), `:29`
  (desfazer sem IA em 7 s); `publicar.sh:190–192` monta a página dentro dessa cauda.
- **Correção à crítica:** a repetição da conferência no ar soma 30 s, não 45: duas esperas de 15 s
  (`controlador.mjs:187–188`), mais até 20 s por tentativa (`:192`). Os "~3 s de espera" supõem a consulta do C4.
- **Por que baixo:** o brief marca o número como estimativa não provada, o erro é para o lado pessimista e nenhum
  build muda. Texto certo: "cauda de hoje medida em 6 a 7 s; Publicar novo a medir; meta de ~10 s".

### C6 — PROCEDE · médio
- **Razão:** "versão aprovada" não está presa a nada; o Publicar pode pôr no ar o que a pessoa não viu.
- **Evidência:** brief:36 e :101 não levam identificador de versão; brief:100 diz que o painel só atualiza quando o
  Raí termina de responder. `documentoPaginaHtml.ts:47–50` confirma o padrão de caminho novo com `upsert: false`.
- **Agravante que a crítica não citou:** não depende de duas pessoas. Quem clica em Publicar enquanto o próprio ajuste
  ainda roda publica o que estiver guardado naquele instante. É passo normal do uso, não caso raro.
- **Encaminhamento:** sem pergunta ao dono. O Publicar envia a versão vista e o servidor publica exatamente aqueles
  bytes. Assumido: se houver versão mais nova, recusa e manda rever. Ressalva da refutação procede: `upsert: false`
  sozinho não garante arquivo imutável; depende do C7.

### C7 — PROCEDE · médio
- **Razão:** as regras do `pm-documentos` não olham `traffic.edit`; quem edita projetos grava por cima do rascunho.
- **Evidência:** SELECT em `pg_policies` de `storage.objects`: gravar, trocar e apagar com `projects.edit` ou
  `members.manage`; ler com `projects.view`; nenhuma menção a `traffic.edit` nem ao caminho `paginas`.
- **Encaminhamento:** sem pergunta ao dono. Balde privado próprio, sem regra para o app, lido e gravado só pela
  edge. Linha de reuso obrigatória: "candidato existente: `pm-documentos` — não serve porque as regras dão escrita a
  quem edita projetos". Mexer nas regras do balde atual arrisca os documentos.

### C8 — PROCEDE · médio
- **Razão:** se os trechos "antes → depois" forem para o `user_audit_log`, o Raí lê texto da página pela ferramenta
  de andamento.
- **Evidência:** `run.ts:1001–1002` devolve `detalhe: r.entity_data` de cada etapa; brief:47 proíbe conteúdo ao Raí
  e brief:99 e :119 mandam o histórico para essa tabela. Conferido a favor: a ferramenta `query` do Raí não alcança
  `user_audit_log` (`team-agent/readonly.ts`, sem ocorrência), então o canal é só esse.
- **Encaminhamento:** sem pergunta. Trechos ao lado da versão no armazenamento; na auditoria só versão, contagem e
  autor.

### C9 — PROCEDE · médio
- **Razão:** a regra de conteúdo usada na prova deixa carregar imagem, vídeo e quadro de qualquer endereço https.
- **Evidência:** `previa-teste/previa.html`: `default-src https: data: 'unsafe-inline'; script-src 'unsafe-inline'
  https://contemmagia.com.br; connect-src 'none'`. GET na drb confirma GTM e o widget de chat na página, hoje
  barrados só por `script-src`.
- **Encaminhamento:** sem pergunta. Regra fechada (`default-src 'none'`, `frame-src 'none'`, `form-action 'none'`),
  posta pelo sistema antes do conteúdo. Mesma correção do C3: endereços vêm da página no ar, não de constante.
- **Promessa honesta:** "os rastreadores conhecidos não disparam", não "zero tráfego".

### C10 — PROCEDE · médio
- **Razão:** fora da tela cheia no computador, a prévia de hoje depende do link público que vai acabar.
- **Evidência:** `TeamAgentChat.tsx:178` abre outra janela no celular e no chat encaixado; `:200` e `:397` excluem
  esses modos do painel; `TeamAgentPreviaCelular.tsx:289` abre o endereço público; `mcp.ts:12–15` confirma o Slack
  agindo pela pessoa.
- **Encaminhamento:** sem pergunta ao dono; a decisão 1 dele (prévia só no app) já responde. Build 2 passa a cobrir
  celular e chat encaixado.
- **Peso do Slack:** nenhum dos 21 pedidos reais veio pelo Slack (`metadata.via = team_agent_team`: zero). Basta o
  Raí responder com o link do app; vai como linha de risco, não como build.

### C11 — PROCEDE · médio
- **Razão:** página nova não tem o que copiar do ar, e a troca com otimização continua usando a IA do servidor; o
  brief diz que essa rotina some e não delimita o que o build 6 desliga.
- **Evidência:** `medicao-drb.md:28–30` (criar página em 86 s e 42 s no mesmo dia); `pedidos-rai.mjs:106–108` trata
  página que ainda não existe; `controlador.mjs:255–262` otimiza na troca.
- **Pergunta ao dono (fica):** página nova continua nascendo pelo caminho de hoje, já pública no endereço novo?
  Recomendo sim nesta entrega, escrito como exceção conhecida, desde que `mover` e `trocar` saiam da conversa (C1).
  A ressalva da refutação procede: "caminho de hoje" termina no site, então não é "Publicar no fim".

### C12 — PROCEDE · médio
- **Razão:** copiar o rascunho da `_aprovacao` e reaplicar só os trechos novos na fonte da oficial deixa de fora a
  diferença que a cópia já tinha; o texto nunca bate.
- **Evidência:** só existe `drb_aprovacao`; `drb/index.html` tem "terá nas mãos" e `drb_aprovacao/index.html` tem
  "terá EM mãos" (contagem 1 e 1).
- **Correção à crítica:** falha para o lado seguro (recusa), não "publica pela metade", se a conferência de texto do
  brief:36 existir.
- **Pergunta ao dono (fica, só ele sabe):** a `drb_aprovacao` é publicada ou descartada antes de ligar o jeito novo?
  A regra sai do brief. A crítica não autoriza apagar a cópia.

### C13 — PROCEDE · médio
- **Razão:** o ajuste pedido no painel dá uma volta pelo Raí que não precisa; é o maior corte de tempo disponível.
- **Evidência:** `TeamAgentChat.tsx:297` só escreve "Na prévia da X: " no campo da conversa; `medicao-drb.md:10–12`
  mostra 7 s até registrar e mais 5 s até responder.
- **Pergunta ao dono (fica, muda o que se vê):** o ajuste digitado no painel vai direto ao editor? Recomendo sim,
  com a mesma função servindo o painel e a conversa.
- **Custo que a crítica não disse:** o painel ganha estados novos (editando, "não achei o trecho"), que pedem
  desenho antes. Os 7 a 12 s são de um pedido medido, não garantia.

### C14 — PROCEDE · baixo
- **Razão:** o brief não diz qual modelo o editor usa; a estimativa de 15 a 25 s depende disso.
- **Evidência:** configuração de IA por tela já existe (`_shared/ai-provider.ts:270`, `documento-ia/index.ts:38` e
  `:298`). O modelo do Raí citado na crítica não foi conferido no código.

### C15 — PROCEDE · baixo
- **Razão:** a rota do botão cabe na `team-agent`, que já tem rota de usuário com `traffic.edit`; a
  `site-pages-executor` é a porta da máquina.
- **Evidência:** `team-agent/index.ts:157–161`; `site-pages-executor/index.ts:45–48` (superfície `webhook`, chave
  do executor).

### C16 — PROCEDE · baixo
- **Razão:** o build 6 desliga o caminho antigo sem depender do 5, e a foto usa esse caminho até o 5.
- **Evidência:** brief:86–88 e :104.

### C17 — PROCEDE · baixo
- **Razão:** SVG aberto direto no endereço do site roda código no domínio da empresa.
- **Evidência:** `controlador.mjs:78` aceita `svg`. Dentro de `<img>` não roda; por isso baixo.

### C18 — PROCEDE · médio (era baixo)
- **Razão:** o brief não diz quando o rascunho nasce de novo nem de qual versão do ar ele saiu.
- **Evidência:** brief:20 só fala do "primeiro pedido"; `executor.sh:37–44` junta a main antes de cada rodada.
- **Por que sobe:** o caso da crítica (envio do Mac) é raro, mas o mesmo buraco aparece em uso normal. Depois de um
  Publicar, ou de um "volta como estava" (1 dos 21 pedidos reais), o próximo ajuste parte de um rascunho que não
  corresponde mais ao ar, e reaplicar os trechos falha num dos dois casos.
- **Encaminhamento:** regra de uma linha: o rascunho guarda a versão de origem e é apagado depois de publicar,
  desfazer ou descartar. Botão "descartar prévia" entra no build 2.

### C19 — PROCEDE · baixo
- **Razão:** a prova "saiu igual" compara larguras diferentes, e uma das duas fontes não carrega no quadro isolado.
- **Evidência:** abri as duas fotos, ambas 390 × 1700: `site.png` está cortada à direita (título termina em
  "TRADICIO") e quebra as linhas em outros pontos. GET na drb: Montserrat embutida, Nunito Sans por endereço
  (`assets/fonts/fcp-nunitosans.woff2`), que o ALVO mediu sem CORS.

### C20 — PROCEDE · baixo
- **Razão:** empresa sem site configurado consegue registrar pedido que ninguém pega.
- **Evidência:** SELECT em `app_company`: 3 empresas, 1 com `sales_page_domain`; `logic.ts:11` (`QUEUE_DAYS = 7`);
  `run.ts:959–980` não confere domínio nem chave.

### C21 — DERRUBADO · baixo
- **Razão:** "[teste]" é a marca do nome, exigida pela regra de teste em produção, não o endereço; e a saída
  recomendada não existe.
- **Evidência:** `ls` em cm-pages não acha nenhuma página de teste; usar página real fere "sem alterar dado
  existente" do `CLAUDE.md` do Raiz1. `run.ts:21` barra `[` só no endereço.
- **O que sobra:** criar a página de teste usa o caminho antigo, já tratado no C11.

### C22 — JÁ RESPONDIDO · baixo
- **Razão:** o brief já lista "servidor ray: serviço da campainha e código do cm-pages", e as unidades do systemd
  moram nesse código.
- **Evidência:** brief:131; `scripts/servidor/sistema/cm-pages-executor.timer`. O balde novo entra na lista se o C7
  for adotado; é consequência do C7, não lacuna de hoje.

### C23 — PROCEDE · baixo
- **Razão:** o brief não exige que cada "antes" apareça uma única vez no rascunho; trecho repetido muda o lugar
  errado.
- **Evidência:** brief:22–23. Conferi no ar 4 `data-cm-poster` e nenhum `poster`; não recontei as 632 e 634 marcas.

## O que sobra para o dono, vindo dos itens C

| Item | Pergunta | Recomendação |
|---|---|---|
| C1 | Arquivar, restaurar, desfazer e estrutura passam a pedir clique no painel? | Sim, um botão de confirmar para todos |
| C11 | Página nova continua nascendo pelo caminho de hoje nesta entrega? | Sim, como exceção escrita |
| C12 | A `drb_aprovacao` é publicada ou descartada antes de ligar o jeito novo? | Só ele sabe |
| C13 | O ajuste digitado no painel vai direto ao editor, sem o Raí? | Sim |

Sem pergunta (técnico ou já decidido por ele): C2, C3, C5, C6, C7, C8, C9, C10 e os baixos.
Consulta periódica (C4): não é regra nem pergunta agora; só vira ponto aberto se os caminhos por evento falharem.

## Observações de conferência

- A crítica diz ter lido `origin/main (7b2f52747)`. Esse é o topo da branch local `feat/core`; a main está em
  894987412. As linhas citadas batem com a main que li, com desvio de 1 a 4 linhas em alguns trechos.
- A refutação não avaliou C14 a C23; julguei esses só pelo código.
- Não acessei o servidor. O que depende dele está marcado como não conferido.
