import json
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import raiz

WP = "# BEGIN WordPress\nRewriteRule . /index.php [L]\n# END WordPress\n"
OUTRO = 'RewriteRule ^p\\-trilha "https://exemplo/" [R=301,L]\n'


class BlocosHtaccessTests(unittest.TestCase):
    def test_instala_os_dois_blocos_antes_do_wordpress(self):
        novo = raiz.com_bloco(OUTRO + "\n" + WP)
        self.assertEqual(novo.count(raiz.INICIO_EDU), 1)
        self.assertEqual(novo.count(raiz.INICIO_BLOCO), 1)
        self.assertLess(novo.index(raiz.INICIO_EDU), novo.index(raiz.INICIO_BLOCO))
        self.assertLess(novo.index(raiz.FIM_BLOCO), novo.index("# BEGIN WordPress\n"))
        self.assertTrue(novo.startswith(OUTRO))
        self.assertTrue(novo.endswith(WP))
        self.assertEqual(raiz.com_bloco(novo), novo)  # idempotente

    def test_troca_bloco_edu_existente_sem_mexer_no_resto(self):
        edu = open(raiz.BLOCO_EDU, encoding="utf-8").read().rstrip("\n")
        velho = edu.replace("(eba|fsa|gdp)", "(eba)")
        atual = velho + "\n\n" + OUTRO + "\n" + WP
        novo = raiz.com_bloco(atual)
        self.assertIn(edu, novo)
        self.assertNotIn("(eba)", novo)
        sem_blocos = novo.replace(edu, "")
        i, f = sem_blocos.index(raiz.INICIO_BLOCO), sem_blocos.index(raiz.FIM_BLOCO) + len(raiz.FIM_BLOCO)
        self.assertEqual(sem_blocos[:i] + sem_blocos[f:].lstrip("\n"), "\n\n" + OUTRO + "\n" + WP)

    def test_sem_wordpress_nao_envia(self):
        with self.assertRaises(SystemExit):
            raiz.com_bloco(OUTRO)

    def test_regra_de_noindex_vigente(self):
        bloco = open(raiz.BLOCO, encoding="utf-8").read()
        self.assertIn("RewriteRule ^ecm-26(?:-v1)?(?:/|$) - [E=CM_NOINDEX:1]", bloco)


class PaginasRaizTests(unittest.TestCase):
    def test_filha_nao_entra_na_raiz(self):
        with tempfile.TemporaryDirectory() as temp:
            raiz_tmp = pathlib.Path(temp)
            (raiz_tmp / "config" / "raiz").mkdir(parents=True)
            (raiz_tmp / "drb" / "2").mkdir(parents=True)
            (raiz_tmp / "drb" / "2" / "index.html").write_text("x")
            (raiz_tmp / "drb" / "index.html").write_text("x")
            dados = {"grupos": [{"titulo": "G", "paginas": [{"slug": "drb", "nome": "D"},
                                                            {"slug": "drb/2", "nome": "D2"}]}]}
            (raiz_tmp / "config" / "raiz" / "paginas.json").write_text(json.dumps(dados))
            with patch.object(raiz, "RAIZ", str(raiz_tmp)), self.assertRaisesRegex(SystemExit, "drb/2"):
                raiz.paginas()

    def test_sobre_vem_da_pasta_e_so_a_lista_e_renovada(self):
        with tempfile.TemporaryDirectory() as temp:
            raiz_tmp = pathlib.Path(temp)
            (raiz_tmp / "sobre").mkdir()
            (raiz_tmp / "sobre" / "index.html").write_text(
                "<h1>Texto da equipe</h1><!-- lista-de-paginas: x --><ul><li>velha</li></ul><!-- /lista-de-paginas --><p>fim</p>")
            grupos = [{"titulo": "G", "paginas": [{"slug": "bce", "nome": "B & C"}]}]
            with patch.object(raiz, "RAIZ", str(raiz_tmp)):
                html = raiz.sobre(grupos)
            self.assertIn("<h1>Texto da equipe</h1>", html)
            self.assertIn('<ul><li><a href="/bce/">B &amp; C</a></li></ul>', html)
            self.assertNotIn("velha", html)
            self.assertTrue(html.endswith("<p>fim</p>"))

    def test_sobre_sem_o_trecho_da_lista_nao_e_gerada(self):
        with tempfile.TemporaryDirectory() as temp:
            raiz_tmp = pathlib.Path(temp)
            (raiz_tmp / "sobre").mkdir()
            (raiz_tmp / "sobre" / "index.html").write_text("<h1>Sem lista</h1>")
            with patch.object(raiz, "RAIZ", str(raiz_tmp)), self.assertRaisesRegex(SystemExit, "lista-de-paginas"):
                raiz.sobre([])

    def test_sitemap_e_indexnow_sem_filhas_nem_canario(self):
        grupos = raiz.paginas()
        slugs = [p["slug"] for g in grupos for p in g["paginas"]]
        self.assertNotIn("r1pt-teste", slugs)
        self.assertFalse([u for u in raiz.urls(grupos) if "r1pt-teste" in u or u.rstrip("/").split("/")[-1].isdigit()])

    def test_llms_lista_todas_as_paginas_e_o_sobre(self):
        grupos = raiz.paginas()
        texto = raiz.llms(grupos)
        self.assertTrue(texto.startswith("# Escola Contém Magia\n"))
        self.assertIn(raiz.SITE + "/sobre/", texto)
        for g in grupos:
            self.assertIn("## " + g["titulo"], texto)
            for p in g["paginas"]:
                self.assertIn(f"]({raiz.SITE}/{p['slug']}/)", texto)

    def test_sitemap_com_data_na_home_e_no_sobre(self):
        xml = raiz.sitemap(raiz.paginas())
        for loc in (raiz.SITE + "/", raiz.SITE + "/sobre/"):
            self.assertRegex(xml, rf"<loc>{loc}</loc><lastmod>\d{{4}}-\d\d-\d\d</lastmod>")

    def test_same_as_com_instagram_e_livro(self):
        grafo = {n["@type"]: n for n in raiz.dados_estruturados()["@graph"]}
        self.assertIn(raiz.REDES["instagram"], grafo["Organization"]["sameAs"])
        self.assertIn(raiz.LIVRO, grafo["Person"]["sameAs"])


if __name__ == "__main__":
    unittest.main()
