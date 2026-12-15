"""Arquivos da raiz de contemmagia.com.br: robots.txt, sitemap.xml e a home.

Uso:
  python3 raiz.py              # gera em .build/raiz para conferir
  python3 raiz.py --publicar   # gera, envia por FTP, instala os blocos do .htaccess e limpa o cache

O WordPress da raiz está desativado. Sem estes arquivos, /robots.txt e a home
caem nele e respondem erro 500, o que faz o Google parar de rastrear o domínio.
As páginas listadas vêm de config/raiz/paginas.json. Página filha (drb/2) nunca
entra nele: fica fora da home, do sitemap e do IndexNow.
Blocos do .htaccess instalados pelas marcas BEGIN/END: o da raiz de contemmagia.com.br
e o da migração do eduparmeggiani.com (config/eduparmeggiani.htaccess).
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(RAIZ, '.build', 'raiz')
SITE = 'https://contemmagia.com.br'
BLOCO = os.path.join(RAIZ, 'config', 'contemmagia-raiz.htaccess')
INICIO_BLOCO = '# BEGIN cm-pages raiz contemmagia.com.br'
FIM_BLOCO = '# END cm-pages raiz contemmagia.com.br'
ANTES_DE = '# BEGIN WordPress'
BLOCO_EDU = os.path.join(RAIZ, 'config', 'eduparmeggiani.htaccess')
INICIO_EDU = '# BEGIN CM migration eduparmeggiani.com'
FIM_EDU = '# END CM migration eduparmeggiani.com'
BACKUP_REMOTO = '.htaccess.bk-cm-raiz'
# O bloco "HttpHeaders" (resto do WordPress, inativo) limita os iframes das páginas pelo
# frame-src do Content-Security-Policy. Domínios de iframe que as páginas usam entram aqui.
IFRAMES_PERMITIDOS = ('https://form.raiz1.com.br',  # formulário de campanha do Raiz1 (bm26)
                      'https://www.youtube-nocookie.com')  # vídeo da bm26-vd
# Quem pode mostrar as páginas dentro de si (frame-ancestors): o app do Raiz1, para a prévia no
# celular das páginas de aprovação na tela Agentes.
ANCESTRAIS_PERMITIDOS = ('https://app.raiz1.com.br',)


def paginas():
    dados = json.load(open(os.path.join(RAIZ, 'config', 'raiz', 'paginas.json'), encoding='utf-8'))
    for grupo in dados['grupos']:
        for p in grupo['paginas']:
            if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*', p['slug']):
                raise SystemExit(f"paginas.json cita {p['slug']}: página filha ou slug inválida não entra na raiz")
            if not os.path.isfile(os.path.join(RAIZ, p['slug'], 'index.html')):
                raise SystemExit(f"paginas.json cita {p['slug']}, mas {p['slug']}/index.html não existe")
    return dados['grupos']


def ultima_mudanca(*caminhos):
    r = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', *caminhos], cwd=RAIZ,
                       capture_output=True, text=True)
    return r.stdout.strip()


def robots():
    return f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n"


def sitemap(grupos):
    def url(caminho, data):
        lastmod = f'<lastmod>{data}</lastmod>' if data else ''
        return f'  <url><loc>{SITE}/{caminho}</loc>{lastmod}</url>'
    # Home e /sobre saem do raiz.py e da lista de páginas: a data é a da última mudança deles.
    data_raiz = ultima_mudanca('raiz.py', 'config/raiz')
    linhas = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
              url('', data_raiz), url('sobre/', data_raiz)]
    for grupo in grupos:
        for p in grupo['paginas']:
            linhas.append(url(f"{p['slug']}/", ultima_mudanca(p['slug'])))
    linhas.append('</urlset>')
    return '\n'.join(linhas) + '\n'


EMPRESA = {"razao": "Escola Contém Magia Ltda", "cnpj": "48.923.018/0001-91",
           "email": "contato@contemmagia.com.br", "telefone": "11 2799-0423"}
# Arquivos fixos da raiz (ícone, logo e prévia de compartilhamento), gerados de
# eba/assets/img/logo-escola-720.webp e guardados em config/raiz/marca.
MARCA = ('favicon.ico', 'icone-192.png', 'logo-512.png', 'og-inicio.jpg')
REDES = {"instagram": "https://www.instagram.com/edu.parmeggiani/",
         "youtube": "https://www.youtube.com/@edu.parmeggiani"}
# Página oficial do livro na editora (sem link de afiliado).
LIVRO = "https://www.planetadelivros.com.br/livro-magia-com-plantas/411347"
FOTO_EDU = os.path.join(RAIZ, 'mpp', 'assets', 'edu_00001.webp')


def dados_estruturados():
    org = SITE + '/#organization'
    edu = SITE + '/#edu-parmeggiani'
    return {"@context": "https://schema.org", "@graph": [
        {"@type": "WebSite", "@id": SITE + '/#website', "name": "Escola Contém Magia", "url": SITE + '/',
         "inLanguage": "pt-BR", "publisher": {"@id": org}},
        {"@type": "Organization", "@id": org, "name": "Escola Contém Magia", "url": SITE + '/',
         "logo": {"@type": "ImageObject", "url": SITE + '/logo-512.png', "width": 512, "height": 512},
         "legalName": EMPRESA['razao'], "taxID": EMPRESA['cnpj'], "email": EMPRESA['email'],
         "telephone": "+55-" + EMPRESA['telefone'].replace(' ', '-'), "founder": {"@id": edu},
         "sameAs": [REDES['instagram'], REDES['youtube']]},
        {"@type": "Person", "@id": edu, "name": "Edu Parmeggiani", "url": SITE + '/sobre/',
         "image": SITE + '/sobre/edu-parmeggiani.webp',
         "jobTitle": "Sacerdote, cientista da religião e escritor", "worksFor": {"@id": org},
         "sameAs": [REDES['instagram'], REDES['youtube'], LIVRO]}]}


def inicio(grupos):
    """Home: a página central/ (build do preparar.py) com o cabeçalho de SEO da raiz."""
    pasta = os.path.join(RAIZ, '.build', 'central-home')
    shutil.rmtree(pasta, ignore_errors=True)
    subprocess.run([sys.executable, os.path.join(RAIZ, 'preparar.py'), 'central', '--saida', pasta],
                   cwd=RAIZ, check=True)
    with open(os.path.join(pasta, 'index.html'), encoding='utf-8') as f:
        return montar_inicio(f.read(), grupos)


def montar_inicio(pagina, grupos):
    titulo = 'Escola Contém Magia, de Edu Parmeggiani: Benzimento e Rezas'
    descricao = ('Guias, cursos e formações de Edu Parmeggiani sobre benzimento, rezas de benzedeira, ervas, '
                 'pemba, Exu, Pombogira e espiritualidade ancestral. Comece por aqui.')
    cabeca, corpo = pagina.split('</head>', 1)
    for padrao in (r'<title>.*?</title>', r'<link\b[^>]*\brel=["\']?(?:canonical|icon|apple-touch-icon)\b[^>]*>',
                   r'<meta\b[^>]*\b(?:name|property)=["\']?(?:description|robots|og:[\w:]+|twitter:\w+)\b[^>]*>'):
        cabeca = re.sub(padrao + r'\s*', '', cabeca, flags=re.I | re.S)
    ld = json.dumps(dados_estruturados(), ensure_ascii=False).replace('</', '<\\/')
    cabeca += f"""<title>{titulo}</title>
