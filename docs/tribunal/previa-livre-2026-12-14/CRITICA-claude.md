# CRÍTICA — Claude (tribunal modo documento, 14/12/2026)

Documento: `/Users/raphaelmartins/orca/projects/cm-pages/docs/BRIEF-previa-livre-2026-12-14.md`.
Raiz1 lido em `origin/main` (7b2f52747); cm-pages na pasta (e0be9fa); banco só com SELECT; site só com GET.

Contagem: 3 altos, 10 médios, 10 baixos.

---

### C1
- **Tipo:** ponto cego · risco de segurança
- **Gravidade:** alto
- **Trecho:** "Publicar. O botão chama o sistema direto: não manda mais uma frase para o Raí" e "O 'direto no ar' acaba".
- **Por que importa:** o brief só tira do Raí o `alterar` direto no ar. Continuam no Raí `trocar`, `promover`,
  `arquivar`, `mover`, `restaurar`, `desfazer` e `estrutura`, que mudam o site no ar. Também continua a regra da skill
  "Aprovo a X_aprovacao → trocar". Assim, uma conversa ainda publica sem o clique, inclusive uma conversa que recebeu
  ordem escondida (G17). A trava não fica "só no Publicar". O uso real é grande: dos 21 pedidos reais em 12 dias,
  12 não eram `alterar`.
- **Evidência:**
  - `run.ts:20` (`PAGE_KINDS`) e `run.ts:940–953`;
  - `docs/ray-ferramentas/skills/paginas-do-site/SKILL.md:41–42`;
  - SELECT `user_audit_log` com `via=team_agent`: alterar 9, promover 3, arquivar 3, mover 2, trocar 2, estrutura 1,
    desfazer 1.
  - Hoje o servidor não distingue clique de conversa: `site-pages-executor/index.ts:97–107` só devolve o nível de quem
    pediu.
- **Pergunta ao dono:** tudo o que muda o site no ar passa a sair só por clique no painel?
  - Recomendo **sim**. O Raí só mexe na prévia e lê o andamento.
  - "Publicar" e "Voltar como estava" viram botões do painel.
  - `arquivar`, `mover`, `restaurar` e `estrutura` saem do Raí ou entram como pendentes que só andam com o clique.
  - O servidor recusa o pedido de publicação que não venha da rota do painel.

### C2
- **Tipo:** risco de segurança
- **Gravidade:** alto
- **Trecho:** "Prévia isolada. Candidato existente: o quadro sem acesso à sessão de `pagina-html-node.tsx`. Serve; o mesmo
  padrão vai para o painel `TeamAgentPreviaCelular.tsx`."
- **Por que importa:**
  - O quadro de hoje no painel tem `allow-same-origin`. Se o build 2 trocar `src` por `srcDoc` e mantiver o atributo,
    o script do rascunho roda na origem do app e lê a sessão de quem abre a prévia, inclusive do dono, que é administrador
    da plataforma.
  - Como qualquer pessoa com `traffic.edit` escreve o rascunho pelo editor, isso dá a qualquer uma delas o acesso de quem
    abrir a prévia.
  - O "mesmo padrão" do `pagina-html-node` também traz `allow-popups-to-escape-sandbox`, `allow-forms`, `allow-modals` e
    `allow-downloads`. Com eles, os 7 botões de compra da drb (`target=_blank`) abrem o checkout de verdade fora do
    isolamento e disparam o rastreamento dele.
- **Evidência:**
  - `TeamAgentPreviaCelular.tsx:333–338` tem `sandbox="allow-scripts allow-same-origin allow-forms"`;
  - `pagina-html-node.tsx:53–54`;
  - GET em https://contemmagia.com.br/drb/ mostra 7 links para `pay.contemmagia.com.br`, todos `target="_blank"`;
  - a prova do brief usou só `allow-scripts` (`previa-teste/previa.html`, primeira linha).
- **Pergunta ao dono:** nenhuma, é técnica. Recomendo pôr em "Não pode acontecer" do build 2, com teste, que o
  `sandbox` seja exatamente `allow-scripts`.

### C3
- **Tipo:** premissa não verificada · contradição
- **Gravidade:** alto
- **Trecho:** "O que continua travado (só no Publicar) … nenhum código novo entra; o que vai ao ar tem o mesmo texto
  visível e os mesmos links da versão aprovada".
