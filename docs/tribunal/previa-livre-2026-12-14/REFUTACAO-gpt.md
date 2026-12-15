# Refutação GPT — itens C médios e altos

14/12/2026. Conferência independente do brief e do código; Raiz1 lido por `git show origin/main`, cm-pages lido na pasta indicada. Apenas o SELECT autorizado acessou o banco, com escalada concedida. Nenhum acesso ao servidor, segredo, publicação ou mudança de Git. C14–C23, baixos, não foram refutados.

Referências: **brief** = `/Users/raphaelmartins/orca/projects/cm-pages/docs/BRIEF-previa-livre-2026-12-14.md`; **cm** = `/Users/raphaelmartins/orca/projects/cm-pages/`; **R1** = `/Users/raphaelmartins/raiz1-lovable/`, código em `origin/main`; **medição** = `R1/tmp/tribunal/paginas-rapidas-20261214-1820/medicao-drb.md`.

### C1 — JÁ RESPONDIDO

- **Gravidade:** alta. **Tipo:** ponto cego / segurança.
- **Trecho:** “O ‘direto no ar’ acaba”.
- **Tentativa de refutação e evidência:** o brief, seção **Perguntas**, linhas 83–85, diz expressamente “Todo pedido muda a prévia, e só o Publicar põe no ar”. Não restringe isso a `alterar`. Portanto é incorreto dizer que o plano decidiu manter os outros tipos publicando por conversa. Conferi que o código atual ainda permite esses tipos: `R1/supabase/functions/team-agent/run.ts:20,940–979`; `site-pages-executor/index.ts:97–107` retorna nível, sem prova de aprovação de versão. Isso identifica os consumidores a migrar, não uma decisão de produto ainda sem resposta.
- **Consequência:** o build 6, descrito principalmente como skill/docs, precisa cobrir a desativação efetiva das entradas antigas no servidor; só mudar texto de instrução não basta. “Volta como estava” está preservado no brief:40 e também precisa de uma ação autenticada.
- **Correção mais simples e segura no Publicar:** **sim, bloquear as rotas antigas que produzam publicação; não pedir outro sim sobre algo já aprovado.** Uma marca `veio_do_painel` enviada pelo cliente não prova clique humano: a autorização deve ser validada no servidor e vinculada à empresa, pessoa e versão. Não é necessário inventar uma interface completa para cada operação antiga para fechar o desvio.

### C2 — PROCEDE

- **Gravidade:** alta. **Tipo:** segurança.
- **Trecho:** “o mesmo padrão vai para o painel”.
- **Evidência:** `R1/src/components/team-agent/TeamAgentPreviaCelular.tsx:333–338` usa `src` e `allow-scripts allow-same-origin allow-forms`; `R1/src/components/ui/pagina-html-node.tsx:53–54` exclui same-origin, mas permite popups fora do sandbox, formulários, downloads e modais. Conferi também o arquivo da prova citado pelo brief, `previa-teste/previa.html:1`: ele usa apenas `sandbox="allow-scripts"`. O risco de sessão é condicional à migração para `srcDoc` preservando same-origin, não uma exploração demonstrada da tela atual com `src` remoto.
- **Consequência:** os dois candidatos de reuso não são intercambiáveis sem adaptar o isolamento. O requisito do brief:24 de não alcançar a sessão precisa virar aceitação concreta.
- **Correção mais simples e segura no Publicar:** **sim**, usar somente `allow-scripts`, com CSP controlada pelo sistema e teste de acesso à sessão, popup e formulário. A segurança da prévia não pode esperar o Publicar.

### C3 — PROCEDE

- **Gravidade:** alta. **Tipo:** premissa não verificada / segurança.
- **Trecho:** “nenhum código novo entra”.
- **Evidência:** `cm/scripts/pedidos-rai.mjs:109` enumera extensões executáveis no servidor; `:233–245` aplica essa regra e, para HTML/JSON/JS, chama a conferência de links. Não há nesse caminho comparação de código ativo do HTML. O brief:35 já exige a proteção, mas o build 3 (:101) detalha texto e links sem definir a proteção de código.
- **Consequência:** comparar texto e links do resultado com o rascunho não impede que ambos contenham o mesmo script introduzido pelo editor.
- **Correção mais simples e segura no Publicar:** **a direção é correta, a lista proposta não é suficiente como especificação final.** Comparar com parser a estrutura executável e as referências de recursos contra uma base confiável, recusando mudanças fora do conteúdo permitido. Uma lista textual de tags/atributos não cobre sozinha alterações em arquivos JS/CSS referenciados ou mudança de comportamento por estrutura. Para a primeira versão, limitar os tipos de alteração é mais simples que prometer segurança para HTML arbitrário. Domínios permitidos devem vir da empresa/configuração, não de constantes da Contém Magia.

