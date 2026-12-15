# VEREDITO — "Prévia livre, trava só no Publicar" (tribunal modo documento, 14/12/2026)

Juiz em contexto limpo. Raiz1 lido em `origin/main` (894987412; a main andou para c9c253ff7 durante a sessão, ver
o fim); cm-pages na pasta (e0be9fa); banco só com SELECT; site só com GET em https://contemmagia.com.br/drb/. Cada
item foi conferido no código, sem contar votos. O servidor não foi acessado: o que depende dele está marcado como
"a provar".

## Em linguagem simples

- A ideia se sustenta: prévia guardada no sistema, trava só no Publicar. Nenhum crítico derrubou o rumo.
- Três furos sérios precisam entrar no brief antes de construir:
  1. A conversa com o Raí ainda consegue pôr conteúdo no ar sem clique, por caminhos que nenhum build fecha.
  2. O quadro da prévia, copiado do jeito que está hoje, deixaria a página ler o login de quem a abre.
  3. A conferência "nenhum código novo entra" não existe hoje, e o brief conta com ela.
- Publicar já leva 6 a 7 s medidos depois de pego, não 40 a 60 s. O tempo que sobra está em acordar o programa.
- Acordar sem vigiar e sem abrir porta tem caminho: o servidor liga para fora e fica ouvindo um canal de avisos.
  Falta provar no servidor.
- Os dois críticos do lado Claude propuseram consulta periódica (a cada 3 s e a cada 10 s). Isso contraria a fala do
  dono de 14/12 e não entrou no desenho.

## 1. Veredito por item

Contagem dos 34 itens: **PROCEDE 29, JÁ RESPONDIDO 3, DERRUBADO 2.**
Depois de fundir as duplicatas sobram 21 achados que procedem: **3 altos, 11 médios, 7 baixos.**