<meta name="description" content="{descricao}">
<link rel="canonical" href="{SITE}/">
<meta name="robots" content="max-image-preview:large">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icone-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/icone-192.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Escola Contém Magia">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{descricao}">
<meta property="og:url" content="{SITE}/">
<meta property="og:image" content="{SITE}/og-inicio.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Escola Contém Magia">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{ld}</script>
<style>.so-leitor{{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}</style>
"""
    # Os arquivos continuam em /central/assets/.
    pagina = re.sub(r'(?<![\w/.-])(?:\./)?assets/', '/central/assets/', cabeca + '</head>' + corpo)
    # O nome da escola segue no título principal, sem mudar o visual.
    pagina, n = re.subn(r'<h1>', '<h1><span class="so-leitor">Escola Contém Magia: </span>', pagina, count=1)
    if n != 1:
        raise SystemExit('central/index.html sem <h1>: home não gerada')
    # Toda página do paginas.json continua com link na home.
    extras = ''
    for i, grupo in enumerate(grupos):
        faltam = [p for p in grupo['paginas']
                  if not p.get('fora_da_home') and not re.search(rf'href=["\']?/{p["slug"]}/["\'\s>]', pagina)]
        if not faltam:
            continue
        nome = 'Mais sobre ' + grupo['titulo'].lower() if grupo['titulo'] == 'Benzimento' else grupo['titulo']
        itens = ''.join(f'<li><a class="item" href="/{p["slug"]}/"><span class="txt"><span class="nome">'
                        f'{html.escape(p["nome"])}</span><span class="linha">{html.escape(p.get("resumo", ""))}'
                        f'</span></span></a></li>' for p in faltam)
        extras += (f'<section class="cat" id="mais-{i}"><div class="cab"><h2>{html.escape(nome)}</h2></div>'
                   f'<ul class="lista">{itens}</ul></section>')
    fim_catalogo = re.search(r'</div>\s*</main>', pagina)
    if not fim_catalogo:
        raise SystemExit('central/index.html sem o fim do catálogo: home não gerada')
    pagina = pagina[:fim_catalogo.start()] + extras + pagina[fim_catalogo.start():]
    frase = 'Magia com Plantas (Editora Planeta).'
    if frase not in pagina:
        raise SystemExit('central/index.html sem a frase sobre o Edu: home não gerada')
    pagina = pagina.replace(frase, frase + ' Fundou a Escola Contém Magia, com guias em PDF, cursos e formações.', 1)
    e = EMPRESA
    pagina, n = re.subn(r'(CNPJ ' + re.escape(e['cnpj']) + r')', rf'\1<br>Suporte: {e["email"]} · {e["telefone"]}',
                        pagina, count=1)
    if n != 1:
        raise SystemExit('central/index.html sem o CNPJ no rodapé: home não gerada')
    return pagina


def sobre(grupos):
    ld = dados_estruturados()
    ld['@graph'].append({"@type": "ProfilePage", "@id": SITE + '/sobre/#pagina', "url": SITE + '/sobre/',
                         "name": "Edu Parmeggiani", "mainEntity": {"@id": SITE + '/#edu-parmeggiani'},
                         "isPartOf": {"@id": SITE + '/#website'}})
    ld = json.dumps(ld, ensure_ascii=False).replace('</', '<\\/')
    titulo = 'Edu Parmeggiani: quem é o fundador da Escola Contém Magia'
    descricao = ('Edu Parmeggiani é sacerdote de culto aos ancestrais, escritor e benzedeiro, autor de Magia com '
                 'Plantas (Editora Planeta) e fundador da Escola Contém Magia.')
    itens = ''.join(f'<li><a href="/{p["slug"]}/">{html.escape(p["nome"])}</a></li>'
                    for g in grupos for p in g['paginas'])
    e = EMPRESA
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo}</title>
<meta name="description" content="{descricao}">
<link rel="canonical" href="{SITE}/sobre/">
<meta name="robots" content="max-image-preview:large">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icone-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/icone-192.png">
<meta property="og:type" content="profile">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Escola Contém Magia">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{descricao}">
<meta property="og:url" content="{SITE}/sobre/">
<meta property="og:image" content="{SITE}/sobre/edu-parmeggiani.webp">
<meta property="og:image:alt" content="Edu Parmeggiani">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{ld}</script>
<style>
:root{{--fundo:#fbf7f2;--texto:#2b211b;--suave:#6b5a4e;--marca:rgb(200,50,0);--linha:#e8ddd2}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--fundo);color:var(--texto);font:17px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}}
main{{max-width:720px;margin:0 auto;padding:40px 16px 40px}}
.volta{{color:var(--suave);font-size:14px;text-decoration:none}}
h1{{font-family:Georgia,"Times New Roman",serif;font-weight:700;font-size:clamp(30px,6vw,42px);line-height:1.15;margin:20px 0 12px}}
h1::after{{content:"";display:block;width:56px;height:3px;background:rgb(255,67,0);margin-top:18px}}
h2{{font-family:Georgia,"Times New Roman",serif;font-size:24px;margin:40px 0 10px}}
img.foto{{width:100%;max-width:420px;height:auto;aspect-ratio:1200/1647;object-fit:cover;border-radius:6px;display:block;margin:24px 0}}
blockquote{{margin:0;padding:0 0 0 18px;border-left:3px solid var(--linha);color:var(--texto)}}
blockquote p{{margin:0 0 12px}}
ul{{margin:0;padding-left:20px}}
li{{margin:4px 0}}
a{{color:var(--marca)}}
footer{{color:var(--suave);font-size:14px;margin-top:48px;border-top:1px solid var(--linha);padding-top:20px}}
footer p{{margin:0 0 4px}}
footer a{{color:var(--texto)}}
</style>
</head>
<body>
<main>
<a class="volta" href="/">← Escola Contém Magia</a>
<h1>Edu Parmeggiani</h1>
<p>Sacerdote de culto aos ancestrais, cientista da religião em formação, escritor e benzedeiro.
Fundador da Escola Contém Magia, por onde já passaram mais de 44 mil alunos. Autor de
<em>Magia com Plantas</em>, publicado pela Editora Planeta.</p>
<img class="foto" src="/sobre/edu-parmeggiani.webp" alt="Edu Parmeggiani, fundador da Escola Contém Magia" width="1200" height="1647">
<h2>Trajetória</h2>
<blockquote>
<p>Eu cresci sendo levado à benzedeira. Criança sem dormir, chorando, com algo atravessado:
a gente levava na benzedeira. Na adolescência, entrei numa religião que via o benzimento como
coisa do mal. Me afastei. Anos depois, foi um benzimento que me reconciliou com a espiritualidade.
Desde então, são mais de 15 anos estudando e praticando.</p>
<p>Eu venho de origem evangélica. Sei o que é crescer dentro de uma estrutura que dá resposta pronta
e não aceita pergunta. Por isso esta escola não impõe visão religiosa nenhuma. Não vou te pedir para
abandonar a sua fé, nem para adotar a minha. Aqui a gente trabalha a espiritualidade, que vem antes
da religião e cabe em qualquer crença.</p>
</blockquote>
<h2>A Escola Contém Magia</h2>
<p>Guias em PDF, cursos e formações sobre benzimento, rezas de benzedeira, ervas, pemba e
espiritualidade ancestral, ensinados sem dogma e sem pedir que ninguém mude de religião.
Cada guia e curso tem garantia, de 7 ou 15 dias conforme a página: se não for para você,
o dinheiro é devolvido.</p>
<ul>{itens}</ul>
<h2>Onde acompanhar</h2>
<p><a href="{REDES["instagram"]}">Instagram @edu.parmeggiani</a><br>
<a href="{REDES["youtube"]}">YouTube: Contém Magia - Edu Parmeggiani</a></p>
<footer>
<p>{e["razao"]} · CNPJ {e["cnpj"]}</p>
<p>Suporte: <a href="mailto:{e["email"]}">{e["email"]}</a> · {e["telefone"]}</p>
<p>© Escola Contém Magia</p>
</footer>
</main>
</body>
</html>
"""


def llms(grupos):
    """/llms.txt: mapa do site em texto simples para IAs (formato llmstxt.org)."""
    linhas = ['# Escola Contém Magia', '',
              '> Escola de espiritualidade ancestral fundada por Edu Parmeggiani, sacerdote, cientista da '
              'religião e escritor, autor do livro Magia com Plantas (Editora Planeta). Guias em PDF, cursos '
              'e formações sobre benzimento, rezas de benzedeira, ervas, pemba, Exu, Pombogira e magia.', '',
              f'- [Quem é Edu Parmeggiani]({SITE}/sobre/): fundador da escola, formação e livro', '']
    for grupo in grupos:
        linhas.append(f"## {grupo['titulo']}")
        linhas.append('')
        for p in grupo['paginas']:
            resumo = f": {p['resumo']}" if p.get('resumo') else ''
            linhas.append(f"- [{p['nome']}]({SITE}/{p['slug']}/){resumo}")
        linhas.append('')
    return '\n'.join(linhas)


def chave_indexnow():
    return open(os.path.join(RAIZ, 'config', 'raiz', 'indexnow-chave.txt'), encoding='utf-8').read().strip()


def urls(grupos):
    return [SITE + '/', SITE + '/sobre/'] + [f"{SITE}/{p['slug']}/" for g in grupos for p in g['paginas']]


def avisar_indexnow(grupos):
    """Avisa Bing, Yandex e demais buscadores do IndexNow (o Google não participa)."""
    chave = chave_indexnow()
    corpo = {'host': 'contemmagia.com.br', 'key': chave, 'keyLocation': f'{SITE}/{chave}.txt',
             'urlList': urls(grupos)}
    req = urllib.request.Request('https://api.indexnow.org/indexnow', data=json.dumps(corpo).encode(),
                                 headers={'Content-Type': 'application/json; charset=utf-8'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            print(f'IndexNow: {r.status} para {len(corpo["urlList"])} endereços')
    except urllib.error.HTTPError as erro:
        print(f'IndexNow recusou: {erro.code} {erro.read()[:200]!r}')


def gerar():
    grupos = paginas()
    os.makedirs(SAIDA, exist_ok=True)
    arquivos = {'robots.txt': robots(), 'sitemap.xml': sitemap(grupos), 'inicio.html': inicio(grupos),
                'llms.txt': llms(grupos),
                f'{chave_indexnow()}.txt': chave_indexnow()}
    for nome, conteudo in arquivos.items():
        with open(os.path.join(SAIDA, nome), 'w', encoding='utf-8') as f:
            f.write(conteudo)
    for nome in MARCA:
        shutil.copyfile(os.path.join(RAIZ, 'config', 'raiz', 'marca', nome), os.path.join(SAIDA, nome))
    os.makedirs(os.path.join(SAIDA, 'sobre'), exist_ok=True)
    with open(os.path.join(SAIDA, 'sobre', 'index.html'), 'w', encoding='utf-8') as f:
        f.write(sobre(grupos))
    from PIL import Image
    with Image.open(FOTO_EDU) as foto:
        foto.convert('RGB').save(os.path.join(SAIDA, 'sobre', 'edu-parmeggiani.webp'), quality=82)
    nomes = list(arquivos) + list(MARCA) + ['sobre/index.html', 'sobre/edu-parmeggiani.webp']
    print('Gerado em', SAIDA, ':', ', '.join(nomes))
    return nomes


def ler_env():
    caminho = os.path.join(RAIZ, '.env')
    # Servidor: sem .env, as chaves vêm do ambiente da unidade do executor.
    if not os.path.exists(caminho):
        return dict(os.environ)
    env = {}
    for linha in open(caminho, encoding='utf-8'):
        linha = linha.strip()
        if linha and not linha.startswith('#') and '=' in linha:
            k, v = linha.split('=', 1)
            env[k.strip().removeprefix('export ').strip()] = v.strip().strip('"').strip("'")
    return env


def lftp(env, comandos):
    script = ('set ftp:ssl-allow true\nset ssl:verify-certificate no\nset xfer:clobber on\n'
              + comandos + '\nbye\n')
    # Senha por variável de ambiente: nunca aparece em mensagem de erro nem na lista de processos.
    ambiente = dict(os.environ, LFTP_PASSWORD=env['FTP_SENHA'])
    r = subprocess.run(['lftp', '--env-password', '-u', env['FTP_USUARIO'], env['FTP_HOST']],
                       input=script, text=True, env=ambiente, capture_output=True)
    if r.returncode:
        raise SystemExit('Falha no FTP: ' + (r.stderr or r.stdout).strip()[-500:])


def trocar_bloco(atual, arquivo, inicio, fim_marca, antes_de):
    """Troca o bloco entre as marcas; sem ele, insere antes da primeira marca de antes_de."""
    bloco = open(arquivo, encoding='utf-8').read().rstrip('\n') + '\n'
    if not bloco.startswith(inicio) or not bloco.rstrip('\n').endswith(fim_marca):
        raise SystemExit(f'{os.path.basename(arquivo)} sem as marcas BEGIN/END; nada enviado.')
    if inicio in atual:
        ini = atual.index(inicio)
        fim = atual.index(fim_marca, ini) + len(fim_marca)
        return atual[:ini] + bloco.rstrip('\n') + atual[fim:]
    marca = next((m for m in antes_de if m in atual), None)
    if marca is None:
        raise SystemExit('Não achei "# BEGIN WordPress" no .htaccess da raiz; nada enviado.')
    i = atual.index(marca)
    return atual[:i] + bloco + '\n' + atual[i:]


def com_bloco(atual):
    atual = trocar_bloco(atual, BLOCO, INICIO_BLOCO, FIM_BLOCO, (ANTES_DE,))
    return trocar_bloco(atual, BLOCO_EDU, INICIO_EDU, FIM_EDU, (INICIO_BLOCO, ANTES_DE))


def liberar_iframes(atual):
    """Acrescenta IFRAMES_PERMITIDOS ao frame-src e ANCESTRAIS_PERMITIDOS ao frame-ancestors de cada
    Content-Security-Policy do .htaccess."""
    def acrescentar(politica, diretiva, dominios):
        fonte = re.search(diretiva + r"([^;\"]*)", politica)
        if not fonte:
            return politica
        faltam = [d for d in dominios if d not in fonte.group(1).split()]
        if not faltam:
            return politica
        return politica[:fonte.end()] + ' ' + ' '.join(faltam) + politica[fonte.end():]

    def trocar(m):
        politica = acrescentar(m.group(2), 'frame-src', IFRAMES_PERMITIDOS)
        politica = acrescentar(politica, 'frame-ancestors', ANCESTRAIS_PERMITIDOS)
        return m.group(1) + politica + m.group(3)
    return re.sub(r'(Header set Content-Security-Policy ")([^"]*)(")', trocar, atual)


def publicar(nomes):
    env = ler_env()
    base = env.get('FTP_BASE', '/public_html/')
    remoto = os.path.join(SAIDA, 'htaccess-remoto.txt')
    novo = os.path.join(SAIDA, 'htaccess-novo.txt')
    lftp(env, f'cd {base}\nget .htaccess -o "{remoto}"')
    atual = open(remoto, encoding='utf-8').read()
    alterado = liberar_iframes(com_bloco(atual))
    open(novo, 'w', encoding='utf-8').write(alterado)
    envios = 'mkdir -p -f sobre\n' + '\n'.join(f'put "{os.path.join(SAIDA, n)}" -o {n}' for n in nomes)
    if alterado != atual:
        # Backup só da primeira versão (antes do bloco), para nunca sobrescrever o original;
        # depois dela, cada troca guarda a versão anterior com data, para reverter.
        if INICIO_BLOCO in atual:
            backup = f'put "{remoto}" -o {BACKUP_REMOTO}-{time.strftime("%Y%m%d-%H%M%S")}\n'
        else:
            backup = f'put "{remoto}" -o {BACKUP_REMOTO}\n'
        envios += f'\n{backup}put "{novo}" -o .htaccess'
    lftp(env, f'cd {base}\n{envios}')
    print('Enviado:', ', '.join(nomes), '| .htaccess', 'atualizado' if alterado != atual else 'sem mudança')
    limpar_cache(env, ['/', '/robots.txt', '/sitemap.xml', '/llms.txt', '/inicio.html'] + ['/' + n for n in MARCA] + ['/sobre/', '/sobre/edu-parmeggiani.webp'])
    avisar_indexnow(paginas())


def limpar_cache(env, caminhos):
    token, zona = env.get('CF_API_TOKEN'), env.get('CF_ZONE_ID')
    if not token or not zona:
        print('Sem credenciais Cloudflare: cache não limpo')
        return
    req = urllib.request.Request(
        f'https://api.cloudflare.com/client/v4/zones/{zona}/purge_cache',
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'},
        data=json.dumps({'files': [SITE + c for c in caminhos]}).encode(), method='POST')
    with urllib.request.urlopen(req, timeout=25) as r:
        ok = json.load(r).get('success')
    print('Cache limpo:' if ok else 'Cloudflare não confirmou a limpeza:', ', '.join(caminhos))


if __name__ == '__main__':
    nomes = gerar()
    if '--publicar' in sys.argv[1:]:
        publicar(nomes)
