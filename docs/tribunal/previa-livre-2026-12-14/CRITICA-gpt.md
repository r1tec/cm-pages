# Crítica GPT — Prévia livre, trava só no Publicar

14/12/2026. Escopo: crítica do brief, sem implementação. As quatro decisões já aprovadas permanecem; as perguntas abaixo explicitam recomendações para o desenho, não pedem nova autorização dessas decisões.

Referências: `r1:` = `/Users/raphaelmartins/raiz1-lovable`, lido por `git show origin/main:` no commit `8eca4a7c4a178c7db0514b3dc4b945a05ab8fcba`; `cm:` = `/Users/raphaelmartins/orca/projects/cm-pages`, arquivos locais; `anterior:` = `r1:tmp/tribunal/paginas-rapidas-20261214-1820/`. Li o ALVO e o brief inteiros. Não acessei o servidor nem fiz GET externo; os fatos da página servida vêm do ALVO. Banco: somente o SELECT autorizado abaixo. As provas locais de funções puras rodaram em memória, sem importar o módulo que acessa credenciais.

O rumo é bom: tirar o FTP e a IA com ferramentas do ajuste elimina trabalho desnecessário. O brief, porém, ainda não sustenta a equivalência da versão publicada, a autorização do armazenamento nem a inocuidade do quadro que pretende reutilizar. Recomendo três builds integrados e uma versão identificada por conteúdo, preservando o editor isolado como uma chamada dentro da ação existente.

### G1

- **Tipo:** risco de segurança · **Gravidade:** alto.
- **Trecho:** “Serve e será reusado, no caminho `{empresa}/paginas/{slug}/`”; “Nenhuma tabela, coluna ou permissão nova.”
- **Por que importa:** as policies reais do bucket não correspondem a `traffic.edit`. Uma pessoa autorizada em Tráfego, sem Projetos, pode não ler/escrever a prévia. Inversamente, quem tem edição de Projetos ou gestão de membros pode escrever/apagar arquivos nesse prefixo mesmo sem poder editar Tráfego. Passar tudo pela service role resolve o acesso da edge, mas não remove essa outra porta de escrita. Isso também invalida usar o objeto mutável como versão aprovada.
- **Evidência:** SELECT de produção executado com o comando do ALVO: `SELECT policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND (coalesce(qual,'') LIKE '%pm-documentos%' OR coalesce(with_check,'') LIKE '%pm-documentos%');`. Retorno: `tb_pm_documentos_select` exige `projects.view`; INSERT/UPDATE/DELETE admitem `projects.edit` OU `members.manage`, por primeiro segmento da pasta. O segundo segmento só exclui IDs de `pm_docs_ocultos()`; não há tratamento de `paginas`. `r1:src/lib/documentoPaginaHtml.ts:45` confirma o formato originalmente projetado para documentos.
- **Pergunta ao dono:** manter o bucket e separar o acesso ao prefixo de páginas? **Recomendo sim:** regra específica de leitura/escrita pela capacidade já aprovada, sem abrir o resto dos documentos; registrar a alteração de policy e sua prova por papel nos efeitos em produção. Não é necessária uma capacidade nova, mas é necessária uma decisão técnica de RLS.

### G2

- **Tipo:** risco de segurança · **Gravidade:** alto.
- **Trecho:** “Serve; o mesmo padrão vai para o painel”; “O rastreamento (Google Tag Manager) não dispara.”
- **Por que importa:** o componente reutilizado isola a origem, mas permite formulários, downloads e popups que escapam do sandbox, e não injeta CSP. Copiá-lo literalmente não produz a prévia inofensiva descrita. Bloquear apenas `connect-src` não cobre imagens de rastreamento, scripts remotos, frames ou navegações. A prévia precisa de isolamento desde o primeiro render; isso não é uma aprovação burocrática antes do Publicar.
- **Evidência:** `r1:src/components/ui/pagina-html-node.tsx:53–54` contém `allow-popups-to-escape-sandbox allow-downloads allow-forms`; `:80–85` insere diretamente `srcDoc={data}`. `cm:estatico.py:231–236,254,281–283` remove scripts antigos, mas recoloca GTM e scripts confiáveis na montagem. O ALVO descreve uma prova diferente, com apenas `sandbox="allow-scripts"`, não o componente inteiro.
- **Pergunta ao dono:** reaproveitar o carregamento privado, mas usar um quadro mais restrito para páginas? **Recomendo sim:** origem opaca, sem popups/formulários/downloads; CSP inserida antes do conteúdo, com recursos permitidos explícitos, rede ativa bloqueada e rastreamento removido/bloqueado. A prova deve registrar solicitações de rede e cliques, além da foto. Não afrouxar a origem para resolver fontes sem CORS.