| Item | Veredito | Gravidade | Razão em uma linha |
|---|---|---|---|
| C1 ≡ G6 | PROCEDE | alto | Nenhum build tira da conversa os tipos que publicam; o build 6 é só texto (`run.ts:20`, `:959–980`; `pedidos-rai.mjs:90–97`) |
| C2 ≡ G2 | PROCEDE | alto | O quadro do painel tem `allow-same-origin` (`TeamAgentPreviaCelular.tsx:338`) e o "modelo" deixa abrir janela fora do isolamento (`pagina-html-node.tsx:53–54`) |
| C3 ≡ G5 | PROCEDE | alto | Não há conferência de código dentro do HTML; o detector de link só enxerga `pay.*` e o nível dono pula (`pedidos-rai.mjs:41`, `:204`, `:240–246`) |
| C4 ≡ G8 | PROCEDE em parte | médio | Campainha sem mecanismo; aviso com o executor ocupado se perde (`executor.sh:15`, um pedido por rodada). Consulta periódica: respondida pelo dono |
| C5 | PROCEDE | baixo | Os 27 s eram a IA montando; a cauda sem IA mede 6 a 7 s (`medicao-drb.md:16`, `:19–20`, `:29`) |
| C6 ≡ G3 | PROCEDE | médio | "Versão aprovada" não está presa a nada, e a comparação só vê texto e links `pay.*` (`pedidos-rai.mjs:142–155`) |
| C7 ≡ G1 | PROCEDE | médio | As regras do `pm-documentos` não olham `traffic.edit`: 4 vínculos gravam ali sem poder pedir página (SELECT) |
| C8 | PROCEDE | médio | A ferramenta de andamento devolve `entity_data` inteiro ao Raí (`run.ts:1001–1002`) |
| C9 (≡ G2) | PROCEDE | médio | A regra de conteúdo da prova libera imagem e quadro de qualquer endereço https (`previa-teste/previa.html`) |
| C10 | PROCEDE | médio | No celular e no chat encaixado a prévia depende do link público (`TeamAgentChat.tsx:178`, `:200`, `:397`) |
| C11 | PROCEDE | médio | Página nova não tem o que copiar; troca com otimização segue na IA do servidor (`controlador.mjs:255–262`) |
| C12 | PROCEDE | médio | Rascunho tirado da `_aprovacao` nunca bate com a fonte da oficial; só existe a `drb_aprovacao` |
| C13 | PROCEDE | médio | O ajuste do painel dá a volta pelo Raí: 7 s + 5 s medidos (`TeamAgentChat.tsx:297`, `medicao-drb.md:10–12`) |
| C14 | PROCEDE | baixo · não refutado | O brief não diz o modelo do editor; configuração por tela já existe (`ai-provider.ts:270`) |
| C15 ≡ G10 | PROCEDE | médio (era baixo) | O clique não cabe na porta da máquina (`site-pages-executor/index.ts:45–48`); a rota de usuário já existe (`team-agent/index.ts:157–161`) |
| C16 | PROCEDE | baixo · não refutado | O build 6 desliga o caminho antigo sem depender do 5, e a foto usa esse caminho (brief:86–88, :104) |
| C17 | PROCEDE | baixo · não refutado | SVG aceito como arquivo de página (`controlador.mjs:78`); aberto direto, roda código no domínio |
| C18 ≡ G11 | PROCEDE | médio | Ciclo do rascunho indefinido, e o "volta como estava" só desfaz troca (`pedidos-rai.mjs:292–294`, `SKILL.md:54–58`) |
| C19 | PROCEDE | baixo · não refutado | A foto do site está cortada e quebra as linhas em outros pontos; Nunito Sans vem por endereço sem CORS |
| C20 | PROCEDE | baixo · não refutado | 1 de 3 empresas tem site configurado; o pedido das outras fica 7 dias parado (`logic.ts:11`) |
| C21 | DERRUBADO | baixo · não refutado | "[teste]" é o nome, não o endereço; não existe página de teste pronta para usar |
| C22 | JÁ RESPONDIDO | baixo · não refutado | O brief:131 já lista o serviço e o código do servidor; o balde novo entra se o C7 for adotado |
| C23 | PROCEDE | baixo · não refutado | Falta exigir "antes" único: na drb, 4 de 161 textos se repetem (medido) |
| G1 | PROCEDE | médio (era alto) | Fundido no C7. A porta de leitura não existe hoje: 0 de 5 vínculos sem `projects.view` |
| G2 | PROCEDE | alto | Fundido em C2 e C9. O GTM volta na montagem (`estatico.py:254`, `:281–282`) |
| G3 | PROCEDE | médio (era alto) | Fundido no C6. Trocar imagem ou esconder seção passa na comparação de hoje |
| G4 | JÁ RESPONDIDO | — | Medido: 1.532 pedaços do corpo da fonte da drb, 4 ausentes no ar, os 4 `poster`. Sobra o C23 |
| G5 | PROCEDE | alto | Fundido no C3. `link_active` já existe para reusar (`site-pages-executor/index.ts:137–154`) |
| G6 | PROCEDE | alto | Fundido no C1 e no C16 |
| G7 | DERRUBADO | — | O brief não cria segunda cadeia: o Publicar já chama `./publicar.sh` (`pedidos-rai.mjs:444`), com cópia congelada (`publicar.sh:179–192`) |
| G8 | PROCEDE | médio | Fundido no C4. O conserto da refutação (relógio de 10 s) é consulta periódica |
| G9 | JÁ RESPONDIDO | — | O editor recebe o corpo, 70.856 caracteres medidos, não os 234 KB. Resíduos baixos vão para C8 e C13 |
| G10 | PROCEDE em parte | médio | Fundido no C15. Domínio e endereço já têm fonte e validação; fica a guarda da cópia inicial |
| G11 | PROCEDE | médio | Fundido no C18. A frase "continua funcionando" do brief:40 não foi conferida |

Revisões da etapa A: C15 sobe para médio ao fundir com o G10. C5 continua baixo, mas a meta de ~10 s vira 15 a 20 s
(ver tempos). No C1 troquei a recomendação: fecha-se o que publica conteúdo, não todos os tipos (bloco 1 da parte 3).

## 2. (a) Resolve-se por fato do sistema

