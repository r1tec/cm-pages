# ALVO — tribunal modo documento: "Prévia livre, trava só no Publicar"

## Documento

- `/Users/raphaelmartins/orca/projects/cm-pages/docs/BRIEF-previa-livre-2026-12-14.md`
- Tipo: brief e plano juntos. Decide o quê e o porquê, e traz uma tabela de builds com o como em linhas gerais.

## Pedido do dono (14/12/2026, verbatim)

"perfeito. submeta esse plano a critica, veja se ha como simplificar mais ainda e deixar ainda mais rapido, com a
devida segurança apenas no publicar."

O que o dono já decidiu ao aprovar o brief: ele aceitou as 4 recomendações da seção "Perguntas".
1. A prévia existe só dentro do app, sem link público.
2. Publica quem já pode pedir mudança de página: a permissão `traffic.edit` da empresa.
3. O "direto no ar" acaba.
4. Foto nova entra no rascunho.

Princípio dele: qualquer pessoa da empresa com permissão mexe na prévia à vontade, e toda a segurança fica no Publicar.

## O que a crítica precisa responder

1. **Simplificar.** Há peça, build ou etapa que pode sair ou ficar menor sem perder função nem abrir brecha? Exemplos de
   pergunta: o rascunho precisa de editor IA separado? O Publicar precisa reaplicar trechos na fonte ou pode publicar
   outra coisa? A campainha precisa de serviço novo? Há algo já pronto no sistema que faz parte disso?
2. **Velocidade.** Onde o tempo vai, do pedido à prévia e do clique em Publicar ao ar, e como cortar mais.
3. **Segurança só no Publicar.** O caminho da prévia é mesmo inofensivo? Não pode vazar a sessão do app, rodar código no
   domínio da empresa, disparar rastreamento, misturar empresas nem levar texto não confiável a um agente com poder.
   O Publicar fecha tudo o que precisa fechar: senha do site, link de compra, escopo, código novo, "publica o que foi
   aprovado"?
4. **Pontos cegos, contradições e premissas não conferidas** no documento, conferidas no sistema real.

## Régua

- `/Users/raphaelmartins/raiz1-lovable/CLAUDE.md`: multi-empresa sem nome cravado, reuso antes de criar, nada de erro
  do Supabase descartado.
- `/Users/raphaelmartins/raiz1-lovable/MODELO-TENANCY.md`, lido pelo `git show origin/main:MODELO-TENANCY.md`.
- `/Users/raphaelmartins/orca/projects/cm-pages/AGENTS.md` e `/Users/raphaelmartins/orca/projects/cm-pages/CLAUDE.md`.
- Restrição do dono para o Raí do servidor: "nunca mexer no código do app, estrutura do banco e mudanças de dados nao
  permitidas". Isso vale para o que o Raí faz sozinho; o produto pode dar a ele ações estreitas.

## Arquivos por área

**Raiz1 (app e edges).** A pasta `/Users/raphaelmartins/raiz1-lovable` está numa branch velha. Leia sempre a main:
`git -C /Users/raphaelmartins/raiz1-lovable show origin/main:<caminho>` e
`git -C /Users/raphaelmartins/raiz1-lovable grep -n <termo> origin/main -- <pasta>`.
- Ação do Raí `pedir_pagina`: `supabase/functions/team-agent/run.ts`, perto das linhas 940–1000, e
  `supabase/functions/team-agent/index.ts`; testes em `supabase/functions/team-agent/mcp.test.ts`.
- Fila de pedidos de página: `supabase/functions/site-pages-executor/index.ts` e `logic.ts`.
- Provedor de IA por empresa: `supabase/functions/_shared/ai-provider.ts`.
- Painel da prévia no chat: `src/components/team-agent/TeamAgentPreviaCelular.tsx`, `TeamAgentChat.tsx`,
  `andamentoDaPagina.ts`, `useAndamentoDaPagina.ts`.
