# Páginas independentes · Contém Magia · 19/12/2026

## Resultado publicado em 19/12/2026

- Os seis rascunhos mantêm os IDs e o conteúdo original. Ao mudar o estado, o editor filtrou o conteúdo. A restauração pelas revisões recuperou os seis hashes anteriores. A lista pública passou de 14 para 8.
- Os seis caminhos deram 404 sem Location nas 72 combinações de domínio e URL (Edu com e sem www, LP e Contém Magia, sem barra, com barra e com parâmetro). A home do Edu e a de LP apontam para a central. Em LP, 14 destinos estáticos mantiveram o parâmetro de campanha. O painel e a API de administração continuam operacionais.
- Os 11 HTMLs publicados coincidiram com os arquivos preparados na comparação direta na hospedagem. No navegador, os 11 abriram em celular e computador sem solicitar a origem antiga no teste com terceiros bloqueados. Na BPA, a largura excedeu a tela de 390 px em 3 px. O HTML entregue pela rede de distribuição não é idêntico byte a byte ao da hospedagem. Os sete destinos foram confirmados na resposta pública.
- Varredura pública de 27 rotas, home, robots.txt e sitemap sem marcas pesquisadas. Os registros de dezembro disponíveis em LP tinham 431 requisições GET aos seis caminhos, sem parâmetros de campanha ou origem externa identificada. Isso não comprova ausência de links em anúncios, bios ou e-mails externos. Nenhuma campanha foi alterada.
- Reversão local em .build/reserva19 e .build/rotas-lp-rncwybz8. O comando ./publicar.sh --rotas-lp confere somente as regras da conta LP, sem espelhamento.

## Plano aprovado e diagnóstico anterior

## O que encontrei

- Conferi os 29 caminhos com index.html no Git, a raiz e o sitemap. Dos 29, 27 abriram. drb_aprovacao e fsa-ate-2026-12 retornaram 404. Nenhum HTML conferido apontou diretamente para lp.eduparmeggiani.com, wp-content, wp-includes ou wp-json. Falta verificar requisições em execução, arquivos do servidor fora do Git e entradas externas.
- Dez rotas públicas contêm marcas no código (wp-block, wp-embed ou wp-image). São bce, bce/2, bco, bpa, drb, gdp, gdp/2, mce, mpg e mpp. As duas BCE ainda declaram WordPress 7.1 como gerador (linha 31). A fonte de drb_aprovacao também tem resíduos. Essas marcas por si só não demonstram dependência.
- [Página de links](https://contemmagia.com.br/link/) (link/index.html, linhas 48–54). Os dois endereços em pv.contemmagia.com.br já redirecionam para coe e bpv. Os cinco em eduparmeggiani.com usam o domínio registrado como alias em docs/PUBLICACAO-EDU.md. A conexão caiu ao testar esses cinco. Os sete destinos diretos abriram em contemmagia.com.br.
- [Inventário da origem](https://lp.eduparmeggiani.com/wp-json/wp/v2/pages?per_page=100&_fields=slug) com 14 páginas. Oito têm rota própria de mesmo nome (bce, bco, bpa, drb, gdp, mce, mpg, mpp). As seis abaixo retornaram 404 no domínio novo e não estão nos sete links. A API respondeu, mas a leitura direta das seis na origem falhou. Antes de alterar o estado, confirmar os IDs no painel e guardar o estado anterior.

- Correção de 19/12 após leitura do .htaccess em produção. Há uma regra 302 de eduparmeggiani.com e www para as seis rotas em lp.eduparmeggiani.com e outra para a raiz. A busca inicial no HTML não detectou essas regras. A configuração local correspondente está em config/eduparmeggiani.htaccess, linhas 17–25.

## Execução proposta

1. **Preservar e conferir.** Comparar cada versão publicada com a fonte, guardar cópia para reversão e levantar links, scripts, imagens, fontes, vídeos, formulários, tags, redirects e páginas fora do sitemap. Cruzar acessos e URLs de campanhas, bio, e-mails e pós-compra com as rotas antigas. Registrar origem, destino e uso de cada uma. Não alterar campanhas nem mensagens.
2. **Usar as cópias existentes.** Em /link/ trocar somente o domínio dos sete endereços, usando https://contemmagia.com.br/ seguido de coe/, bpv/, gdp/, mce/, mpg/, drb/ ou bce/. Conferir produto, oferta e checkout antes de cada troca. Limpar as onze fontes, substituindo seletores usados junto com seus estilos. Conservar /bce/2/ e /gdp/2/. Não reativar prévias. Substituir dependências encontradas por arquivos próprios e corrigir também a geração se ela reintroduzir resíduos.
3. **Retirar as seis de circulação.** Decisão do dono em 19/12. `iat`, `t3x`, `wmpp-obrigado`, `6-edb`, `6-edb-obrigado` e `drb-vsl` ficam como rascunho no WordPress, sem migração, cópia fixa ou redirecionamento. Preservar conteúdo e revisões. Remover a regra 302 das seis, deixando valer o 404 existente. Retirar eventuais links para elas. Verificar as seis como rascunho no painel e, sem login, testar cada endereço com e sem barra e com parâmetros. Exigir 404 sem Location nos endereços antigos e ausência no sitemap. Não encaminhar nem para a home.

   A raiz é independente. Conferir a equivalência com a central antes de substituir o salto da raiz do Edu pela home oficial de Contém Magia. Manter intactos os outros destinos válidos.

4. **Validar e trocar.** Testar em celular e computador com a origem bloqueada, comparar capturas e conferir rede, botões, parâmetros, formulários e eventos sem cobrança. Publicar após autorização pelo fluxo do projeto, primeiro as regras da raiz pelo raiz.py, depois os links, incluindo as subrotas explicitamente. Atualizar lista de migração, home e sitemap só conforme elegibilidade. Fora das seis retiradas, preservar URLs antigas necessárias com redirecionamento direto e parâmetros. Evitar redirecionar tudo para a home.
5. **Encerrar a dependência.** Repetir a varredura pública após limpar cache, incluindo HTML final, CSS, JS, comentários, cabeçalhos, erros e recursos carregados após interação. Exigir zero menções e requisições ao sistema antigo e nenhum fluxo ativo sem destino. Se falhar, restaurar a versão afetada. Manter acesso administrativo aos rascunhos. Retirar somente a dependência pública do serviço antigo. Excluir conta, dados ou backups fica fora do plano.