| Dúvida | Resposta | Evidência |
|---|---|---|
| Publicar leva 40 a 60 s? | Não. Depois de pego, 6 a 7 s sem IA | `medicao-drb.md:19–20` e `:29`; `publicar.sh:190–192` monta dentro dessa cauda |
| Trecho tirado da página no ar acha o mesmo lugar na fonte? | Sim no corpo, salvo `poster` e o que a montagem insere | drb: 1.532 pedaços, 4 ausentes; a refutação mediu 5 páginas |
| O editor recebe 234 KB? | Não. Corpo de 70.856 caracteres; 64.421 sem script e estilo | GET na drb |
| `<script>` novo chega ao ar? | Não: a montagem apaga todo `<script>` da fonte e recoloca só os dela | `estatico.py:231–232`, `:281–283` |
| E `onclick`, `javascript:`, quadro e formulário? | Chegam. Nada confere | busca em `pedidos-rai.mjs`, `controlador.mjs` e `estatico.py`: nenhuma ocorrência |
| Link de compra é conferido para todos? | Não. Só `pay.*`, e o nível dono pula | `pedidos-rai.mjs:41`, `:204` |
| O balde `pm-documentos` serve? | Não. 4 vínculos gravam nele sem `traffic.edit` | SELECT em `pg_policies` e em `user_company_roles` × `role_capability` |
| O quadro de hoje é seguro para `srcDoc`? | Não | `TeamAgentPreviaCelular.tsx:338` |
| "Volta como estava" desfaz um Publicar? | Não. Só a última troca, pelo formato do commit | `pedidos-rai.mjs:292–294`; `controlador.mjs:297–332` |
| Acordar o executor ocupado funciona? | Não. A segunda chamada sai e ele trata um pedido por rodada | `executor.sh:3`, `:15`, `:67–69` |
| O Publicar precisa de publicador novo? | Não. O de hoje já congela os arquivos antes do envio | `pedidos-rai.mjs:444`; `publicar.sh:179–192` |
| Onde fica a rota do clique? | Na `team-agent`, que já tem rota de usuário com `traffic.edit` | `team-agent/index.ts:157–161` |
| O Raí alcança o histórico por outra ferramenta? | Não. Só pelo andamento | `team-agent/readonly.ts` sem `user_audit_log`; `run.ts:1001–1002` |
| Quanto se usa cada tipo de pedido? | 21 reais em 12 dias, de 2 pessoas; 12 fora do `alterar`; nenhum pelo Slack | SELECT em `user_audit_log` por `metadata.via` |
| O que difere entre `drb` e `drb_aprovacao`? | No corpo, uma frase. O resto é `noindex` e endereço da cópia | `diff` das duas pastas |
| O sistema já usa canal de eventos? | Sim, 4 tabelas ao vivo e canais privados com regra própria; a fila de pedidos não está nelas | SELECT em `pg_publication_tables` e em `pg_policies` de `realtime.messages`; migration `20260503172458` |
| "[teste]" serve como endereço? | Não; vai no nome | `run.ts:21`; `pedidos-rai.mjs:34` |

## 3. (b) Só o dono decide

Cada linha traz a recomendação que a sessão segue sem perguntar. São 10.

**Bloco 1 — o que só anda com clique**

1. **Conteúdo novo num endereço que está no ar só com clique.** O Raí prepara, o clique publica. Vale para ajuste,
   troca de versão e mover conteúdo de um endereço para outro. Porquê: é o princípio que você já aprovou; sem isso,
   criar uma página nova e movê-la para o endereço oficial contorna o Publicar.
2. **Arquivar, restaurar, "volta como estava" e estrutura continuam pela conversa.** Porquê: nenhum deles põe
   conteúdo novo no ar, voltar precisa ser o mais rápido possível, e são menos peças. "Voltar como estava" ganha
   também um botão ao lado do Publicar. Risco aceito: uma conversa ainda tira uma página do ar, e ela volta com
   "restaurar".
3. **Página nova continua nascendo pelo caminho de hoje**, num endereço novo que ninguém conhece. Só assume
   endereço oficial com clique. Porquê: são poucas e refazer isso agora dobra a obra.

**Bloco 2 — a prévia**

4. **O ajuste digitado no painel vai direto ao editor, sem passar pelo Raí.** Porquê: corta de 7 a 12 s por ajuste.
   Quem pede pela conversa continua pelo Raí. Custo: o painel ganha os estados "ajustando" e "não achei o trecho".
5. **Na prévia, o botão de compra não abre o checkout.** Porquê: abrir exige furar o isolamento e dispara o
   rastreamento do checkout. O link é conferido no Publicar.
6. **Publicar com a prévia desatualizada recusa e pede para rever.** Porquê: o clique vale para o que a pessoa viu.
7. **O rascunho é apagado depois de publicar, voltar ou descartar**, e o painel ganha o botão "Descartar prévia".
   Porquê: sem isso o próximo ajuste parte de uma cópia que não corresponde mais ao ar.

**Bloco 3 — a transição**

8. **A `drb_aprovacao` vira o primeiro rascunho da drb.** A frase que difere entra como ajuste na prévia privada.
   Nada é publicado e a pasta fica guardada no Git; o endereço público dela sai do ar depois que o jeito novo
   estiver ligado. Porquê: preserva o seu teste sem decidir por você se ele vai ao ar.
9. **O caminho antigo só desliga com a foto já no rascunho.** Formatos: png, jpg e webp. Porquê: até lá a foto
   criaria uma segunda prévia, pública, ao lado da privada.

**Bloco 4 — o tempo**

10. **O editor usa um modelo rápido, escolhido em Configurações, por tela.** Porquê: é o que mais pesa no tempo do
    ajuste, e a escolha por tela já existe no sistema.

