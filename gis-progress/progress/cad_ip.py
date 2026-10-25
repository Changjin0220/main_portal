"""시공도면(DWG)에서 IP.NO 좌표표를 읽는다 — 공정률 관리 화면(frontend/progress.html)의 '캐드 파일 업로드'가 쓴다.

    python -m progress.cad_ip <도면.dwg>

DWG는 LibreDWG의 dwgread(tools/libredwg, 환경변수 LIBREDWG_DIR로 바꿀 수 있음)로 JSON으로 풀고, 글자(TEXT) 가운데
'이름 · X · Y'가 한 줄에 나란한 행(B.P / IP.n / E.P)을 표로 묶는다. 좌표 해석(X = 북, Y = 동, EPSG:5186)은 화면이 한다.
도면 하나에 표가 여러 개면 여러 개를 돌려준다(표 위쪽의 도면번호 글자를 이름으로).
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
LIBREDWG_DIR = Path(os.environ.get("LIBREDWG_DIR") or PROJECT_ROOT / "tools" / "libredwg")
ROW_NAME = re.compile(r"^(B\.?P|E\.?P|IP\.?\s?\d+)$", re.I)
NUMBER = re.compile(r"^-?\d{4,}(\.\d+)?$")
#: 같은 줄로 보는 세로 오차 = 글자 높이의 이 배수, 표의 줄 간격으로 보는 한도 = 글자 높이의 이 배수
Y_TOL, ROW_GAP = 0.6, 8.0


def read_texts(dwg: Path) -> list[dict]:
    exe = LIBREDWG_DIR / "dwgread.exe"
    if not exe.exists():
        exe = LIBREDWG_DIR / "dwgread"
    if not exe.exists():
        raise RuntimeError(f"DWG 읽기 도구(LibreDWG dwgread)가 없습니다: {LIBREDWG_DIR}")
    with tempfile.TemporaryDirectory() as td:
        src, out = Path(td) / "in.dwg", Path(td) / "out.json"   # 한글 경로를 피하려고 임시 이름으로
        src.write_bytes(dwg.read_bytes())
        subprocess.run([str(exe), "-O", "JSON", "-o", str(out), str(src)], capture_output=True, timeout=180)
        if not out.exists():
            raise RuntimeError("DWG를 읽지 못했습니다(지원하지 않는 형식이거나 손상된 파일).")
        raw = out.read_text(encoding="utf-8", errors="replace")
    raw = re.sub(r"(?<=[\s\[,:])-?(nan|inf)(?=[\s,\]\}])", "null", raw)   # dwgread가 가끔 nan을 그대로 적는다
    texts = []
    for o in json.loads(raw).get("OBJECTS", []):
        if o.get("entity") in ("TEXT", "MTEXT") and o.get("ins_pt"):
            val = str(o.get("text_value") or o.get("text") or "").strip()
            if val:
                texts.append({"t": val, "x": float(o["ins_pt"][0]), "y": float(o["ins_pt"][1]), "h": float(o.get("height") or 2.5)})
    return texts


def find_tables(texts: list[dict]) -> list[dict]:
    nums = [t for t in texts if NUMBER.match(t["t"])]
    rows = []
    for lab in (t for t in texts if ROW_NAME.match(t["t"])):
        right = sorted((n for n in nums if abs(n["y"] - lab["y"]) <= lab["h"] * Y_TOL and 0 < n["x"] - lab["x"] < lab["h"] * 60), key=lambda n: n["x"])
        if len(right) >= 2:
            rows.append({"name": re.sub(r"\s", "", lab["t"]).upper().replace("BP", "B.P").replace("EP", "E.P"),
                         "x": float(right[0]["t"]), "y": float(right[1]["t"]), "px": lab["x"], "py": lab["y"], "h": lab["h"]})
    rows.sort(key=lambda r: (round(r["px"] / 50), -r["py"]))
    tables: list[list[dict]] = []
    for r in rows:   # 같은 세로 열에서 줄 간격이 이어지는 행끼리 한 표
        last = tables[-1][-1] if tables else None
        if last and abs(last["px"] - r["px"]) < r["h"] * 6 and 0 < last["py"] - r["py"] < r["h"] * ROW_GAP:
            tables[-1].append(r)
        else:
            tables.append([r])
    out = []
    for rows_ in tables:
        if len(rows_) < 2:
            continue
        top = rows_[0]
        # 표 이름 = 표 위쪽 가까이에 있는 도면번호 모양 글자(숫자와 '-'가 섞인 것)
        cand = [t for t in texts if 0 < t["y"] - top["py"] < top["h"] * 16 and -top["h"] * 4 < t["x"] - top["px"] < top["h"] * 50 and re.search(r"\d+-\S*\d", t["t"])]
        name = min(cand, key=lambda t: t["y"] - top["py"])["t"] if cand else ""
        out.append({"drawing": name, "points": [{"name": r["name"], "x": r["x"], "y": r["y"]} for r in rows_]})
    return out


def extract(dwg: Path) -> list[dict]:
    return find_tables(read_texts(dwg))


if __name__ == "__main__":
    for tb in extract(Path(sys.argv[1])):
        print(tb["drawing"] or "(이름 없음)")
        for p in tb["points"]:
            print(f"  {p['name']:5s} {p['x']:.3f} {p['y']:.3f}")
