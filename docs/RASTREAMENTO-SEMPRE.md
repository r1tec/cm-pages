# Rastreamento em toda página comercial

A preparação e a publicação seguem a mesma regra para página nova, importada, cópia, oferta alternativa, restauração, promoção da prévia e teste A/B. A falha impede a troca da versão. O checkout continua disponível mesmo se o navegador bloquear a coleta.

## Antes de editar

- Confirme finalidade, endereço público, oferta, empresa e botões da página, inclusive os de celular. Uma versão de aprovação termina em `_aprovacao`. Prepare de novo na rota final ao promover.
- O padrão é venda. Se o endereço difere do funil, registre o destino correto em `config/percurso.json` e confira o cadastro de página e aliases no Raiz1. A filha numérica herda o funil da mãe. Página sem venda exige finalidade documentada em `sem_checkout`. Não dispense uma venda por falta de botão. Em captura, prove também a gravação da origem no formulário, sem envio real.
- Use âncoras HTTPS para o checkout da empresa. Compare todos os destinos com a origem. Converta botões programados, links encurtados e redirecionamentos em âncoras verificáveis antes de aprovar. Preserve oferta alternativa e fragmentos. Remova tags antigas conflitantes. Não copie identificadores de anúncio de outra campanha.
- Na bio, preserve a marca orgânica apenas quando não há campanha de entrada. Nos remetentes do Raiz1 use a integração de UTMs. Confira manualmente a saída de terceiros e textos com links antes do envio. Em WhatsApp e e-mail orgânicos, identifique o canal real. Não invente campanha, anúncio ou compra.

## Publicar

1. Rode `python3 preparar.py <rota>`. O HTML comercial recebe o GTM configurado, o cookie de retorno e o observador. A cópia de aprovação não deve gravá-los. Olhe o preview e compare os botões com o inventário.
2. Use `./publicar.sh <rotas>` ou a publicação do painel. O lote passa por `percurso.py antes` nos arquivos exatos de envio. A porta do executor confere cada oferta distinta, inclusive a alternativa. Em seguida o Chrome isolado simula cliques, captura o destino e os eventos sem tocar no checkout. Não há venda nem campanha reais. Indisponibilidade da consulta bloqueia o lote. O modo restrito `--jornada` exige a prévia e o par de cópias antes e depois. A restauração de uma cópia exata permite recuperar o site se a API estiver indisponível.
3. A conferência pública compara o HTML com a versão aprovada sem sorteio. Em mudanças de teste, rode também o monitor abaixo com o cadastro vivo. O teste precisa servir a filha na entrada e na rota direta. Se houver diferença, confira a cópia do envio e alterações concorrentes antes de restaurar.
4. Alteração em rastreamento exige `python3 scripts/testar-percurso.py`, `python3 scripts/testar-publicacao.py`, `python3 scripts/testar-rastreamento.py`, `python3 scripts/provar-cliques.test.py`, `node scripts/testar-origem.cjs`. Prepare mpg, bce, gdp/2, bce/2 e link e rode `node scripts/testar-jornada.mjs` e `node scripts/testar-bio.mjs`.

Nas páginas com checkout, o navegador inclui `r1j` na URL copiável sem mudar a consulta da campanha, o fragmento ou a rota. Abrir a cópia em outro navegador leva o mesmo identificador e as UTMs de entrada até o checkout. A página já observada fica registrada uma vez. Um anúncio novo pelo link de campanha abre outro percurso. O cookie de origem já guardado mantém sua data. O identificador acompanha observações e, sozinho, não atribui anúncio nem venda. A bio continua repassando a origem aos links de venda.

Para atualizar as páginas em produção, `--jornada` troca os trechos conhecidos de jornada e de cookie no HTML baixado. Aplique apenas a cópia conferida e use o mesmo backup para a restauração. A bio sem checkout permanece com os mesmos bytes.

## Conferência diária e após mudança de oferta

Na raiz deste projeto, rode `python3 vigiar.py --raiz1 /caminho/do/repositorio/raiz1-lovable` com origin/main atualizado. A consulta usa SQL somente leitura por empresa. A sonda verifica versões comerciais do repositório, links da bio, espelhos e redirecionamentos do Edu, inclusive cada braço ativo na entrada com o cookie do teste e cliente de leitura sem contagem. O identificador da variante deve sobreviver ao clique. A contagem por funil inclui zeros. O relatório compara 24 horas com o histórico disponível e separa queda relevante de ausência de amostra.

Avisar sobre alertas ou falha no próprio monitor. Agrupar por página e causa. Repetir a conferência depois da correção. Uma venda sem página observada pode ter vindo de checkout direto ou de uma falha de medição. Não atribuir crédito por inferência nem alterar anúncios, regra de pausa, verba ou pesos. O ensaio de V2 e V3 está em docs/percurso-mpg/ensaio-local.md no Raiz1.