### Marcado à parte

- **Contraria uma fala sua (14/12): consulta periódica.** A crítica do Claude pediu a cada 3 s e a refutação do
  Claude a cada 10 s. Não entrou. Só volta a você se os dois caminhos por evento falharem na prova, com os números:
  cerca de 8,6 mil chamadas por dia a cada 10 s e 29 mil a cada 3 s, para cerca de 2 pedidos por dia.
- **Chave:** o caminho recomendado para acordar usa só a chave pública do app, que já está no navegador de todo
  usuário. Se a prova exigir canal privado, o servidor passa a receber um passe temporário emitido pelo sistema. Isso
  é credencial nova e a sessão avisa antes de seguir por aí.
- **Dinheiro no gateway, número nosso, apagar o que não volta:** nada neste desenho toca.

## Desenho final mais simples

Fica mais simples que o brief em cinco pontos: sem serviço que recebe ligação de fora; sem mexer nas regras de
acesso dos documentos; sem a regra da `_aprovacao`; histórico de conteúdo fora da auditoria; um publicador só.
Os seis builds continuam, com a mesma numeração.

| # | O que faz | Arquivos | Depende de | Prova |
|---|---|---|---|---|
| 1 | Rascunho e editor. Balde privado próprio, sem regra para o app. Versões que não mudam (`v{n}`), com os trechos e a marca da página de origem ao lado. Rotas de usuário para ler e ajustar, com `traffic.edit`; a ação do Raí chama a mesma função e recebe só versão, contagem e erro codificado. Cópia inicial só do domínio de venda configurado, sem seguir redirecionamento, com limite de tamanho. "Antes" tem de ser único. Sai o "direto no ar". | R1 `team-agent/run.ts`, módulo novo ao lado, `team-agent/index.ts`, migration do balde, `mcp.test.ts` | — | Teste automático; por papel: Tráfego sem Projetos, Projetos sem Tráfego, outra empresa |
| 2 | Painel. `srcDoc` com `sandbox="allow-scripts"` e regra de conteúdo fechada, posta pelo sistema antes da página. Atualiza quando a versão é gravada. Campo de ajuste direto. Tela cheia no celular e no chat encaixado. Botões Publicar, Voltar como estava e Descartar. | R1 `TeamAgentPreviaCelular.tsx`, `TeamAgentChat.tsx`, `andamentoDaPagina.ts`, `useAndamentoDaPagina.ts` | 1 | Foto contra a página no ar na mesma largura; roteiro que conta as requisições e clica em comprar |
| 3 | Publicar. Rota de usuário grava o pedido com a versão vista e a marca do clique, feita pelo servidor. O programa aplica os trechos daquela versão e confere: página de origem ainda é a do ar; código ativo igual ao do ar; link de compra por `link_active` para todos; destino externo novo segura; corpo montado igual ao da versão; só arquivos da página. Troca e mover só andam com clique. Commit que o "volta como estava" sabe desfazer. | R1 `team-agent/index.ts`, `site-pages-executor/index.ts` e `logic.ts`; cm `scripts/pedidos-rai.mjs`, `scripts/servidor/controlador.mjs` | 1 | Testes de recusa: `onclick`, `javascript:`, quadro, link de fora, versão velha, página que mudou. Publicar e voltar reais na página de teste |
| 4 | Acordar. Ouvinte no servidor, ligado para fora; o executor olha a fila antes do `git fetch` e esvazia até o fim. Sai o relógio de 2 min. | cm `scripts/servidor/executor.sh`, ouvinte novo, `sistema/`, `instalar.sh`; R1 emissão do aviso em `team-agent` | 3 | Tempo do clique ao pedido pego; pedido que chega com o executor ocupado; queda e volta da ligação |
| 5 | Foto nova na mesma versão do rascunho, só png, jpg e webp. | os de 1, 2 e 3 | 1, 2, 3 | Ajuste com foto, publicado e desfeito na página de teste |
| 6 | Transição e corte: `drb_aprovacao` importada como rascunho; skill do Raí; `docs/PEDIDOS-RAI.md`; ajuste pela `_aprovacao` pública desligado. | skill, docs, cm | 2, 3, 4, 5 | Frase da drb medida de ponta a ponta |

Linhas de reuso que faltam no brief:
- **Balde novo.** Candidato existente: `pm-documentos` (SELECT em `pg_policies`) — não serve porque dá escrita a quem
  edita projetos e leitura a quem vê projetos. Escala de hoje: 1 empresa com site, 1 rascunho por página em ajuste.
