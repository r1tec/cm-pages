#!/usr/bin/env python3
"""Trava do Publicar da prévia (docs/BRIEF-previa-livre-2026-12-14.md): compara a página montada depois da mudança com a
página do ar e diz o que apareceu de novo que roda código ou leva a outro endereço.

    python3 scripts/servidor/codigo_ativo.py <ar.html> <montada.html> [<host do site>]

Imprime JSON {"codigo_novo": [...], "hosts_novos": [...]}; sai 0 só se as duas listas estão vazias, 1 se não, 2 em erro.
Usa o leitor de HTML do Python (aspas, `>` dentro de atributo e `&#106;avascript:` são lidos como o navegador lê), nunca
expressão regular sobre a tag. Código ativo: tag que executa ou navega (script, quadro, formulário, base, meta http-equiv,
link de módulo), atributo de evento (on...=), srcdoc/formaction e endereço javascript:/vbscript:/data:text/html — cada um
com o conteúdo, então mudar o que já existia também conta. Destino: todo host http(s) de atributo de endereço e de url()
no CSS.
"""
import hashlib
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from urllib.parse import urlsplit

TAGS_ATIVAS = {"script", "iframe", "frame", "frameset", "object", "embed", "applet", "form", "base", "portal"}
ATRIBUTOS_ENDERECO = {"href", "src", "action", "formaction", "poster", "data", "background", "cite", "xlink:href",
                      "data-src", "data-href", "data-cm-poster", "manifest", "ping"}
ATRIBUTOS_LISTA = {"srcset", "data-srcset", "imagesrcset"}
ESQUEMA_ATIVO = re.compile(r"^(javascript|vbscript):|^data:\s*text/html", re.I)
URL_CSS = re.compile(r"""url\(\s*['"]?([^'")\s]+)|@import\s+['"]([^'"]+)""", re.I)
CONTROLE = re.compile(r"[\x00-\x20\x7f]+")


def resumo(*partes):
    return hashlib.sha256("\x1f".join(partes).encode("utf-8", "surrogatepass")).hexdigest()[:12]


def host_de(url):
    u = CONTROLE.sub("", url or "")
    if u.startswith("//"):
        u = "https:" + u
    if not re.match(r"^https?://", u, re.I):
        return None
    try:
        h = urlsplit(u).hostname
    except ValueError:
        return "(endereço inválido)"
    return h.lower() if h else None


class Leitor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ativos = Counter()
        self.hosts = set()
        self._script = None  # (atributos, texto) do script aberto
        self._style = None

    def _css(self, texto):
        for m in URL_CSS.finditer(texto or ""):
            h = host_de(m.group(1) or m.group(2))
            if h:
                self.hosts.add(h)

    def _tag(self, tag, attrs):
        nome = tag.lower()
        attrs = [(k.lower(), v if v is not None else "") for k, v in attrs]
        texto_attrs = "\x1e".join(f"{k}={v}" for k, v in sorted(attrs))
        if nome in TAGS_ATIVAS and nome != "script":
            self.ativos[f"<{nome}> {resumo(texto_attrs)}"] += 1
        if nome == "meta" and any(k == "http-equiv" for k, _ in attrs):
            self.ativos[f"<meta http-equiv> {resumo(texto_attrs)}"] += 1
        if nome == "link":
            rel = " ".join(v for k, v in attrs if k == "rel").lower()
            como = " ".join(v for k, v in attrs if k == "as").lower()
            if "import" in rel or "modulepreload" in rel or ("preload" in rel and como in ("script", "document")):
                self.ativos[f"<link {rel}> {resumo(texto_attrs)}"] += 1
        for k, v in attrs:
            if k.startswith("on"):
                self.ativos[f"@{k} {resumo(v)}"] += 1
            elif k in ("srcdoc", "formaction"):
                self.ativos[f"@{k} {resumo(v)}"] += 1
            if k in ATRIBUTOS_ENDERECO or k in ATRIBUTOS_LISTA:
                valores = [p.strip().split(" ")[0] for p in v.split(",")] if k in ATRIBUTOS_LISTA else [v]
                for valor in valores:
                    limpo = CONTROLE.sub("", valor)
                    if ESQUEMA_ATIVO.match(limpo):
                        self.ativos[f"{k}={limpo.split(':', 1)[0].lower()}: {resumo(limpo)}"] += 1
                    h = host_de(valor)
                    if h:
                        self.hosts.add(h)
            if k == "style":
                self._css(v)
        return nome, texto_attrs

    def handle_starttag(self, tag, attrs):
        nome, texto_attrs = self._tag(tag, attrs)
        if nome == "script":
            self._script = (texto_attrs, [])
        elif nome == "style":
            self._style = []

    def handle_startendtag(self, tag, attrs):
        nome, texto_attrs = self._tag(tag, attrs)
        if nome == "script":
            self.ativos[f"<script> {resumo(texto_attrs, '')}"] += 1

    def handle_data(self, data):
        if self._script is not None:
            self._script[1].append(data)
        elif self._style is not None:
            self._style.append(data)

    def handle_endtag(self, tag):
        nome = tag.lower()
        if nome == "script" and self._script is not None:
            texto_attrs, partes = self._script
            self.ativos[f"<script> {resumo(texto_attrs, ''.join(partes))}"] += 1
            self._script = None
        elif nome == "style" and self._style is not None:
            self._css("".join(self._style))
            self._style = None

    def close(self):
        super().close()
        if self._script is not None:  # script sem fechamento também conta
            self.handle_endtag("script")


def ler(caminho):
    leitor = Leitor()
    with open(caminho, encoding="utf-8", errors="surrogateescape") as f:
        leitor.feed(f.read())
    leitor.close()
    return leitor


def comparar(ar, montada, site=None):
    a, m = ler(ar), ler(montada)
    novos = sorted((m.ativos - a.ativos).elements())
    hosts = sorted(h for h in m.hosts - a.hosts if h != (site or "").lower())
    return {"codigo_novo": novos, "hosts_novos": hosts}


def main():
    if len(sys.argv) not in (3, 4):
        print(__doc__, file=sys.stderr)
        return 2
    try:
        r = comparar(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) == 4 else None)
    except Exception as x:  # erro de leitura vira erro do comando, nunca "nada novo"
        print(json.dumps({"erro": str(x)[:300]}))
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if not r["codigo_novo"] and not r["hosts_novos"] else 1


if __name__ == "__main__":
    sys.exit(main())
