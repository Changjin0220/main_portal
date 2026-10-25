"""지도·위험도 평가·경제성 평가 화면을 띄우는 로컬 웹 서버(frontend/ 폴더) — 캐시 끔.

    python serve_frontend.py [포트]        (기본 5500, run.bat이 이걸로 띄운다)

`python -m http.server`와 같지만 모든 응답에 'Cache-Control: no-cache'를 붙인다. 화면 파일(JS)이나 평가 결과(JSON)를
고친 뒤 브라우저가 예전 사본을 캐시에서 그대로 써서 화면이 멈추거나(2026-10-04 경제성평가 먹통 원인) 옛 결과가
보이는 일을 막는다. no-cache는 '쓰기 전에 서버에 바뀌었는지 물어보라'는 뜻이라, 안 바뀐 파일은 다시 받지 않는다.
"""

from __future__ import annotations

import functools
import http.server
import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "frontend"
MAX_UPLOAD = 50 * 1024 * 1024
sys.path.insert(0, str(Path(__file__).resolve().parent))   # progress 패키지(캐드 좌표 읽기)


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    # 공정률 관리(progress.html)의 '캐드 파일 업로드' — DWG를 받아 IP.NO 좌표표를 돌려준다(브라우저는 DWG를 못 읽어서).
    def do_POST(self) -> None:
        if self.path.split("?")[0] != "/api/cad-ip":
            self.send_error(404)
            return
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_UPLOAD:
                raise ValueError("파일이 비었거나 너무 큽니다(50MB까지).")
            with tempfile.TemporaryDirectory() as td:
                dwg = Path(td) / "upload.dwg"
                dwg.write_bytes(self.rfile.read(size))
                from progress import cad_ip
                body, code = {"tables": cad_ip.extract(dwg)}, 200
        except Exception as err:   # 화면에 이유를 그대로 보여 준다
            body, code = {"error": str(err)}, 400
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    handler = functools.partial(NoCacheHandler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("", port), handler) as httpd:
        print(f"화면 서버: http://localhost:{port}/  (frontend 폴더, 캐시 끔) — 끝내려면 Ctrl+C")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
