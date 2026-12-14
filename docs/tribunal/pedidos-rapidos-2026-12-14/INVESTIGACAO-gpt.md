# Investigação GPT — pedido no chat até a página

## Hoje

### G1 — O pedido medido levou 141 segundos até a publicação, dos quais 23 foram espera após o registro e aproximadamente 101 foram da segunda IA até ela terminar.
- **Peso:** central.
- **Evidência:** `medicao-drb.md:10–20`: mensagem 18:05:36, registro 18:05:43, executor 18:06:06, IA 18:06:10–18:07:50, importação 18:07:51, concluído 18:07:57; diferença calculada entre os horários, com resolução de segundos.
- **Implica:** o gargalo observado não é o FTP nem a separação de credenciais; trocar só o relógio deixaria cerca de 118 segundos neste exemplo.

### G2 — O chat encaminha a mensagem ao Hermes e o Raí registra uma intenção no banco, sem executar a edição.
- **Peso:** central.
- **Evidência:** Raiz1 `origin/main:supabase/functions/team-agent/chat.ts:271–315` salva a mensagem e chama o endpoint do perfil; `origin/main:supabase/functions/team-agent/run.ts:956–986` exige `traffic.edit`, valida parâmetros e insere `user_audit_log`.
- **Implica:** os primeiros 7 segundos medidos incluem interpretação e registro, sem medição isolada de cada chamada; a identidade e a autorização precisam continuar fora do texto interpretado pelo modelo.

### G3 — A porta do banco limita o executor à empresa da credencial, enquanto o plugin do Slack impede o modelo de escolher outro autor.
- **Peso:** central.
- **Evidência:** Raiz1 `origin/main:supabase/functions/site-pages-executor/index.ts:38–70` resolve a empresa pela chave e filtra pedidos por ela; `origin/main:docs/ray-ferramentas/plugins/raiz1-identidade/__init__.py:34–47` bloqueia autor divergente e injeta o autor do turno.
- **Implica:** estas são barreiras reais contra publicação entre empresas e uso da permissão de outra pessoa; não são burocracia, e estar no mesmo servidor não as substitui.

### G4 — O relógio de dois minutos acrescenta espera, mas a proteção contra duas execuções simultâneas está no bloqueio do executor.
- **Peso:** central.
- **Evidência:** cm-pages `scripts/servidor/executor.sh:3–15` documenta um pedido por rodada e usa `flock`; `medicao-drb.md:11–14` mede 23 segundos entre registro e rodada, mais 1 segundo até execução.
- **Implica:** em fila vazia a fase do relógio pode acrescentar quase 120 segundos; com fila, pode haver outras rodadas à frente; o intervalo não constitui controle de permissão nem precisa ser mantido para conservar exclusão mútua.

### G5 — O executor privilegiado atualiza o repositório, seleciona o pedido, prepara uma cópia e entrega o trabalho à IA sem lhe entregar as credenciais de publicação.
- **Peso:** central.
- **Evidência:** cm-pages `scripts/servidor/executor.sh:27–95`; `scripts/servidor/controlador.mjs:213–223`; `scripts/servidor/sistema/cm-pages-ia.service:21–49`; `servidor-bruto.txt:15–25` mostra usuários e diretórios separados.
- **Implica:** atualização evita trabalhar sobre versão antiga; cópia e isolamento reduzem acesso a segredos e alteração do programa publicador; a medição não discrimina o custo individual desses controles.

### G6 — A segunda IA executou um roteiro de desenvolvimento amplo para uma substituição textual, gastando 27 segundos no preparo e 41 segundos em duas rodadas de fotos.
- **Peso:** central.
- **Evidência:** `medicao-drb.md:15–18`; cm-pages `scripts/servidor/prompt-ia.md:10–19` manda ler regras e preparar a mudança; o intervalo 18:06:32–18:06:59 é preparo e 18:07:00–18:07:41 é script de prévia/fotos.
- **Implica:** fotos verificam aparência, não identidade, escopo ou segredos; construir novamente o roteiro e repetir fotos não é condição necessária para uma substituição restrita aparecer na cópia de aprovação, embora quebra visual por texto maior seja um risco real.

### G7 — O controlador trata a saída da IA como não confiável e só depois permite publicar.
- **Peso:** central.
- **Evidência:** cm-pages `scripts/servidor/executor.sh:97–109` congela a cópia; `scripts/servidor/controlador.mjs:90–109` recusa caminhos inválidos, links, arquivos especiais, código/configuração e alterações de `.htaccess`; `scripts/pedidos-rai.mjs:190–245,422–429` confere escopo, links e cancelamento.
- **Implica:** estes controles impedem que uma instrução maliciosa vire código executado com a chave do site; são reutilizáveis sem outra IA e não devem ser substituídos apenas por um prompt.