### G3

- **Tipo:** ponto cego · **Gravidade:** alto.
- **Trecho:** “o que vai ao ar tem o mesmo texto visível e os mesmos links da versão aprovada”; “Foto nova entra no mesmo rascunho”.
- **Por que importa:** texto e links não identificam a página aprovada. Uma foto diferente, uma seção escondida ou o mesmo botão fora da tela podem passar. Há ainda uma janela normal entre ver a prévia, clicar e o executor ler o arquivo: outro ajuste pode substituir o rascunho. Aceitar “último ajuste vence” durante edição não autoriza publicar uma revisão que a pessoa não viu.
- **Evidência:** `cm:scripts/pedidos-rai.mjs:142–155`, `textoVisivel` e `compararBuilds`, descartam tags/estilos e comparam só texto e URLs `pay.*`. Executei essas funções extraídas: trocar `img src="a.webp"` por `b.webp`, ou acrescentar `style="display:none"` a um parágrafo, devolveu `[]` em ambos os casos. Já existem manifesto e snapshot no publicador: `cm:preparar.py:121–132` e `cm:publicar.sh:179–192`.
- **Pergunta ao dono:** o clique deve publicar a revisão que está na tela, mesmo que alguém continue editando? **Recomendo sim:** pedido com empresa, página, ID/hash da revisão, hash da base e hashes dos recursos; executor lê essa revisão imutável e verifica o conteúdo. Reutilizar manifesto/snapshot do publicador. Não precisa implantar edição colaborativa sofisticada para fixar a aprovação.

### G4

- **Tipo:** premissa não verificada · **Gravidade:** alto.
- **Trecho:** “A parte visível da página não muda na montagem […] Por isso os trechos aprovados podem ser reaplicados na fonte.”
- **Por que importa:** igualdade de texto extraído não implica igualdade dos trechos HTML. Um editor que recebe o HTML montado pode devolver contexto que não existe na fonte; uma troca só de texto pode atingir a ocorrência errada. A imagem nova amplia a diferença porque entram `srcset`, caminhos, otimização e estilos. A recusa segura evita publicação errada, mas pode tornar ajustes comuns impossíveis — não é provado que sejam casos raros.
- **Evidência:** `cm:drb/index.html:33` referencia `assets/styles.css`; o ALVO registra CSS embutido no HTML servido e os CSS externos com 404. `cm:estatico.py:245–253,260–283` modifica atributos e injeta estrutura de interação. `cm:preparar.py:150–159` executa montagem e SEO. Os 8.253 caracteres iguais provam apenas a métrica escolhida, não a aplicabilidade de patches. **SEM PROVA:** taxa de sucesso de “antes → depois” atravessando fonte e HTML montado; o mecanismo novo ainda não existe.
- **Pergunta ao dono:** eliminar a tradução implícita entre duas representações? **Recomendo sim:** escolher uma base canônica identificada e operações estruturadas para conteúdo/atributos, com ocorrência única e revisão-base conferida. Se publicar a partir da fonte, a prévia e a comparação devem usar esse mesmo modelo; se escolher HTML estático como fonte canônica, provar primeiro uma página completa no pipeline atual. Não prometer que publicar o HTML baixado é encaixe pronto.

### G5