- Página HTML isolada que já existe dentro dos documentos: `src/lib/documentoPaginaHtml.ts` e
  `src/components/ui/pagina-html-node.tsx`; bucket `pm-documentos`, migration `20261027120000*` em
  `supabase/migrations/`.
- Skill do Raí: `docs/ray-ferramentas/skills/paginas-do-site/SKILL.md`.

**cm-pages (site e programa do servidor)**, em `/Users/raphaelmartins/orca/projects/cm-pages`:
- `scripts/pedidos-rai.mjs`: conferência e publicação de pedidos.
- `scripts/servidor/controlador.mjs`, `executor.sh`, `ia.sh`, `prompt-ia.md`, `instalar.sh`, `sistema/`: unidades do
  systemd.
- `publicar.sh`, `preparar.py`, `estatico.py`, `verificar.py`: montagem e envio por FTP.
- `docs/PEDIDOS-RAI.md`.
- Uma página como exemplo: `drb/` e `drb_aprovacao/`.

**Investigação anterior (mesmo dia):**
- `/Users/raphaelmartins/orca/projects/cm-pages/docs/INVESTIGACAO-pedidos-rapidos-2026-12-14.md`.
- Na pasta `/Users/raphaelmartins/raiz1-lovable/tmp/tribunal/paginas-rapidas-20261214-1820/`:
  - `VEREDITO.md`, `CONFERENCIA-claude.md` e `CONFERENCIA-gpt.md`;
  - `medicao-drb.md`: a linha do tempo medida do pedido de 141 s;
  - `servidor-bruto.txt` e `servidor-ferramentas-rai.txt`: o que roda no servidor e quais ferramentas o Raí tem. Fonte
    de leitura do servidor, que não se acessa daqui.

**Fatos já medidos para a crítica (14/12, 19h):**
- **HTML do site é montado.** A página servida em https://contemmagia.com.br/drb/ tem 234 KB, contra 75 KB do
  `drb/index.html` da fonte; a montagem embute o CSS.
- **CSS não fica no site.** `drb/assets/styles.css` e `drb/assets/fonts.css` dão 404.
- **Fontes sem CORS.** As fontes (`drb/assets/fonts/*.woff2`) dão 200, sem cabeçalho de CORS.
- **Texto visível igual.** O corpo visível tem 8.253 caracteres, iguais na fonte e no site; a montagem só troca
  atributos, por exemplo `poster` vira `data-cm-poster`.
- **Prévia isolada fiel.** A página do ar aberta num quadro `sandbox="allow-scripts"`, sem `allow-same-origin`, com
  `<base>` no endereço do ar e CSP bloqueando `connect-src`, saiu visualmente igual à do ar a 390 px.
- **Linha do tempo do pedido de 141 s.** O Raí levou 7 s para registrar o pedido. A espera pelo relógio de 2 min foi de
  24 s. A IA do servidor levou 104 s: 17 s editando, 27 s na montagem e 41 s nas fotos. O envio levou 6 s.

## Banco (só leitura)

`DO_NOT_TRACK=1 SUPABASE_TELEMETRY_DISABLED=1 supabase db query --workdir /Users/raphaelmartins/raiz1-lovable --linked --read-only -- "<SELECT>"`

Só SELECT. No Codex, peça a escalada para esse comando e só para ele.

## Formato do relatório

Um bloco por item:
- `### C<n>` (Claude) ou `### G<n>` (GPT);
- tipo: simplificação possível · ganho de velocidade · ponto cego · contradição · premissa não verificada · caso de
  borda · risco de segurança · reaproveitamento ignorado;
- gravidade: alto, médio ou baixo;
- o trecho citado do documento;
- por que importa: a consequência concreta e, quando houver, o tempo ganho ou perdido em segundos;
- evidência no sistema, com `arquivo:linha` ou SELECT;
- **pergunta ao dono**, com a resposta que o crítico recomenda.

Item baixo: 1 linha. Feche com `## Desenho mais simples que eu recomendo`, até 15 linhas, com os builds que sobram.
