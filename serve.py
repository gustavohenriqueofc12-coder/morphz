"""Servidor local do Morph.

Serve os arquivos do site para o navegador. Os dados ficam no próprio navegador.

Uso:
    python serve.py               # http://127.0.0.1:8090
    python serve.py --port 9000   # outra porta, se 8090 estiver ocupada
"""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self) -> None:  # noqa: N802
        # Não servir arquivos internos (servidor e arquivos ocultos).
        path = self.path.split("?", 1)[0]
        if path.endswith(".py") or "/." in path:
            self.send_error(404)
            return
        super().do_GET()

    def log_message(self, fmt: str, *args) -> None:
        pass


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8090)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"Morph em http://{args.host}:{args.port}  (Ctrl+C para parar)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
