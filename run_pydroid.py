import http.server
import socketserver
import os
import webbrowser

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "www"))
PORT = 8080

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True

print(f"Сервер запущен! Откройте в Chrome: http://localhost:{PORT}")
webbrowser.open(f"http://localhost:{PORT}")

with socketserver.TCPServer(("127.0.0.1", PORT), NoCacheHandler) as httpd:
    httpd.serve_forever()