- **Tipo:** risco de segurança · **Gravidade:** alto.
- **Trecho:** “nenhum código novo entra”; “link de compra só para o checkout da própria empresa”; “As conferências valem para todo nível”.
- **Por que importa:** remover o desvio do nível dono é necessário, mas insuficiente. Hoje o importador aceita JavaScript, HTML e SVG de página, e a detecção de checkout só enxerga URLs literais `http(s)://pay.*`. Um novo destino fora desse padrão, um `onclick`, um formulário ou código em atributo não é coberto pela promessa. A IA sem ferramentas continua podendo produzir esses dados.
- **Evidência:** `cm:scripts/servidor/controlador.mjs:78–79,90–109` permite extensões `js`, `html` e `svg`; `cm:scripts/pedidos-rai.mjs:41,111,198–207,250–256` delimita o detector e o salto do dono. No teste puro de `compararBuilds`, manter o link `pay.*` e acrescentar outro link externo sem texto também devolveu `[]`. `r1:supabase/functions/site-pages-executor/index.ts:137–153` já verifica funil e oferta ativos da empresa e deve ser reutilizado.
- **Pergunta ao dono:** tornar explícito o conjunto de mudanças que este editor pode publicar? **Recomendo sim:** preservar código confiável da base e aceitar operações de conteúdo, links e imagem com validação estrutural; rejeitar mudança executável, eventos, esquemas ativos e destinos de compra não resolvidos. Conferir todos os destinos relevantes da versão resultante, inclusive o dono. Essa validação é do Publicar, não uma ferramenta entregue ao editor.

### G6

- **Tipo:** contradição · **Gravidade:** alto.
- **Trecho:** build 6, “Fim do caminho antigo […] skill […] docs”; “O ‘direto no ar’ acaba”; “Até lá, foto nova segue pelo caminho de hoje.”
- **Por que importa:** desligar o caminho antigo só em textos deixa a operação que publica viva. Além disso, foto pelo fluxo antigo cria uma segunda prévia pública, enquanto o texto já vive no rascunho privado. É possível aprovar um conjunto e publicar outro. A retirada do bypass e a foto são parte do contrato aprovado, não acabamento posterior.
- **Evidência:** `r1:supabase/functions/team-agent/run.ts:935–989` continua aceitando `alterar`, `trocar`, `promover` e descrevendo “direto no ar”; o pedido é gravado para execução, não uma edição local. `cm:scripts/pedidos-rai.mjs:90–96` permite publicar a principal em `alterar`. `r1:docs/ray-ferramentas/skills/paginas-do-site/SKILL.md:41–52` explicita as rotas antigas.
- **Pergunta ao dono:** liberar a mudança só quando nenhuma ação de conteúdo alcançar o FTP sem a revisão aprovada? **Recomendo sim:** desligar o bypass em código no mesmo build de Publicar, tratar pedidos antigos pendentes e migrar a `_aprovacao` existente uma vez. Foto nova deve usar a mesma revisão antes da liberação completa; arquivar/desfazer precisam de semântica explícita e não devem ser removidos por acidente.

### G7

- **Tipo:** reaproveitamento ignorado · **Gravidade:** médio.
- **Trecho:** “Publicar […] reaplica os mesmos trechos na página, monta, confere e põe no ar”; “cerca de 40 a 60 s”.
- **Por que importa:** já existe publicação do build escolhido e snapshot contra alteração concorrente. Não é preciso criar uma segunda cadeia de comparação/envio. Mas também não é possível fornecer qualquer HTML do Storage a `--build`: ele exige manifesto e vínculo com a fonte. O maior ganho seguinte é evitar montagem repetida quando o artefato canônico já está preparado, sem mover FTP para o ajuste.
- **Evidência:** `cm:publicar.sh:136–145,179–192` aceita `--build`, reutiliza build e congela arquivos; `cm:preparar.py:121–132` recusa fonte/configuração/pipeline diferentes e arquivos sem manifesto. Medição `anterior:medicao-drb.md:15–17` atribui 27 s à montagem e 41 s às fotos; o ALVO informa envio de 6 s. Economizar até aquela montagem é uma oportunidade, não uma medição do novo fluxo.
- **Pergunta ao dono:** manter um único publicador e reaproveitar o artefato verificado? **Recomendo sim:** estender o protocolo de revisão até o manifesto existente e enviar uma única vez pelo `publicar.sh --build`. Não fabricar manifesto para contornar a checagem de fonte. Só eliminar a reconstrução depois da prova de equivalência do G4; não repetir fotos na IA do servidor.

