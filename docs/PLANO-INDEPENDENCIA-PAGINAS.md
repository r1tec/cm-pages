# Páginas independentes · Contém Magia · 19/12/2026

Proposta para aprovação. O objetivo cobre tudo que chega ao visitante, inclusive código, arquivos, metadados e navegação. Manter o histórico interno e as cópias de segurança. Nenhuma alteração no ar nesta etapa.

## O que encontrei

- Conferi os 29 caminhos com index.html no Git, a raiz e o sitemap. Dos 29, 27 abriram. drb_aprovacao e fsa-ate-2026-12 retornaram 404. Nenhum HTML conferido apontou diretamente para lp.eduparmeggiani.com, wp-content, wp-includes ou wp-json. Falta verificar requisições em execução, arquivos do servidor fora do Git e entradas externas.
- Dez rotas públicas contêm marcas no código (wp-block, wp-embed ou wp-image). São bce, bce/2, bco, bpa, drb, gdp, gdp/2, mce, mpg e mpp. As duas BCE ainda declaram WordPress 7.1 como gerador (linha 31). A fonte de drb_aprovacao também tem resíduos. Essas marcas por si só não demonstram dependência.
- [Página de links](https://contemmagia.com.br/link/) (link/index.html, linhas 48–54). Os dois endereços em pv.contemmagia.com.br já redirecionam para coe e bpv. Os cinco em eduparmeggiani.com usam o domínio registrado como alias em docs/PUBLICACAO-EDU.md. A conexão caiu ao testar esses cinco. Os sete destinos diretos abriram em contemmagia.com.br.
- [Inventário da origem](https://lp.eduparmeggiani.com/wp-json/wp/v2/pages?per_page=100&_fields=slug) com 14 páginas. Oito têm rota própria de mesmo nome (bce, bco, bpa, drb, gdp, mce, mpg, mpp). As seis abaixo retornaram 404 no domínio novo e não estão nos sete links. A API respondeu, mas a leitura direta das seis na origem falhou. A fidelidade das cópias ainda precisa ser comprovada.

## Execução proposta

1. **Preservar e conferir.** Comparar cada versão publicada com a fonte, guardar cópia para reversão e levantar links, scripts, imagens, fontes, vídeos, formulários, tags, redirects e páginas fora do sitemap. Cruzar acessos e URLs de campanhas, bio, e-mails e pós-compra com as rotas antigas. Registrar origem, destino e uso de cada uma. Não alterar campanhas nem mensagens.
2. **Usar as cópias existentes.** Em /link/ trocar somente o domínio dos sete endereços, usando https://contemmagia.com.br/ seguido de coe/, bpv/, gdp/, mce/, mpg/, drb/ ou bce/. Conferir produto, oferta e checkout antes de cada troca. Limpar as onze fontes, substituindo seletores usados junto com seus estilos. Conservar /bce/2/ e /gdp/2/. Não reativar prévias. Substituir dependências encontradas por arquivos próprios e corrigir também a geração se ela reintroduzir resíduos.
3. **Importar as seis.** Usar docs/RECEITA-PAGINAS.md e docs/engenheiro-kit.md. Obter conteúdo renderizado, estilos e mídia pela origem, API ou exportação da hospedagem. Guardar as versões fixas fora da descoberta do publicador, com ações e rastreamento inativos no arquivo privado. Comparar com a origem antes de liberar.

| Origem | Destino se houver uso confirmado | Critério |
| --- | --- | --- |
| iat, t3x | /iat/, /t3x/ | Conferir validade da oferta e caminho de compra |
| drb-vsl | /drb-vsl/ | Preservar vídeo e momento de exibição da oferta. Não presumir equivalência com /drb/ |
| wmpp-obrigado, 6-edb-obrigado | Mesmos caminhos, fora da busca | Validar entrega e próximo passo sem compra nem disparo real |
| 6-edb | /6-edb/ | Consta como desenvolvimento. Manter privada salvo fluxo vigente |

4. **Validar e trocar.** Testar em celular e computador com a origem bloqueada, comparar capturas e conferir rede, botões, parâmetros, formulários e eventos sem cobrança. Publicar após autorização pelo fluxo do projeto, primeiro destinos, depois links, incluindo as subrotas explicitamente. Atualizar lista de migração, home e sitemap só conforme elegibilidade. Preservar URLs antigas necessárias com redirecionamento direto e parâmetros. Evitar redirecionar tudo para a home.
5. **Encerrar a dependência.** Repetir a varredura pública após limpar cache, incluindo HTML final, CSS, JS, comentários, cabeçalhos, erros e recursos carregados após interação. Exigir zero menções e requisições ao sistema antigo e nenhum fluxo ativo sem destino. Se falhar, restaurar a versão afetada. Só retirar o serviço antigo de operação após provar cobertura e restauração, mantendo os redirecionamentos independentes. Excluir conta, dados ou backups fica fora do plano.
