#!/usr/bin/env python3
"""Modo restrito do publicar.sh: altera o carregador GTM ou a jornada no HTML já no ar.

Evita publicar mudanças de conteúdo que estejam sendo feitas em paralelo.
Sem --aplicar, apenas prepara backups e mostra o plano. Não toca em assets.
"""
import argparse
import datetime
import ftplib
import hashlib
import io
import os
from pathlib import Path
import re

from rastreamento import GTM_ID, normalizar_gtm, meta_antecipado_na_pagina, instrumentar_jornada
from limpar_cache import limpar_paginas
from estatico import com_origem, ORIGEM_JS
from percurso import provar, conferir_no_ar
from rastreamento import JORNADA_JS

SLUGS = {"bce", "coe", "drb", "mce", "mpg", "gdp", "ecm-26", "ecm-26-v1"}


def jornada(html, slug):
    # Corrige apenas o trecho da rota de uma filha já instrumentada.
    # Não substitui scripts arbitrários, nem republica builds locais divergentes.
    if 'track-page-journey' in html:
        novo = html
        if '/' in slug and 'document.baseURI===location.origin+route' not in html:
            antigo = ("   if((location.origin==='https://contemmagia.com.br'||location.origin==='https://eduparmeggiani.com') &&\n"
                      "      (location.pathname===route||location.pathname===route+'/')){")
            if html.count(antigo) != 1 or f"route='/{slug}'" not in html:
                raise ValueError("Rota da versão no ar não reconhecida")
            inicio = JORNADA_JS.index('   // No teste A/B')
            fim = JORNADA_JS.index('\n     journey=uuid()', inicio)
            novo = novo.replace(antigo, JORNADA_JS[inicio:fim])
    else:
        novo = instrumentar_jornada(html, slug)
    # Atualiza apenas o trecho conhecido, preservando o restante da página publicada.
    antiga = (ORIGEM_JS[:ORIGEM_JS.index('  var source=')] +
              ORIGEM_JS[ORIGEM_JS.index('  function save()'):]).replace('    if(!ps.length)return;\n', '')
    if novo.count(antiga.rstrip()) == 1:
        novo = novo.replace(antiga.rstrip(), ORIGEM_JS.rstrip())
    novo = com_origem(novo)
    # A bio sem checkout direto só repassa as UTMs. Validar os seus botões em provar().
    if (slug == 'link' and 'data-origem-bio' in html and 'track-page-journey' not in html
            and html.count(antiga.rstrip()) == 1
            and novo == html.replace(antiga.rstrip(), ORIGEM_JS.rstrip())):
        return novo.encode("utf-8")
    if novo.count("track-page-journey") != 1 or novo == html:
        raise ValueError(f"{slug}: jornada ausente ou duplicada")
    return novo.encode("utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--aplicar", action="store_true")
    parser.add_argument("--imediato", action="store_true")
    parser.add_argument("--meta-antecipado", action="store_true")
    parser.add_argument("--jornada", action="store_true")
    parser.add_argument("--conferir-previa", type=Path)
    parser.add_argument("--restaurar-backup", help="Pasta .build com before/after; exige versão remota igual ao after")
    parser.add_argument("slugs", nargs="+")
    args = parser.parse_args()
    if args.jornada:
        if args.imediato or args.meta_antecipado:
            parser.error("Jornada não altera GTM")
        if any(not re.fullmatch(r"[a-z0-9][a-z0-9_-]*(?:/[0-9]+)?", s)
               or not (Path(s) / 'index.html').is_file() for s in args.slugs):
            parser.error("Jornada limitada às páginas locais")
        if args.aplicar and not args.restaurar_backup and not args.conferir_previa:
            parser.error("Execute a prévia primeiro e indique --conferir-previa <pasta>")
    elif set(args.slugs) - SLUGS:
        parser.error("Página não prevista para o GTM")
    if args.conferir_previa and (not args.jornada or args.restaurar_backup or
            args.conferir_previa.resolve().parent != Path('.build/jornada-backup').resolve()):
        parser.error("Informe a pasta de prévia da jornada em .build/jornada-backup")
    if args.imediato and args.meta_antecipado:
        parser.error("--imediato e --meta-antecipado são modos distintos")
    restore = None
    if args.restaurar_backup:
        if args.imediato or args.meta_antecipado:
            parser.error("Restauração não pode ser combinada com outro modo")
        restore = Path(args.restaurar_backup).resolve()
        try:
            restore.relative_to(Path('.build').resolve())
        except ValueError:
            parser.error("Restauração limitada aos backups locais em .build")
    if args.meta_antecipado and any(not meta_antecipado_na_pagina(s) for s in args.slugs):
        parser.error("Piloto Meta exige opt-in no rastreamento.json de cada página")
    ftp = ftplib.FTP_TLS(os.environ["FTP_HOST"], timeout=30)
    ftp.login(os.environ["FTP_USUARIO"], os.environ["FTP_SENHA"])
    ftp.prot_p()
    root = os.environ.get("FTP_BASE", "/public_html/").rstrip("/")
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    modo = "restauracao" if restore else ("meta-antecipado" if args.meta_antecipado else ("original" if args.imediato else "performance"))
    if args.jornada:
        modo = "restaurar jornada" if restore else "jornada"
    backup = Path(".build/jornada-backup" if args.jornada else f".build/gtm-{modo}-backup") / stamp
    backup.mkdir(parents=True, mode=0o700)

    def read(path):
        data = io.BytesIO()
        ftp.retrbinary("RETR " + path, data.write)
        return data.getvalue()

    plans = []
    try:
        # Prepara todas as páginas antes de enviar qualquer alteração.
        for slug in dict.fromkeys(args.slugs):
            remote = f"{root}/{slug}/index.html"
            before = read(remote)
            html = before.decode("utf-8")
            found = [m for m in re.finditer(r"<script\b[^>]*>.*?</script\s*>", html, re.I | re.S)
                     if GTM_ID in m.group() and "googletagmanager.com/gtm.js" in m.group()
                     and "gtm.start" in m.group()]
            if len(found) != 1:
                raise ValueError(f"{slug}: esperado exatamente um carregador GTM")
            if restore:
                if before != (restore / f"{slug}.after.html").read_bytes():
                    raise RuntimeError(f"{slug}: versão remota mudou; não restaurar sobre trabalho posterior")
                after = (restore / f"{slug}.before.html").read_bytes()
                if args.jornada and jornada(after.decode("utf-8"), slug) != before:
                    raise RuntimeError(f"{slug}: cópia não corresponde à jornada")
            elif args.jornada:
                after = jornada(html, slug)
                if args.conferir_previa and (
                        before != (args.conferir_previa / f"{slug}.before.html").read_bytes()
                        or after != (args.conferir_previa / f"{slug}.after.html").read_bytes()):
                    raise RuntimeError(f"{slug}: versão alterada desde a prévia")
            else:
                meta = meta_antecipado_na_pagina(slug) if args.meta_antecipado else False
                after = normalizar_gtm(html, imediato=args.imediato,
                                      meta_antecipado=meta).encode("utf-8")
            # Não reserializa HTML; restauração só admite o par before/after exato.
            old = backup / f"{slug}.before.html"
            new = backup / f"{slug}.after.html"
            old.parent.mkdir(exist_ok=True, mode=0o700)
            old.write_bytes(before)
            new.write_bytes(after)
            old.chmod(0o600)
            new.chmod(0o600)
            plans.append((slug, remote, before, after))
            print(f"{slug}: GTM único; HTML {len(before)} -> {len(after)} bytes; modo {modo}")

        print(f"Backups e prévia: {backup}")
        if not args.aplicar:
            print("Prévia concluída. Nenhum arquivo remoto alterado.")
            return

        # A restauração já exige o par exato e a versão remota inalterada.
        # Permitir voltar ao estado anterior mesmo em indisponibilidade da API.
        if not restore:
            for slug, _, _, after in plans:
                provar(slug, after.decode('utf-8'))

        published = []
        for slug, remote, before, after in plans:
            if before == after:
                print(f"{slug}: já usa o GTM no modo {modo}")
                continue
            if read(remote) != before:
                raise RuntimeError(f"{slug}: HTML mudou durante a preparação; não sobrescrever")
            temporary = f"{root}/{slug}/.index-{'jornada' if args.jornada else 'gtm'}-{stamp}.html"
            ftp.storbinary("STOR " + temporary, io.BytesIO(after))
            ftp.sendcmd("SITE CHMOD 644 " + temporary)
            if read(temporary) != after or read(remote) != before:
                ftp.delete(temporary)
                raise RuntimeError(f"{slug}: conferência anterior à troca falhou")
            ftp.rename(temporary, remote)
            if read(remote) != after:
                raise RuntimeError(f"{slug}: conferência após a troca falhou; backup em {backup}")
            published.append(slug)
            print(f"{slug}: publicado e conferido; SHA256 {hashlib.sha256(after).hexdigest()}")

        token, zone = os.environ.get("CF_API_TOKEN"), os.environ.get("CF_ZONE_ID")
        if published and token and zone:
            limpar_paginas(published)
        for slug, _, _, after in plans:
            if slug in published:
                conferir_no_ar(slug, after.decode('utf-8'))
    finally:
        ftp.close()


if __name__ == "__main__":
    main()
