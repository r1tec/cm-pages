"""SEO do cabeçalho a partir de <slug>/seo.json (aplicado pelo preparar.py no build).

seo.json:
  titulo     — o título no Google e na aba (40–60 caracteres, palavra de compra no começo)
  descricao  — o texto embaixo do título no Google (até ~160, só promessas da página)
  produto    — nome do produto nos dados estruturados
  preco      — "39.90" (opcional); precisa aparecer na página como "R$ 39,90"
  imagem     — imagem de compartilhamento 1200x630, relativa à pasta da página
  imagem_alt — descrição da imagem
  garantia_dias — 7 (opcional); precisa aparecer na página ("7 dias", "sete dias")
  tipo       — "pergunta" para página de pergunta e resposta: marca Article (autor Edu),
               sem Product, sem produto/preço/garantia, e repassa utm_* aos links do site
  publicado  — "2026-12-10" (opcional, página de pergunta): data de publicação do artigo

O seo.json vence o que estiver escrito no HTML: título, descrição, canonical, og:*,
twitter:*, robots, ícones e o JSON-LD de Product são trocados no build. Também entra
o ORGANICO_JS, que rotula visitas de buscador para a venda chegar ao checkout como
orgânica. Página de venda não ganha link para fora: a ligação entre as páginas fica
na home e na página Sobre (raiz.py).

Página filha (drb/2): canonical, og:url e sku são os da original (/drb/); a imagem
de compartilhamento continua na pasta da filha. Sem seo.json, a filha ganha só o
canonical da original.
Método: docs/PLANO-SEO.md.
"""
import html
import json
import os
import re
import shutil

SITE = 'https://contemmagia.com.br'
TAGS_VELHAS = re.compile(
    r'<meta\b[^>]*\b(?:name|property)\s*=\s*["\'](?:description|og:[^"\']*|twitter:[^"\']*)["\'][^>]*>\s*', re.I)
CANONICAL = re.compile(r'<link\b[^>]*\brel\s*=\s*["\']canonical["\'][^>]*>\s*', re.I)
LD_PRODUTO = re.compile(
    r'<script\b[^>]*application/ld\+json[^>]*>(?:(?!</script>).)*"(?:Product|Article)"(?:(?!</script>).)*</script>\s*',
    re.S | re.I)
TITULO = re.compile(r'<title\b[^>]*>.*?</title>\s*', re.S | re.I)
ROBOTS = re.compile(r'<meta\b[^>]*\bname\s*=\s*["\']robots["\'][^>]*>\s*', re.I)
ICONES = re.compile(r'<link\b[^>]*\brel\s*=\s*["\'](?:shortcut )?(?:icon|apple-touch-icon)["\'][^>]*>\s*', re.I)
CHARSET = re.compile(r'<meta\b[^>]*\bcharset\s*=[^>]*>\s*', re.I)
VIEWPORT = re.compile(r'<meta\b[^>]*\bname\s*=\s*["\']viewport["\'][^>]*>\s*', re.I)
# Preload de fonte embutida (data:) não antecipa nada e repete a fonte no HTML.
PRELOAD_DATA = re.compile(r'<link\b(?=[^>]*\brel\s*=\s*["\']preload["\'])(?=[^>]*\bhref\s*=\s*["\']data:)[^>]*>\s*', re.I)
H1_VAZIO = re.compile(r'<h1\b[^>]*>\s*</h1>\s*', re.I)
ICONES_NOVOS = ('<link rel="icon" href="/favicon.ico" sizes="48x48">\n'
                '<link rel="icon" href="/icone-192.png" type="image/png" sizes="192x192">\n'
                '<link rel="apple-touch-icon" href="/icone-192.png">\n')
ORG_ID = SITE + '/#organization'