- **Por que importa:**
  - **A trava não existe.** Hoje não há nenhuma conferência de código dentro do HTML. Para `.html`, `.json` e `.js`,
    só se confere o link de compra. `<script>`, `on*=`, `<iframe>` e `javascript:` passam.
  - **A outra conferência não substitui.** Ela compara o que vai ao ar com o rascunho aprovado. Se o código já veio no
    rascunho, a comparação passa.
  - **Ela é a barreira principal.** Com "qualquer pessoa mexe", é ela que segura tudo, e o brief não a define.
- **Evidência:**
  - `pedidos-rai.mjs:233–247`: o executável é só o arquivo (`EXECUTAVEL`, linha 109); `.html` só passa por
    `conferirLinks`, linha 250.
  - `tribunal/paginas-rapidas-20261214-1820/CONFERENCIA-claude.md:26`.
- **Pergunta ao dono:** nenhuma, é técnica. Recomendo definir no build 3 uma regra de igualdade:
  - o conjunto ativo da página nova tem de ser idêntico ao da página no ar: `<script>` (src e conteúdo),
    atributos `on*`, URLs `javascript:`, `iframe`, `object`, `embed`, `form`, `meta refresh`, `base` e folha de estilo
    externa;
  - mídia nova só do domínio do site ou do armazenamento de mídia já usado (`storage.googleapis.com`);
  - qualquer diferença segura para o dono.

### C4
- **Tipo:** simplificação possível · risco de segurança
- **Gravidade:** médio
- **Trecho:** "Campainha: um serviço pequeno no servidor recebe o aviso de pedido novo e acorda o programa na hora, sem
  relógio e sem vigiar a cada N segundos".
- **Por que importa:**
  - O serviço que "recebe o aviso" abre uma porta de entrada na máquina que guarda a senha do FTP e a chave do
    Cloudflare. O tribunal anterior marcou isso como porta nova.
  - O brief descarta consultar a cada N segundos sem dar motivo.
  - Um laço que consulta `pending` a cada 3 s, só com saída para a internet, tira o build 4 inteiro: nenhum serviço,
    nenhuma porta e nenhuma credencial de aviso nova.
  - A espera média fica em ~1,5 s. O custo é ~29 mil chamadas por dia; com 5 s, ~17 mil, como no VEREDITO.
  - Hoje o executor faz `git fetch` antes de olhar a fila. Basta olhar a fila primeiro.
- **Evidência:**
  - `cm-pages-executor.timer` com `OnCalendar=*:0/2`;
  - `executor.sh:37` (fetch) antes de `:57` (pendentes);
  - `CONFERENCIA-claude.md:53–54`;
  - `VEREDITO.md` seção 2, item 3.
- **Pergunta ao dono:** pode trocar a campainha por uma consulta a cada 3 s? Recomendo **sim**: um build a menos e nenhuma
  porta aberta no servidor.

### C5
- **Tipo:** premissa não verificada · ganho de velocidade
- **Gravidade:** médio
- **Trecho:** "Publicar: cerca de 40 a 60 s, sem IA" e "Na medição do tribunal, a montagem do site levou 27 s".
- **Por que importa:**
  - **Os 27 s não são do Publicar.** Foram a IA do servidor montando uma cópia dentro da área isolada dela.
  - **A cauda sem IA já foi medida.** Leva 6 s: montagem, FTP, limpeza do Cloudflare, commit e push. O "desfazer",
    que não usa IA, levou 7 s.
  - **Tempo esperado:** ~3 s de espera mais ~7 s, ou seja, ~10 s.
  - **Pior caso:** até +45 s quando a conferência no ar repete por causa do cache.
  - **Efeito:** a estimativa do brief, 4 a 6 vezes maior, distorce a decisão do dono.
- **Evidência:**
  - `medicao-drb.md:16,20,29`;
  - `VEREDITO.md` "G8 × G11 × C18 — PROVADO PELOS DOIS";
  - `controlador.mjs:188` (`setTimeout 15000`).
- **Pergunta ao dono:** nenhuma. Recomendo corrigir a tabela "O que o dono nota" para ~10 s.

### C6
- **Tipo:** caso de borda · simplificação possível
- **Gravidade:** médio
- **Trecho:** "Duas pessoas ajustando a mesma prévia ao mesmo tempo: vale o último ajuste" e "o que vai ao ar tem … os
  mesmos links da versão aprovada".
