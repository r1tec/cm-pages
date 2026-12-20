"""Contratos comerciais do site, sem rede."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from otimizar import _rastreamento_final
from percurso import analisar, provar
from rastreamento import GTM_SCRIPT, GTM_ID

def montar(corpo, head=''):
    return _rastreamento_final(f'<html><head>{head}</head><body>{corpo}</body></html>', 'exemplo')

link = '<a href="https://pay.contemmagia.com.br/c/exemplo">Comprar</a>'

class Contrato(unittest.TestCase):
    def test_html_novo_importado_e_barra(self):
        for html in (montar(link), montar(link,GTM_SCRIPT), montar(link.replace('exemplo"', 'exemplo/"'))):
            self.assertEqual(analisar('exemplo',html), {('exemplo',False)})
            self.assertEqual(html.count('gtm.start'),1)

    def test_perda_parcial_total_e_destino(self):
        for s in ('', '<button onclick="location.href=\'https://pay.contemmagia.com.br/c/exemplo\'">Ir</button>',
                  '<a href="https://link.contemmagia.com.br/checkout-eba">Ir</a>',
                  link+'<button onclick="comprar()">Comprar</button>',link.replace('exemplo','errado'),
                  link+'<button id="outro">Comprar</button><script>document.getElementById("outro").addEventListener("click",()=>location.href="https://pay.contemmagia.com.br/c/errado")</script>'):
            with self.assertRaises(ValueError):
                analisar('exemplo',montar(s))

    def test_cookie_gtm_e_jornada(self):
        for t in ("document.cookie='r1_origem=", GTM_ID, 'track-page-journey'):
            with self.assertRaises(ValueError):
                analisar('exemplo',montar(link).replace(t,''))
        with self.assertRaises(ValueError):
            montar(link, GTM_SCRIPT.replace(GTM_ID,'GTM-OUTRO123'))

    def test_observador_sem_rota_so_na_entrada_do_proprio_funil(self):
        html = montar(link).replace(", route='/exemplo'",'').replace(
            "path===route", "location.pathname==='/'+slug||location.pathname==='/'+slug+'/'")
        self.assertEqual(analisar('exemplo',html),{('exemplo',False)})
        with self.assertRaises(ValueError):
            analisar('exemplo/2',html)

    def test_bio_e_excecao(self):
        previa = _rastreamento_final(montar(link), 'exemplo_aprovacao')
        self.assertFalse(analisar('exemplo_aprovacao',previa))
        self.assertNotIn('gtm.start',previa)
        self.assertNotIn('data-r1-origem',previa)
        with self.assertRaises(ValueError):
            analisar('link','<a href="https://contemmagia.com.br/teste">Ir</a>')
        self.assertFalse(analisar('sobre','<p>Sobre</p>'))
        self.assertFalse(analisar('exemplo_aprovacao','<p>Prévia</p>'))
        with self.assertRaises(ValueError):
            analisar('exemplo_aprovacao',montar(link))

    def test_consulta_tambem_oferta_antiga_e_alternativa(self):
        html = montar(link + link.replace('exemplo"', 'exemplo?offer=alt"'))
        with patch('percurso.oferta') as check, patch('percurso.subprocess.run'):
            provar('exemplo',html)
            self.assertEqual({c.args for c in check.call_args_list},{('exemplo', True),('exemplo',False)})
            check.side_effect = ValueError('inativa')
            with self.assertRaisesRegex(ValueError,'inativa'):
                provar('exemplo',html)

if __name__ == '__main__':
    unittest.main()
