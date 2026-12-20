#!/usr/bin/env python3
"""Executa o HTML a publicar (ou os bytes recebidos pelo monitor) sem rede."""
import argparse
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from verificar import achar_chrome


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.bio = False

    def handle_starttag(self, tag, attrs):
        campos = dict(attrs)
        if tag == 'script' and 'data-origem-bio' in campos:
            self.bio = True
        href = campos.get('href') or ''
        if tag == 'a' and href.startswith('https://pay.contemmagia.com.br/'):
            if not re.fullmatch(r'https://pay\.contemmagia\.com\.br/c/[a-z0-9][a-z0-9_-]*/?(?:[?#].*)?', href):
                raise ValueError('destino de checkout incompatível')
            self.links.append(href)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('html', help='arquivo final ou - para stdin')
    p.add_argument('rota')
    p.add_argument('--entrada')
    p.add_argument('--marca')
    args = p.parse_args()
    if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*(?:/\d+)?', args.rota):
        p.error('rota inválida')
    entrada = args.entrada or f'https://contemmagia.com.br/{args.rota}/'
    if not re.fullmatch(r'https://(?:contemmagia\.com\.br|eduparmeggiani\.com)/[a-z0-9_-]+(?:/\d+)?/?', entrada):
        p.error('entrada deve ser a URL da página sem parâmetros')
    chrome = achar_chrome()
    if not chrome:
        raise ValueError('Chrome indisponível')
    html = sys.stdin.buffer.read() if args.html == '-' else Path(args.html).read_bytes()
    parser = Links()
    parser.feed(html.decode('utf-8'))
    parser.close()
    if not parser.links:
        raise ValueError('nenhum botão de checkout')
    with tempfile.TemporaryDirectory(prefix='cliques-') as perfil:
        # O Chrome nunca herda credenciais do executor nem usa o perfil pessoal.
        env = {k: os.environ[k] for k in ('PATH', 'LANG', 'TMPDIR') if k in os.environ}
        env['HOME'] = str(Path.home())
        dados = dict(entrada=entrada, rota=args.rota, marca=args.marca,
                     links=parser.links, bio=parser.bio, html=html.decode('utf-8'))
        return subprocess.run(['node', Path(__file__).with_suffix('.mjs'), chrome, perfil],
                              input=json.dumps(dados).encode(), env=env).returncode


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError) as erro:
        sys.exit(f'Prova de cliques falhou: {erro}')
