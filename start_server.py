#!/usr/bin/env python3
"""Lance un petit serveur web local pour le Blindtest.

Il sert le dossier dans lequel se trouve ce script, quel que soit le dossier
depuis lequel tu le lances, et choisit tout seul un port libre (donc il ne
se mélange pas avec un autre projet servi par `python -m http.server`).

Utilisation :
    python start_server.py                 -> port libre automatique, ouvre le navigateur
    python start_server.py --port 8765     -> port précis
    python start_server.py --no-browser    -> n'ouvre pas le navigateur
Arrêt : Ctrl+C
"""
import argparse
import http.server
import os
import socket
import sys
import webbrowser
from functools import partial

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT_MIN, PORT_MAX = 8765, 8865


class Handler(http.server.SimpleHTTPRequestHandler):
    quiet = True

    def end_headers(self):
        # Pas de cache : tes modifications des JSON / JS sont vues tout de suite.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if not self.quiet:
            super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    # Sous Windows, SO_REUSEADDR permet à deux serveurs de partager un même port :
    # on le coupe pour ne jamais tomber sur le serveur d'un autre projet.
    allow_reuse_address = os.name != "nt"


def port_in_use(port, host="127.0.0.1"):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex((host, port)) == 0


def main():
    ap = argparse.ArgumentParser(description="Serveur local du Blindtest")
    ap.add_argument("--port", type=int, help="port à utiliser (sinon : premier port libre à partir de %d)" % PORT_MIN)
    ap.add_argument("--host", default="127.0.0.1", help="adresse d'écoute (défaut : 127.0.0.1)")
    ap.add_argument("--no-browser", action="store_true", help="ne pas ouvrir le navigateur")
    ap.add_argument("--verbose", action="store_true", help="afficher chaque requête")
    args = ap.parse_args()

    if not os.path.isfile(os.path.join(ROOT, "index.html")):
        print("Attention : index.html est introuvable dans %s" % ROOT)
    Handler.quiet = not args.verbose
    handler = partial(Handler, directory=ROOT)

    ports = [args.port] if args.port else range(PORT_MIN, PORT_MAX + 1)
    server = None
    for port in ports:
        if port_in_use(port):
            continue
        try:
            server = Server((args.host, port), handler)
            break
        except OSError:
            continue
    if server is None:
        sys.exit("Aucun port libre trouvé" + (" (le port %d est déjà utilisé)." % args.port if args.port else "."))

    url = "http://localhost:%d/" % server.server_address[1]
    print("Blindtest servi depuis : %s" % ROOT)
    print("Adresse : %s   (Ctrl+C pour arrêter)" % url)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServeur arrêté.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