# Visita vinda de buscador e sem campanha ganha utm_source=<buscador>&utm_medium=organic
# no endereço; visita vinda de IA (ChatGPT, Perplexity, Gemini, Claude, Copilot) ganha
# utm_medium=ai. O ChatGPT já manda utm_source=chatgpt.com sem utm_medium: só esse
# utm_source sem meio é completado. Os scripts de compra repassam a URL ao checkout,
# então a venda chega rotulada. Anúncio (utm_medium/gclid/gbraid/wbraid/fbclid) e
# qualquer outro utm_source nunca são tocados. O começo do script não muda: o ORGANICO
# abaixo o reconhece para trocar a versão antiga.
ORGANICO_JS = (
    "<script>(function(){try{var q=new URLSearchParams(location.search);"
    "if(['utm_medium','gclid','gbraid','wbraid','fbclid'].some(function(k){return q.has(k)}))return;"
    "var s=null,m='organic',f=q.get('utm_source');"
    "if(f!==null){if(f!=='chatgpt.com')return;s=f;m='ai'}else{"
    "var h='';try{h=new URL(document.referrer).hostname}catch(e){}"
    "if(/(^|\\.)chatgpt\\.com$/.test(h)||h==='chat.openai.com'){s='chatgpt.com';m='ai'}"
    "else if(/(^|\\.)perplexity\\.ai$/.test(h)){s='perplexity.ai';m='ai'}"
    "else if(h==='gemini.google.com'){s='gemini.google.com';m='ai'}"
    "else if(/(^|\\.)claude\\.ai$/.test(h)){s='claude.ai';m='ai'}"
    "else if(h==='copilot.microsoft.com'){s='copilot.microsoft.com';m='ai'}"
    "else if(/^(www\\.)?google\\.[a-z.]+$/.test(h)||h==='com.google.android.googlequicksearchbox')s='google';"
    "else if(/^(www\\.)?bing\\.com$/.test(h))s='bing';"
    "else if(/(^|\\.)search\\.yahoo\\.com$/.test(h))s='yahoo';"
    "else if(/^(www\\.)?duckduckgo\\.com$/.test(h))s='duckduckgo';"
    "else if(/^(www\\.)?ecosia\\.org$/.test(h))s='ecosia';"
    "else if(h==='search.brave.com')s='brave'}"
    "if(!s)return;q.set('utm_source',s);q.set('utm_medium',m);"
    "history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash)}catch(e){}})();</script>")
# Página de pergunta (seo.json com "tipo": "pergunta"): o link para a página de venda leva
# junto a origem da visita (utm_*), senão o rótulo orgânico/ai se perde no clique. Roda
# depois do ORGANICO_JS (que fica antes no <head>) e só mexe em link do próprio domínio.
REPASSE_JS = (
    "<script data-repasse-origem>(function(){try{"
    "function r(){var q=new URLSearchParams(location.search),p=[];"
    "q.forEach(function(v,k){if(/^utm_/.test(k))p.push([k,v])});if(!p.length)return;"
    "document.querySelectorAll('a[href]').forEach(function(a){try{var u=new URL(a.getAttribute('href'),location.href);"
    "if(u.hostname!==location.hostname||u.pathname===location.pathname)return;"
    "p.forEach(function(x){if(!u.searchParams.has(x[0]))u.searchParams.set(x[0],x[1])});"
    "a.setAttribute('href',u.pathname+u.search+u.hash)}catch(e){}})}"
    "if(document.readyState!='loading')r();else document.addEventListener('DOMContentLoaded',r)"
    "}catch(e){}})();</script>")
REPASSE = re.compile(r'<script data-repasse-origem>.*?</script>\s*', re.S)
ORGANICO = re.compile(r'<script>\(function\(\)\{try\{var q=new URLSearchParams\(location\.search\);.*?</script>\s*', re.S)


def ler(pasta_fonte):
    caminho = os.path.join(pasta_fonte, 'seo.json')
    if not os.path.isfile(caminho):
        return None
    with open(caminho, encoding='utf-8') as f:
        return json.load(f)


def pergunta(cfg):
    return cfg.get('tipo') == 'pergunta'


def dentro(pasta, rel):
    base = os.path.realpath(pasta)
    return os.path.commonpath([base, os.path.realpath(os.path.join(pasta, rel))]) == base