- **Por que importa:**
  - **Versão não fixada.** "Versão aprovada" não está presa a nada. Se A clica em Publicar enquanto B ajusta, sai uma
    versão que A não viu.
  - **Ajuste perdido.** Dois ajustes simultâneos sobre a mesma base gravam por cima um do outro. Os trechos de um somem
    do rascunho, mas ficam no histórico, e o Publicar recusa sem explicar.
  - **Solução simples.** Cada ajuste grava um arquivo novo e imutável (`v{n}.html` com `upsert:false`, que falha se
    já existe). O Publicar envia o `n` visto e o servidor publica só esse `n`, se ainda for o último. Isso dá trava
    contra corrida, "publica o que viu" e histórico, sem tabela nova.
- **Evidência:**
  - `VEREDITO.md` seção 5 "Prender a aprovação à versão vista" (em aberto);
  - `documentoPaginaHtml.ts:45–50` já grava caminho novo com `upsert:false`.
- **Pergunta ao dono:** o Publicar põe no ar exatamente a versão que a pessoa está vendo e recusa se alguém ajustou
  depois? Recomendo **sim**.

### C7
- **Tipo:** risco de segurança · contradição
- **Gravidade:** médio
- **Trecho:** "Rascunho. Candidato existente: o bucket privado `pm-documentos` … será reusado, no caminho
  `{empresa}/paginas/{slug}/`." e "Quem não tem essa permissão continua sem poder."
- **Por que importa:**
  - O `pm-documentos` deixa gravar, trocar e apagar quem tem `projects.edit` ou `members.manage`, e ler quem tem
    `projects.view`. Não olha `traffic.edit`.
  - Quem só tem `projects.edit` sobrescreve o rascunho direto pela API do Storage, sem passar pelo editor, e o publicador
    vê esse conteúdo como prévia.
- **Evidência:** SELECT em `pg_policies` de `storage.objects`: `tb_pm_documentos_insert/update/delete` com
  `companies_where_i_can('projects.edit') ∪ ('members.manage')`; `tb_pm_documentos_select` com `projects.view`.
- **Pergunta ao dono:** nenhuma, é técnica. Recomendo:
  - um bucket privado próprio, sem nenhuma permissão para o app;
  - gravação e leitura só pela edge, com a regra `traffic.edit` que a rota de andamento já usa
    (`team-agent/index.ts:156–161`).

### C8
- **Tipo:** risco de segurança
- **Gravidade:** médio
- **Trecho:** "Histórico. Reusa o `user_audit_log`" e "O Raí recebe só 'prévia alterada, N trechos' e nada do conteúdo".
- **Por que importa:** a ferramenta `pedido_pagina_status` do Raí devolve `historico` com o `entity_data` inteiro de
  cada etapa. Se os trechos "antes → depois", que contêm texto da página, forem gravados ali, o Raí lê o conteúdo da
  página e reabre o canal do G17.
- **Evidência:** `team-agent/run.ts:992–1003`, `detalhe: r.entity_data`.
- **Pergunta ao dono:** nenhuma. Recomendo guardar os trechos junto das versões no armazenamento. No registro de
  auditoria ficam só a versão, quantos trechos e quem fez.

### C9
- **Tipo:** risco de segurança
- **Gravidade:** médio
- **Trecho:** "O painel mostra o rascunho isolado … O rastreamento (Google Tag Manager) não dispara."
- **Por que importa:**
  - A CSP da prova é `default-src https: data: 'unsafe-inline'; … connect-src 'none'`. Imagem, vídeo e quadro de
    **qualquer** domínio https carregam.
  - Um rascunho pode embutir `<iframe src="https://…">` com uma tela falsa de login dentro do painel do app, para
    pescar a senha de quem revisa.
  - Também pode embutir uma imagem-pixel que avisa terceiros de quem abriu.
  - O GTM só é barrado porque `script-src` limita ao domínio do site. Basta isso mudar e ele volta.
- **Evidência:**
  - cabeçalho do `previa-teste/previa.html`;
  - mídia da drb: imagens relativas e vídeos em `storage.googleapis.com`; o widget de chat `widgets.leadconnectorhq.com`
    hoje é barrado só por `script-src`.
- **Pergunta ao dono:** nenhuma. Recomendo esta CSP:
  - `default-src 'none'`;
  - `img-src`, `font-src` e `style-src`: domínio do site, `data:` e `'unsafe-inline'`;
  - `media-src`: domínio e `storage.googleapis.com`;
  - `script-src`: `'unsafe-inline'` e o domínio;
  - `frame-src 'none'` e `connect-src 'none'`.

