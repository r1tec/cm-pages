#!/usr/bin/env python3
"""Testes locais do preparo/reuso/envio. FTP e medição são substitutos sem rede."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO))
import preparar
import otimizar


class BuildContract(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name).resolve()
        self.root_patch = patch.object(preparar, "ROOT", self.root)
        self.root_patch.start()
        for name in preparar.PIPELINE:
            (self.root / name).write_text("# fixture\n")
        self.source = self.root / "demo"
        self.source.mkdir()
        (self.source / "index.html").write_text("<html>versão A</html>")
        (self.source / "asset.css").write_text("body{color:red}")
        self.output = self.root / ".build" / "demo"
        self.output.parent.mkdir()
        self.calls = 0

    def tearDown(self):
        self.root_patch.stop()
        self.temp.cleanup()

    def compiler(self, args, **kwargs):
        self.calls += 1
        shutil.copytree(self.source, Path(args[-1]))
        return subprocess.CompletedProcess(args, 0)

    def prepare(self):
        with patch.object(preparar.subprocess, "run", side_effect=self.compiler):
            preparar.build("demo", self.output)

    def test_child_is_own_page_and_left_out_of_parent(self):
        child = self.source / "2"
        child.mkdir()
        (child / "index.html").write_text("<html><head></head>filha</html>")
        (self.source / "3").mkdir()  # pasta numérica sem index.html continua sendo da original
        (self.source / "3" / "x.css").write_text("a{}")
        self.prepare()
        self.assertFalse((self.output / "2").exists())
        self.assertTrue((self.output / "3" / "x.css").is_file())
        self.assertEqual(preparar.default_output("demo/2"), self.root / ".build" / "_filhas" / "demo" / "2")
        with patch.object(preparar.subprocess, "run", side_effect=lambda a, **k: (
                shutil.copytree(child, Path(a[-1])), subprocess.CompletedProcess(a, 0))[1]):
            preparar.default_output("demo/2").parent.mkdir(parents=True)
            preparar.build("demo/2", preparar.default_output("demo/2"))
        self.assertEqual((preparar.default_output("demo/2") / "index.html").read_text(),
                         '<html><head>\n<link rel="canonical" href="https://contemmagia.com.br/demo/">\n</head>filha</html>')
        (child / "index.html").write_text("<html>filha nova</html>")
        preparar.validate("demo", self.output)  # mudar a filha não desatualiza a original
        with self.assertRaisesRegex(ValueError, "desatualizado"):
            preparar.validate("demo/2", preparar.default_output("demo/2"))
        for invalida in ("demo/2/3", "demo/x", "demo/../x", "/demo/2"):
            with self.assertRaisesRegex(ValueError, "Slug inválida"):
                preparar.source_state(invalida)
        with self.assertRaisesRegex(ValueError, "sem página original"):
            (self.root / "solta" / "2").mkdir(parents=True)
            (self.root / "solta" / "2" / "index.html").write_text("x")
            preparar.source_state("solta/2")

    def test_reuse_does_not_compile_or_verify(self):
        self.prepare()
        with patch.object(preparar.subprocess, "run", side_effect=AssertionError("Não deve executar")):
            with patch.object(sys, "argv", ["preparar.py", "demo", "--reusar"]):
                self.assertEqual(preparar.main(), 0)
        self.assertEqual(self.calls, 1)

    def test_source_asset_pipeline_and_environment_invalidate(self):
        self.prepare()
        for path in (self.source / "index.html", self.source / "asset.css", self.root / "rastreamento.py"):
            old = path.read_bytes()
            path.write_bytes(old + b"changed")
            with self.assertRaisesRegex(ValueError, "desatualizado"):
                preparar.validate("demo", self.output)
            path.write_bytes(old)
        with patch.dict(os.environ, {"NOPRUNE": "1"}):
            with self.assertRaisesRegex(ValueError, "desatualizado"):
                preparar.validate("demo", self.output)
        (self.source / "extra.txt").write_text("new")
        with self.assertRaises(ValueError):
            preparar.validate("demo", self.output)

    def test_tampered_added_and_missing_output_are_rejected(self):
        self.prepare()
        target = self.output / "index.html"
        original = target.read_bytes()
        target.write_text("tampered")
        with self.assertRaisesRegex(ValueError, "alterado/incompleto"):
            preparar.validate("demo", self.output)
        target.write_bytes(original)
        extra = self.output / "extra.txt"
        extra.write_text("extra")
        with self.assertRaises(ValueError):
            preparar.validate("demo", self.output)
        extra.unlink()
        target.unlink()
        with self.assertRaises(ValueError):
            preparar.validate("demo", self.output)

    def test_failed_build_preserves_previous(self):
        self.prepare()
        previous = preparar.inventory(self.output)
        with patch.object(preparar.subprocess, "run", side_effect=subprocess.CalledProcessError(9, "compiler")):
            with self.assertRaises(subprocess.CalledProcessError):
                preparar.build("demo", self.output)
        self.assertEqual(preparar.inventory(self.output), previous)
        preparar.validate("demo", self.output)

    def test_malformed_manifest_is_rejected(self):
        self.prepare()
        preparar.metadata_path(self.output).write_text("[]")
        with self.assertRaisesRegex(ValueError, "Manifesto inválido"):
            preparar.validate("demo", self.output)

    def test_optional_visual_check_propagates_failure(self):
        self.prepare()
        with patch.object(preparar.subprocess, "run", return_value=subprocess.CompletedProcess([], 7)) as runner:
            with patch.object(sys, "argv", ["preparar.py", "demo", "--reusar", "--conferir"]):
                self.assertEqual(preparar.main(), 7)
        self.assertEqual(Path(runner.call_args.args[0][1]).name, "verificar.py")

    def test_source_changes_during_build_preserve_previous(self):
        self.prepare()
        previous = preparar.inventory(self.output)
        def racing_compiler(args, **kwargs):
            self.compiler(args, **kwargs)
            (self.source / "index.html").write_text("new source mid-build")
        with patch.object(preparar.subprocess, "run", side_effect=racing_compiler):
            with self.assertRaisesRegex(ValueError, "mudou durante"):
                preparar.build("demo", self.output)
        self.assertEqual(preparar.inventory(self.output), previous)

    def test_snapshot_is_frozen_and_has_no_local_manifest(self):
        self.prepare()
        snapshot = self.root / ".build" / "sending"
        with patch.object(sys, "argv", ["preparar.py", "demo", "--snapshot", str(snapshot)]):
            self.assertEqual(preparar.main(), 0)
        old = preparar.inventory(snapshot)
        (self.output / "index.html").write_text("changed after snapshot")
        self.assertEqual(preparar.inventory(snapshot), old)
        self.assertFalse(preparar.metadata_path(snapshot).exists())

    def test_unsafe_paths_links_and_slugs_are_rejected(self):
        for path in (self.root, self.source, self.source / "preview", self.root / ".git"):
            with self.assertRaises(ValueError):
                preparar.check_output_path(path)
        with self.assertRaises(ValueError):
            preparar.source_state("../demo")
        (self.source / "link").symlink_to(self.root / "rastreamento.py")
        with self.assertRaisesRegex(ValueError, "Link simbólico"):
            preparar.source_state("demo")


class PublisherContract(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name).resolve()
        for name in ("publicar.sh", "preparar.py", "seo.py"):
            shutil.copy2(REPO / name, self.root / name)
        for name in ("estatico.py", "rastreamento.py", "meta-pageview-antecipado.js"):
            (self.root / name).write_text("# fixture\n")
        (self.root / "otimizar.py").write_text(
            "import pathlib,shutil,sys\n"
            "with open('compile-count','a') as f:f.write('build\\n')\n"
            "shutil.copytree(sys.argv[1],sys.argv[2])\n")
        for name in ("verificar.py", "medir.py"):
            (self.root / name).write_text("raise RuntimeError('Não deve rodar no envio')\n")
        (self.root / "percurso.py").write_text(
            "import sys\nfrom pathlib import Path\n"
            "assert all((Path(sys.argv[2])/s.rstrip('/').replace('/', '__')/'index.html').is_file() for s in sys.argv[3:])\n"
            "if sys.argv[1]=='antes' and 'sem-oferta' in sys.argv[3:]:sys.exit(2)\n")
        for name in ("espelhar_edu.py", "limpar_cache.py"):
            (self.root / name).write_text("import sys\nfrom pathlib import Path\n"
                                          "with open(__file__+'.called','a') as f:f.write(' '.join(sys.argv[1:])+'\\n')\n")
        (self.root / ".env").write_text("FTP_HOST=example.invalid\nFTP_USUARIO=test\nFTP_SENHA=test\nCF_API_TOKEN=test\nCF_ZONE_ID=test\n")
        (self.root / "demo").mkdir()
        (self.root / "demo" / "index.html").write_text("<html>preview</html>")
        binary = self.root / "bin"
        binary.mkdir()
        fake_ftp = binary / "lftp"
        fake_ftp.write_text("#!" + sys.executable + "\n" +
            "import pathlib,shlex,sys\n"
            "for line in sys.stdin:\n"
            " if line.startswith('mirror '):\n"
            "  open('mirror-lines','a').write(line)\n"
            "  source=pathlib.Path(shlex.split(line)[-2])\n"
            "  pathlib.Path('uploaded.html').write_bytes((source/'index.html').read_bytes())\n"
            "  pathlib.Path('uploaded-files').write_text('\\n'.join(p.name for p in source.iterdir()))\n"
            "  with open('upload-count','a') as f:f.write('upload\\n')\n")
        fake_ftp.chmod(0o755)
        self.env = {**os.environ, "PATH": str(binary) + os.pathsep + os.environ["PATH"]}

    def tearDown(self):
        self.temp.cleanup()

    def test_lote_inteiro_barrado_antes_do_ftp(self):
        shutil.copytree(self.root / 'demo', self.root / 'sem-oferta')
        result = self.run_cli('bash','publicar.sh','demo','sem-oferta')
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.root / 'mirror-lines').exists())

    def run_cli(self, *args):
        return subprocess.run(args, cwd=self.root, env=self.env, text=True, capture_output=True)

    def test_default_build_once_then_only_upload(self):
        for _ in range(2):
            result = self.run_cli("bash", "publicar.sh", "demo")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual((self.root / "compile-count").read_text(), "build\n")
        self.assertEqual((self.root / "upload-count").read_text(), "upload\nupload\n")
        self.assertEqual((self.root / "uploaded.html").read_text(), "<html>preview</html>")
        self.assertNotIn("manifest", (self.root / "uploaded-files").read_text())
        self.assertTrue((self.root / "limpar_cache.py.called").exists())

    def test_explicit_preview_never_rebuilds_and_rejects_staleness(self):
        output = self.root / ".build" / "preview"
        result = self.run_cli(sys.executable, "preparar.py", "demo", "--saida", str(output))
        self.assertEqual(result.returncode, 0, result.stderr)
        result = self.run_cli("bash", "publicar.sh", "--build", str(output), "demo")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        (self.root / "demo" / "index.html").write_text("new unreviewed version")
        result = self.run_cli("bash", "publicar.sh", "--build", str(output), "demo")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.root / "compile-count").read_text(), "build\n")
        self.assertEqual((self.root / "upload-count").read_text(), "upload\n")

    def test_tampered_preview_cannot_be_sent(self):
        result = self.run_cli(sys.executable, "preparar.py", "demo")
        self.assertEqual(result.returncode, 0, result.stderr)
        (self.root / ".build/demo/index.html").write_text("tampered")
        result = self.run_cli("bash", "publicar.sh", "--build", ".build/demo", "demo")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.root / "upload-count").exists())

    def test_child_page_is_sent_alone_and_parent_keeps_it(self):
        (self.root / "demo" / "2").mkdir()
        (self.root / "demo" / "2" / "index.html").write_text("<html><head></head>filha</html>")
        for ordem in (("demo", "demo/2"), ("demo/2/", "demo")):
            (self.root / "mirror-lines").unlink(missing_ok=True)
            result = self.run_cli("bash", "publicar.sh", *ordem)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            linhas = (self.root / "mirror-lines").read_text().splitlines()
            original = next(l for l in linhas if l.rstrip().endswith("/demo/\""))
            filha = next(l for l in linhas if l.rstrip().endswith("/demo/2/\""))
            self.assertIn("--exclude '^[0-9]+/'", original)
            self.assertNotIn("--exclude", filha)
        self.assertTrue((self.root / ".build" / "_filhas" / "demo" / "2" / "index.html").is_file())
        self.assertFalse((self.root / ".build" / "demo" / "2").exists())
        espelho = (self.root / "espelhar_edu.py.called").read_text().split("\n")
        self.assertNotIn("--aplicar demo/2", espelho)
        self.assertIn("demo/2", (self.root / "limpar_cache.py.called").read_text().split("\n"))
        self.assertEqual((self.root / "compile-count").read_text(), "build\nbuild\n")
        enviado = (self.root / ".build" / "_filhas" / "demo" / "2" / "index.html").read_text()
        self.assertIn('<link rel="canonical" href="https://contemmagia.com.br/demo/">', enviado)

    def test_help_does_not_require_credentials(self):
        (self.root / ".env").unlink()
        result = self.run_cli("bash", "publicar.sh", "--help")
        self.assertEqual(result.returncode, 0, result.stderr)


class ImageCacheContract(unittest.TestCase):
    def test_reuse_invalidation_and_corruption(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, output, cache = root / "source", root / "output", root / "cache"
            (source / "assets").mkdir(parents=True)
            (output / "assets").mkdir(parents=True)
            original = source / "assets" / "image.webp"
            destination = output / "assets" / "image.webp"
            original.write_bytes(b"original" * 2000)
            calls = []
            def codec(args, **kwargs):
                calls.append(args)
                Path(args[args.index("-o") + 1]).write_bytes(b"encoded" * 100)
                return subprocess.CompletedProcess(args, 0)
            with patch.dict(os.environ, {"CM_WEBP_CACHE": str(cache)}), \
                 patch.object(otimizar, "CWEBP", sys.executable), \
                 patch.object(otimizar, "DWEBP", sys.executable), \
                 patch.object(otimizar.subprocess, "run", side_effect=codec):
                for _ in range(2):
                    shutil.copyfile(original, destination)
                    otimizar.recomprimir_assets_webp(str(source), str(output))
                self.assertEqual(len(calls), 2, "Segunda preparação deve evitar ambos os codecs")
                self.assertEqual(destination.read_bytes(), b"encoded" * 100)
                next(cache.glob("*.webp")).write_bytes(b"broken cache")
                shutil.copyfile(original, destination)
                otimizar.recomprimir_assets_webp(str(source), str(output))
                self.assertEqual(len(calls), 4)
                original.write_bytes(b"new original" * 2000)
                shutil.copyfile(original, destination)
                otimizar.recomprimir_assets_webp(str(source), str(output))
                self.assertEqual(len(calls), 6)


if __name__ == "__main__":
    unittest.main(verbosity=2)