### G8 — A publicação transforma o conteúdo em build, envia ao site e só então registra o resultado, com seis segundos medidos entre importação e conclusão.
- **Peso:** central.
- **Evidência:** cm-pages `scripts/pedidos-rai.mjs:422–446`; `publicar.sh:190–207` prepara e envia por `mirror --reverse --delete`; `scripts/servidor/controlador.mjs:269–283` verifica HTTP, commita, faz push e conclui; `medicao-drb.md:19–20`.
- **Implica:** os seis segundos são do conjunto observado, não uma promessa de FTP de seis segundos; eliminar preparação indiscriminadamente pode publicar HTML diferente do pipeline, e eliminar a conferência perde evidência de que o endereço respondeu.

### G9 — A prévia acrescenta até aproximadamente cinco segundos para perceber a conclusão, além do carregamento e cache da página.
- **Peso:** de apoio.
- **Evidência:** Raiz1 `origin/main:src/components/team-agent/useAndamentoDaPagina.ts:22`; `medicao-drb.md:25–26`; cm-pages `scripts/servidor/controlador.mjs:282–283` admite texto ainda ausente por possível cache.
- **Implica:** “pedido concluído” e “frase visível no iframe” não são a mesma medição; o total de 141 segundos termina no registro da publicação.

### G10 — O Raí atual não dispõe de edição local direta, apesar de morar na mesma máquina.
- **Peso:** central.
- **Evidência:** `servidor-ferramentas-rai.txt:3–10` desliga terminal, execução e arquivos; `servidor-bruto.txt:16–25` separa `ray`, `paginas` e `paginas-ia`; Raiz1 `origin/main:docs/ray-ferramentas/skills/paginas-do-site/SKILL.md:18` diz que o Raí não edita.
- **Implica:** “o próprio Raí edita” exige uma capacidade nova ou extensão da atual; dar a `ray` escrita no repositório privilegiado e credenciais de FTP eliminaria justamente a barreira contra uso indevido por qualquer conversa da equipe.

### G11 — Desfazer já demonstra que uma operação de página pode completar sem segunda IA.
- **Peso:** de apoio.
- **Evidência:** cm-pages `scripts/servidor/executor.sh:85–89`; `scripts/servidor/controlador.mjs:294–303`; `medicao-drb.md:29` registra sete segundos de execução para desfazer.
- **Implica:** é evidência de viabilidade de ações determinísticas rápidas, não prova de que qualquer mudança visual levará sete segundos.

## Desenho recomendado

### G12 — Recomendo que o próprio Raí formule a edição e chame uma ferramenta estreita que aplique e publique a cópia de aprovação, preservando o publicador separado das conversas.
- **Peso:** central.
- **Evidência:** reaproveitamento: `run.ts:956–979` já recebe ação autenticada; cm-pages `scripts/pedidos-rai.mjs:190–245,422–446` e `scripts/servidor/controlador.mjs:90–109` já implementam validação/publicação; **SEM PROVA de desempenho do desenho proposto**.
- **Implica:** retira-se a segunda interpretação pelo Codex, seu login e sua cópia completa do caminho comum; o Raí decide a mudança, mas não escolhe livremente comandos, identidade, empresa, arquivos ou credenciais. “Sem nenhum programa” não oferece fiscalização independente do modelo; estender o executor existente é menor que criar outro sistema.

### G13 — Para a troca literal do exemplo, a ferramenta deve receber alvo autorizado, revisão esperada, texto anterior e texto novo, aplicando apenas uma ocorrência inequívoca de texto visível.
- **Peso:** central.
- **Evidência:** caso real em `medicao-drb.md:10`; candidato existente cm-pages `scripts/pedidos-rai.mjs:190` confere mudanças, mas não aplica substituição estruturada; **SEM PROVA: contrato proposto, ainda não implementado**.
- **Implica:** conferir revisão impede sobrescrever edição concorrente; ocorrência única impede trocar frases homônimas; editar nó de texto com escape impede que “texto novo” injete HTML/JS, atributo ou URL. Se houver ambiguidade ou o texto atravessar vários elementos, a ferramenta devolve o trecho necessário ao Raí para uma edição explícita, sem substituição global cega. Escala atual observada: um pedido por rodada; mínimo: uma operação adicional no mecanismo existente, sem tabela ou tela nova.

