#!/usr/bin/env python3
"""Confere a página desafiante montada pela IA contra a campeã: só o formato pode mudar.

Uso: conferir_desafiante.py campea.html nova.html   → JSON {"problemas": [...], "movido": 0.23}

Recusa a página inteira se algo diferir: texto (e com ele preço, preço "de", escassez e grifos), link, imagem, formulário,
script, atributo que aparece ou que script lê, ou CSS que escreva, esconda ou risque. Só lê os dois arquivos.
"""
import difflib
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser

VAZIOS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
NA_LINHA = {"a", "span", "strong", "b", "em", "i", "u", "mark", "s", "del", "ins", "small", "big", "br", "sup", "sub", "font", "label"}
FORA = {"script", "style", "noscript", "template", "head"}
ESCONDE = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|opacity\s*:\s*0?\.0|font-size\s*:\s*0(?![.\d])"
                     r"|text-indent\s*:\s*-|line-through|(?:max-)?(?:height|width)\s*:\s*0(?![.\d])|left\s*:\s*-\d{3}|top\s*:\s*-\d{3}|color\s*:\s*transparent", re.I)


class No:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.filhos = tag, attrs, []


class Arvore(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.raiz = No("#", {})
        self.pilha = [self.raiz]

    def handle_starttag(self, tag, attrs):
        no = No(tag, {k: (v or "") for k, v in attrs})
        self.pilha[-1].filhos.append(no)
        if tag not in VAZIOS:
            self.pilha.append(no)

    def handle_startendtag(self, tag, attrs):
        self.pilha[-1].filhos.append(No(tag, {k: (v or "") for k, v in attrs}))

    def handle_endtag(self, tag):
        for i in range(len(self.pilha) - 1, 0, -1):
            if self.pilha[i].tag == tag:
                del self.pilha[i:]
                return

    def handle_data(self, data):
        self.pilha[-1].filhos.append(data)


def nos(no):
    for f in no.filhos:
        if isinstance(f, No):
            yield f
            yield from nos(f)


def texto(no):
    if isinstance(no, str):
        return no
    return "" if no.tag in FORA else "".join(texto(f) for f in no.filhos)


def serial(no):
    if isinstance(no, str):
        return re.sub(r"\s+", " ", no)
    marca = "".join(f" {k}={' '.join(no.attrs[k].split())}" for k in ("class", "style") if no.attrs.get(k))
    return f"<{no.tag}{marca}>" + "".join(serial(f) for f in no.filhos) + f"</{no.tag}>"


def em_linha(x):
    return isinstance(x, str) or x.tag in NA_LINHA


def unidades(no, saida):
    """Unidade = um parágrafo, um título, um botão. Irmãos de linha seguidos (a dupla de preços) ficam juntos."""
    juntos = []

    def fechar():
        if any(texto(x).strip() for x in juntos):
            saida.append("".join(serial(x) for x in juntos).strip())
        juntos.clear()

    for f in no.filhos:
        if em_linha(f):
            juntos.append(f)
            continue
        fechar()
        if f.tag in FORA:
            continue
        direto = any(isinstance(x, str) and x.strip() for x in f.filhos)
        if direto or (all(em_linha(x) for x in f.filhos) and texto(f).strip()):
            saida.append(serial(f).strip())
        else:
            unidades(f, saida)
    fechar()
    return saida


def ler(caminho):
    p = Arvore()
    with open(caminho, encoding="utf-8") as fh:
        p.feed(fh.read())
    p.close()
    todos = list(nos(p.raiz))
    corpo = next((n for n in todos if n.tag == "body"), p.raiz)
    enderecos, atributos, scripts, css = Counter(), Counter(), Counter(), []
    for n in todos:
        a = n.attrs
        if n.tag == "meta" and a.get("name", "").lower() == "robots":
            continue
        if n.tag == "link" and a.get("rel", "").lower() == "canonical":
            continue
        for k, v in a.items():
            if k in ("href", "src", "srcset", "action", "formaction", "poster", "data", "srcdoc"):
                enderecos[(n.tag, k, v.strip())] += 1
            elif k.startswith("on") or k.startswith("data-") or k in ("id", "alt", "title", "placeholder", "value", "aria-label", "content", "hidden"):
                atributos[(n.tag, k, v)] += 1
        if n.tag in ("details", "dialog", "select", "textarea"):
            atributos[(n.tag, "elemento", "")] += 1
        if n.tag in ("script", "noscript", "template", "title"):
            scripts[(n.tag, a.get("type", ""), "".join(x if isinstance(x, str) else serial(x) for x in n.filhos).strip())] += 1
        if n.tag == "style":
            css.append("".join(x for x in n.filhos if isinstance(x, str)))
        if a.get("style"):
            css.append(a["style"])
    css = re.sub(r"/\*.*?\*/", " ", "\n".join(css), flags=re.S)
    return unidades(corpo, []), enderecos, atributos, scripts, css


def amostra(c):
    return "; ".join(str(x)[:140] for x in list(c.elements())[:3])


def conferir(campea, nova):
    (u1, e1, a1, s1, c1), (u2, e2, a2, s2, c2) = ler(campea), ler(nova)
    problemas = []
    for rotulo, antes, depois in (("texto, preço, escassez ou grifo", Counter(u1), Counter(u2)), ("link, imagem ou formulário", e1, e2),
                                  ("atributo visível ou lido por script", a1, a2), ("script, contador ou título", s1, s2)):
        sumiu, entrou = antes - depois, depois - antes
        if sumiu or entrou:
            problemas.append(f"{rotulo} diferente da campeã (saiu: {amostra(sumiu) or 'nada'} | entrou: {amostra(entrou) or 'nada'})")
    if "\\" in c2 and c2.count("\\") > c1.count("\\"):
        problemas.append("CSS com escape novo")
    for rotulo, rx in (("escreve texto", r"content\s*:\s*([^;}]+)"), ("chama arquivo", r"url\(\s*([^)]+?)\s*\)|@import\s+([^;]+)")):
        novos = {str(x).strip() for x in re.findall(rx, c2, re.I)} - {str(x).strip() for x in re.findall(rx, c1, re.I)}
        novos = {x for x in novos if x not in ('""', "''", "none", "normal")}
        if novos:
            problemas.append(f"CSS novo que {rotulo}: {'; '.join(sorted(novos))[:200]}")
    if len(ESCONDE.findall(c2)) > len(ESCONDE.findall(c1)):
        problemas.append("CSS novo que esconde ou risca")
    iguais = sum(b.size for b in difflib.SequenceMatcher(None, u1, u2, autojunk=False).get_matching_blocks())
    movido = 1 - iguais / len(u1) if u1 else 0
    if not u1:
        problemas.append("a campeã não tem texto no HTML: não dá para conferir")
    elif not movido:
        problemas.append("nenhum bloco mudou de lugar: o formato é o mesmo da campeã")
    return {"problemas": problemas, "movido": round(movido, 3)}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("uso: conferir_desafiante.py campea.html nova.html")
    print(json.dumps(conferir(sys.argv[1], sys.argv[2]), ensure_ascii=False))
