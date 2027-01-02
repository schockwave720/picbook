"""picbook용 SANA RunPod 서버리스 worker.

input  {"task":"t2i","prompt":…,"width":832,"height":1216,"seed":7,"steps":2,"guidance":4.5}
output {"image":"<PNG base64>","seed":7,"width":…,"height":…,"seconds":…,"model":…}

input  {"task":"i2v","image":"<PNG/JPEG base64>","prompt":…,"negative_prompt":…,"width":480,"height":832,
        "num_frames":81,"seed":7,"steps":50,"guidance":6,"motion_score":30}
output {"video":"<MP4 base64>","seed":7,"fps":16,"num_frames":81,…}

실패하면 {"error":"코드: 이유"} → RunPod 상태가 FAILED가 된다. 코드: BAD_INPUT · NO_MODEL · OOM · TIMEOUT · TOO_BIG · FAILED
진행은 progress_update로 {"note":…,"pct":…}를 보낸다 (상태를 물으면 output 칸에 온다).
"""
import base64
import binascii
import gc
import io
import os
import random
import tempfile
import time

import models

FPS = 16
MAX_PROMPT = 4000
MAX_IMAGE = 8 * 1024 * 1024
MAX_OUT = 14 * 1024 * 1024  # base64로 부풀면 약 18.7MB. RunPod SDK가 경고하는 선이 20MB다
LIMIT = {"t2i": float(os.environ.get("SANA_IMAGE_TIMEOUT", 120)), "i2v": float(os.environ.get("SANA_VIDEO_TIMEOUT", 600))}
VIDEO_SIZES = {(480, 832), (832, 480)}  # (가로, 세로). 480p 모델의 9:16·16:9 칸
NEG_VIDEO = (
    "A chaotic sequence with misshapen, deformed limbs in heavy motion blur, sudden disappearance, jump cuts, "
    "jerky movements, rapid shot changes, frames out of sync, inconsistent character shapes, temporal artifacts, "
    "jitter, and ghosting effects, creating a disorienting visual experience."
)  # 공식 예제 그대로


class JobError(Exception):
    def __init__(self, code, why):
        super().__init__(f"{code}: {why}")
        self.code = code


# ── 주문서 검사 (GPU를 쓰기 전에 끝낸다)
def _num(d, key, default, lo, hi, whole=False):
    v = d.get(key, default)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or (whole and v != int(v)) or not lo <= v <= hi:
        raise JobError("BAD_INPUT", f"{key}는 {lo}~{hi} 사이의 {'정수' if whole else '수'}여야 한다")
    return int(v) if whole else float(v)


def parse(d):
    if not isinstance(d, dict):
        raise JobError("BAD_INPUT", "input이 비었다")
    task = d.get("task")
    if task not in LIMIT:
        raise JobError("BAD_INPUT", "task는 t2i 또는 i2v")
    prompt = d.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip():
        raise JobError("BAD_INPUT", "prompt가 비었다")
    if len(prompt) > MAX_PROMPT:
        raise JobError("BAD_INPUT", f"prompt는 {MAX_PROMPT}자까지")
    seed = d.get("seed")
    o = {"task": task, "prompt": prompt.strip()}
    o["seed"] = random.randrange(2**32) if seed is None else _num(d, "seed", 0, 0, 2**32 - 1, True)
    if task == "t2i":
        for k, v in (("width", 832), ("height", 1216)):
            o[k] = _num(d, k, v, 512, 2048, True)
            if o[k] % 32:
                raise JobError("BAD_INPUT", f"{k}는 32의 배수여야 한다")
        if o["width"] * o["height"] > 1_200_000:
            raise JobError("BAD_INPUT", "그림이 너무 크다 (약 1백만 화소까지)")
        o["steps"] = _num(d, "steps", 2, 1, 4, True)
        o["guidance"] = _num(d, "guidance", 4.5, 0, 20)
        return o
    o["width"], o["height"] = _num(d, "width", 480, 1, 4096, True), _num(d, "height", 832, 1, 4096, True)
    if (o["width"], o["height"]) not in VIDEO_SIZES:
        raise JobError("BAD_INPUT", "영상 크기는 480x832 또는 832x480만 된다")
    o["num_frames"] = _num(d, "num_frames", 81, 49, 81, True)
    if (o["num_frames"] - 1) % 4:
        raise JobError("BAD_INPUT", "num_frames는 4의 배수 + 1")
    o["steps"] = _num(d, "steps", 50, 10, 50, True)
    o["guidance"] = _num(d, "guidance", 6, 1, 12)
    o["motion_score"] = _num(d, "motion_score", 30, 0, 100, True)
    neg = d.get("negative_prompt") or NEG_VIDEO
    if not isinstance(neg, str) or len(neg) > MAX_PROMPT:
        raise JobError("BAD_INPUT", "negative_prompt가 이상하다")
    o["negative_prompt"] = neg
    o["image"] = open_image(d.get("image"), o["width"], o["height"])
    return o