### G14 — A edição deve ser acionada imediatamente após registro durável, deixando o relógio apenas como recuperação de pedidos não processados.
- **Peso:** central.
- **Evidência:** cm-pages `scripts/servidor/executor.sh:14–15,57–69` já concentra bloqueio e retirada da fila; Raiz1 `origin/main:supabase/functions/team-agent/run.ts:978–986` já registra o pedido; **SEM PROVA de latência do acionamento proposto**.
- **Implica:** elimina os 23 segundos observados de espera e a variação de até dois minutos sem sacrificar recuperação; acionamento autenticado só acorda o executor, que relê identidade/empresa/pedido no banco. Idempotência pelo pedido e bloqueio por repositório evitam duplicação; não expor shell remoto. Reutilizar fila e serviço, sem nova fila paralela.

### G15 — O destino de qualquer alteração comum deve ser calculado pelo executor como cópia de aprovação, e a promoção deve aceitar a revisão exata que a pessoa aprovou.
- **Peso:** central.
- **Evidência:** `ALVO.md`, seção “Régua”, exige aprovação antes da oficial; Raiz1 `origin/main:src/components/team-agent/TeamAgentPreviaCelular.tsx:221,310–314` já oferece botão com `traffic.edit`; cm-pages `scripts/pedidos-rai.mjs:207` hoje aceita principal e aprovação; **SEM PROVA: vínculo da aprovação à revisão é recomendação**.
- **Implica:** mantém a oficial intacta durante edição e evita publicar alterações de outra pessoa ocorridas depois da visualização; promoção e desfazer ficam operações determinísticas. A autorização tem de vir do usuário do canal, nunca de “o dono autorizou” no conteúdo da página.

### G16 — A validação para a troca de texto pode ser pequena e determinística, reservando análise visual ampla para mudanças que realmente alterem estrutura, estilos ou interações.
- **Peso:** central.
- **Evidência:** `medicao-drb.md:16–17` mostra 68 segundos só em preparo/fotos; cm-pages `publicar.sh:28–34,190–192` já prevê reutilização de build atual; **SEM PROVA de ganho exato após a mudança**.
- **Implica:** conservar validação do alvo/revisão, diff restrito, escape, links inalterados, preparo necessário e resposta HTTP; executar preparo uma vez e reutilizar seu artefato. Texto maior ainda pode quebrar layout: a cópia permanece revisável e reversível, podendo haver uma captura pronta e proporcional; retirar duas rodadas improvisadas não autoriza promover automaticamente algo ainda não aprovado.

### G17 — Mudanças livres continuam possíveis pelo próprio Raí com leitura restrita da página e submissão de patch, sem devolver a ele as chaves do publicador.
- **Peso:** de apoio.
- **Evidência:** candidato existente cm-pages `scripts/servidor/controlador.mjs:90–109,226–283` valida e importa saída não confiável, mas hoje a recebe de uma cópia produzida pelo Codex; **SEM PROVA: interface de patch ainda não existe**.
- **Implica:** a forma pode crescer de texto para imagem/layout sem criar um editor especial para cada frase; patch exige revisão-base e a mesma lista de arquivos permitidos, e HTML/JS arbitrário continua conteúdo ativo não confiável, exigindo isolamento da prévia e validação proporcional. Enquanto essa interface não estiver pronta, o fluxo isolado atual serve de fallback explícito para casos complexos, sem obrigar todo pedido simples a passar por ele.

### G18 — Dar ao Raí shell e publicação irrestritos seria mais curto em etapas, mas abriria privilégios que a tarefa não exige; uma ferramenta restrita permite dizer corretamente que o Raí edita e publica sem essa concessão.
- **Peso:** central.
- **Evidência:** `servidor-ferramentas-rai.txt:3–10`; cm-pages `scripts/servidor/sistema/cm-pages-ia.service:22–49`; `scripts/servidor/controlador.mjs:95–109`; **SEM PROVA de um teste ofensivo dessa alternativa**.
- **Implica:** comparar opções: manter tudo conserva controles, mas também o custo medido de 141 segundos; somente tirar o relógio conserva aproximadamente 118 segundos no exemplo; Raí com shell/chaves mistura interpretação e autoridade; Raí com operações restritas elimina a segunda IA mantendo fiscalização. A fronteira necessária é de privilégios, não de quantidade de modelos.