### C4 — JÁ RESPONDIDO

- **Gravidade:** média. **Tipo:** simplificação / segurança.
- **Trecho:** “sem relógio e sem vigiar a cada N segundos”.
- **Evidência:** brief:102 e :120–123 determinam a campainha; a restrição expressa recebida nesta tarefa, de 14/12, rejeita “fazer um sistema ficar vigiando a cada 10segundos”. `cm/scripts/servidor/sistema/cm-pages-executor.timer:5` confirma o relógio atual de dois minutos; `executor.sh:37,57` confirma fetch antes da fila. A crítica acertou esses fatos, mas “sem dar motivo” não se sustenta diante da decisão do dono.
- **Tentativa de derrubar a suposta necessidade de porta:** receber um evento não exige aceitar conexão de entrada. O próprio R1 já usa assinatura Realtime com isolamento por empresa: `R1/src/hooks/useCrmRealtime.ts:4–6,33–34`; `usePmNotificacoesAoVivo.ts:4–11` documenta notificação por evento e RLS. É um candidato existente para uma conexão de saída persistente do servidor, não prova de que a fila atual já esteja habilitada nesse canal.
- **Correção mais simples e segura no Publicar:** **não**, o laço a cada 3 s viola a restrição e não elimina a necessidade de supervisionar um processo. Manter uma campainha por conexão de saída autenticada, com aviso mínimo por empresa; o aviso só acorda, e o executor busca e valida o pedido na fila autoritativa. Consultar pendências ao conectar/reconectar e drenar a fila evita depender de cada aviso chegar, sem consultas periódicas. Falta provar autenticação e disponibilidade desse canal para o executor; não abrir porta no servidor nem usar um túnel HTTP como se removesse a superfície de entrada.

### C5 — PROCEDE

- **Gravidade:** média. **Tipo:** velocidade / premissa não verificada.
- **Trecho:** “Publicar: cerca de 40 a 60 s”.
- **Evidência:** medição:16 situa os 27 s na montagem feita pela IA; :19–20 mede 6 s entre importação e conclusão; :29 registra desfazer em 7 s. Assim, os 27 s não podem ser somados automaticamente ao caminho determinístico. `cm/scripts/servidor/controlador.mjs:187–192` tem três tentativas, com espera de 15 s apenas nas duas seguintes: **30 s de espera explícita**, não 45 s; cada GET ainda pode consumir até 20 s.
- **Consequência:** a base da estimativa do brief:61 é inadequada, mas o novo validador de código, comparação de versão e transferência do rascunho ainda não foram medidos.
- **Correção mais simples e segura no Publicar:** **sim a corrigir a justificativa; não a substituir por promessa de 10 s.** Registrar “cauda atual medida: 6–7 s; novo Publicar ainda a medir”. Cerca de 10 s pode ser meta, sem incluir espera artificial de polling nem remover conferências.

### C6 — PROCEDE

- **Gravidade:** média. **Tipo:** concorrência / segurança da aprovação.
- **Trecho:** “vale o último ajuste” e “versão aprovada”.
- **Evidência:** brief:138 aceita a perda de ajuste concorrente; isso não autoriza publicar uma versão não vista. Não há identificação da versão no build 3 (:101). `R1/src/lib/documentoPaginaHtml.ts:45–50` confirma o candidato de caminho novo com `upsert:false`.
- **Consequência:** a colisão entre dois editores já foi assumida; a colisão entre edição e aprovação é uma lacuna diferente, que pode levar conteúdo não aprovado ao ar.
- **Correção mais simples e segura no Publicar:** **parcialmente.** Identificar e congelar a versão vista é o mínimo. `upsert:false` sozinho não torna o objeto imutável se UPDATE/DELETE continuam permitidos, nem torna atômica a verificação de “ainda é o último”. A publicação deve carregar o identificador/hash fixado pelo pedido e usar aqueles bytes. Recusar versão antiga é uma escolha adicional, não requisito indispensável para “publica o que viu”; não confundir essa escolha com a proteção obrigatória.

### C7 — PROCEDE