### C10
- **Tipo:** ponto cego
- **Gravidade:** médio
- **Trecho:** "Ver a prévia … só no painel do app (no computador ou no celular), com login" e "no celular, pelo app".
- **Por que importa:**
  - **No celular e no encaixado:** o painel só existe em tela cheia. Nesses modos o app abre o link público em outra
    janela e o painel tem "abrir em nova aba". Sem link público, tudo isso morre.
  - **No Slack:** quem pede pelo Slack não tem painel nenhum. O Raí age pela pessoa ligada ao Slack.
  - **Efeito:** o build 2 precisa de uma tela cheia no celular, e o Raí precisa mandar um link do app que abre a
    prévia, no lugar do link público.
- **Evidência:**
  - `TeamAgentChat.tsx:176–181`, `:200` e `:397` (`!compacto && !isMobile`);
  - `TeamAgentPreviaCelular.tsx:289`;
  - `team-agent/mcp.ts:13`.
- **Pergunta ao dono:** quem pede pelo Slack recebe um link que abre a prévia no app? Recomendo **sim**, e a mesma
  prévia em tela cheia no celular.

### C11
- **Tipo:** ponto cego · contradição
- **Gravidade:** médio
- **Trecho:** "Somem a fila, o relógio de 2 minutos e a rotina da IA do servidor" e "o sistema copia a página do jeito que
  está no ar".
- **Por que importa:**
  - **Página nova:** não há o que copiar. Em 14/12 houve dois pedidos de "criar página", de 86 s e 42 s.
  - **Troca com otimização:** continua usando a IA do servidor, que levou 105 s.
  - **Efeito:** a IA do servidor não some. O brief não diz como página nova nasce nem o que o build 6 pode desligar.
- **Evidência:** `medicao-drb.md:29`; `controlador.mjs:255–262` (otimização na troca).
- **Pergunta ao dono:** página nova continua pelo caminho de hoje, com a IA do servidor e o Publicar no fim? Recomendo
  **sim** por ora. São poucas, e o build 6 desliga só o ajuste pela `_aprovacao`.

### C12
- **Tipo:** contradição
- **Gravidade:** médio
- **Trecho:** "Se a página tiver uma `_aprovacao` pendente, a cópia sai dela."
- **Por que importa:**
  - Só existe uma, a `drb_aprovacao`. É justamente a página da prova final.
  - O rascunho tirado dela traz as diferenças que ela já tem em relação à `drb`. O Publicar reaplica só os trechos novos
    na fonte da `drb`.
  - Então o texto visível nunca bate com o aprovado, e o Publicar recusa sempre. Ou publica pela metade, se a
    conferência for frouxa.
- **Evidência:** `ls *_aprovacao` em cm-pages dá só `drb_aprovacao` (commit de 14/12); a regra de reaplicação está no
  build 3 do brief.
- **Pergunta ao dono:** a `drb_aprovacao` é publicada ou descartada antes de ligar o novo jeito? Recomendo resolver
  uma vez e apagar essa regra do brief.

### C13
- **Tipo:** ganho de velocidade · simplificação possível
- **Gravidade:** médio
- **Trecho:** "O Raí entrega o pedido a um editor … Prévia no painel … atualiza quando o Raí termina de responder".
- **Por que importa:**
  - O ajuste passa por duas IAs: o Raí entende e chama a ação (7 s medidos), o editor trabalha e o Raí responde de novo.
  - Hoje o botão "Pedir ajuste" do painel só escreve "Na prévia da drb: " no campo do chat.
  - Se o campo do painel chamar o editor direto, cada ajuste perde de 7 a 12 s, a prévia atualiza na hora, e o caminho
    página → Raí deixa de existir.
  - A ação do Raí continua para quem pede pela conversa.
- **Evidência:** `TeamAgentChat.tsx:297`; `medicao-drb.md:10–12`.
- **Pergunta ao dono:** o ajuste digitado no painel vai direto ao editor, sem passar pelo Raí? Recomendo **sim**.

### C14
- **Tipo:** premissa não verificada · ganho de velocidade
- **Gravidade:** baixo
- **Resumo:** "provedor de IA da empresa" não diz qual modelo. Um modelo que raciocina antes de responder (o do Raí é
  GPT-6.2 Sol médio), lendo 70 mil caracteres, passa dos 15–25 s estimados. Recomendo usar o padrão de modelo por tela
  da `documento-ia` (`documento-ia/index.ts:38,298`), com um modelo rápido.

