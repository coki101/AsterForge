"""Private companion. Bind only to IPv4 loopback, never deploy this server publicly."""
import json
import os
from pathlib import Path
import select
import socket
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SITE = os.environ.get("SITE_ORIGIN", "https://asterforge-design-preview.onrender.com")
ORIGINS = {SITE, "http://127.0.0.1:4411"}
LOCK = threading.Lock()
FIELDS = {"goal":1500, "tone":200, "memory":700, "role":32, "format":16}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def allowed(self):
        return (self.path == "/generate" and self.headers.get("Host") == "127.0.0.1:4189"
                and self.headers.get("Origin") in ORIGINS)

    def reply(self, status, value):
        body = json.dumps(value).encode()
        self.send_response(status)
        if self.allowed():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Forge-Local")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(200 if self.allowed() else 403, {})

    def do_POST(self):
        if not (self.allowed() and self.headers.get("X-Forge-Local") == "1"
                and self.headers.get_content_type() == "application/json"):
            return self.reply(403, {"error":"Origin or request denied."})
        try:
            self.connection.settimeout(8)
            size = int(self.headers.get("Content-Length","0"))
            if not 0 < size <= 16000:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if (not isinstance(data, dict) or set(data)!=set(FIELDS)
                or not all(isinstance(data[k],str) and len(data[k])<=n for k,n in FIELDS.items())
                or not data["goal"].strip()):
                raise ValueError()
        except (ValueError,OSError):
            return self.reply(400,{"error":"Check mission fields."})
        if not LOCK.acquire(False):
            return self.reply(429,{"error":"Local model busy. Try again shortly."})
        try:
            env = {k:v for k,v in os.environ.items() if k.upper() in
                   ("SYSTEMROOT","WINDIR","TEMP","TMP","PATH","USERPROFILE","HOME",
                    "APPDATA","LOCALAPPDATA","FORGE_OLLAMA_PORT","SYSTEMDRIVE","COMSPEC")}
            with subprocess.Popen([sys.executable,"-I",str(Path(__file__).with_name("generate.py"))],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                    env=env) as proc:
                try:
                    deadline = time.monotonic()+165
                    payload = json.dumps(data).encode()
                    while True:
                        try:
                            result = proc.communicate(payload,timeout=0.5)[0]
                            break
                        except subprocess.TimeoutExpired:
                            payload=None
                            if time.monotonic()>deadline:
                                raise TimeoutError()
                            if select.select([self.connection],[],[],0)[0] and not self.connection.recv(1,socket.MSG_PEEK):
                                return
                    if proc.returncode:
                        raise ValueError()
                    answer=json.loads(result.splitlines()[-1])["answer"]
                finally:
                    if proc.poll() is None:
                        proc.kill()
            self.reply(200,{"answer":answer})
        except (ValueError,OSError,IndexError,KeyError):
            self.reply(503,{"error":"Check that Ollama is running with qwen2.5:3b. Retry after the model loads."})
        finally:
            LOCK.release()


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1",4189),Handler).serve_forever()
