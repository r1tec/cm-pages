#!/usr/bin/env python3
"""Modo antigo do revisar-pr.py (só o número, e --so-escopo) com um PR simulado: sem GitHub, num repositório temporário.

Uso: python3 scripts/testar-revisar-pr.py
"""
import contextlib
import importlib.util
import io
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ORIGINAL = Path(__file__).resolve().parent / "revisar-pr.py"
PREPARAR = """import shutil, sys
slug, saida = sys.argv[1], sys.argv[3]
shutil.copytree(slug, saida)
"""


def git(pasta, *args):
    return subprocess.run(["git", *args], cwd=pasta, check=True, capture_output=True, text=True).stdout.strip()


def main():
    with tempfile.TemporaryDirectory() as tmp:
        origem, repo = Path(tmp, "origem.git"), Path(tmp, "repo")
        git(tmp, "init", "-q", "--bare", "-b", "main", str(origem))
        git(tmp, "clone", "-q", str(origem), str(repo))
        git(repo, "config", "user.name", "Designer de teste")
        git(repo, "config", "user.email", "designer@example.com")
        git(repo, "symbolic-ref", "HEAD", "refs/heads/main")
        for caminho, texto in {"fsa/index.html": "<p>Antes</p>", "config/raiz/paginas.json": "{}", "preparar.py": PREPARAR}.items():
            Path(repo, caminho).parent.mkdir(parents=True, exist_ok=True)
            Path(repo, caminho).write_text(texto, encoding="utf-8")
        Path(repo, "scripts").mkdir()
        shutil.copy(ORIGINAL, repo / "scripts" / ORIGINAL.name)
        git(repo, "add", "-A")
        git(repo, "commit", "-qm", "base")
        git(repo, "push", "-q", "origin", "main")
        git(repo, "checkout", "-qb", "design/fsa-teste")
        Path(repo, "fsa/index.html").write_text("<p>Depois</p>", encoding="utf-8")
        git(repo, "commit", "-qam", "design")
        sha = git(repo, "rev-parse", "HEAD")
        git(repo, "push", "-q", "origin", "HEAD:refs/pull/7/head")
        git(repo, "checkout", "-q", "main")

        spec = importlib.util.spec_from_file_location("revisar", repo / "scripts" / ORIGINAL.name)
        revisar = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(revisar)
        pr = {"title": "PR simulado", "html_url": "https://example.com/pull/7", "user": {"login": "designer"}, "state": "open",
              "merged_at": None, "base": {"ref": "main"},
              "head": {"ref": "design/fsa-teste", "sha": sha, "repo": {"full_name": revisar.REPO}}}
        revisar.urllib.request.urlopen = lambda *_a, **_k: contextlib.closing(io.StringIO(json.dumps(pr)))

        def rodar(*args):
            sys.argv = ["revisar-pr.py", *args]
            saida = io.StringIO()
            with contextlib.redirect_stdout(saida), contextlib.redirect_stderr(saida):
                codigo = revisar.main()
            return codigo, saida.getvalue()

        codigo, saida = rodar("7", "--so-escopo", "--sha", sha)
        assert codigo == 0 and "SLUGS: fsa" in saida, saida
        codigo, saida = rodar("7")
        assert codigo == 0 and "Veredito: pode ir para aprovação" in saida and "Prévia fsa:" in saida and sha in saida, saida
        # O relatório não transcreve o texto da página: lista arquivos, preços, links, domínios e scripts.
        relatorio = Path(saida.split("Relatório: ")[1].splitlines()[0])
        try:
            texto = relatorio.read_text(encoding="utf-8")
            for trecho in ("PODE IR PARA APROVAÇÃO", "`M` fsa/index.html", "## fsa: antes (main) → depois (resultado do merge)", sha):
                assert trecho in texto, f"o relatório não tem {trecho!r}:\n{texto}"
        finally:
            shutil.rmtree(relatorio.parent)
    print("OK: modo antigo (número e --so-escopo) com PR simulado")


if __name__ == "__main__":
    main()
