# Refutação Claude: crítica do GPT à "Prévia livre"

14/12/2026. O Raiz1 foi lido pela `origin/main` (8949874125), o cm-pages direto na pasta e o banco só com SELECT. Fiz
GET em 5 páginas de https://contemmagia.com.br/ (drb, bce, mce, fsa, mpg). Não editei nenhum arquivo além deste.

**Placar dos 11 itens médios e altos:**
- **Procedem 8:** G1, G2, G3, G5, G6, G8, G11 e G10 em parte.
- **Caíram 3:** G4 e G9 já estavam respondidos, e G4 agora está medido; G7 é irrelevante.
- **Incertos:** nenhum.
- **Gravidade menor que a do GPT:** G1 e G3 caem de alto para médio; em G10 só procede a parte da autenticação.

### G1: PROCEDE (médio, não alto)
- **Evidência.** O SELECT em `pg_policies` dá o mesmo resultado do GPT: ler exige `projects.view`; gravar, mudar e apagar
  aceitam `projects.edit` ou `members.manage`, pelo 1º segmento do caminho.
- **Contagem por vínculo** (`user_company_roles` × `role_capability`, sem overrides):
  - 5 vínculos têm `traffic.edit`, e nenhum deles está sem `projects.view`. A porta de leitura não existe hoje.
  - 4 vínculos têm `projects.edit` sem `traffic.edit`. A porta de escrita existe: essas pessoas gravariam no rascunho sem
    poder pedir mudança de página.
- **Por que médio.** Quem passa por essa porta é da mesma empresa, e o que escreve fica na prévia. Só chega ao ar se o
  Publicar ler o arquivo (ver G3).
- **Correção mais simples.** A do GPT, uma policy nova por prefixo, exige migration de RLS e teste por papel. Sem RLS
  nenhuma:
  - o rascunho fica onde nenhuma policy de cliente alcança: um bucket privado sem policy ou um caminho cujo 1º segmento
    não é id de empresa;
  - o painel lê o rascunho pela edge, que já confere `traffic.edit` (handler `page-status`, superfície de usuário,
    `team-agent/index.ts:155–173`).

### G2: PROCEDE (médio; alto se o painel mantiver a sandbox de hoje)
- **Evidência.**
  - `pagina-html-node.tsx:53–54` libera popups que escapam da sandbox, downloads, formulários e modais. Em `:80–81`, o
    `srcDoc` entra cru.
  - O painel que o build 2 altera usa hoje `sandbox="allow-scripts allow-same-origin allow-forms"`
    (`TeamAgentPreviaCelular.tsx:338`). Isso está certo para uma URL de outro domínio. Se o `src` virar `srcDoc` e o
    `allow-same-origin` ficar, a página passa a rodar na origem do app, com acesso à sessão.
  - O GTM volta na montagem (`estatico.py:254,282`). A drb servida traz o id do GTM e nenhum `<script src>` externo: o
    GTM entra por um trecho de código embutido.
  - A prova do ALVO bloqueou só `connect-src`. Passam o pixel carregado como imagem (`img-src`) e o clique em "Comprar",
    que leva o quadro até o checkout, onde há pixel próprio.
- **Correção.** A do GPT está certa no conteúdo. A forma mais simples:
  - sandbox só com `allow-scripts`;
  - tirar o bloco do GTM ao gravar o rascunho;
  - CSP no topo do head: `script-src 'unsafe-inline'` sem hosts; imagem, fonte, estilo e mídia só do domínio de venda;
    `connect-src 'none'`;
  - link que não navega (sem `allow-popups` nem `allow-top-navigation`).
- **Prova.** Uma rodada de script que conta as requisições e clica no botão de compra.

### G3: PROCEDE (médio, não alto)
- **Evidência.** `pedidos-rai.mjs:142–155` compara só o texto visível e os links `pay.*`. Passam sem alarme: troca do `src`
  de uma imagem, `display:none` e `onclick`. O brief não define "versão aprovada" e não fixa no clique a revisão que a
  pessoa viu (Como fica, item 4).
- **Por que médio.** Todas as travas (código, link, escopo) continuam valendo para o que vai ao ar. O furo é de
  fidelidade, dentro da mesma empresa e da mesma permissão, e a corrida exige duas pessoas na mesma página.