### G8

- **Tipo:** ponto cego · **Gravidade:** médio.
- **Trecho:** “Campainha: um serviço pequeno […] acorda o programa na hora, sem relógio”.
- **Por que importa:** acordar um processo ocupado não garante que ele processe o novo pedido. O executor atual trata um pedido e sai; se a campainha tocar durante a execução, o `flock -n` pode encerrar a segunda chamada e o pedido ficar parado sem timer. A fila durável continua útil; o que deve desaparecer da latência normal é aguardar o relógio, não o registro recuperável.
- **Evidência:** `cm:scripts/servidor/executor.sh:3,14–15,57–69,95` documenta um pedido por rodada, lock não bloqueante e chamada da IA. `r1:supabase/functions/site-pages-executor/index.ts:78–107` já fornece fila e consulta de pendentes. **SEM PROVA:** um receptor autenticado já implantado que possa ser reutilizado sem acionar agente; o material permitido não demonstra essa capacidade. “Publicar não passa pelo Raí” sozinho também não prova que nenhum transporte existente possa ser reutilizado.
- **Pergunta ao dono:** integrar a campainha ao executor, sem um build funcional independente? **Recomendo sim:** aviso autenticado contendo apenas referência, executor drenando a fila até vazia, repetição idempotente e recuperação de interrupção. Se um receptor novo for indispensável, ele só acorda esse serviço e não aceita comando, HTML ou destino. Manter recuperação periódica pode ser contingência, sem ficar no caminho normal. O ganho medido do despertar imediato naquele pedido é 24 s.

### G9

- **Tipo:** simplificação possível · **Gravidade:** médio.
- **Trecho:** “ação nova do Raí”; “Estende a `pedir_pagina`”; “editor […] uns 70 mil caracteres”; “cerca de 15 a 25 s”.
- **Por que importa:** são duas descrições da API para a mesma finalidade. Não é necessário um serviço de editor separado: basta uma chamada sem ferramentas dentro da ação estreita. Remover o isolamento para economizar uma chamada reabriria o risco que motivou o desenho. Já mandar todo o HTML do ar aumenta o tamanho: o ALVO informa 234 KB, enquanto os cerca de 75 KB são da fonte. Os 15–25 s não foram medidos para esse payload.
- **Evidência:** `r1:supabase/functions/team-agent/run.ts:935–955` já define `pedir_pagina` e `traffic.edit`; `r1:supabase/functions/_shared/ai-provider.ts:5–9,28–35` já resolve provedor, endpoint e configuração. Fonte local medida: `drb/index.html` 75.636 bytes e `drb_aprovacao/index.html` 75.692 bytes; tamanho servido de 234 KB vem do ALVO. **SEM PROVA:** latência do editor novo e capacidade de preservar todas as alterações desejadas com payload reduzido.
- **Pergunta ao dono:** fazer o editor como detalhe da ação existente e enviar somente o necessário? **Recomendo sim:** o sistema extrai os blocos editáveis e seus identificadores; a IA recebe esses dados e o pedido, sem CSS, scripts, segredo ou ferramenta, e devolve operações estruturadas. Para foto, recebe uma referência de mídia da empresa. Medir pedido → rascunho gravado → quadro atualizado, sem esperar uma segunda narrativa do Raí para mostrar o resultado. Raí recebe apenas estado/IDs/contagem e erros codificados, nunca HTML nem erros que ecoem o conteúdo.

### G10