def open_image(data, w, h):
    from PIL import Image, ImageOps

    if not isinstance(data, str) or not data:
        raise JobError("BAD_INPUT", "첫 그림(image)이 없다")
    if data.startswith("http"):
        raise JobError("BAD_INPUT", "첫 그림은 주소가 아니라 base64로 보내라")
    if data.startswith("data:"):
        data = data.partition(",")[2]
    if len(data) > MAX_IMAGE * 4 / 3 + 4:
        raise JobError("BAD_INPUT", "첫 그림이 8MB를 넘는다")
    try:
        im = Image.open(io.BytesIO(base64.b64decode(data, validate=True)), formats=["PNG", "JPEG", "WEBP"])
        if im.width * im.height > 40_000_000:
            raise JobError("BAD_INPUT", "첫 그림의 화소가 너무 많다")
        return ImageOps.fit(ImageOps.exif_transpose(im).convert("RGB"), (w, h), Image.LANCZOS)
    except (binascii.Error, OSError, ValueError, SyntaxError, Image.DecompressionBombError) as e:
        raise JobError("BAD_INPUT", f"첫 그림을 못 읽었다 ({type(e).__name__})") from None


# ── 모델: 첫 작업 때 필요한 것만 올린다. 두 종류를 오가면 쉬는 쪽을 CPU로 내려 24GB 카드에 맞춘다
_pipes = {}
_shared = {}


def _need(kind):
    if kind not in models.TASKS:
        raise JobError("NO_MODEL", f"이 worker는 {'그림' if kind == 'image' else '영상'} 모델 없이 만들어졌다 (SANA_TASKS)")
    for p in (models.path(kind), models.path("shared")):
        if not os.path.isdir(p):
            raise JobError("NO_MODEL", f"모델 폴더가 없다: {p}")


def _move(pipe, device):
    pipe.transformer.to(device)
    pipe.vae.to(device)


def get_pipe(kind, say):
    import torch

    _need(kind)
    if not torch.cuda.is_available():
        raise JobError("FAILED", "GPU가 안 보인다")
    for other, p in _pipes.items():
        if other != kind:
            _move(p, "cpu")
    torch.cuda.empty_cache()
    if kind in _pipes:
        _move(_pipes[kind], "cuda")
        return _pipes[kind]
    say("모델 올리는 중", 0)
    if "text_encoder" not in _shared:
        from transformers import AutoModel

        _shared["text_encoder"] = AutoModel.from_pretrained(
            os.path.join(models.path("shared"), "text_encoder"), dtype=torch.bfloat16, local_files_only=True
        ).to("cuda")
    if kind == "image":
        from diffusers import SanaSprintPipeline as Pipe

        dtype = torch.bfloat16
    else:
        from diffusers import SanaImageToVideoPipeline as Pipe

        dtype = {"transformer": torch.bfloat16, "default": torch.float32}  # VAE는 공식대로 32비트
    pipe = Pipe.from_pretrained(
        models.path(kind), text_encoder=_shared["text_encoder"], torch_dtype=dtype, local_files_only=True
    )
    _move(pipe, "cuda")
    pipe.set_progress_bar_config(disable=True)
    _pipes[kind] = pipe
    return pipe


