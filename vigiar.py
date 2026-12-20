"""Verifica versões comerciais no ar, inclusive os dois caminhos dos testes ativos."""
from concurrent.futures import ThreadPoolExecutor
import argparse
import json
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urlsplit

from percurso import BASE, EDU, SITE, ROOT, MAPA, SLUG, baixar, provar


def diario(repo):
    # Sempre a consulta da main. Não muda a branch ou as dependências da pessoa.
    with tempfile.TemporaryDirectory(prefix='consulta-percurso-') as tmp:
        copia = Path(tmp)/'consulta.tar'
        subprocess.run(['git','-C',repo,'archive','--output',copia,'origin/main',
                        '.claude/hooks','.claude/scripts','docs/percurso-mpg',
                        'cloudflare/page-test-gate/src'],check=True)
        subprocess.run(['tar','-xf',copia,'-C',tmp],check=True)
        return json.loads(subprocess.check_output(
            ['node', Path(tmp)/'docs/percurso-mpg/diario.mjs', SITE['empresa']], timeout=200))


def rotas():
    paginas = subprocess.check_output(['git','ls-files','*/index.html'],cwd=ROOT,text=True)
    for f in paginas.splitlines():
        rota = str(Path(f).parent)
        if (re.fullmatch(SLUG+r'(?:/[0-9]+)?',rota) and not rota.endswith('_aprovacao')
                and not re.search(r'-ate-\d{4}-\d{2}$',rota)):
            yield rota


def alvos(dados):
    for rota in rotas():
        if rota in MAPA['sem_checkout'] and rota not in ('link','cfa'):
            continue
        yield (rota, BASE+'/'+rota+'/',None,None)
        if rota in MAPA['espelhos']:
            yield (rota, EDU+'/'+rota+'/',None,None)
    for f in dados['funis']:
        for t in f['testes']:
            if t['entrada']['host'] != urlsplit(BASE).hostname:
                raise ValueError('Teste em domínio sem conferência configurada')
            for braco in t['bracos']:
                c = braco['cookie']
                if not re.fullmatch(r'r1pt_[0-9a-f]{8}',c['nome']) or not re.fullmatch(r'[a-zA-Z0-9_-]+',c['valor']):
                    raise ValueError('Identificação de teste inválida')
                yield (braco['path'].strip('/'), BASE+t['entrada']['path'],
                       c['nome']+'='+c['valor'], 'pt-'+c['valor'])


def conferir(alvo):
    rota, entrada, cookie, marca = alvo
    try:
        html = baixar(entrada, cookie)
        if rota == 'cfa' and 'Pedidos indisponíveis no momento' not in html and '/c/cfa' not in html:
            raise ValueError('CFA sem aviso de indisponibilidade nem checkout')
        destinos = provar(rota, html, entrada, marca)
        if marca and not destinos:
            raise ValueError('versão de teste sem checkout')
    except Exception as e:
        return {'pagina':entrada,'versao':rota,'erro':str(e)[:280]}


def redirecionamento(rota):
    origem = f'{EDU}/{rota}/?utm_source=prova&fbclid=exemplo'
    try:
        # O destino precisa manter a consulta na primeira resposta, sem contagem de visita.
        url = subprocess.check_output(['curl','-fsS','--max-time','20','-o','/dev/null','-w','%{redirect_url}',origem],text=True)
        if url != origem.replace(EDU,BASE):
            raise ValueError('redirecionamento perdeu o destino ou os parâmetros')
    except Exception as e:
        return {'pagina':origem.split('?')[0],'erro':str(e)[:200]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--raiz1',type=Path,required=True)
    args = parser.parse_args()
    dados = diario(args.raiz1)
    lista = list(alvos(dados))
    if not lista or not dados['funis']:
        raise ValueError('inventário vazio')
    with ThreadPoolExecutor(max_workers=2) as executor:
        problemas = [p for p in executor.map(conferir, lista) if p]
        problemas += [p for p in executor.map(redirecionamento, MAPA['redirecionados']) if p]
    alertas = problemas + dados['alertas']
    print(json.dumps(dict(versoes=len(lista), funis=len(dados['funis']),
          redirecionamentos=len(MAPA['redirecionados']), bracos=sum(bool(t[2]) for t in lista),
          criterios=dados['criterios_alerta'], periodos=dados['periodos'], alertas=alertas),
          ensure_ascii=False))
    return 1 if alertas else 0


if __name__ == '__main__':
    raise SystemExit(main())