- **Gravidade:** média. **Tipo:** acesso / reuso.
- **Trecho:** reusar `pm-documentos/{empresa}/paginas/{slug}/`.
- **Evidência independente em produção:** executei, pelo comando do ALVO com `--read-only`, `SELECT policyname, cmd, qual, with_check FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE '%pm_documentos%' ORDER BY policyname`.
- **Resultado:** quatro policies `tb_pm_documentos_{delete,insert,select,update}`. INSERT/UPDATE/DELETE permitem `companies_where_i_can('projects.edit') UNION companies_where_i_can('members.manage')`, verificando o primeiro segmento. SELECT permite `projects.view` e exclui documentos ocultos pelo segundo segmento. Não há `traffic.edit` nem exceção para `paginas` nessas policies.
- **Consequência:** as permissões existentes não implementam o contrato do brief:92–93 e não garantem integridade das versões. Tornar a edge restrita não fecha o acesso direto ao Storage.
- **Correção mais simples e segura no Publicar:** **o bucket privado separado é uma opção simples e de menor interferência nos documentos, mas não a única.** Reservar o prefixo com policies próprias também funciona, desde que as permissivas antigas o excluam. Um bucket separado sem policies para o app, acessado pela edge autenticada, evita alterar as regras dos documentos; registrar o novo objeto e provar o isolamento por empresa. Não basta chamar o bucket de privado.

### C8 — PROCEDE

- **Gravidade:** média. **Tipo:** injeção por histórico.
- **Trecho:** “Histórico. Reusa o user_audit_log”.
- **Evidência:** `R1/supabase/functions/team-agent/run.ts:998–1002` devolve `detalhe: r.entity_data` integralmente em `pedido_pagina_status`. O brief:47 proíbe entregar conteúdo ao Raí, enquanto :99,119 propõe histórico de cada ajuste no mecanismo existente. Não prova que os trechos serão gravados nesse campo, mas prova o canal que precisa permanecer sem eles.
- **Consequência:** reutilizar o histórico com os trechos sem mudar a projeção de status viola o isolamento desejado.
- **Correção mais simples e segura no Publicar:** **sim**, trechos associados à versão no armazenamento e auditoria só com metadados; adicionalmente projetar explicitamente os campos retornados ao Raí. Não é necessário abandonar `user_audit_log`, apenas impedir conteúdo de página em sua saída para o agente.

### C9 — PROCEDE

- **Gravidade:** média. **Tipo:** isolamento / rastreamento.
- **Trecho:** “O rastreamento … não dispara”.
- **Evidência:** li `previa-teste/previa.html:1` no caminho completo do brief:67. A CSP é `default-src https: data: 'unsafe-inline'; script-src 'unsafe-inline' https://contemmagia.com.br; connect-src 'none'`. Não há `img-src`, `media-src` ou `frame-src` específicos; eles herdam a permissão ampla. Isso comprova a abertura para recursos externos, não um roubo de senha ocorrido.
- **Consequência:** `connect-src 'none'` não impede pixel por imagem nem navegação de quadro. Sandbox de origem protege a sessão, mas não equivale a ausência de rastreamento ou conteúdo enganoso.
- **Correção mais simples e segura no Publicar:** **sim à política restritiva proposta, com ressalvas.** `default-src 'none'`, quadros e conexões bloqueados, recursos limitados por empresa e `form-action 'none'`; a política deve preceder o conteúdo não confiável. Permitir todo o domínio do site para imagens ainda permite requisições registradas nesse domínio; prometer bloquear os rastreadores conhecidos é mais preciso que prometer zero tráfego. Não cravar o domínio da empresa de exemplo. A whitelist de scripts precisa de teste com o conteúdo efetivo.

### C10 — PROCEDE

- **Gravidade:** média. **Tipo:** integração da interface.
- **Trecho:** “no computador ou no celular, com login”.
- **Evidência:** `R1/src/components/team-agent/TeamAgentChat.tsx:176–181` abre outra janela no celular/compacto; :200 e :397 excluem esses modos do painel. `TeamAgentPreviaCelular.tsx:289` abre o endereço externo. `R1/supabase/functions/team-agent/mcp.ts:12–15` confirma o canal Slack atuando pela pessoa vinculada.
- **Consequência:** trocar somente a fonte do iframe deixa os caminhos móveis dependentes do link público que deixará de existir. O brief já decidiu suporte móvel (:56,77), portanto não é nova pergunta ao dono.
- **Correção mais simples e segura no Publicar:** **sim**, oferecer a mesma prévia autenticada em modo móvel e um link interno para quem vem do Slack, preservando a autorização por empresa ao abrir. Reusar o painel responsivo é mais simples que criar outra implementação de prévia.

### C11 — PROCEDE

