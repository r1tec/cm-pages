"""Atualiza apenas o bloco conhecido das rotas de LP, via publicar.sh."""
import argparse
import ftplib
import hashlib
import io
import json
from pathlib import Path
import ssl
import tempfile


def ler(ftp, nome):
    dados = io.BytesIO()
    ftp.retrbinary('RETR ' + nome, dados.write)
    return dados.getvalue()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--aplicar', action='store_true')
    args = parser.parse_args()
    conta = json.loads((Path.home() / '.config/cm-pages/credentials/conta-edulp.json').read_text())
    if conta['username'] != 'edulp' or conta['domain'] != 'lp.eduparmeggiani.com':
        raise SystemExit('Conta LP divergente')
    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=20) as ftp:
        ftp.connect('br.midgard4010.com.br')
        ftp.login(conta['username'], conta['password'])
        ftp.prot_p()
        ftp.cwd('/public_html')
        atual = ler(ftp, '.htaccess')
        bloco = Path('config/wordpress-lp.htaccess').read_bytes().rstrip()
        if atual.startswith(bloco):
            print('Rotas LP já conferidas')
            return
        if hashlib.sha256(atual).hexdigest() != 'bf560801fbc87bc7eae58e2fdd5a77e5e8451dfa025b3578c4ea79c479b4bf35':
            raise SystemExit('Configuração LP mudou. Conferir antes de publicar.')
        fim = atual.index(b'</IfModule>') + len(b'</IfModule>')
        novo = bloco + atual[fim:]
        if not args.aplicar:
            print('Prévia LP conferida. Bloco da hospedagem preservado.')
            return
        pasta = Path(tempfile.mkdtemp(prefix='rotas-lp-', dir='.build'))
        (pasta / 'original').write_bytes(atual)
        nome = '.htaccess.' + pasta.name
        ftp.storbinary('STOR ' + nome, io.BytesIO(novo))
        if ler(ftp, nome) != novo or ler(ftp, '.htaccess') != atual:
            ftp.delete(nome)
            raise SystemExit('Divergência antes da troca')
        ftp.rename(nome, '.htaccess')
        if ler(ftp, '.htaccess') != novo:
            raise SystemExit('Conferir a troca de LP')
        print('Rotas LP conferidas. Cópia em', pasta)


if __name__ == '__main__':
    main()
