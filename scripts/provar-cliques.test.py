"""python3 scripts/provar-cliques.test.py (Node e Chrome do motor)."""
from pathlib import Path
import subprocess
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rastreamento import JORNADA_JS, JORNADA_NATIVA


OBSERVADOR = (JORNADA_JS + JORNADA_NATIVA).replace(
    '__ROUTE__', 'gdp/2').replace('__SLUG__', 'gdp').replace('__BIO__', 'false')
HTML = """<!doctype html><base href="/gdp/2/"><body>
<a href="https://pay.contemmagia.com.br/c/gdp?trk_src=pt-teste">Comprar</a>
<a href="https://pay.contemmagia.com.br/c/gdp?offer=alt&amp;trk_src=pt-teste#fim">Outra</a>
<script>(function(){var H='pay.contemmagia.com.br';""" + OBSERVADOR + '})();</script>'


class Teste(unittest.TestCase):
    def conferir(self, html, erro=None):
        r = subprocess.run([sys.executable, Path(__file__).with_name('provar-cliques.py'),
                            '-', 'gdp/2', '--entrada', 'https://eduparmeggiani.com/gdp/',
                            '--marca', 'pt-teste'], text=True, input=html, capture_output=True)
        self.assertEqual(r.returncode, int(erro is not None), r.stderr)
        self.assertIn(erro or '14 percursos', r.stderr if erro else r.stdout)

    def test_variante_na_mae(self):
        self.conferir(HTML)

    def test_barra_final(self):
        self.conferir(HTML.replace('/c/gdp?', '/c/gdp/?'))

    def test_base_errada(self):
        self.conferir(HTML.replace('/gdp/2/', '/gdp/3/'), 'base da variante')

    def test_marca_errada(self):
        self.conferir(HTML.replace('pt-teste#', 'pt-outra#'), 'botão 2')

    def test_segundo_sem_evento(self):
        self.conferir(HTML.replace("record('click',n)", "if(!n.includes('alt'))record('click',n)"),
                      'botão 2 esperados os eventos')

    def test_oferta_perdida(self):
        self.conferir(HTML.replace('a.href=x.toString()', "x.searchParams.delete('offer');a.href=x.toString()"),
                      'botão 2 destino')


if __name__ == '__main__':
    unittest.main()