- **Correção mais simples.** A do GPT (hashes dos recursos, manifesto estendido) é mais do que precisa. Basta:
  - cada ajuste grava um arquivo novo e imutável, o padrão que já existe em `pagina-html-node.tsx:61` ("substituir grava
    caminho novo");
  - o Publicar leva o id dessa revisão, e o executor aplica os trechos daquela revisão;
  - o executor compara o corpo inteiro do build com o corpo do rascunho, não só texto e links.
- **Viabilidade.** O G4 mede que o corpo servido é o corpo da fonte mais as inserções da montagem. A comparação de corpo
  só precisa descontar o que o Cloudflare troca (e-mail ofuscado). Isso ainda precisa ser provado no build 3.

### G4: CAI (JÁ RESPONDIDO, e agora medido)
- **Medição.** Comparei o corpo da página no ar com o corpo do `index.html` da fonte (GET + difflib), em caracteres do
  corpo-fonte que aparecem na mesma ordem no corpo servido:

  | Página | Preservados | O que muda |
  |---|---|---|
  | drb | 69.305 de 69.305 | 5 inserções: 4× `data-cm-` antes de `poster` e 1 script no fim |
  | mce | 100% | — |
  | mpg | 100% | — |
  | bce | 90.675 de 90.684 | some um `<h1></h1>` vazio |
  | fsa | 47.260 de 47.304 | e-mail ofuscado pelo Cloudflare |

  Os 165 trechos de texto da drb com 20 ou mais caracteres existem iguais na página servida.
- **Conclusão.** Um "antes → depois" tirado do corpo servido acha o mesmo trecho na fonte, salvo quando toca um desses
  pontos. Esse caso o brief já cobre ("Riscos para decidir", item 2: o Publicar recusa e diz qual trecho).
- **Correção.** A do GPT (base canônica nova e operações estruturadas) não é a mais simples. Basta exigir que o "antes"
  ocorra uma vez só, no rascunho e na fonte. Foto (srcset, otimização) fica no build 5, cujo desenho ainda está aberto.

### G5: PROCEDE (alto)
- **Evidência.**
  - Hoje não existe conferência de código novo: buscar `<script`, `onclick` e `javascript:` em `pedidos-rai.mjs` e
    `controlador.mjs` não acha nada.
  - `controlador.mjs:78–79` aceita js, html e svg.
  - O detector de link só reconhece `https?://pay.*` (`pedidos-rai.mjs:41,112`), e o nível dono pula a conferência
    (`:204`).
  - Um `onclick="location='…'"` contorna a trava do link. A promessa do brief, "nenhum código novo entra", não tem peça
    que a cumpra.
- **Correção mais simples.** A do GPT, uma lista de operações permitidas, é mais pesada. Mais simples, e independente do
  editor, é conferir no Publicar que o código da página não mudou:
  - os mesmos blocos `<script>` e os mesmos atributos `on*`;
  - nenhum `iframe`, `object`, `embed`, `form`, `meta refresh` ou `base` novo, e nenhum `javascript:`;
  - link de compra conferido pelo `link_active`, que já existe (`site-pages-executor/index.ts:137–154`), sem o salto do
    dono.

  São uma função e um teste.

### G6: PROCEDE (alto, mas o conserto não pede build a mais)
- **Evidência.**
  - O build 6 lista só "skill, docs". O código continua oferecendo "direto no ar" (`run.ts:945`), e um `alterar` na
    oficial publica a oficial (`pedidos-rai.mjs:94–97`). A decisão 3 do dono ficaria só no texto.
  - Até o build 5, a foto pelo caminho antigo gera uma `_aprovacao` pública ao lado do rascunho privado. O Publicar
    reaplica os trechos na fonte e não leva essa foto.
- **Correção mais simples que a do GPT.**
  - Tirar o `alterar` na oficial e o "direto no ar" no build 1, que já mexe em `run.ts`, e no build 3, que já mexe em
    `pedidos-rai.mjs`.
  - O build 6 passa a depender do 5: o caminho novo só chega à equipe com a foto já no rascunho.
  - A migração da `_aprovacao` pendente já está no brief (Como fica, item 1).

### G7: CAI (IRRELEVANTE)
- **Evidência.**
  - O brief não propõe uma segunda cadeia de publicação. O Publicar de hoje já chama `./publicar.sh <slug>`
    (`pedidos-rai.mjs:444`), que faz `preparar.py --reusar` e o snapshot (`publicar.sh:179–193`).
  - A premissa de que os 27 s de montagem estão no Publicar é errada: eram a IA montando a própria cópia
    (`medicao-drb.md:16`).
  - Importar, publicar e fazer push levou 6 s (`medicao-drb.md:19–20`). O desfazer, sem IA, levou 7 s de "em execução"
    a "publicado" (`medicao-drb.md:29`).
- **Correção.** O `--build` com um artefato do Storage não é mais simples que o `publicar.sh <slug>` de hoje.
- **Achado de velocidade.** O Publicar sem IA leva uns 7 s depois de pego, mais uns 7 s fixos do git fetch (VEREDITO
  anterior, seção 5). A estimativa do brief, 40–60 s, está alta: com o despertar resolvido, deve ficar perto de 15–20 s
  (estimativa).

### G8: PROCEDE (médio)
- **Evidência.**
  - `executor.sh:14–15` (`flock -n … || exit 0`) e um pedido por rodada (`:3`, `:67–69`): acordar o executor ocupado não
    faz nada. Sem o relógio, o pedido fica parado.
  - O tribunal anterior já recomendou "olhar a fila antes do git fetch e esvaziar a fila na mesma rodada"
    (`paginas-rapidas-20261214-1820/VEREDITO.md:80`). O brief perdeu isso.
- **Correção mais simples que a do GPT e que a do brief.** Sem serviço novo e sem porta aberta no servidor:
  - o executor esvazia a fila em laço;
  - consulta `pendentes` antes do `git fetch`;
  - o relógio cai de 2 min para uns 10 s (`OnUnitInactiveSec`), usando a op `pending`, que já existe
    (`site-pages-executor/index.ts:86–95`).
- **Custo e ganho.** Cerca de 8,6 mil consultas leves por dia e espera média de uns 5 s. O build 4 some, e não se abre
  porta nova num servidor onde o Raí do dono é administrador.

### G9: CAI (JÁ RESPONDIDO)
- **Evidência.**
  - O brief manda ao editor o "corpo da página, uns 70 mil caracteres", não os 234 KB.
  - Medido: o corpo servido da drb tem 70.856 caracteres, e 64.421 sem script e style. Os 234 KB vêm do CSS embutido no
    head.
  - Os tempos já constam como estimativa ("Não provado"). "O Raí recebe só N trechos" já está em "Por que o Raí não lê a
    página".
- **Correção.** Blocos com identificador e operações estruturadas são mais peças que um "antes → depois" com ocorrência
  única.
- **Ganhos pequenos que valem:**
  - mandar o corpo sem script e style (cerca de 10% menor);
  - o painel recarregar quando o rascunho é gravado, sem esperar a resposta final do Raí. O andamento já é consultado a
    cada 5 s (`andamentoDaPagina.ts:29`).
- **Texto a alinhar.** O build 1 fala em "ação nova" e o Reuso em "estende a `pedir_pagina`".

### G10: PROCEDE EM PARTE (médio, só a autenticação)
- **Procede.** O build 3 põe o Publicar da pessoa na edge `site-pages-executor`. Ela é de superfície `webhook`, com a
  chave da máquina (`index.ts:46–52`), e não autentica um clique. O lugar certo já existe: o handler de usuário
  `page-status` do `team-agent`, com `traffic.edit` (`team-agent/index.ts:155–173`). O Publicar vira um POST ali que
  grava o pedido na fila, e a máquina continua só com a chave dela.
- **Cai.**
  - O domínio já tem fonte configurada: `app_company.sales_page_domain` (SELECT: 1 de 3 empresas preenchida, a Contém
    Magia).
  - A slug já é validada (`run.ts:964`).
  - O redirecionamento é detalhe de implementação: `fetch` com `redirect: "manual"` e o host conferido.
- **Correção.** A do GPT está certa. A mais simples é reaproveitar esse handler.

### G11: PROCEDE (médio)
- **Evidência.**
  - "Volta como estava" só desfaz a última **troca**: `SKILL.md:54–58` e `controlador.mjs:308–331`. A recusa por formato
    está em `pedidos-rai.mjs:294`, e o `desfazer` só devolve o que a troca mudou (`:213–216`).
  - Um Publicar feito como `alterar` na oficial não seria desfeito. A frase do brief "continua funcionando" não foi
    conferida.
- **Correção mais simples que a do GPT.**
  - O commit do Publicar sai no formato que o `voltar` já desfaz, ou o seletor de commit passa a aceitar "o último
    Publicar da página". Reusa `voltarArquivos` (`controlador.mjs:297`); a versão anterior já está no Git.
  - A prova final publica e depois volta.
  - "[teste]" vai no nome, não na slug (`pedidos-rai.mjs:34`).

## Desenho que sobra depois da refutação
1. **Build 1:**
   - a `pedir_pagina` estendida e o editor sem ferramenta;
   - o rascunho imutável por revisão, onde nenhuma policy de cliente alcança;
   - fim do "direto no ar" em `run.ts`.
2. **Build 2:**
   - o painel em `srcDoc`, com sandbox só `allow-scripts`, CSP e o GTM retirado;
   - leitura do rascunho e Publicar pelo handler `page-status`, com `traffic.edit`.
3. **Build 3, o Publicar:**
   - fixado na revisão vista;
   - código da página igual ao de antes;
   - link de compra conferido no `link_active` para todos, inclusive o dono;
   - corpo do build comparado com o do rascunho;
   - commit que o "volta como estava" desfaz.
4. **Também no build 3, o executor:** esvazia a fila, consulta `pendentes` antes do fetch, relógio de uns 10 s. O build
   4, a campainha, sai.
5. **Builds 5 e 6:** o 5 (foto) fica; o 6 (skill e docs) passa a depender do 5.
6. **Tempos esperados (estimativa):** ajuste pelo editor sem a fila; Publicar perto de 15–20 s, contra os 40–60 s do
   brief.
