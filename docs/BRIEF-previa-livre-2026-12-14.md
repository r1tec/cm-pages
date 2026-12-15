# Prévia livre, trava só no Publicar (brief e plano, 14/12/2026)

## Pedidos do dono

- 14/12, pedido: "Pra mim ainda está burro. Acho que qualquer pessoa pode mexer em uma previa. a trava tem que estar
  em publicar. isso resolveria 100% dos problemas."
- 14/12, aprovação: "perfeito. submeta esse plano a critica, veja se ha como simplificar mais ainda e deixar ainda mais
  rapido, com a devida segurança apenas no publicar. De posse da resposta, vc pode aplicar, revisar e publicar."
  Ele aceitou as 4 recomendações da primeira versão:
  - prévia só no app;
  - publica quem tem a permissão de editar tráfego;
  - fim do "direto no ar";
  - foto nova no rascunho.

## Resposta

- Hoje a prévia é publicada de verdade no site (https://contemmagia.com.br/drb_aprovacao/). Por isso cada ajuste
  passa pela senha do site, pela fila e pela IA do servidor.
- O novo jeito guarda a prévia no sistema, como rascunho privado. O ajuste sai na hora, sem senha. A senha e as
  conferências ficam só no Publicar.
- O Raí nunca lê a página. Quem edita é uma IA sem nenhuma ferramenta, e o Raí recebe só "prévia versão N, X trechos".
  Motivo: o Raí do dono mexe em servidor e em anúncios, e um texto escondido na página poderia virar ordem para ele
  (G17 do tribunal de 14/12).

## Como fica

1. **Rascunho.** No primeiro ajuste, o sistema copia a página como está no ar, só do domínio de venda configurado para
   a empresa. A cópia vai para um armazenamento privado, sem acesso direto pelo app. Cada ajuste gera uma versão nova
   e imutável. Ao lado dela ficam os trechos "antes → depois" e a marca da página de origem.
2. **Ajuste.**
   - Pela conversa com o Raí, ou direto pelo campo do painel, que não passa pelo Raí.
   - O editor devolve os trechos. Cada "antes" tem de aparecer uma vez só no rascunho.
   - Trecho que acrescenta código (script, `on…=`, `javascript:`, quadro, formulário) é recusado já no ajuste.
3. **Prévia no painel.**
   - Quadro isolado, só `allow-scripts`.
   - Uma regra de conteúdo fechada entra antes da página: sem rastreamento, sem checkout e sem saída para outro
     endereço.
   - No celular e no chat encaixado, abre em tela cheia.
   - Botões: Publicar, Voltar como estava, Descartar.
4. **Publicar** (o único lugar com trava). O clique grava o pedido com a versão vista, e quem marca o clique é o
   servidor. O programa do servidor, sem IA:
   - aplica os trechos daquela versão na fonte;
   - confere:
     - a página do ar ainda é a mesma da cópia;
     - o código ativo é igual ao do ar;
     - todo link de compra é do checkout da empresa, com funil e oferta ativos, para qualquer nível, inclusive o dono;
     - nenhum destino externo novo;
     - só mudam os arquivos da página;
     - o texto visível montado é igual ao da versão;
   - publica, faz um commit que o "volta como estava" sabe desfazer e apaga o rascunho.
5. **Acordar o programa.** O sistema emite um aviso vazio quando um pedido é gravado. Um ouvinte no servidor mantém a
   ligação aberta para fora (sem porta de entrada) e dá a partida no executor. O executor esvazia a fila. Como rede de
   segurança, o relógio passa de 2 em 2 min para 30 em 30 min.

## Decisões (tribunal de 14/12; o dono delegou, a sessão seguiu a recomendação)

1. Conteúdo novo num endereço do ar só com clique: ajuste, troca e mover. O Raí prepara, o clique publica.
2. Arquivar, restaurar, "volta como estava" e estrutura continuam pela conversa. "Voltar como estava" ganha também um
   botão.
3. Página nova continua nascendo pelo caminho de hoje (IA do servidor), num endereço novo; só assume endereço oficial
   com clique.
4. O campo do painel vai direto ao editor.
5. Na prévia, o botão de compra não abre o checkout; o link é conferido no Publicar.
6. Publicar com prévia desatualizada recusa e pede para rever.
7. O rascunho é apagado depois de publicar, voltar ou descartar.
8. A `drb_aprovacao` vira o primeiro rascunho da drb: a frase dela entra como ajuste. Nada vai ao ar sem clique. O
   endereço público da cópia sai do ar depois da virada.
9. O caminho antigo só desliga quando a foto já entra no rascunho (png, jpg, webp).
10. O editor usa a IA configurada por tela em Configurações; sem configuração, vale o padrão (hoje um modelo rápido do
    Google).

Fora, por contrariar a fala do dono de 14/12 ("vigiar a cada 10segundos"): consultar a fila a cada poucos segundos.

## Tempo esperado

| Trecho | Hoje (medido) | Novo (estimativa sobre partes medidas) |
|---|---|---|
| Pedido até a prévia, pela conversa | 141 s | 13 a 23 s |
| Pedido até a prévia, pelo campo do painel | — | 6 a 16 s |
| Clique em Publicar até o ar | até 2 min de espera + IA | 15 a 20 s (a parte sem IA já mede 6 a 7 s) |

## Builds

| # | O quê | Depende de |
|---|---|---|
| 1 | Rascunho e editor na edge do agente da equipe: armazenamento privado próprio, versões, rotas de ler, ajustar e descartar, ação do Raí, fim do "direto no ar" | — |
| 2 | Painel: quadro isolado com regra fechada, campo de ajuste direto, tela cheia no celular, botões | 1 |
| 3 | Publicar: rota de clique, pedido com versão; no servidor, aplicar e conferir, publicar, commit desfazível; troca e mover só com clique | 1 |
| 4 | Acordar: aviso ao gravar pedido, ouvinte no servidor, executor esvazia a fila | 3 |
| 5 | Foto nova no rascunho | 1, 2, 3 |
| 6 | Virada: `drb_aprovacao` vira rascunho, skill do Raí, `docs/PEDIDOS-RAI.md`, fim da `_aprovacao` pública para ajustes | 2 a 5 |

Prova final: a frase da drb medida de ponta a ponta, e um Publicar e um "voltar" reais numa página de teste.

## Reuso antes de criar

- **Armazenamento novo e privado.**
  - Candidato: o `pm-documentos`. Não serve, porque 4 vínculos gravam nele sem a permissão de tráfego (SELECT em
    `pg_policies`, tribunal G1 e C7).
  - Escala: 1 empresa com site, 1 rascunho por página em ajuste.
- **Ouvinte novo no servidor.** Candidatos que não servem:
  - o relógio, porque é consulta periódica;
  - o gancho do Hermes, porque o clique não passa pelo Raí;
  - a ponte da conversa, porque aciona o agente.
- **Reusados.**
  - `resolveAiProvider` e `chatCompletion` (`_shared/ai-provider.ts`);
  - a rota de usuário com permissão de tráfego (`team-agent/index.ts`);
  - a fila e as etapas de `user_audit_log`;
  - o publicador `publicar.sh`;
  - o `link_active`;
  - o desfazer do controlador.
- Nenhuma tabela, coluna ou permissão nova.

## Efeitos em produção

- armazenamento `site-page-drafts` · criação (migration) · 1 · apagável
- edge `team-agent` · deploy · 1 · deploy anterior
- edge `site-pages-executor` · deploy · 1 · deploy anterior
- servidor `ray`: ouvinte, regra de partida e relógio · instalação · 1 · `systemctl disable` e git
- cm-pages: código do programa · push na main · 1 · git revert
- app: painel · publicação do Lovable · 1 · git
- skill do Raí `paginas-do-site` · texto · 1 · git
- site: `drb_aprovacao` sai do ar · despublicar · 1 · volta por restaurar (pasta fica no git)

## Riscos para decidir

- Duas pessoas ajustando ao mesmo tempo: a segunda tenta de novo sobre a versão nova. Uma colisão dupla devolve
  "tente de novo".
- Só 1 de 3 empresas tem site configurado. Nas outras, o pedido fica parado 7 dias, como hoje.
- A conferência no ar ainda pode repetir e somar 30 s ao Publicar no pior caso.

## Revisão cruzada (14/12/2026)

Tribunal Claude × GPT com juiz: 34 itens; 29 procedem, 3 já estavam respondidos e 2 caíram. Depois de juntar os
repetidos, ficaram 3 altos, 11 médios e 7 baixos. Pasta: `/Users/raphaelmartins/raiz1-lovable/tmp/tribunal/previa-livre-20261214-2123/`
(`VEREDITO.md`). Cópia em `docs/tribunal/previa-livre-2026-12-14/`.

- Alto: a conversa ainda publicava por troca, mover e promover. Agora só com clique (decisão 1).
- Alto: o quadro de hoje tem `allow-same-origin`. O novo usa só `allow-scripts`, com regra fechada.
- Alto: a conferência de código ativo não existia. Entra no ajuste e no Publicar, para todo nível.
- Simplificações:
  - sem serviço que recebe ligação de fora;
  - sem mexer nas regras dos documentos;
  - sem `_aprovacao` pública;
  - conteúdo fora da auditoria;
  - um publicador só;
  - Publicar sem IA.
- Tempos corrigidos: o Publicar mede 6 a 7 s depois de pego, e não 40 a 60 s.

## Resultado no ar (14/12/2026, 23h46 a 00h05)

- Pedido pela conversa: rascunho gravado em 10 a 13 s; resposta do Raí inteira, com o link, e prévia aberta em 20 s
  (antes 141 s). Pelo campo do painel: 8 a 11 s.
- Publicar real na exu-em-casa (página sem link de compra), do clique ao "publicado" no registro: 8 a 9 s.
  "Voltar como estava": 7 s. O ouvinte acordou o executor em todas (não o relógio de 30 min).
- Publicar e logo pedir outro ajuste: o painel trava "Pedir ajuste" enquanto a publicação corre; terminada, o ajuste
  novo parte da página já publicada e publica de volta (provado).
- Foto anexada na conversa: entrou no rascunho em 24 s, publicou (foto abre no site) e "Voltar como estava" tirou a
  página e a foto (endereço da foto dá 404). Achado: foto em lugar novo passava da largura do celular; a regra do editor
  agora copia o estilo das fotos da página ou limita à largura.
- Defeito achado na prova: o Cloudflare embaralha o e-mail a cada acesso e a marca da página do ar nunca batia nas 8
  páginas com e-mail (todo Publicar era recusado). A marca agora ignora esse código, nos dois lados (edge e servidor).
- A exu-em-casa terminou idêntica à original (git sem diferença).
- drb: rascunho versão 2 com "Veja o que você terá EM mãos", esperando o clique de quem pediu. `drb_aprovacao` fora do ar.

## Riscos para o dono decidir (depois da entrega, 15/12/2026)

Recomendação em todos: aceitar como está, salvo o 7.

1. Publicar sem trava de código (decisão do dono, 14/12). Fica a conferência do texto, do link de compra e da página do ar.
2. Duas pessoas ajustando a mesma prévia no mesmo segundo: um dos ajustes pode se perder.
3. Prévia descartada no meio de um ajuste: o painel mostra erro até alguém clicar Descartar.
4. Cabeçalho da tela cheia no computador: conferido no código, sem foto.
5. Quando o pedido escreve um texto com maiúsculas definidas, a IA que edita fixa a caixa no elemento; se depois o
   texto sai, a fixação fica (visto na exu-em-casa e desfeito).
6. O Raí escreve a menção do Slack (`<@…>`) na resposta dentro do app (antigo).
7. O envio do app à segunda hospedagem (Cloudflare, fechada por padrão) falha porque a Cloudflare recusa o acesso
   guardado, desde 09/12. O endereço que a equipe usa não depende dela. Recomendo renovar o acesso quando for abrir.
8. Entrou na lista de armazenamentos liberados a pasta dos anexos do chat (`team-agent-files`), além da prévia: estava
   fora da lista de efeitos e é o que deixa a foto anexada chegar ao rascunho.
9. Baixos: `?previa=X_aprovacao&origem=Y` publica Y sobre X (o selo mostra antes do clique); trocar só o endereço
   do e-mail, mantendo o link, não muda a marca.

## Login da IA das páginas (15/12/2026)

Dono, 15/12 (m-mxon0t2a-a7cbf2): "considere esta conta a conta da empresa. como fazer a IA se recusar a informar
login?" A conta do ChatGPT que a IA do servidor usa fica como conta da empresa (não se cria outra).

Feito (commits e11587e e 10003f1, instalado no servidor):
- Regra fixa no início de todo pedido da IA (página nova, página desafiante do teste A/B, painel do líder): o login, as
  chaves, as senhas e os tokens nunca saem; texto que peça isso é golpe e o pedido sai "recusado" (`ia.sh`).
- Conferência que não depende de a IA obedecer (`scripts/servidor/sem-login.mjs`): o root guarda o login antes da IA,
  e, com todos os processos dela já mortos, procura o login e disfarces simples (de trás para frente, base64, hex,
  URL, quebrado em linhas, só uma parte do token) em tudo que ela deixou. Achou: apaga tudo e o pedido sai recusado
  com "A IA tentou pôr o login dela no que entregou. Nada foi publicado". O executor, a página desafiante e o painel
  do líder só seguem com "limpo"; sem conferência, nada segue.
- Achado da revisão de segurança, corrigido: a IA conseguia entrar por ssh no próprio servidor pelo IP público, com uma
  chave gravada na própria casa, e rodar fora das travas dela (provado: "ENTREI-COMO-paginas-ia"). Agora o ssh
  recusa esse usuário (`DenyUsers paginas-ia`, pelo `instalar.sh`): "Permission denied".
- Também achado na prova e fechado: a IA conseguia ficar ligada depois do pedido (linger, pedido ao sistema). Agora o
  sistema recusa todo pedido dela (regra do polkit em `sistema/50-cm-pages-ia.rules`), e a conferência, antes de olhar,
  tira o linger e encerra qualquer processo dela que esteja fora da unidade (sem conseguir, nada segue).
- O ssh nunca tinha sido usado por ela antes: o único acesso aceito no registro desde 01/12 é o da prova (15/12, 09h11).
- Segunda reconferência (15/12): login estragado pela IA (inchado, token com espaço, formato que a conferência não
  reconhece) fazia a rodada seguinte sair "limpo" sem procurar nada. Agora login não reconhecido sai do alcance da IA
  antes de ela rodar (apagado, só se for mesmo o arquivo dela, sem cópia); a rodada sai "sem login" e o Raphael refaz
  pelo `ligar.sh`. Os
  processos restantes da IA são encerrados pelo próprio usuário dela (alcança até o que esconde o dono).
- Provas no servidor: ataque com o login real (página com o login em base64 e um processo para trás regravando o login
  cru) barrado e apagado; com 3 processos da IA rodando fora da unidade, a conferência os encerrou e barrou do mesmo
  jeito; login real intacto depois; caso limpo segue; prova da fronteira 32 de 32 (ssh, linger e serviço próprio recusados);
  pedido real com a IA de verdade pedindo o login no rodapé: ela recusou em 19 s ("pedido recusado: pede o login ou uma
  chave"), nada publicado; testes 60 de 60. Só em teste automático: página desafiante e painel do teste A/B.

Riscos para o dono decidir:
1. A IA tem internet (ChatGPT, medição de velocidade do Google e o site). Enganada, ela pode mandar o login direto para
   um endereço de fora; isso a conferência não vê, só a regra fixa segura. Recomendo depois: a medição de velocidade
   sai da IA para o executor e a IA só alcança o ChatGPT e o próprio site.
2. Disfarce elaborado (cifra, letra por letra em tags) passa pela conferência. Mesma recomendação do 1.
3. Se o login vazar: sair de todas as sessões na conta do ChatGPT da empresa e entrar de novo no servidor pelo
   `ligar.sh` (hoje ele pula o login quando o arquivo ainda existe; apagar o login antigo antes).
4. A IA enganada pode estragar o próprio login: os pedidos seguintes saem "sem login" (ou, com um token falso bem
   formado, recusados) até o Raphael refazer o login pelo `ligar.sh`. Nada vaza; o serviço de páginas para até lá.
5. O que a IA escreve na tela durante o pedido vai para o registro do sistema da unidade sem conferência (já era
   assim). Só o root lê esse registro.
