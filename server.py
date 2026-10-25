# ── 나래에너지서비스 건설공사 통합관리 포털 ──────────────────────
import http.server, os, sys, json, urllib.parse, urllib.request, base64
from datetime import datetime

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.stderr.reconfigure(encoding='utf-8', errors='replace')

AUTH_USER = os.environ.get('PORTAL_USER', 'admin')
AUTH_PASS = os.environ.get('PORTAL_PASS', 'admin')
_AUTH_TOKEN = 'Basic ' + base64.b64encode(f'{AUTH_USER}:{AUTH_PASS}'.encode()).decode()

PORT = 8080
import socket as _socket
def _local_ip():
    try:
        with _socket.socket(_socket.AF_INET, _socket.SOCK_DGRAM) as s:
            s.connect(('8.8.8.8', 80))
            return s.getsockname()[0]
    except Exception:
        return '127.0.0.1'
HOST = _local_ip()
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(BASE_DIR)
DATA_DIR = os.path.join(BASE_DIR, 'data')
os.makedirs(DATA_DIR, exist_ok=True)

DEFAULTS = {
    'kpi.json': {
        "items": [
            {
                "id": "1",
                "text": "▶ 지속적 수요개발 및 최적 열사업 운영으로 열공급 15.4만세대, 열매출 1,438억원 달성(전년 比 +18.9%)",
                "plan": 1438, "result": 1438, "unit": "억원"
            },
            {
                "id": "2",
                "text": "▶ 동북권역 최초 진출을 포함한 신규 열수요개발 2,941세대 (누적 5.6만 세대)",
                "plan": 3000, "result": 2941, "unit": "세대"
            }
        ]
    },
    'design_projects.json': [],
    'construction.json':    [],
    'completed_works.json': [],
    'mgmt_data.json':       {},
    'budget.json': {
        "운영예산": {"하남CHP": {"항목": []}, "위례CHP": {"항목": []}},
        "투자예산": {"하남CHP": {"항목": []}, "위례CHP": {"항목": []}}
    },

    # ✅ 단가 프로젝트들 (연도별 리스트)
    'labor_projects.json':    [],
    'material_projects.json': [],
    'standard_projects.json': [],
    'ratio_projects.json':    [],
    'mprice_projects.json':   [],

    # ✅ 기본 내역서 템플릿
    'default_summary.json': [],

    # 기존 unit_price.json (하위호환용으로 유지)
    'unit_price.json': {
        "노임단가List": [],
        "자재단가List": [],
        "표준품셈List": [],
        "견적자재List": [],
        "별도경비List": [],
        "제비율": {
            "간접노무비율":         0.15,
            "산재보험료율":         0.034,
            "고용보험료율":         0.009,
            "국민건강보험료율":     0.0343,
            "국민연금보험료율":     0.045,
            "퇴직공제부금비율":     0.021,
            "산업안전보건관리비율": 0.0235,
            "환경보전비율":         0.003,
            "기타경비율":           0.06,
            "일반관리비율":         0.06,
            "이윤율":               0.15
        },
        "제비율Notes": {}
    },
    'holidays.json':      {},
    'vworld_config.json': {"apiKey": ""}
}

def init_files():
    for fname, default in DEFAULTS.items():
        fp = os.path.join(DATA_DIR, fname)
        if not os.path.exists(fp):
            with open(fp, 'w', encoding='utf-8') as f:
                json.dump(default, f, ensure_ascii=False, indent=2)

def read_json(fname):
    with open(os.path.join(DATA_DIR, fname), 'r', encoding='utf-8') as f:
        return json.load(f)

