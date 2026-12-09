import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import seo

CFG = {"titulo": "Rezas e Benzimentos Antigos de Benzedeira: o Diário em PDF",
       "descricao": "As rezas que as benzedeiras guardavam a sete chaves, para proteger a casa e abrir caminhos.",
       "produto": "Diário", "preco": "39.90", "imagem": "assets/og.jpg", "imagem_alt": "Capa"}
PAGINA = ("<html><head><meta charset='UTF-8'><title>DRB – V3</title>"
          "<meta name='description' content='velha'><meta property=\"og:title\" content=\"x\">"
          "<link rel=\"canonical\" href=\"https://contemmagia.com.br/drb/\" />"
          '<script type="application/ld+json">{"@type": "Product"}</script>'
          "<script>var manter=1</script></head><body>Por R$ 39,90</body></html>")


class SeoTests(unittest.TestCase):
    def test_troca_cabecalho_sem_duplicar_e_e_idempotente(self):
        uma = seo.aplicar_html(PAGINA, CFG, "drb")
        duas = seo.aplicar_html(uma, CFG, "drb")
        self.assertEqual(uma, duas)
        self.assertEqual(uma.count("<title>"), 1)
        self.assertEqual(uma.count('name="description"'), 1)
        self.assertEqual(uma.count('rel="canonical"'), 1)
        self.assertEqual(uma.count('"Product"'), 1)
        self.assertNotIn("V3", uma)
        self.assertIn("var manter=1", uma)
        self.assertIn("<body>Por R$ 39,90", uma)
        self.assertIn("Por R$ 39,90</body>", uma)  # nenhum link novo no corpo

    def test_limpa_cabecalho_e_corpo(self):
        pagina = ('<html><head><link rel="preload" as="font" href="data:font/woff2;base64,AAAA" crossorigin>'
                  '<meta name="viewport" content="a"><meta name="viewport" content="b">'
                  '<link rel="icon" href="assets/favicon.png"><meta name="robots" content="index">'
                  "<meta charset='UTF-8'><title>x</title></head><body><h1></h1><h1>Oi</h1>"
                  'Por R$ 39,90 e 7 dias de garantia</body></html>')
        cfg = dict(CFG, garantia_dias=7)
        uma = seo.aplicar_html(pagina, cfg, "drb")
        self.assertEqual(uma, seo.aplicar_html(uma, cfg, "drb"))
        self.assertTrue(uma.startswith('<html><head>\n<meta charset="utf-8">'))
        self.assertNotIn("data:font", uma)
        self.assertEqual(uma.count('name="viewport"'), 1)
        self.assertNotIn("assets/favicon.png", uma)
        self.assertEqual(uma.count('name="robots"'), 1)
        self.assertNotIn("<h1></h1>", uma)
        self.assertIn("<h1>Oi</h1>", uma)
        self.assertIn('"merchantReturnDays": 7', uma)

    def test_recusa_garantia_que_a_pagina_nao_mostra(self):
        with tempfile.TemporaryDirectory() as tmp:
            (pathlib.Path(tmp) / "assets").mkdir()
            (pathlib.Path(tmp) / "assets/og.jpg").write_bytes(b"x")
            self.assertEqual(seo.conferir(dict(CFG, garantia_dias=7), PAGINA.replace("39,90", "39,90 sete dias"), tmp), [])
            self.assertTrue(seo.conferir(dict(CFG, garantia_dias=15), PAGINA, tmp))

    def test_recusa_preco_que_a_pagina_nao_mostra(self):
        with tempfile.TemporaryDirectory() as tmp:
            (pathlib.Path(tmp) / "assets").mkdir()
            (pathlib.Path(tmp) / "assets/og.jpg").write_bytes(b"x")
            self.assertEqual(seo.conferir(CFG, PAGINA, tmp), [])
            erros = seo.conferir(dict(CFG, preco="49.90"), PAGINA, tmp)
            self.assertTrue(any("49,90" in e for e in erros))
            plano = "<body>R$ 1.297 à vista ou 12x de R$ 130,22</body>"
            self.assertEqual(seo.conferir(dict(CFG, preco="1297.00"), plano, tmp), [])
            self.assertTrue(seo.conferir(dict(CFG, preco="129.00"), plano, tmp))
            self.assertTrue(seo.conferir(dict(CFG, preco="397.00"), "<body>R$ 397,50</body>", tmp))

    @unittest.skipUnless(shutil.which("node"), "sem node")
    def test_organico_rotula_so_visita_de_buscador_sem_campanha(self):
        js = re.search(r"<script>(.*)</script>", seo.ORGANICO_JS, re.S).group(1)
        casos = [  # (busca na URL, referrer, busca esperada depois)
            ("", "https://www.google.com.br/", "?utm_source=google&utm_medium=organic"),
            ("", "android-app://com.google.android.googlequicksearchbox/", "?utm_source=google&utm_medium=organic"),
            ("", "https://www.bing.com/", "?utm_source=bing&utm_medium=organic"),
            ("?x=1", "https://duckduckgo.com/", "?x=1&utm_source=duckduckgo&utm_medium=organic"),
            ("?utm_source=meta&utm_medium=cpc", "https://www.google.com/", "?utm_source=meta&utm_medium=cpc"),
            ("?fbclid=abc", "https://www.google.com/", "?fbclid=abc"),
            ("", "", ""),
            ("", "https://mail.google.com/", ""),
            ("", "https://instagram.com/", ""),
            # IA: utm_medium=ai, pelo utm_source do ChatGPT ou pelo referrer
            ("?utm_source=chatgpt.com", "", "?utm_source=chatgpt.com&utm_medium=ai"),
            ("?utm_source=chatgpt.com", "https://chatgpt.com/", "?utm_source=chatgpt.com&utm_medium=ai"),
            ("?utm_source=chatgpt.com&utm_medium=cpc", "", "?utm_source=chatgpt.com&utm_medium=cpc"),
            ("", "https://chatgpt.com/", "?utm_source=chatgpt.com&utm_medium=ai"),
            ("", "https://www.perplexity.ai/", "?utm_source=perplexity.ai&utm_medium=ai"),
            ("", "https://gemini.google.com/", "?utm_source=gemini.google.com&utm_medium=ai"),
            ("", "https://claude.ai/", "?utm_source=claude.ai&utm_medium=ai"),
            ("", "https://copilot.microsoft.com/", "?utm_source=copilot.microsoft.com&utm_medium=ai"),
            ("?fbclid=abc", "https://chatgpt.com/", "?fbclid=abc"),
            ("?gclid=abc", "https://www.perplexity.ai/", "?gclid=abc"),
            ("?utm_source=foo", "https://www.google.com/", "?utm_source=foo"),
            ("?utm_source=foo", "https://claude.ai/", "?utm_source=foo"),
            ("", "https://fakechatgpt.com/", ""),
        ]
        roteiro = "const casos=" + json.dumps(casos) + ";const out=[];for(const [busca,ref,_] of casos){" \
            "const location={pathname:'/drb/',hash:'',search:busca};" \
            "const history={state:null,replaceState(s,t,u){location.search=new URL(u,'https://x').search}};" \
            "const document={referrer:ref};" + "(function(location,history,document){" + js + "})(location,history,document);" \
            "const c=new URL('https://pay.contemmagia.com.br/c/drb');" \
            "new URLSearchParams(location.search).forEach((v,k)=>{if(!c.searchParams.has(k))c.searchParams.set(k,v)});" \
            "out.push([location.search,c.search])}console.log(JSON.stringify(out))"
        saida = json.loads(subprocess.run(["node", "-e", roteiro], capture_output=True, text=True, check=True).stdout)
        for (busca, ref, esperado), (depois, checkout) in zip(casos, saida):
            self.assertEqual(depois, esperado, ref)
            self.assertEqual(checkout, esperado, ref)

    def test_pergunta_marca_article_sem_product_e_e_idempotente(self):
        cfg = {"tipo": "pergunta", "titulo": "Exu é do mal? A verdade que te esconderam sobre Exu",
               "descricao": "Te ensinaram a ter medo de Exu. Entenda de onde veio essa ideia e o que ele é de verdade.",
               "imagem": "assets/og.jpg", "imagem_alt": "Exu", "publicado": "2026-12-10"}
        pagina = "<html><head><title>x</title></head><body><a href='/mce/'>Guia</a></body></html>"
        uma = seo.aplicar_html(pagina, cfg, "exu-e-do-mal")
        self.assertEqual(uma, seo.aplicar_html(uma, cfg, "exu-e-do-mal"))
        self.assertNotIn('"Product"', uma)
        ld = json.loads(re.search(r'application/ld\+json">(.*?)</script>', uma).group(1))
        self.assertEqual(ld["@type"], "Article")
        self.assertEqual(ld["author"]["@id"], seo.SITE + "/#edu-parmeggiani")
        self.assertEqual(ld["datePublished"], "2026-12-10")
        self.assertIn('og:type" content="article"', uma)
        self.assertEqual(uma.count("data-repasse-origem"), 1)
        self.assertEqual(uma.count("<script>(function(){try{var q=new URLSearchParams"), 1)
        # venda continua sem repasse nem Article
        venda = seo.aplicar_html(PAGINA, CFG, "drb")
        self.assertNotIn("data-repasse-origem", venda)
        self.assertNotIn('"Article"', venda)

    def test_pergunta_recusa_campos_de_venda(self):
        cfg = {"tipo": "pergunta", "titulo": "t" * 40, "descricao": "d" * 100, "imagem": "a.jpg",
               "imagem_alt": "x", "preco": "39.90", "produto": "MCE"}
        with tempfile.TemporaryDirectory() as d:
            pathlib.Path(d, "a.jpg").write_bytes(b"x")
            erros = seo.conferir(cfg, "<html></html>", d)
        self.assertIn('página de pergunta não leva "preco"', erros)
        self.assertIn('página de pergunta não leva "produto"', erros)
        self.assertEqual(seo.conferir({"tipo": "blog"}, "", "."), ['tipo "blog" desconhecido (use "pergunta" ou omita)'])

    @unittest.skipUnless(shutil.which("node"), "sem node")
    def test_repasse_leva_utm_da_visita_ao_link_do_site(self):
        js = re.search(r"<script data-repasse-origem>(.*)</script>", seo.REPASSE_JS, re.S).group(1)
        casos = [  # (busca na URL, href, href esperado)
            ("?utm_source=google&utm_medium=organic", "/mce/", "/mce/?utm_source=google&utm_medium=organic"),
            ("?utm_source=chatgpt.com&utm_medium=ai", "https://contemmagia.com.br/mce/#x",
             "/mce/?utm_source=chatgpt.com&utm_medium=ai#x"),
            ("?utm_source=a&utm_medium=b", "/mce/?utm_source=x", "/mce/?utm_source=x&utm_medium=b"),
            ("?utm_source=a&fbclid=z&nome=Maria", "/mce/", "/mce/?utm_source=a"),
            ("?utm_source=a", "https://pay.contemmagia.com.br/c/mce", "https://pay.contemmagia.com.br/c/mce"),
            ("?utm_source=a", "#topo", "#topo"),
            ("", "/mce/", "/mce/"),
        ]
        roteiro = "const casos=" + json.dumps(casos) + ";const out=[];for(const [busca,href,_] of casos){" \
            "const at={href};const a={getAttribute:k=>at[k],setAttribute:(k,v)=>{at[k]=v}};" \
            "const location={search:busca,href:'https://contemmagia.com.br/exu-e-do-mal/'+busca," \
            "hostname:'contemmagia.com.br',pathname:'/exu-e-do-mal/'};" \
            "const document={readyState:'complete',querySelectorAll:()=>[a],addEventListener(){}};" \
            "(function(location,document){" + js + "})(location,document);out.push(at.href)}" \
            "console.log(JSON.stringify(out))"
        saida = json.loads(subprocess.run(["node", "-e", roteiro], capture_output=True, text=True, check=True).stdout)
        for (busca, href, esperado), depois in zip(casos, saida):
            self.assertEqual(depois, esperado, (busca, href))

    def test_sem_titulo_insere_depois_do_charset(self):
        pagina = "<html><head><meta charset='UTF-8'></head><body>R$ 39,90</body></html>"
        saida = seo.aplicar_html(pagina, CFG, "drb")
        self.assertLess(saida.index("charset"), saida.index("<title>"))


    def test_filha_aponta_para_a_original(self):
        with tempfile.TemporaryDirectory() as temp:
            fonte = pathlib.Path(temp, "drb", "2")
            build = pathlib.Path(temp, "build")
            (fonte / "assets").mkdir(parents=True)
            (build / "assets").mkdir(parents=True)
            (fonte / "seo.json").write_text(json.dumps(CFG), encoding="utf-8")
            (build / "assets" / "og.jpg").write_bytes(b"x")
            (build / "index.html").write_text(PAGINA, encoding="utf-8")
            self.assertTrue(seo.aplicar(str(fonte), str(build), slug="drb", pagina="drb/2"))
            saida = (build / "index.html").read_text(encoding="utf-8")
        self.assertEqual(saida.count('rel="canonical"'), 1)
        self.assertIn('<link rel="canonical" href="https://contemmagia.com.br/drb/">', saida)
        self.assertIn('<meta property="og:url" content="https://contemmagia.com.br/drb/">', saida)
        self.assertIn('content="https://contemmagia.com.br/drb/2/assets/og.jpg"', saida)
        produto = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', saida).group(1))
        self.assertEqual(produto["sku"], "drb")
        self.assertEqual(produto["offers"]["url"], "https://contemmagia.com.br/drb/")
        self.assertNotIn("/2/\"", saida.replace("/2/assets", ""))

    def test_filha_sem_seo_json_ganha_so_o_canonical(self):
        with tempfile.TemporaryDirectory() as temp:
            fonte = pathlib.Path(temp, "drb", "2")
            fonte.mkdir(parents=True)
            build = pathlib.Path(temp, "build")
            build.mkdir()
            (build / "index.html").write_text(PAGINA.replace("/drb/", "/drb/2/"), encoding="utf-8")
            self.assertTrue(seo.aplicar(str(fonte), str(build), slug="drb", pagina="drb/2"))
            saida = (build / "index.html").read_text(encoding="utf-8")
            self.assertEqual(saida.count('rel="canonical"'), 1)
            self.assertIn('<link rel="canonical" href="https://contemmagia.com.br/drb/">\n</head>', saida)
            self.assertIn("<title>DRB – V3</title>", saida)
            # Página comum sem seo.json continua intocada.
            (build / "index.html").write_text(PAGINA, encoding="utf-8")
            self.assertFalse(seo.aplicar(str(fonte), str(build)))
            self.assertEqual((build / "index.html").read_text(encoding="utf-8"), PAGINA)


if __name__ == "__main__":
    unittest.main()
