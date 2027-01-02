"""SANA 엔드포인트에 그림을 딱 한 장만 시켜 보는 도구. 표준 라이브러리만 쓴다.

  python3 worker/sana/try_once.py 엔드포인트번호             # 상태만 본다 (공짜, GPU를 안 깨운다)
  python3 worker/sana/try_once.py 엔드포인트번호 --go a.png  # 그림 한 장. 여기서 돈이 나간다

키는 환경변수 RUNPOD_API_KEY로만 받고 화면에 안 찍는다. 주문은 한 번만 보내고 실패해도 다시 안 보낸다.
"""
import base64
import json
import os
import re
import struct
import sys
import time
import urllib.error
import urllib.request

API = "https://api.runpod.ai/v2/"
RATE = (0.000208, 0.000372)  # 24GB급(L4·A5000·3090) ~ RTX 4090, 달러/초. 2027-01-01 제3자 집계라 콘솔 값이 우선이다
RUN_LIMIT, LIFE, IDLE = 300, 900, 5  # 도는 시간, 줄 선 시간까지 합친 수명, 쉬는 시간(초)
PROMPT = (
    "A watercolor picture-book illustration of an old lighthouse keeper in a yellow raincoat holding a lantern "
    "on a rocky shore at dusk, warm light against deep blue sea, soft paper texture"
)
ORDER = {"input": {"task": "t2i", "prompt": PROMPT, "width": 832, "height": 1216, "steps": 2, "guidance": 4.5, "seed": 20270102},
         "policy": {"executionTimeout": RUN_LIMIT * 1000, "ttl": LIFE * 1000}}


class Stop(Exception):
    pass


def http(path, body=None, post=False):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else (b"" if post else None))
    req.add_header("Authorization", "Bearer " + os.environ.get("RUNPOD_API_KEY", "from-proxy"))
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise Stop(f"RunPod {e.code}: {e.read()[:200].decode(errors='replace')}") from None


def check(health):
    """보내도 되는 상태인지. 안 되면 이유를 던진다."""
    w, j = health.get("workers", {}), health.get("jobs", {})
    if j.get("inQueue") or j.get("inProgress"):
        raise Stop("이미 줄 서거나 도는 작업이 있다 — 끝난 뒤에 해라")
    if w.get("unhealthy"):
        raise Stop("아픈 worker가 있다 — RunPod 콘솔의 로그부터 봐라")


def png_size(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n" or len(data) < 10_000:
        raise Stop("돌아온 것이 온전한 PNG가 아니다")
    return struct.unpack(">II", data[16:24])


def go(ep, out, call=http, sleep=time.sleep, now=time.monotonic, say=print):
    check(call(f"{ep}/health"))
    job = call(f"{ep}/run", ORDER).get("id")
    if not job:
        raise Stop("작업 번호가 안 왔다. 다시 보내지 말고 콘솔을 봐라")
    say("보냈다:", job)
    t0, last, miss = now(), None, 0
    try:
        while True:
            try:
                s, miss = call(f"{ep}/status/{job}"), 0
            except (Stop, OSError) as e:
                miss += 1
                if miss >= 5:
                    raise Stop(f"상태를 못 읽는다: {e}") from None
                s = {}
            state = s.get("status")
            if state in ("COMPLETED", "FAILED", "CANCELLED", "TIMED_OUT"):
                break
            if state and state != last:
                say(f"{now() - t0:.0f}초 {state}")
                last = state
            if now() - t0 > LIFE:
                raise Stop("제한 시간을 넘겼다")
            sleep(3)
    except BaseException:
        try:
            call(f"{ep}/cancel/{job}", post=True)
            say("취소를 보냈다")
        except Exception:  # noqa: BLE001
            say("취소가 안 갔다 — 콘솔에서 작업을 멈춰라")
        raise
    if state != "COMPLETED":
        raise Stop(f"{state}: {str(s.get('error'))[:300]}")
    o = s.get("output") or {}
    data = base64.b64decode(o.get("image") or "")
    size = png_size(data)
    if size != (832, 1216):
        raise Stop(f"크기가 다르다: {size}")
    with open(out, "wb") as f:
        f.write(data)
    wait, run = s.get("delayTime", 0) / 1000, s.get("executionTime", 0) / 1000
    say(f"됐다: {out} {size[0]}x{size[1]} · 기다림 {wait:.0f}초 · 실행 {run:.0f}초 · worker가 잰 시간 {o.get('seconds')}초")
    say(f"값 어림: ${(run + IDLE) * RATE[0]:.4f}~{(run + IDLE) * RATE[1]:.4f} + 컨테이너 켜는 시간. 진짜 청구액은 RunPod 콘솔에서 본다")
    return {"size": size, "wait": wait, "run": run}


def main(a):
    if not a or not re.fullmatch(r"[a-z0-9-]{6,40}", a[0]):
        raise Stop(__doc__)
    if a[1:2] == ["--go"] and len(a) == 3:
        if os.path.exists(a[2]):
            raise Stop("그 이름의 파일이 이미 있다 — 안 덮어쓴다")
        return go(a[0], a[2])
    if len(a) > 1:
        raise Stop(__doc__)
    h = http(a[0] + "/health")
    print(json.dumps(h))
    check(h)
    print("보낼 수 있다. 그림 한 장은 --go 파일.png")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Stop as e:
        sys.exit(f"멈춤: {e}")
