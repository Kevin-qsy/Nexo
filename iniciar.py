"""Abre a distribuição local do Nexo com a biblioteca padrão do Python 3."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import errno
import sys
import time
import webbrowser
from urllib.error import URLError
from urllib.request import urlopen


VERSAO = "2026.12.17.1"
PORTA = 8765
ENDERECO = f"http://127.0.0.1:{PORTA}/"
PASTA_APP = Path(__file__).resolve().parent / "app"


class ArquivosDoNexo(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
        ".woff2": "font/woff2",
        ".webp": "image/webp",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Nexo-Local", "1")
        self.send_header("X-Nexo-Versao", VERSAO)
        super().end_headers()

    def log_message(self, formato, *argumentos):
        if self.command and self.command != "GET":
            super().log_message(formato, *argumentos)

    def list_directory(self, caminho):
        self.send_error(404)
        return None


def iniciar(abrir_navegador=True):
    if not (PASTA_APP / "index.html").is_file():
        sys.exit("Extraia todo o ZIP e mantenha a pasta app ao lado de iniciar.py.")
    arquivos = partial(ArquivosDoNexo, directory=str(PASTA_APP))
    aguardando = False
    while True:
        try:
            servidor = ThreadingHTTPServer(("127.0.0.1", PORTA), arquivos)
            break
        except OSError as erro:
            if erro.errno not in (errno.EADDRINUSE, 10048):
                raise
        try:
            with urlopen(ENDERECO, timeout=2) as resposta:
                em_execucao = resposta.headers.get("X-Nexo-Local") == "1"
                versao_ativa = resposta.headers.get("X-Nexo-Versao")
        except (OSError, URLError):
            em_execucao = False
        if not em_execucao:
            sys.exit(f"A porta {PORTA} está em uso. Feche o aplicativo que a está usando e tente novamente.")
        if versao_ativa == VERSAO:
            print(f"Nexo {VERSAO} já está aberto em {ENDERECO}", flush=True)
            if abrir_navegador:
                webbrowser.open(ENDERECO)
            return
        if not aguardando:
            print("Outra versão do Nexo está aberta. Pressione Ctrl+C no terminal da versão anterior. "
                  "Mantenha esta janela aberta para iniciar a atualização automaticamente.", flush=True)
            aguardando = True
        try:
            time.sleep(1)
        except KeyboardInterrupt:
            return
    print(f"Nexo {VERSAO} disponível em {ENDERECO}\nMantenha esta janela aberta enquanto usa o aplicativo. Ctrl+C encerra o servidor.", flush=True)
    with servidor:
        if abrir_navegador:
            webbrowser.open(ENDERECO)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    argumentos = argparse.ArgumentParser(description="Inicia o Nexo neste computador.")
    argumentos.add_argument("--sem-navegador", action="store_true", help="Mostra o endereço sem abrir uma aba.")
    iniciar(not argumentos.parse_args().sem_navegador)