- **Tipo:** risco de segurança · **Gravidade:** médio.
- **Trecho:** “cópia da página do ar pelo domínio de venda da empresa”.
- **Por que importa:** o prefixo por empresa no Storage não protege a busca inicial nem o publicador sozinho. O domínio precisa vir da configuração autorizada, a slug precisa ser validada e redirecionamentos não podem levar a outro host ou endereço interno. Recursos e mídia também precisam pertencer à revisão/empresa. O botão novo não pode expor a credencial de executor no navegador.
- **Evidência:** `r1:MODELO-TENANCY.md`, seção 4, exige empresa resolvida e leitura/escrita filtradas; `r1:supabase/functions/site-pages-executor/index.ts:7,43–53` autentica hoje a máquina por `x-executor-key`, não um clique humano; `r1:supabase/functions/team-agent/run.ts:955–971` já valida slug e capacidade. `cm:scripts/pedidos-rai.mjs:26–28,53` usa configuração de empresa/destino. **SEM PROVA:** implementação do importador e da autenticação humana do novo Publicar; são peças propostas, não defeitos reproduzidos no fluxo ainda inexistente.
- **Pergunta ao dono:** registrar esses limites no contrato da ação em vez de deixá-los implícitos? **Recomendo sim:** endpoint humano confere sessão, `traffic.edit` e revisão da empresa, grava a intenção e só depois sinaliza a máquina. Busca inicial de URL derivada da configuração, com destino de redirects validado e limites de bytes/tempo; falha explícita se o site não está configurado. Publicador resolve destino confiável por empresa, nunca por URL arbitrária enviada pelo rascunho.

### G11

- **Tipo:** ponto cego · **Gravidade:** médio.
- **Trecho:** “A versão anterior fica guardada, e ‘volta como estava’ continua funcionando”; “Publicar real numa página de teste ‘[teste]’”.
- **Por que importa:** o rollback atual é específico de troca de versões. Aplicar patches como `alterar` não herda automaticamente esse histórico. A prova final precisa conferir também a volta e preservar recursos da revisão anterior. E `[teste]` não é slug aceita: pode ser nome/título, mas o teste precisa de uma rota válida e isolada.
- **Evidência:** `cm:scripts/servidor/executor.sh:85–89` desvia `desfazer` para `controlador.mjs voltar`; `r1:docs/ray-ferramentas/skills/paginas-do-site/SKILL.md:54–57` limita a última mudança do tipo troca. `cm:scripts/pedidos-rai.mjs:34` aceita apenas slug de letras minúsculas, números, `_` e `-`.
- **Pergunta ao dono:** incluir restauração da revisão anterior no mesmo aceite do Publicar? **Recomendo sim:** preservar HTML, recursos e identidade do destino antes do envio, reutilizando a mecânica existente onde couber; prova real de publicar e voltar, com nome `[teste]` e slug válida. A prévia ainda em edição deve continuar intacta ao restaurar o ar.

## Desenho mais simples que eu recomendo

1. **Build 1 — rascunho privado completo:** estender `pedir_pagina`; editor sem ferramentas como chamada interna; texto e foto na mesma revisão; bucket existente com acesso próprio para páginas; histórico e IDs/hash por revisão.
2. Entregar junto o painel isolado, sem rastreamento, que mostra a revisão pronta imediatamente; reaproveitar download/estado visual, não todas as permissões do iframe de Documentos.
3. Definir uma única representação editável e sua relação comprovada com o HTML publicado; começar com operações de conteúdo/atributos e não patches arbitrários de HTML montado.
4. **Build 2 — Publicar direto completo:** autorização humana no backend, pedido fixado à revisão vista, máquina sem IA, validação de código/links/escopo para todos, manifesto e snapshot do publicador existente, backup e volta.
5. Incorporar aqui a campainha estreita e a drenagem idempotente da fila; serviço novo apenas se nenhum transporte existente servir. A fila é durabilidade, não espera de dois minutos.
6. **Build 3 — migração e corte:** importar a prévia pública existente sem sobrescrever ajuste, bloquear os atalhos antigos em código, tratar pedidos pendentes e atualizar skill/docs. Liberar o fluxo completo, sem fase em que foto usa outra prévia.
7. Provar acesso como Tráfego sem Projetos, Projetos sem Tráfego e outra empresa; isolamento/rede do quadro; revisão alterada após clique; link/código recusados; publicação e volta numa rota de teste.
8. Medir os dois percursos. As economias observadas a perseguir são 24 s de espera e 41 s de fotos da rodada medida; a montagem de 27 s só sai quando o artefato reutilizado for comprovadamente o mesmo. Não prometer 15–25 s antes disso.
