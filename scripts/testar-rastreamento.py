"""Regressões de rastreamento e da transformação restrita, sem rede."""
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import alinhar_gtm
from estatico import ORIGEM_ANTERIOR_JS, ORIGEM_JS
from rastreamento import (GTM_SCRIPT, JORNADA_BASE, JORNADA_ROTA_AB, normalizar_gtm,
                          meta_antecipado_na_pagina, instrumentar_jornada)


class RastreamentoTest(unittest.TestCase):
    def test_jornada_por_destino_exige_repasse_unico(self):
        raiz = Path(__file__).resolve().parent.parent
        for slug in ('mpg', 'bce', 'bce/2'):
            pasta = raiz / slug
            html = (pasta / 'index.html').read_text(encoding='utf8')
            novo = instrumentar_jornada(html, pasta)
            self.assertEqual(novo.count('track-page-journey'), 1)
            self.assertIn(f"slug='{slug.split('/')[0]}', route='/{slug}'", novo)
            with self.assertRaises(ValueError):
                instrumentar_jornada(novo, pasta)
            for errado in (html + html, html.replace('open(n,', 'open(m,'),
                           html.replace('function u(url)', 'function outro(url)')):
                with self.assertRaises(ValueError):
                    instrumentar_jornada(errado, pasta)

    def test_jornada_nativa_preserva_corpo_e_gtm_e_ignora_falsos_destinos(self):
        href = '<a href="https://pay.contemmagia.com.br/c/destino?offer=alt">Ir</a>'
        base = '<html><head>' + GTM_SCRIPT + '</head><body>' + href + '</body></html>'
        novo = instrumentar_jornada(base, 'variante')
        self.assertIn("slug='destino', route='/variante'", novo)
        self.assertTrue(novo.startswith(base.split('</body>')[0]))
        for link in [href.replace('.br/', '.br.invalid/'), href.replace('https:', 'http:'),
                     href.replace('destino?', 'destino/extra?'), '<!--' + href + '-->']:
            html = base.replace(href, link)
            self.assertEqual(instrumentar_jornada(html, 'variante'), html)
        self.assertEqual(instrumentar_jornada(base, 'teste_aprovacao'), base)
        with self.assertRaises(ValueError):
            instrumentar_jornada(base.replace(href, href + href.replace('destino', 'outro')), 'variante')
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / 'rastreamento.json').write_text(json.dumps({
                'meta_pageview_antecipado': False, 'jornada_checkout': False}))
            self.assertEqual(instrumentar_jornada(base, folder), base)

    def test_jornada_publica_so_a_previa_conferida_inclusive_filha(self):
        # A sessão FTP e o cache são isolados. Nem credenciais nem rede reais.
        link = '<a href="https://pay.contemmagia.com.br/c/oferta">Ir</a>'
        pagina_original = '<html><head>' + GTM_SCRIPT + '</head><body>' + link
        anterior = (JORNADA_BASE + ' try{\n' + JORNADA_ROTA_AB +
                    "     journey=uuid();\n     if(!__BIO__)record('page',location.href);\n   }\n }catch(e){}\n")
        with patch('rastreamento.JORNADA_JS', anterior):
            html = instrumentar_jornada(pagina_original + ORIGEM_ANTERIOR_JS + '</body></html>', 'oferta/2')
        esperado = instrumentar_jornada(pagina_original + ORIGEM_JS + '</body></html>', 'oferta/2').encode()
        self.assertEqual(alinhar_gtm.jornada(html, 'oferta/2'), esperado)
        with self.assertRaisesRegex(ValueError, 'observador'):
            alinhar_gtm.jornada(html.replace('journey=uuid();', 'journey=custom();'), 'oferta/2')
        with self.assertRaisesRegex(ValueError, 'ausente'):
            alinhar_gtm.jornada(pagina_original + ORIGEM_ANTERIOR_JS + '</body></html>', 'oferta/2')
        html = html.encode()
        remoto = '/public_html/oferta/2/index.html'
        arquivos = {remoto: html}
        with patch('alinhar_gtm.provar'), patch('alinhar_gtm.conferir_no_ar'), tempfile.TemporaryDirectory() as pasta, patch.dict(os.environ, {
                'FTP_HOST': 'local', 'FTP_USUARIO': 'teste', 'FTP_SENHA': 'teste'}, clear=True), \
                patch('alinhar_gtm.ftplib.FTP_TLS') as conectar, contextlib.redirect_stdout(io.StringIO()):
            anterior = Path.cwd()
            os.chdir(pasta)
            try:
                pagina = Path('oferta/2')
                pagina.mkdir(parents=True)
                (pagina / 'index.html').write_text('versão local diferente')
                ftp = conectar.return_value
                ftp.retrbinary.side_effect = lambda cmd, cb: cb(arquivos[cmd[5:]])
                ftp.storbinary.side_effect = lambda cmd, data: arquivos.update({cmd[5:]: data.read()})
                ftp.rename.side_effect = lambda a, b: arquivos.update({b: arquivos.pop(a)})

                def executar(*args):
                    with patch.object(sys, 'argv', ['alinhar_gtm.py', '--jornada', *args, 'oferta/2']):
                        alinhar_gtm.main()

                executar()
                ftp.storbinary.assert_not_called()
                previa, = Path('.build/jornada-backup').iterdir()
                enviado = previa / 'oferta/2.after.html'
                self.assertEqual(enviado.read_bytes(), esperado)
                self.assertIn(b"slug='oferta', route='/oferta/2'", esperado)
                publicar = ('--aplicar', '--conferir-previa', str(previa))
                arquivos[remoto] += b' '
                with self.assertRaisesRegex(RuntimeError, 'desde a prévia'):
                    executar(*publicar)
                arquivos[remoto] = html
                enviado.write_bytes(esperado + b' ')
                with self.assertRaisesRegex(RuntimeError, 'desde a prévia'):
                    executar(*publicar)
                ftp.storbinary.assert_not_called()
                enviado.write_bytes(esperado)
                executar(*publicar)
                self.assertEqual(arquivos, {remoto: esperado})
                executar('--aplicar', '--restaurar-backup', str(previa))
                self.assertEqual(arquivos, {remoto: html})
            finally:
                os.chdir(anterior)

    def test_piloto_idempotente_e_reversivel(self):
        before = '<html><head>' + GTM_SCRIPT + '</head><body>Oferta</body></html>'
        after = normalizar_gtm(before, meta_antecipado=True)
        self.assertEqual(normalizar_gtm(after, meta_antecipado=True), after)
        self.assertEqual(normalizar_gtm(after), before)
        self.assertEqual(after.count('fbq.cmEarlyPageView = true'), 1)

    def test_rejeita_instalacao_ambigua(self):
        for html in ('<head></head>', GTM_SCRIPT + GTM_SCRIPT):
            with self.assertRaises(ValueError):
                normalizar_gtm(html, meta_antecipado=True)
        with self.assertRaises(ValueError):
            normalizar_gtm(GTM_SCRIPT, imediato=True, meta_antecipado=True)

    def test_opt_in_explicito(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertFalse(meta_antecipado_na_pagina(folder))
            config = Path(folder) / 'rastreamento.json'
            config.write_text(json.dumps({'meta_pageview_antecipado': True}))
            self.assertTrue(meta_antecipado_na_pagina(folder))
            config.write_text(json.dumps({'meta_pageview_antecipado': False}))
            self.assertFalse(meta_antecipado_na_pagina(folder))

    def test_configuracao_por_pagina(self):
        with tempfile.TemporaryDirectory() as folder:
            config = Path(folder) / 'rastreamento.json'
            config.write_text(json.dumps({'meta_pageview_antecipado': True, 'meta_envio_leve': True,
                                          'oferta': 'texto:R$ 39,90</script>'}))
            cfg = meta_antecipado_na_pagina(folder)
            self.assertEqual(cfg, {'envio_leve': True, 'oferta': 'texto:R$ 39,90</script>'})
            html = normalizar_gtm('<head>' + GTM_SCRIPT + '</head>', meta_antecipado=cfg)
            self.assertEqual(html.count('window.__cmMetaCfg='), 1)
            self.assertNotIn('39,90</script>', html)
            self.assertEqual(normalizar_gtm(html, meta_antecipado=cfg), html)
            self.assertNotIn('window.__cmMetaCfg=', normalizar_gtm(html, meta_antecipado=True))
            for bad in ({'meta_pageview_antecipado': True, 'extra': 1},
                        {'meta_pageview_antecipado': True, 'meta_envio_leve': 'sim'},
                        {'meta_pageview_antecipado': True, 'jornada_checkout': 1},
                        {'meta_pageview_antecipado': True, 'oferta': ' '},
                        {'oferta': 'x'}):
                config.write_text(json.dumps(bad))
                with self.assertRaises(ValueError):
                    meta_antecipado_na_pagina(folder)
            config.write_text(json.dumps({'meta_pageview_antecipado': False, 'oferta': 'x'}))
            self.assertFalse(meta_antecipado_na_pagina(folder))


if __name__ == '__main__':
    unittest.main()