def write_json(fname, data):
    with open(os.path.join(DATA_DIR, fname), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

# ── 라우트 정의 ────────────────────────────────────────────────────
LIST_ROUTES = {
    '/api/design':       'design_projects.json',
    '/api/construction': 'construction.json',
    '/api/completed':    'completed_works.json',

    # ✅ 단가 프로젝트 리스트 라우트
    '/api/up/labor':    'labor_projects.json',
    '/api/up/material': 'material_projects.json',
    '/api/up/standard': 'standard_projects.json',
    '/api/up/ratio':    'ratio_projects.json',
    '/api/up/mprice':   'mprice_projects.json',
}

SINGLE_ROUTES = {
    '/api/kpi':             'kpi.json',
    '/api/budget':          'budget.json',
    '/api/unit-price':      'unit_price.json',
    '/api/vworld-config':   'vworld_config.json',

    # ✅ 기본 내역서 템플릿
    '/api/default-summary': 'default_summary.json',
}

class Handler(http.server.SimpleHTTPRequestHandler):
    timeout = 30

    def log_message(self, fmt, *args):
        print(f'[{datetime.now().strftime("%H:%M:%S")}] {args[0]} {args[1]}')

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, must-revalidate')
        super().end_headers()

    def _authorized(self):
        return True

    def _require_auth(self):
        body = 'Authentication required'.encode()
        self.send_response(401)
        self.send_header('WWW-Authenticate', 'Basic realm="portal"')
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', len(body))
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type',   'application/json; charset=utf-8')
        self.send_header('Content-Length', len(body))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')

        req = self.headers.get('Access-Control-Request-Headers')
        if req:
            self.send_header('Access-Control-Allow-Headers', req)
        else:
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')

        self.end_headers()

    def do_GET(self):
        if not self._authorized():
            return self._require_auth()
        parsed = urllib.parse.urlparse(self.path)
        path   = parsed.path

        if path == '/':
            self.path = '/construction.html'
            return super().do_GET()

        if path in LIST_ROUTES:
            self.send_json(read_json(LIST_ROUTES[path]))

        elif path in SINGLE_ROUTES:
            self.send_json(read_json(SINGLE_ROUTES[path]))

        elif path == '/api/weather-proxy':
            url = (
                'https://api.open-meteo.com/v1/forecast'
                '?latitude=37.55&longitude=127.0'
                '&current_weather=true'
                '&daily=weathercode,temperature_2m_max,temperature_2m_min'
                '&timezone=Asia/Seoul&forecast_days=14'
            )
            try:
                with urllib.request.urlopen(url, timeout=5) as r:
                    data = json.loads(r.read().decode('utf-8'))
                self.send_json(data)
            except Exception as e:
                self.send_json({'error': str(e)}, 500)

        elif path == '/api/holidays':
            qs   = urllib.parse.parse_qs(parsed.query)
            year = int(qs.get('year', [datetime.now().year])[0])
            fixed = [
                (f"{year}-01-01", "신정"),
                (f"{year}-03-01", "삼일절"),
                (f"{year}-05-05", "어린이날"),
                (f"{year}-06-06", "현충일"),
                (f"{year}-08-15", "광복절"),
                (f"{year}-10-03", "개천절"),
                (f"{year}-10-09", "한글날"),
                (f"{year}-12-25", "성탄절"),
            ]
            out = [{"date": d, "name": n} for d, n in fixed]
            try:
                extra  = read_json('holidays.json')
                extras = extra.get(str(year), [])
                if isinstance(extras, list):
                    for h in extras:
                        if isinstance(h, dict) and h.get('date'):
                            out.append({"date": h["date"], "name": h.get("name","공휴일")})
            except Exception:
                pass
            self.send_json(out)

        elif path.startswith('/api/mgmt/'):
            cid = path.split('/')[-1]
            d   = read_json('mgmt_data.json')
            self.send_json(d.get(cid, {}))

        else:
            super().do_GET()

    def _body(self):
        n = int(self.headers.get('Content-Length', 0))
        return json.loads(self.rfile.read(n)) if n else {}

    def do_POST(self):
        if not self._authorized():
            return self._require_auth()
        path = urllib.parse.urlparse(self.path).path
        try:
            body = self._body()
            if path in LIST_ROUTES:
                items = read_json(LIST_ROUTES[path])
                body['id']        = datetime.now().strftime('%Y%m%d%H%M%S%f')
                body['createdAt'] = datetime.now().strftime('%Y-%m-%d')
                items.append(body)
                write_json(LIST_ROUTES[path], items)
                self.send_json(body)

            elif path in SINGLE_ROUTES:
                write_json(SINGLE_ROUTES[path], body)
                self.send_json({'ok': True})

            elif path.startswith('/api/mgmt/'):
                cid = path.split('/')[-1]
                d   = read_json('mgmt_data.json')
                if cid not in d:
                    d[cid] = {}
                key = body.get('key', '')
                if key:
                    d[cid][key] = body.get('data', {})
                write_json('mgmt_data.json', d)
                self.send_json({'ok': True})

            else:
                self.send_json({'error': 'not found'}, 404)

        except Exception as e:
            self.send_json({'error': str(e)}, 500)

    def do_PUT(self):
        if not self._authorized():
            return self._require_auth()
        path  = urllib.parse.urlparse(self.path).path
        parts = path.strip('/').split('/')
        try:
            body = self._body()
            if path in SINGLE_ROUTES:
                write_json(SINGLE_ROUTES[path], body)
                self.send_json({'ok': True})

            # ✅ /api/up/labor/ID  /api/up/material/ID 등 단가 프로젝트 개별 수정
            elif len(parts) == 4 and parts[0] == 'api' and parts[1] == 'up':
                route_key = f'/api/up/{parts[2]}'
                if route_key in LIST_ROUTES:
                    fname   = LIST_ROUTES[route_key]
                    item_id = parts[3]
                    items   = read_json(fname)
                    for i, it in enumerate(items):
                        if it.get('id') == item_id:
                            items[i] = {**it, **body, 'id': item_id}
                            break
                    write_json(fname, items)
                    self.send_json({'ok': True})
                else:
                    self.send_json({'error': 'not found'}, 404)

            elif len(parts) == 3 and '/api/' + parts[1] in LIST_ROUTES:
                fname   = LIST_ROUTES['/api/' + parts[1]]
                item_id = parts[2]
                items   = read_json(fname)
                for i, it in enumerate(items):
                    if it.get('id') == item_id:
                        items[i] = {**it, **body, 'id': item_id}
                        break
                write_json(fname, items)
                self.send_json({'ok': True})

            elif path.startswith('/api/mgmt/'):
                cid = parts[-1]
                d   = read_json('mgmt_data.json')
                if cid not in d:
                    d[cid] = {}
                key = body.get('key', '')
                if key:
                    d[cid][key] = body.get('data', {})
                write_json('mgmt_data.json', d)
                self.send_json({'ok': True})

            else:
                self.send_json({'error': 'not found'}, 404)

        except Exception as e:
            self.send_json({'error': str(e)}, 500)

    def do_DELETE(self):
        if not self._authorized():
            return self._require_auth()
        path  = urllib.parse.urlparse(self.path).path
        parts = path.strip('/').split('/')
        try:
            # ✅ /api/up/labor/ID 단가 프로젝트 삭제
            if len(parts) == 4 and parts[0] == 'api' and parts[1] == 'up':
                route_key = f'/api/up/{parts[2]}'
                if route_key in LIST_ROUTES:
                    fname   = LIST_ROUTES[route_key]
                    item_id = parts[3]
                    items   = [x for x in read_json(fname) if x.get('id') != item_id]
                    write_json(fname, items)
                    self.send_json({'ok': True})
                else:
                    self.send_json({'error': 'not found'}, 404)

            elif len(parts) == 3 and '/api/' + parts[1] in LIST_ROUTES:
                fname   = LIST_ROUTES['/api/' + parts[1]]
                item_id = parts[2]
                items   = [x for x in read_json(fname) if x.get('id') != item_id]
                write_json(fname, items)
                self.send_json({'ok': True})

            else:
                self.send_json({'error': 'not found'}, 404)

        except Exception as e:
            self.send_json({'error': str(e)}, 500)


if __name__ == '__main__':
    init_files()
    try:
        with http.server.ThreadingHTTPServer(('', PORT), Handler) as s:
            print(f'[포털] http://{HOST}:{PORT} 서버 시작 — Ctrl+C로 종료')
            s.serve_forever()
    except KeyboardInterrupt:
        print('\n[포털] 종료')
    except OSError as e:
        print(f'[포털] 오류: {e}')
        sys.exit(1)