def conferir(cfg, html_pagina, pasta_build):
    erros = []
    if cfg.get('tipo') not in (None, 'pergunta'):
        return [f'tipo "{cfg["tipo"]}" desconhecido (use "pergunta" ou omita)']
    if pergunta(cfg):
        erros += [f'página de pergunta não leva "{c}"' for c in ('produto', 'preco', 'garantia_dias') if cfg.get(c)]
    campos = ('titulo', 'descricao', 'imagem', 'imagem_alt') if pergunta(cfg) else \
        ('titulo', 'descricao', 'produto', 'imagem', 'imagem_alt')
    for campo in campos:
        if not cfg.get(campo):
            erros.append(f'falta "{campo}"')
    if erros:
        return erros
    if not 30 <= len(cfg['titulo']) <= 65:
        erros.append(f'título com {len(cfg["titulo"])} caracteres (use 30–65)')
    if not 70 <= len(cfg['descricao']) <= 165:
        erros.append(f'descrição com {len(cfg["descricao"])} caracteres (use 70–165)')
    if not os.path.isfile(os.path.join(pasta_build, cfg['imagem'])):
        erros.append(f'imagem {cfg["imagem"]} não chegou ao build')
    if cfg.get('preco'):
        inteiro, centavos = (cfg['preco'].split('.') + ['00'])[:2]
        milhar = f'{int(inteiro):,}'.replace(',', '.')
        # "R$ 39,90", "R$39,90", "R$ 397" (sem centavos só quando são 00), "R$ 1.297"
        numero = re.escape(milhar) + (f'(?:,{centavos})?' if centavos == '00' else f',{centavos}')
        texto = html.unescape(re.sub(r'<[^>]+>', ' ', html_pagina))
        if not re.search(r'R\$\s?' + numero + r'(?![\d,])', texto):
            erros.append(f'preço R$ {milhar},{centavos} do seo.json não aparece na página')
    if cfg.get('garantia_dias'):
        dias = int(cfg['garantia_dias'])
        extenso = {7: 'sete', 15: 'quinze', 30: 'trinta'}.get(dias, str(dias))
        texto = html.unescape(re.sub(r'<[^>]+>', ' ', html_pagina)).lower()
        if not re.search(rf'\b(?:{dias}|{extenso})\s+dias', texto):
            erros.append(f'garantia de {dias} dias do seo.json não aparece na página')
    return erros


def bloco(cfg, slug, pagina=None):
    # "home": a página é a da raiz; o endereço que vale para o Google é "/".
    url = f'{SITE}/' if cfg.get('home') else f'{SITE}/{slug}/'
    imagem = f'{SITE}/{pagina or slug}/' + cfg['imagem']
    a = lambda v: html.escape(v, quote=True)
    linhas = [
        f'<title>{html.escape(cfg["titulo"])}</title>',
        f'<meta name="description" content="{a(cfg["descricao"])}">',
        f'<link rel="canonical" href="{url}">',
        f'<meta property="og:type" content="{"article" if pergunta(cfg) else "website"}">',
        '<meta property="og:locale" content="pt_BR">',
        '<meta property="og:site_name" content="Escola Contém Magia">',
        f'<meta property="og:title" content="{a(cfg["titulo"])}">',
        f'<meta property="og:description" content="{a(cfg["descricao"])}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{imagem}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{a(cfg["imagem_alt"])}">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="robots" content="max-image-preview:large">',
        ICONES_NOVOS.rstrip('\n'),
        ORGANICO_JS,
    ]
    if pergunta(cfg):
        # Página de pergunta: artigo do Edu, sem Product (não é venda).
        artigo = {"@context": "https://schema.org", "@type": "Article", "headline": cfg['titulo'],
                  "description": cfg['descricao'], "image": [imagem], "inLanguage": "pt-BR",
                  "mainEntityOfPage": url,
                  "author": {"@type": "Person", "@id": SITE + '/#edu-parmeggiani', "name": "Edu Parmeggiani",
                             "url": SITE + '/sobre/'},
                  "publisher": {"@type": "Organization", "@id": ORG_ID, "name": "Escola Contém Magia",
                                "url": SITE + "/"}}
        if cfg.get('publicado'):
            artigo['datePublished'] = cfg['publicado']
        json_ld = json.dumps(artigo, ensure_ascii=False).replace('</', '<\\/')
        linhas += [REPASSE_JS, f'<script type="application/ld+json">{json_ld}</script>']
    elif cfg.get('preco'):
        produto = {"@context": "https://schema.org", "@type": "Product", "name": cfg['produto'], "sku": slug,
                   "description": cfg['descricao'], "image": [imagem],
                   "brand": {"@type": "Brand", "name": "Escola Contém Magia"},
                   "offers": {"@type": "Offer", "url": url, "price": cfg['preco'], "priceCurrency": "BRL",
                              "availability": "https://schema.org/InStock",
                              "seller": {"@type": "Organization", "@id": ORG_ID,
                                         "name": "Escola Contém Magia", "url": SITE + "/"}}}
        if cfg.get('garantia_dias'):
            # Garantia escrita na página: reembolso integral, sem custo, dentro do prazo.
            produto['offers']['hasMerchantReturnPolicy'] = {
                "@type": "MerchantReturnPolicy", "applicableCountry": "BR",
                "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
                "merchantReturnDays": int(cfg['garantia_dias']),
                "returnFees": "https://schema.org/FreeReturn",
                "refundType": "https://schema.org/FullRefund"}
        json_ld = json.dumps(produto, ensure_ascii=False).replace('</', '<\\/')
        linhas.append(f'<script type="application/ld+json">{json_ld}</script>')
    return '\n'.join(linhas) + '\n'


