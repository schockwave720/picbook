"""SANA worker가 쓰는 모델의 이름·판·파일 목록. 내려받기(fetch_models.py)와 실행(handler.py)이 같이 본다.

두 저장소의 글 해석기(Gemma 2) 가중치는 sha256이 같다(2027-01-02 확인). 그래서 한 벌만 받아 같이 쓴다: 5.2GB 절약.
"""
import os

ROOT = os.environ.get("SANA_MODELS", "/models")
TASKS = [t for t in os.environ.get("SANA_TASKS", "image,video").replace(" ", "").split(",") if t]

IMAGE = {
    "name": "SANA-Sprint 1.6B 1024px",
    "repo": "Efficient-Large-Model/Sana_Sprint_1.6B_1024px_diffusers",
    "revision": "19683c58b7ea290e55cedd8950ae1d86ada7ef96",
}
VIDEO = {
    "name": "SANA-Video 2B 480p",
    "repo": "Efficient-Large-Model/SANA-Video_2B_480p_diffusers",
    "revision": "3b4021624d80ffee63057d94c068c3dc876f26b8",
}
META = ["model_index.json", "LICENSE*", "README.md", "scheduler/*", "tokenizer/*"]
PARTS = ["transformer/*", "vae/*"]


def path(kind):
    return os.path.join(ROOT, kind)


def plan(tasks=None):
    """(저장소, 판, 받을 파일, 놓을 자리) 목록."""
    tasks = TASKS if tasks is None else tasks
    bad = set(tasks) - {"image", "video"}
    if bad or not tasks:
        raise SystemExit(f"SANA_TASKS는 image, video만 된다: {tasks}")
    out = [(IMAGE["repo"], IMAGE["revision"], ["text_encoder/*"], path("shared"))]
    if "image" in tasks:
        out.append((IMAGE["repo"], IMAGE["revision"], META + PARTS, path("image")))
    if "video" in tasks:
        out.append((VIDEO["repo"], VIDEO["revision"], META + PARTS, path("video")))
    return out
