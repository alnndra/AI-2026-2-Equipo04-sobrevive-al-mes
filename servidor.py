# archivo: servidor.py, carpeta principal del repositorio.
# qué hace: abre la página en http://localhost:8765/, igual que "python -m http.server", y además atiende el
# botón "Entrenar con estas semillas" de la parte 2: guarda en data/ el csv que arma la página, corre el
# notebook completo con jupyter y responde cuando data/modelo.json ya está listo. así la página y el
# notebook siempre muestran lo mismo.
# uso, en la carpeta del repositorio:  python servidor.py   (o python servidor.py 8766 si el 8765 está ocupado)
# en github pages no hay servidor de python: allí el botón avisa que hay que correrlo en la computadora.
# generado con ia (claude code); revisar el equipo.
import json
import subprocess
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 8765   # otro puerto: python servidor.py 8766


class Manejador(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RAIZ), **kwargs)

    # sin caché: el navegador siempre pide la versión nueva de modelo.json y del código
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # la página pregunta GET /entrenar al abrir: si responde, sabe que este servidor puede entrenar y
    # enciende el botón. en github pages, o con "python -m http.server", no hay respuesta y el botón se apaga.
    def do_GET(self):
        if self.path == "/entrenar":
            cuerpo = b'{"servidor": true}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.end_headers()
            self.wfile.write(cuerpo)
            return
        super().do_GET()

    # el botón "entrenar" manda el csv por POST a /entrenar
    def do_POST(self):
        if self.path != "/entrenar":
            self.send_error(404)
            return
        csv = self.rfile.read(int(self.headers["Content-Length"]))
        (RAIZ / "data" / "datos_entrenamiento.csv").write_bytes(csv)   # queda como el csv más nuevo
        inicio = time.time()
        # corre todas las celdas del notebook y guarda sus resultados en el mismo archivo
        r = subprocess.run([sys.executable, "-m", "jupyter", "nbconvert", "--to", "notebook", "--execute", "--inplace",
                            "notebooks/entrenamiento.ipynb", "--ExecutePreprocessor.timeout=600"],
                           cwd=RAIZ, capture_output=True, text=True)
        respuesta = {"ok": r.returncode == 0, "segundos": round(time.time() - inicio, 1),
                     "error": "" if r.returncode == 0 else r.stderr[-1500:]}
        print(f"entrenamiento {'listo' if respuesta['ok'] else 'con error'} en {respuesta['segundos']} s")
        cuerpo = json.dumps(respuesta).encode("utf-8")
        self.send_response(200 if respuesta["ok"] else 500)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)


if __name__ == "__main__":
    print(f"Abre http://localhost:{PUERTO}/ en el navegador. Para apagar: Ctrl + C")
    ThreadingHTTPServer(("localhost", PUERTO), Manejador).serve_forever()
