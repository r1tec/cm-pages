# Prévia livre, trava só no Publicar (brief, 14/12/2026)

Pedido do dono (14/12/2026): "Pra mim ainda está burro. Acho que qualquer pessoa pode mexer em uma previa. a trava tem
que estar em publicar. isso resolveria 100% dos problemas."

## Resposta

- O dono está certo. Hoje a prévia não é um rascunho. Ela é publicada de verdade no site
  (https://contemmagia.com.br/drb_aprovacao/), então cada ajuste é uma publicação. Publicar exige a senha do site, e
  essa senha só o programa do servidor guarda.
- Com a prévia guardada no sistema, fora do site, o ajuste não precisa mais da senha. Somem a fila, o relógio de
  2 minutos e a rotina da IA do servidor. A senha e as conferências ficam só no Publicar.
- No tribunal de 14/12, os dois analistas julgaram tudo com a prévia dentro do site. Esta hipótese não foi julgada.
  A frase "o Raí edita sozinho foi descartado" valia para aquele cenário, em que editar a prévia exigia a senha.
- Não chega a "100%". O Publicar continua passando pelo programa que guarda a senha (cerca de 40 a 60 s, sem IA), e o
  tempo novo do ajuste ainda não foi medido.

## Como fica

1. **Rascunho no sistema.** No primeiro pedido, o sistema copia a página do jeito que está no ar para um rascunho da
   empresa, fora do site. Se a página tiver uma `_aprovacao` pendente, a cópia sai dela.
2. **Ajuste na hora.** O Raí entrega o pedido a um editor, uma IA sem nenhuma ferramenta. O editor devolve só os trechos
   "antes → depois", e o sistema os aplica no rascunho. Não passa por fila, programa nem senha.
3. **Prévia no painel.** O painel mostra o rascunho isolado, sem acesso ao login do app, com as fotos e o estilo da
   página no ar. O rastreamento (Google Tag Manager) não dispara.
4. **Publicar.** O botão chama o sistema direto: não manda mais uma frase para o Raí, e a permissão é conferida no
   código. O programa é acordado na hora, reaplica os mesmos trechos na página, monta, confere e põe no ar.

### O que continua travado (só no Publicar)

- A senha do site fica só com o programa do servidor.
- O programa confere antes de publicar:
  - link de compra só para o checkout da própria empresa;
  - só os arquivos daquela página mudam;
  - nenhum código novo entra;
  - o que vai ao ar tem o mesmo texto visível e os mesmos links da versão aprovada. Se for diferente, não publica e
    diz o motivo.
- As conferências valem para todo nível, inclusive o dono. Hoje o nível dono pula a conferência de link e de escopo
  (`docs/INVESTIGACAO-pedidos-rapidos-2026-12-14.md`, defeitos médios).
- A versão anterior fica guardada, e "volta como estava" continua funcionando.

### Por que o Raí não lê a página

- Achado do tribunal (G17, `docs/tribunal/pedidos-rapidos-2026-12-14/CONFERENCIA-claude.md:64`): o Raí do dono tem
  acesso de administrador a um servidor e às contas de anúncio. Texto escrito por outra pessoa e lido pelo Raí pode
  virar uma ordem escondida. Se qualquer pessoa mexe na prévia, esse risco aumenta.
- Por isso o editor é uma IA sem ferramenta. O Raí recebe só "prévia alterada, N trechos" e nada do conteúdo da página.
  Este não é o desenho "Raí com arquivos e chaves": o Raí não ganha arquivo, senha nem leitura da página.

## O que o dono nota

| | Hoje | Depois |
|---|---|---|
| Pedir um ajuste na prévia | 141 s medidos (frase da drb, 14/12 às 18h05) | cerca de 15 a 25 s (estimativa) |
| Publicar | até 2 min esperando o relógio, depois a IA do servidor | cerca de 40 a 60 s, sem IA (estimativa) |
| Ver a prévia | link público contemmagia.com.br/drb_aprovacao | só no painel do app (no computador ou no celular), com login |

Base das estimativas:
- Raí: no pedido da drb, levou 7 s para registrar o pedido com uma ação.
- Editor: recebe o corpo da página, uns 70 mil caracteres na drb, e devolve só os trechos.
- Publicar: hoje a publicação leva 6 s. Na medição do tribunal, a montagem do site levou 27 s.

## Prova já feita (14/12, 19h)

A página https://contemmagia.com.br/drb_aprovacao/ foi aberta fora do site, num quadro isolado e sem rastreamento, na
largura de celular (390 px). Saiu igual à do ar: fotos, cores e letras. As fotos ficam em
`/Users/raphaelmartins/Library/Application Support/orca/chat-scratch/51ad60f631b0ad357cbad7347ee32e47/previa-teste/`
(`previa.png` é a prévia isolada, `site.png` é a página do ar).

A parte visível da página não muda na montagem. A drb tem 8.253 caracteres de texto visível, iguais no arquivo-fonte e
no site. Por isso os trechos aprovados podem ser reaplicados na fonte. O que a montagem muda são só atributos técnicos.

## Perguntas (cada uma com recomendação; "sim" aceita todas)

1. **A prévia passa a existir só dentro do app, sem link público?**
   Recomendação: sim. É isso que tira a senha do caminho.
   Exemplo: o Raí responde "prévia pronta" e o painel abre ao lado da conversa; no celular, pelo app.
   A outra leitura: manter um link público. Nesse caso cada ajuste volta a precisar do programa e da senha.
2. **Quem pode clicar em Publicar?**
   Recomendação: quem já pode pedir mudança de página hoje, ou seja, quem tem a permissão de editar tráfego na empresa.
   Para a equipe nada muda, e a trava fica nas conferências automáticas e na prévia que a pessoa viu.
   A outra leitura: só administradores da empresa. Nesse caso a equipe ajusta e espera um administrador publicar.
3. **O "direto no ar" acaba?**
   Recomendação: sim. Todo pedido muda a prévia, e só o Publicar põe no ar.
   Exemplo: "muda o preço da drb para 47" muda a prévia; o preço só vai ao ar no clique.
4. **Foto nova entra no mesmo rascunho?**
   Recomendação: sim. A pessoa manda a foto na conversa e ela entra na prévia; isso fica no build 5.
   Até lá, foto nova segue pelo caminho de hoje.

### O que assumi

- "Qualquer pessoa" quer dizer quem da empresa já pode pedir mudança de página, pela permissão de editar tráfego. Quem
  não tem essa permissão continua sem poder.

## Builds

| # | O quê | Arquivos | Depende de |
|---|---|---|---|
| 1 | Rascunho e editor isolado: ação nova do Raí; cópia da página do ar pelo domínio de venda da empresa; editor sem ferramenta usando o provedor de IA da empresa; histórico de cada ajuste | `supabase/functions/team-agent/run.ts` e módulo novo ao lado; `_shared/ai-provider.ts` (só uso) | — |
| 2 | Painel mostra o rascunho: quadro isolado, endereço-base na página do ar, rastreamento bloqueado; atualiza quando o Raí termina de responder | `src/components/team-agent/TeamAgentPreviaCelular.tsx`, `TeamAgentChat.tsx` | 1 |
| 3 | Publicar direto, com permissão no código e as conferências para todo nível; o programa reaplica os trechos na fonte, monta e confere o texto visível e os links contra o aprovado | edge `site-pages-executor`; cm-pages `scripts/pedidos-rai.mjs`, `scripts/servidor/controlador.mjs` | 1 |
| 4 | Campainha: um serviço pequeno no servidor recebe o aviso de pedido novo e acorda o programa na hora, sem relógio e sem vigiar a cada N segundos | cm-pages `scripts/servidor/` (serviço novo) e unidade do systemd | 3 |
| 5 | Foto nova no rascunho | os do 1, 2 e 3 | 1, 2, 3 |
| 6 | Fim do caminho antigo: ajuste sem `_aprovacao` pública; skill do Raí `paginas-do-site`; `docs/PEDIDOS-RAI.md` | skill, docs | 2, 3, 4 |

Prova de cada build: teste automático da parte dele. Prova final: o mesmo pedido da frase da drb, medido do envio até a
prévia atualizada, e um Publicar real numa página de teste "[teste]", que depois é apagada.

## Reuso antes de criar

- **Rascunho.** Candidato existente: o bucket privado `pm-documentos`, com caminho por empresa
  (`src/lib/documentoPaginaHtml.ts:4–11`). Serve e será reusado, no caminho `{empresa}/paginas/{slug}/`.
- **Prévia isolada.** Candidato existente: o quadro sem acesso à sessão de `src/components/ui/pagina-html-node.tsx`.
  Serve; o mesmo padrão vai para o painel `TeamAgentPreviaCelular.tsx`.
- **Editor.** Candidatos:
  - a IA do servidor (`cm-pages-ia`) não serve: roda na fila e gasta 104 s com uma rotina de site inteiro;
  - o provedor de IA configurado por empresa (`supabase/functions/_shared/ai-provider.ts`) serve.
- **Ação do Raí.** Estende a `pedir_pagina` (`run.ts:947–980`), com a mesma permissão de editar tráfego.
- **Histórico.** Reusa o `user_audit_log`, que já guarda os pedidos de página.
- **Acordar o programa.** Candidatos:
  - o relógio de 2 minutos (`cm-pages-executor.timer`) não serve, por ser lento;
  - o gancho do Hermes também não, porque o Publicar direto não passa pelo Raí.
  - Peça nova: um serviço pequeno que recebe o aviso e acorda o programa.
- Nenhuma tabela, coluna ou permissão nova.

## Efeitos em produção (objeto · tipo · quantidade · volta)

- edge `team-agent` · deploy · 1 · volta pelo deploy anterior
- edge `site-pages-executor` · deploy · 1 · volta pelo deploy anterior
- storage `pm-documentos/{empresa}/paginas/` · arquivos novos · 1 rascunho por página em ajuste · apagáveis
- servidor `ray`: serviço da campainha e código do cm-pages · instalação · 1 · volta por `git revert` e
  `systemctl disable`
- app: painel da prévia · publicação do Lovable · 1 · volta pelo git
- skill do Raí `paginas-do-site` · texto · 1 · volta pelo git

## Riscos para decidir

- Duas pessoas ajustando a mesma prévia ao mesmo tempo: vale o último ajuste. Recomendação: aceitar, porque é raro.
- Ajuste que mexe em algo que só existe na página montada (atributo técnico): o Publicar recusa e diz qual trecho.
  Recomendação: aceitar e ver se isso acontece no uso real.

## Não provado

- Os tempos novos são estimativas.
- A prévia isolada foi conferida só na drb, num navegador de teste, e ainda não no painel do app.