### C15
- **Tipo:** reaproveitamento ignorado
- **Gravidade:** baixo
- **Resumo:** a rota do botão Publicar cabe nas rotas de usuário da `team-agent`, que já conferem `traffic.edit` sozinhas
  (`index.ts:156–161`). A `site-pages-executor` é a porta da máquina, aberta só pela chave do executor
  (`site-pages-executor/index.ts:45–48`).

### C16
- **Tipo:** contradição
- **Gravidade:** baixo
- **Resumo:** o build 6 depende de 2, 3 e 4, mas a pergunta 4 diz que a foto segue pelo caminho de hoje até o build 5.
  O build 6 precisa depender também do 5.

### C17
- **Tipo:** risco de segurança
- **Gravidade:** baixo
- **Resumo:** no build 5, a foto nova só pode ser png, jpg ou webp. O SVG carrega código, e o importador aceita `svg`
  (`controlador.mjs:78`).

### C18
- **Tipo:** caso de borda
- **Gravidade:** baixo
- **Resumo:** se a página no ar mudar depois do rascunho (um envio feito do Mac), o Publicar recusa sem saída. Recomendo
  guardar o registro da versão de onde o rascunho saiu e dar o botão "descartar prévia".

### C19
- **Tipo:** premissa não verificada
- **Gravidade:** baixo
- **Resumo:** a "prova já feita" não compara larguras iguais. O `site.png` está cortado à direita e quebra as linhas em
  outros pontos. A fonte Nunito Sans vem de outro endereço sem CORS e cai no quadro isolado; só a Montserrat está
  embutida. Refazer a comparação a 390 px nos dois.

### C20
- **Tipo:** caso de borda
- **Gravidade:** baixo
- **Resumo:** só 1 das 3 empresas tem `sales_page_domain`. Esconder o Publicar de empresa sem chave de executor; hoje o
  pedido dela fica 7 dias parado na fila.

### C21
- **Tipo:** ponto cego
- **Gravidade:** baixo
- **Resumo:** a prova final cria uma página "[teste]", mas criar página não está no fluxo novo e `[` não passa na regra do
  endereço (`run.ts:21`). Usar uma página de teste que já existe.

### C22
- **Tipo:** ponto cego
- **Gravidade:** baixo
- **Resumo:** "Efeitos em produção" não lista a troca do relógio e da unidade do systemd nem o bucket novo, se for
  adotado.

### C23
- **Tipo:** caso de borda
- **Gravidade:** baixo
- **Resumo:** a premissa de reaplicar na fonte se confirma: o corpo da drb tem 632 marcas na fonte e 634 no ar, e as
  diferenças são só 4 `poster` → `data-cm-poster` e 2 scripts. Falta exigir, já no ajuste, que cada "antes" apareça uma
  única vez no rascunho.

---

## Desenho mais simples que eu recomendo

1. **Rascunho e editor, na edge `team-agent`.**
   - Rotas de usuário `GET /page-draft` e `POST /page-edit`, com `capability: traffic.edit`.
   - Bucket privado próprio, sem permissão para o app.
   - Versões imutáveis `v{n}.html`, com os trechos ao lado.
   - O Raí ganha uma ação que chama a mesma função e devolve só `{versão, n trechos}`.
2. **Painel.**
   - `srcDoc`, `sandbox="allow-scripts"` e a CSP fechada de C9.
   - Campo de ajuste ligado direto ao editor.
   - Tela cheia no celular e link do app para quem pede pelo Slack.
3. **Publicar, rota `POST /page-publish {slug, versão}`.**
   - O pedido nasce marcado como vindo do painel.
   - O servidor reaplica os trechos daquela versão na fonte e confere três coisas: o conjunto ativo igual ao do ar,
     o link de compra e o texto visível igual ao da versão.
   - O servidor recusa publicação que não venha do painel.
   - O Raí perde os tipos que mudam o site no ar.
4. **Executor.** Um laço que olha `pending` a cada 3 s antes do `git fetch`. Substitui o relógio; nenhum serviço novo.
5. **Foto nova**, só png, jpg ou webp.
6. **Fim do caminho antigo** (skill e docs), depois do 5. A IA do servidor fica para página nova e troca com otimização.

**Sai:** a campainha, o `user_audit_log` como depósito de conteúdo e a regra da `_aprovacao`, resolvida uma vez.

**Tempo esperado (estimativa):** ajuste pelo painel ~8–15 s com modelo rápido; Publicar ~10 s (cauda medida de 6–7 s
mais ~3 s de espera).