def _stepper(say, steps, until, word):
    """단계마다 불린다: 시간이 넘으면 멈추고, 가끔 진행을 알린다."""
    last = [0.0]

    def on_step(_pipe, i, _t, kw):
        now = time.monotonic()
        if now > until:
            raise JobError("TIMEOUT", "worker 제한 시간을 넘겨 멈췄다")
        if now - last[0] >= 4 and i + 1 < steps:  # 마지막 단계는 알리지 않는다 — 늦게 도착해 완료를 덮을 수 있다
            last[0] = now
            say(word, round(100 * (i + 1) / steps))
        return kw

    return on_step


def make_image(o, say):
    import torch

    pipe = get_pipe("image", say)
    until = time.monotonic() + LIMIT["t2i"]  # 모델 올리는 시간은 빼고 잰다
    im = pipe(
        prompt=o["prompt"], width=o["width"], height=o["height"], num_inference_steps=o["steps"],
        guidance_scale=o["guidance"], generator=torch.Generator("cuda").manual_seed(o["seed"]),
        # diffusers의 중간 시점(intermediate_timesteps)은 2단계 전용이다
        **({} if o["steps"] == 2 else {"intermediate_timesteps": None}),
        callback_on_step_end=_stepper(say, o["steps"], until, "그리는 중"),
    ).images[0]
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return {"image": _b64(buf.getvalue()), "model": models.IMAGE["name"]}


def make_video(o, say):
    import torch
    from diffusers.utils import export_to_video

    pipe = get_pipe("video", say)
    until = time.monotonic() + LIMIT["i2v"]
    try:
        frames = pipe(
            image=o["image"], prompt=f"{o['prompt']} motion score: {o['motion_score']}.",
            negative_prompt=o["negative_prompt"], width=o["width"], height=o["height"], frames=o["num_frames"],
            num_inference_steps=o["steps"], guidance_scale=o["guidance"],
            generator=torch.Generator("cuda").manual_seed(o["seed"]),
            callback_on_step_end=_stepper(say, o["steps"], until, "찍는 중"),
        ).frames[0]
    except UnboundLocalError:  # diffusers 0.44는 VAE에서 메모리가 모자라면 경고만 하고 이 오류로 넘어진다
        raise JobError("OOM", "영상을 푸는 중 GPU 메모리가 모자랐다") from None
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "out.mp4")
        for quality in (8, 5):
            export_to_video(frames, f, fps=FPS, quality=quality)
            if os.path.getsize(f) <= MAX_OUT:
                break
        with open(f, "rb") as h:
            data = h.read()
    return {"video": _b64(data), "model": models.VIDEO["name"], "fps": FPS, "num_frames": o["num_frames"]}


def _b64(data):
    if not data:
        raise JobError("FAILED", "결과 파일이 비었다")
    if len(data) > MAX_OUT:
        raise JobError("TOO_BIG", f"결과가 {len(data) / 1e6:.0f}MB라 못 돌려준다")
    return base64.b64encode(data).decode()


def _is_oom(e):
    return type(e).__name__ == "OutOfMemoryError" or "out of memory" in str(e).lower()


def run(job, say):
    t0 = time.monotonic()
    try:
        o = parse(job.get("input"))
        out = (make_image if o["task"] == "t2i" else make_video)(o, say)
        return {**out, "seed": o["seed"], "width": o["width"], "height": o["height"], "seconds": round(time.monotonic() - t0, 1)}
    except JobError as e:
        return {"error": str(e), **({"refresh_worker": True} if e.code == "OOM" else {})}
    except Exception as e:  # noqa: BLE001 - 자세한 내용은 RunPod 로그에만, 앱에는 짧게
        import traceback

        traceback.print_exc()
        if _is_oom(e):
            return {"error": "OOM: GPU 메모리가 모자랐다 — 24GB 이상 카드가 필요하다", "refresh_worker": True}
        return {"error": f"FAILED: {type(e).__name__}"}
    finally:
        gc.collect()


def handler(job):
    import runpod

    def say(note, pct):
        try:
            runpod.serverless.progress_update(job, {"note": note, "pct": pct})
        except Exception as e:  # noqa: BLE001 - 진행 알림이 실패해도 작업은 계속한다
            print("progress:", type(e).__name__, flush=True)

    return run(job, say)


if __name__ == "__main__":
    import runpod

    runpod.serverless.start({"handler": handler})