- **Ouvinte novo.** Candidatos existentes: relógio (`cm-pages-executor.timer`) — é consulta periódica; gancho do
  Hermes — o Publicar não passa pelo Raí; ponte da conversa (`team-agent/chat.ts:178`) — aciona o agente.

### Tempo esperado

| Trecho | Medido | Estimativa |
|---|---|---|
| Pedido até a prévia, hoje | 141 s | — |
| Raí até chamar a ação | 7 s | — |
| Raí até responder depois da ação | 5 s | — |
| Editor lendo ~64 mil caracteres | — | 5 a 15 s, com modelo rápido |
| **Pedido até a prévia, pela conversa** | — | **13 a 23 s** |
| **Pedido até a prévia, pelo painel** | — | **6 a 16 s** |
| Do disparo do executor ao pedido pego | 6 a 8 s, sem separar o `git fetch` das consultas | — |
| Do pedido pego ao ar, sem IA | 6 a 7 s | — |
| Acordar pelo canal | — | até 2 s |
| Conferências novas | — | 1 a 3 s |
| **Clique até o ar** | — | **15 a 20 s** |
| Pior caso do clique até o ar | — | mais 30 s ou mais, quando a conferência no ar repete (`controlador.mjs:187–192`) |

### Como acordar o executor sem consulta periódica e sem porta de entrada

Ordem de tentativa:

1. **Canal de avisos do Supabase, com a ligação partindo do servidor.** Recomendado.
   - O sistema emite um aviso vazio quando grava qualquer pedido de página.
   - Um ouvinte no servidor mantém a ligação aberta e, ao ouvir, só dá partida no executor. Ele roda num usuário
     sem chave nenhuma, com permissão apenas de "start", no molde da regra que já existe para a IA do servidor
     (`scripts/servidor/sistema/50-cm-pages-ia.rules`).
   - O executor busca o pedido na fila com a chave dele. O aviso não leva dado e não é confiado.
   - Ao ligar e ao religar, o ouvinte manda esvaziar a fila. Se um aviso chegar com o executor ocupado, ele roda
     de novo ao terminar.
   - Reforço sem vigiar: o painel de quem clicou já consulta o andamento enquanto espera
     (`andamentoDaPagina.ts:29`); se o pedido seguir na fila, essa consulta reemite o aviso.
   - Honestidade: a ligação aberta manda um sinal de vida a cada ~30 s. Não consulta a fila.
   - Conferido no código: o projeto já usa o canal (4 tabelas ao vivo; canais privados na migration
     `20260503172458`). Nenhum código do app emite aviso desse tipo hoje, então a emissão é peça nova.
   - **A provar no servidor:** versão do Node (o cm-pages não tem dependências; a ligação nativa pede Node 22),
     canal público habilitado no projeto, e a ligação de pé por 24 h.
2. **O mesmo canal em modo privado**, se o canal público estiver desabilitado. O servidor recebe um passe
   temporário emitido pela edge do executor, e entra uma regra em `realtime.messages` no padrão que já existe.
   É credencial e regra de acesso novas: a sessão avisa o dono antes.
3. **A ponte que já leva a conversa do app ao servidor** (`team-agent/chat.ts:178`). Só serve se tiver uma rota que
   não acione o agente. É entrada que já existe no servidor, não porta nova, mas continua sendo entrada: vai ao dono
   antes de usar. Não conferido no servidor.
4. **Consulta periódica.** Só como ponto aberto ao dono, nunca regra.

Descartados: assinar mudanças da tabela `user_audit_log` (ela não está no canal e levaria conteúdo de auditoria para
fora); gancho do Hermes (só existe o de antes da ferramenta, e o clique não passa pelo Raí); espera longa na edge (é
consulta periódica disfarçada); ligação direta ao banco (credencial de banco no servidor); chamada do banco ao
servidor (porta de entrada).

## Observações de conferência

- Commits citados: a crítica do Claude diz 7b2f52747, que é o topo da `feat/core` e não está na main; a crítica do
  GPT leu 8eca4a7c, ancestral da main; a refutação do Claude leu o mesmo commit que eu, 894987412. As linhas citadas
  batem com ele, com desvio de 1 a 4 linhas em alguns trechos.
- A main andou 4 commits durante a etapa B, até c9c253ff7. Dos arquivos citados só mudou a skill `paginas-do-site`,
  com 3 linhas novas sobre "desfazer", abaixo dos trechos usados aqui. Nenhum veredito muda.
- A crítica do GPT não tem item baixo. Os baixos do Claude (C14 a C23) não foram refutados; julguei pelo código.
- A contagem de vínculos por permissão ignora exceções por pessoa, como a refutação já avisava.