def canonical_html(texto, slug):
    """Só o canonical para a página indicada (filha sem seo.json)."""
    fim = texto.lower().find('</head>')
    if fim < 0:
        raise ValueError('HTML sem </head>')
    cabeca = CANONICAL.sub('', texto[:fim])
    return cabeca.rstrip() + f'\n<link rel="canonical" href="{SITE}/{slug}/">\n' + texto[fim:]


def aplicar_html(texto, cfg, slug, pagina=None):
    fim = texto.lower().find('</head>')
    if fim < 0:
        raise ValueError('HTML sem </head>')
    cabeca, resto = texto[:fim], texto[fim:]
    for padrao in (TAGS_VELHAS, CANONICAL, LD_PRODUTO, ORGANICO, REPASSE, ROBOTS, ICONES, PRELOAD_DATA):
        cabeca = padrao.sub('', cabeca)
    viewports = VIEWPORT.findall(cabeca)
    if len(viewports) > 1:
        cabeca = VIEWPORT.sub('', cabeca)
        cabeca = re.sub(r'(<head\b[^>]*>)', lambda m: m.group() + '\n' + viewports[0].strip(), cabeca, count=1, flags=re.I)
    novo = bloco(cfg, slug, pagina)
    if TITULO.search(cabeca):
        cabeca = TITULO.sub(lambda _: novo, cabeca, count=1)
    else:
        charset = re.search(r'<meta\b[^>]*charset[^>]*>', cabeca, re.I)
        pos = charset.end() if charset else cabeca.lower().find('>', cabeca.lower().find('<head')) + 1
        cabeca = cabeca[:pos] + '\n' + novo + cabeca[pos:]
    # Charset como primeiro item do <head>: o navegador só o procura nos 1024 bytes iniciais.
    cabeca = CHARSET.sub('', cabeca)
    cabeca = re.sub(r'<head\b[^>]*>\s*', lambda m: m.group().rstrip() + '\n<meta charset="utf-8">\n',
                    cabeca, count=1, flags=re.I)
    resto = H1_VAZIO.sub('', resto)
    return cabeca + resto


def aplicar(pasta_fonte, pasta_build, slug=None, pagina=None):
    """Aplica o seo.json da página no index.html do build; sem seo.json não faz nada.

    slug: página canônica (a original, para uma filha); pagina: pasta servida (drb/2).
    """
    cfg = ler(pasta_fonte)
    slug = slug or os.path.basename(os.path.normpath(pasta_fonte))
    filha = bool(pagina) and pagina != slug
    caminho = os.path.join(pasta_build, 'index.html')
    if cfg is None:
        if not filha:
            return False
        with open(caminho, encoding='utf-8') as f:
            texto = f.read()
        with open(caminho, 'w', encoding='utf-8') as f:
            f.write(canonical_html(texto, slug))
        return True
    with open(caminho, encoding='utf-8') as f:
        texto = f.read()
    # A imagem fica na pasta da página: caminho que sai dela (.., absoluto ou link) nunca vai ao build.
    if cfg.get('imagem') and not dentro(pasta_fonte, cfg['imagem']):
        raise ValueError(f'{pagina or slug}/seo.json: imagem {cfg["imagem"]} fora da pasta da página')
    # Exportações empacotadas só levam ao build as imagens que a página usa.
    imagem_fonte = os.path.join(pasta_fonte, cfg.get('imagem') or '')
    imagem_build = os.path.join(pasta_build, cfg.get('imagem') or '')
    if cfg.get('imagem') and os.path.isfile(imagem_fonte) and not os.path.isfile(imagem_build):
        os.makedirs(os.path.dirname(imagem_build), exist_ok=True)
        shutil.copyfile(imagem_fonte, imagem_build)
    erros = conferir(cfg, texto, pasta_build)
    if erros:
        raise ValueError(f'{pagina or slug}/seo.json: ' + '; '.join(erros))
    with open(caminho, 'w', encoding='utf-8') as f:
        f.write(aplicar_html(texto, cfg, slug, pagina if filha else None))
    return True