- **Gravidade:** média. **Tipo:** escopo da migração.
- **Trecho:** “Somem … a rotina da IA do servidor” e “copia a página … no ar”.
- **Evidência:** medição:28–30 registra criação de páginas em 86 e 42 s; `cm/scripts/pedidos-rai.mjs:106–110` reconhece página ainda inexistente; `cm/scripts/servidor/controlador.mjs:255–262` conserva o ramo de troca com otimização. Não existe página no ar para alimentar a cópia inicial de uma criação. O brief:11–12 está no contexto de ajuste, mas o build 6 não explicita o limite do desligamento.
- **Consequência:** desligar toda a IA do servidor pode remover uma função atual; mantê-la publicando automaticamente fura a decisão de só publicar após aprovação.
- **Correção mais simples e segura no Publicar:** **parcialmente.** Preservar temporariamente o gerador existente evita reconstrução desnecessária, desde que produza material privado para revisão e nunca publique por conta própria. “Caminho de hoje” sem essa adaptação não serve: o caminho atual termina no site. Especificar geração de página nova ou excluí-la explicitamente desta migração, sem deixar publicação antiga livre.

### C12 — PROCEDE

- **Gravidade:** média. **Tipo:** migração de rascunho.
- **Trecho:** “Se … `_aprovacao` pendente, a cópia sai dela”.
- **Evidência:** a pasta cm contém somente `drb_aprovacao` com esse sufixo. Comparei o texto dos dois HTML locais: `cm/drb/index.html:54` contém “veja o que você terá nas mãos:” e `cm/drb_aprovacao/index.html:54` contém “Veja o que você terá EM mãos”. Já existe diferença anterior ao novo editor. Brief:21 escolhe essa base; :27,101 manda reaplicar os trechos na fonte da página e conferir contra a versão aprovada.
- **Consequência:** reaplicar somente ajustes novos na principal não transporta a diferença herdada. Não é literalmente “recusa sempre”: um ajuste futuro poderia incluir justamente a diferença antiga; o caso normal, porém, falha ou perde a mudança herdada.
- **Correção mais simples e segura no Publicar:** **resolver a transição uma vez é simples, mas não publicar nem descartar automaticamente o trabalho pendente.** Preservar a cópia e obter sua destinação no fluxo autorizado, ou importar também seu delta validado contra a principal. Remover a regra só depois de preservar/resolver essa versão; a crítica não é autorização para apagá-la.

### C13 — PROCEDE

- **Gravidade:** média. **Tipo:** ganho de velocidade.
- **Trecho:** “O Raí entrega o pedido a um editor”.
- **Evidência:** `R1/src/components/team-agent/TeamAgentChat.tsx:297` apenas escreve a frase no chat; medição:10–12 mostra 7 s até registrar e mais 5 s até responder. Brief:22 e :100 mantêm a ida pelo Raí e atualização ao fim da resposta.
- **Consequência:** para um pedido já contextualizado no painel, há uma etapa de interpretação dispensável. Os 7–12 s são observação de um pedido, não economia garantida do editor novo.
- **Correção mais simples e segura no Publicar:** **sim**, chamar pelo painel a mesma função autenticada do editor e manter a ação do Raí para conversa/Slack. Uma função compartilhada evita dois motores. O ganho não dispensa autenticação por empresa, versão da prévia nem validação do Publicar; e elimina apenas este caminho de conteúdo para o Raí, não todos os canais possíveis.

## Desenho mais simples que recomendo

1. Manter os builds de rascunho/editor e painel, compartilhando a função de ajuste entre chat e chamada direta.
2. Guardar versões identificadas, protegidas de alteração direta; auditoria só com metadados.
3. Prévia com sandbox mínimo e CSP própria, também no celular; Slack aponta para o app autenticado.
4. Publicar fixa a versão vista e confere empresa, permissão, código, links e escopo no servidor; fechar todas as entradas antigas que publiquem sem essa validação.
5. Manter a campainha, preferindo assinatura autenticada por conexão de saída, com recuperação da fila ao reconectar; não usar polling de 3/5/10 s nem expor um novo receptor público.
6. Foto nova usa o mesmo rascunho; desligar o caminho antigo somente após cobrir as funções mantidas e resolver a aprovação pendente.
7. Separar a criação de página do ajuste de uma página existente; o gerador mantido também termina em prévia privada.
8. Medir o caminho novo completo. Base comprovada: cauda atual de 6–7 s; 10 s é meta, não resultado.

**Saldo:** 11 itens PROCEDE, com as ressalvas acima; C1 e C4 JÁ RESPONDIDO. Nenhum item baixo avaliado. A proposta de polling é rejeitada pela restrição do dono; a alternativa de conexão de saída tem candidato real no sistema, mas sua ligação ao executor ainda requer prova de implementação.