### G19 — Uma meta inicial plausível para a troca literal é cerca de 10–20 segundos até a prévia publicada, mais até cinco segundos de detecção atual, mas ela precisa ser medida antes de virar promessa.
- **Peso:** central.
- **Evidência:** referência parcial de 7 segundos mensagem→registro e 6 segundos importação→conclusão em `medicao-drb.md:10–20`; **SEM PROVA do total proposto**, pois preparo, aplicação restrita, acionamento e cache não foram cronometrados nesta arquitetura.
- **Implica:** o objetivo “em segundos” é plausível para mudança pequena, não há base para prometer 1–3 segundos nem o mesmo prazo para páginas inteiras; medir mensagem→primeiro HTML servido com a revisão nova e iframe atualizado, incluindo filas e cache. Notificação de conclusão ou intervalo menor pode retirar os cinco segundos sem alterar controles de segurança.

### G20 — O desenho deve resolver repositório, domínio, credencial e fila pela empresa autenticada, mantendo o identificador da empresa fora do controle do modelo.
- **Peso:** central.
- **Evidência:** Raiz1 `origin/main:supabase/functions/site-pages-executor/index.ts:8,51–70` já vincula empresa à chave; cm-pages `scripts/servidor/executor.sh:9–15` opera um repositório local e um bloqueio; **SEM PROVA de implantação atual com várias empresas**.
- **Implica:** reaproveitar esse vínculo em todas as novas operações e isolar estado por destino; não transformar o caminho atual da Contém Magia num serviço com pasta fixa compartilhada entre empresas. Hoje não é necessário criar tabela: configurar o executor por empresa/destino já é uma versão mínima coerente.

## O que não consegui determinar

### G21 — Os horários de servidor foram aceitos como evidência fornecida, sem reprodução independente do pedido.
- **Peso:** de apoio.
- **Evidência:** `medicao-drb.md:3–6` identifica as fontes coletadas pelo coordenador; **SEM PROVA direta nesta investigação** dos logs originais ou de execução em produção.
- **Implica:** não fiz rede, SELECT ou SSH; o código do app foi lido exclusivamente de `origin/main`, mas isso também não prova sozinho qual versão de cada edge estava implantada.

### G22 — Não há amostra suficiente para determinar percentis de latência, saturação da fila, tempo de cache ou custo isolado de cada verificação.
- **Peso:** de apoio.
- **Evidência:** `medicao-drb.md:28–30` reúne outros seis pedidos de tipos diferentes, com execução entre 7 e 105 segundos; **SEM PROVA** de distribuição estatística ou instrumentação por subetapa.
- **Implica:** as estimativas não devem ser usadas como SLA; o ganho de retirar a segunda IA é estrutural, enquanto o total precisa de teste real do caminho proposto.

### G23 — Não consegui comprovar isolamento de conteúdo ativo da prévia nem todos os controles de identidade do chat do app ponta a ponta.
- **Peso:** de apoio.
- **Evidência:** Raiz1 `origin/main:src/components/team-agent/TeamAgentPreviaCelular.tsx:333` usa iframe e `origin/main:supabase/functions/team-agent/chat.ts:294–315` envia ao Hermes; **SEM PROVA** de uma auditoria completa de CSP, cookies, sandbox, perfil e transporte de identidade.
- **Implica:** a operação inicial limitada a texto escapado evita ampliar esse risco; liberar patch livre requer conferir esses limites, sem presumir que a aprovação visual torna HTML malicioso seguro.

## Defeitos vistos de passagem

- **G24 — Peso central:** a regra de aprovação obrigatória não está imposta na ação/executor, pois `origin/main:supabase/functions/team-agent/run.ts:960–979` aceita a slug oficial e cm-pages `scripts/pedidos-rai.mjs:207,438` permite e publica a principal; implica que a orientação da skill pode ser contornada, devendo o destino ser imposto pelo código (constatação estática, sem publicação de teste).
- **G25 — Peso de apoio:** cm-pages `scripts/servidor/executor.sh:37–44` segue quando `git fetch` falha sem preencher `parado`; implica possibilidade de executar sobre referência antiga, contrariando o comentário de proteção contra versão desatualizada (evidência estática, sem falha reproduzida em produção).
- **G26 — Peso detalhe:** cm-pages `scripts/servidor/controlador.mjs:282–283` conclui `publicado` mesmo sem encontrar o trecho esperado e apenas acrescenta aviso; implica que o estado de sucesso não prova a frase visível, distinguindo-o da aceitação desejada pelo dono.
