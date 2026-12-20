"""Prova do pacote comercial. Nenhuma chamada de checkout, compra ou envio de evento."""
from functools import lru_cache
from html.parser import HTMLParser
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit, parse_qs

from rastreamento import GTM_ID

ROOT = Path(__file__).resolve().parent
SITE = json.loads((ROOT/'config/rai-pedidos.json').read_text())
MAPA = json.loads((ROOT/'config/percurso.json').read_text())
BASE = SITE['dominio']
PAY = SITE['checkout']
EDU = 'https://eduparmeggiani.com'
SLUG = r'[a-z0-9][a-z0-9_-]*'
PAT = re.compile('https://' + re.escape(PAY) + '/c/(' + SLUG + r')/?(?:[?#].*)?')


class Elementos(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.links, self.duvidas, self.scripts = [], [], []
        self.em_script = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script':
            self.em_script = True
        if tag == 'a':
            self.links.append(a.get('href') or '')
        if tag in ('a','button','form','input','div','span'):
            for k, v in attrs:
                if v and k != 'href' and (PAY in v or '/checkout-' in v):
                    self.duvidas.append('compra por ' + k)
            if tag == 'a' and (a.get('onclick') or a.get('href','') and a['href'].lower().startswith('javascript:')):
                self.duvidas.append('navegação por JavaScript')
            if tag == 'button' and a.get('onclick'):
                self.duvidas.append('botão por JavaScript')

    def handle_endtag(self, tag):
        if tag == 'script':
            self.em_script = False

    def handle_data(self, data):
        if self.em_script:
            self.scripts.append(data)


def analisar(rota, html):
    if not re.fullmatch(SLUG + r'(?:/[0-9]+)?', rota):
        raise ValueError('rota inválida')
    if rota.endswith('_aprovacao'):
        if any(t in html for t in ('track-page-journey','data-r1-origem','gtm.start','cmEarlyPageView')):
            raise ValueError('prévia com coleta de jornada de produção')
        return set()
    pagina = Elementos(html)
    for script in pagina.scripts:
        literal = script.replace(r'\/', '/').lower()
        if PAY + '/c/' in literal or '/checkout-' in literal:
            raise ValueError('checkout embutido em script. Usar uma âncora de compra verificável')
    pai = rota.split('/')[0]
    esperado = MAPA['funis'].get(rota, MAPA['funis'].get(pai, pai))
    destinos = set()
    for link in pagina.links:
        m = PAT.fullmatch(link)
        if not m:
            if PAY in link.lower() or 'checkout-' in link.lower() or re.search(r'(?i)/c/[a-z0-9_-]+',link):
                raise ValueError('checkout não reconhecido ou atalho sem validação')
            continue
        destino = m[1]
        if destino != esperado and rota != 'link':
            raise ValueError(f'checkout de {destino}, esperado {esperado}')
        parametros = parse_qs(urlsplit(link).query, keep_blank_values=True)
        if 'offer' in parametros and parametros['offer'] != ['alt']:
            raise ValueError('oferta ambígua ou desconhecida')
        if 'r1j' in parametros:
            raise ValueError('identificador de percurso fixo no botão')
        destinos.add((destino, 'offer' in parametros))
    if pagina.duvidas:
        raise ValueError('revisar ' + ', '.join(sorted(set(pagina.duvidas))))
    if rota == 'link':
        internos = [urlsplit(x) for x in pagina.links if x.startswith(BASE + '/')]
        if not internos or 'data-origem-bio' not in html or any(
                parse_qs(u.query).get('utm_source') != ['bio_edu'] or
                parse_qs(u.query).get('utm_medium') != ['organico'] for u in internos):
            raise ValueError('origem incompleta na bio')
    if not destinos:
        if not MAPA['sem_checkout'].get(rota, '').strip():
            raise ValueError('sem checkout válido. Para conteúdo sem venda, registrar a finalidade em config/percurso.json')
        if 'track-page-journey' in html:
            raise ValueError('observador comercial sem destino')
        return set()
    if len([s for s in pagina.scripts if 'gtm.start' in s and GTM_ID in s and 'googletagmanager.com/gtm.js' in s]) != 1:
        raise ValueError('GTM do site ausente ou duplicado')
    if set(re.findall(r'\bGTM-[A-Z0-9]{5,}\b',html)) - {GTM_ID}:
        raise ValueError('container GTM de outra origem')
    if html.count('data-r1-origem') != 1 or html.count("document.cookie='r1_origem=") != 1:
        raise ValueError('cookie de origem ausente ou duplicado')
    if html.count('track-page-journey') != 1 or len({s for s,_ in destinos}) != 1:
        raise ValueError('jornada ausente ou ambígua')
    slug = next(iter(destinos))[0]
    def corresponde(s):
        if 'track-page-journey' not in s:
            return False
        # No primeiro observador, o único caminho possível era o do funil.
        return (f"slug='{slug}', route='/{rota}'" in s or
                (rota == slug and f"var slug='{slug}', journey=null" in s and
                 "location.pathname==='/'+slug||location.pathname==='/'+slug+'/'" in s))
    if not any(corresponde(s) for s in pagina.scripts):
        raise ValueError('jornada aponta para outro caminho ou funil')
    return destinos


@lru_cache(maxsize=None)
def oferta(slug, alternativa):
    # Não enviar identificadores de visita nem parâmetros da campanha ao executor.
    href = f'https://{PAY}/c/{slug}' + ('?offer=alt' if alternativa else '')
    js = "import {linkAtivo} from './scripts/pedidos-rai.mjs'; if (!linkAtivo(process.argv[1])) process.exit(2)"
    r = subprocess.run(['node','--input-type=module','-e',js,href], cwd=ROOT, timeout=70,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if r.returncode == 2:
        raise ValueError('funil ou oferta inativa em ' + href)
    if r.returncode:
        raise ValueError('não foi possível conferir a oferta em ' + href)


def provar(rota, html, entrada=None, marca=None):
    destinos = analisar(rota, html)
    for d in destinos:
        oferta(*d)
    if destinos:
        cmd = [sys.executable, str(ROOT/'scripts/provar-cliques.py'), '-', rota]
        if entrada:
            cmd.extend(['--entrada', entrada])
        if marca:
            cmd.extend(['--marca', marca])
        subprocess.run(cmd, input=html.encode(), cwd=ROOT, timeout=125, check=True,
                       stdout=subprocess.DEVNULL)
    return len(destinos)


def baixar(url, cookie=None):
    args = ['curl','--proto','=https','--max-time','20','--retry','1','-fsS','-w','\n%{http_code}']
    if cookie:
        args += ['-H','Accept: text/html','--cookie',cookie]
    r = subprocess.run(args + [url], stdout=subprocess.PIPE, check=True, timeout=46)
    data, status = r.stdout.rsplit(b'\n', 1)
    if status != b'200':
        raise ValueError(f'{url} HTTP {status.decode()}')
    return data.decode('utf-8')


def conferir_no_ar(rota, previsto):
    if rota.endswith('_aprovacao'):
        return
    bases = [BASE] + ([EDU] if rota in MAPA['espelhos'] else [])
    for origem in bases:
        url = f'{origem}/{rota}/'
        for espera in (0, 2, 5):
            time.sleep(espera)
            recebido = baixar(url)
            if recebido == previsto:
                break
        else:
            raise ValueError(url + ' difere da versão enviada. Conferir cache e cópia antes de tentar novamente.')
        print(url, 'HTML público idêntico ao conferido')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('modo',choices=['antes','depois'])
    parser.add_argument('pasta', type=Path)
    parser.add_argument('rotas',nargs='+')
    args = parser.parse_args()
    for rota in dict.fromkeys(r.rstrip('/') for r in args.rotas):
        html = (args.pasta/rota.replace('/','__')/'index.html').read_text(encoding='utf8')
        if args.modo == 'antes':
            print(rota, 'destinos validados', provar(rota,html))
        else:
            conferir_no_ar(rota,html)


if __name__ == '__main__':
    main()
