---
name: seo
description: Prepara o SEO de uma página do motor de páginas (cm-pages, rp-pages) — pesquisa das palavras que a persona busca, título e descrição com gancho de curiosidade, imagem de compartilhamento, dados de produto e entrada no sitemap. Use em toda página nova (chamada pela preparar-pagina) e quando o dono pedir SEO, Google, busca orgânica ou "aparecer no Google". Não muda texto visível da página.
---

# SEO da página

Domínio, marca, método próprio e passos do site: seção do site (`.claude/CLAUDE.md`). O SEO mora em `<slug>/seo.json`,
aplicado pelo `seo.py` dentro do `preparar.py`: nunca edite título, descrição,
`og:` ou JSON-LD à mão no HTML — o build troca tudo pelo `seo.json`.

## Passos

1. **Fatos da página primeiro.** Do build (`.build/<slug>/index.html`): nome
   exato do produto, promessa do H1, formato (PDF, curso, aula), preço que
   aparece escrito ("R$ 39,90"), autor citado. Só entra no SEO o que a página
   já afirma.
2. **Palavras reais.** `python3 scripts/palavras_chave.py "<tema>" "<tema> pdf"
   "como <verbo> <tema>" "<produto> <autor ou marca>" …` (10–30 sementes).
   Separe em três camadas — **compra** (já quer o produto: "guia de …",
   "… pdf", "curso de …"), **marca** (procura o nome do produto/autor) e
   **curiosidade** (dor da persona). Use a grafia que as pessoas buscam.
3. **`<slug>/seo.json`:**
   - `titulo`: 40–60 caracteres, palavra de compra no começo, nome do produto,
     sem código interno ("V3", "DRB");
   - `descricao`: 140–160, abre com o gancho de curiosidade da persona e fecha
     com o formato; nada de prometer cura, dinheiro ou resultado garantido;
   - `garantia_dias` (7, 15…: o prazo de reembolso escrito na página; o build
     confere);
   - `produto`, `preco` ("39.90", o valor à vista escrito na página; o build
     recusa preço que a página não mostra), `imagem`
     (`assets/og-<slug>.jpg`) e `imagem_alt`.
4. **Imagem de compartilhamento:** `python3 scripts/og_imagem.py <slug>
   <imagem>`. Prefira foto ou capa/mockup do produto; arte só de letras sai
   ruim. Olhe o resultado antes de seguir.
5. **Build e conferência:** `python3 preparar.py <slug>`; confira no build um
   `<title>`, uma descrição, um canonical, um `Product`, e que o corpo da
   página não mudou.
6. **Sitemap e home:** se a seção do site tiver gerador de home/sitemap, inclua
   a página nele como lá está descrito; sem gerador, não mexa nos arquivos da raiz
   do site sem pedido. O
   rótulo de venda orgânica (`utm_medium=organic` para visita de buscador) entra
   sozinho com o `seo.json`; o botão de compra precisa repassar a URL ao checkout,
   como as páginas atuais já fazem.
7. **Publicar** segue a skill `publicar`. Depois, se a seção do site indicar acesso ao
   Search Console, peça indexação da URL nova.

## Não fazer

- Marcar avaliações/estrelas a partir de depoimentos em imagem ou de outros
  sites (risco de punição manual); FAQ marcado não aparece mais no Google.
- Trocar slug por SEO (quebra campanhas).
- Pôr link na página de venda que não seja o checkout (zero distração). Também
  não esconder links só para o Google: é spam (link oculto). A ligação entre as
  páginas, quando existe, fica na home do site (ver seção do site).
- BreadcrumbList, VideoObject de depoimento, preço riscado ou `priceValidUntil`
  inventado (ganho nulo ou risco).
- Republicar página cujo build diverge do que está no ar sem conferir o corpo
  contra a versão publicada.

## Rastreamento de páginas comerciais

Confira o destino após redirecionamentos, espelhos e troca de rota. Simule busca, bio e anúncio com identificadores. Não substitua uma campanha existente pelo rótulo orgânico. Valide o repasse aos botões na versão final conforme a seção do site.
