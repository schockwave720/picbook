"""SANA worker 모의 시험 — torch·diffusers·runpod를 가짜로 바꿔치기한다. 모델도 GPU도 돈도 안 든다.
   python3 tests/sana_worker_test.py      (Pillow만 있으면 된다)"""
import base64, contextlib, io, os, pathlib, sys, tempfile, types, unittest

HERE = pathlib.Path(__file__).resolve().parent.parent / "worker" / "sana"
TMP = tempfile.mkdtemp()
os.environ["SANA_MODELS"] = TMP
sys.path.insert(0, str(HERE))
from PIL import Image

LOG = []


class Part:
    def __init__(self, name): self.name, self.at = name, "cpu"
    def to(self, d): self.at = d; LOG.append((self.name, d)); return self


class OutOfMemoryError(RuntimeError): pass


torch = types.ModuleType("torch")
torch.bfloat16, torch.float32 = "bf16", "fp32"
torch.cuda = types.SimpleNamespace(is_available=lambda: True, empty_cache=lambda: None)
torch.Generator = lambda d: types.SimpleNamespace(manual_seed=lambda s: ("gen", d, s))


class Pipe:
    made, calls, boom = [], [], None

    @classmethod
    def from_pretrained(cls, path, **kw):
        p = cls(); p.kw, p.path = kw, path; p.transformer, p.vae = Part(cls.__name__ + ".t"), Part(cls.__name__ + ".v")
        Pipe.made.append(p); return p

    def set_progress_bar_config(self, **_): pass

    def steps(self, kw):
        Pipe.calls.append(kw)
        assert self.transformer.at == "cuda"
        if Pipe.boom: raise Pipe.boom
        for i in range(kw["num_inference_steps"]): kw["callback_on_step_end"](self, i, 0, {})


class SanaSprintPipeline(Pipe):
    def __call__(self, **kw): self.steps(kw); return types.SimpleNamespace(images=[Image.new("RGB", (kw["width"], kw["height"]), "red")])


class SanaImageToVideoPipeline(Pipe):
    def __call__(self, **kw): self.steps(kw); return types.SimpleNamespace(frames=[["f"] * kw["frames"]])


MP4 = {"sizes": [2000], "q": []}


def export_to_video(frames, path, fps, quality):
    MP4["q"].append((len(frames), fps, quality)); pathlib.Path(path).write_bytes(b"\0" * MP4["sizes"][min(len(MP4["q"]), len(MP4["sizes"])) - 1])


diffusers, utils, transformers, runpod = (types.ModuleType(n) for n in ("diffusers", "diffusers.utils", "transformers", "runpod"))
diffusers.SanaSprintPipeline, diffusers.SanaImageToVideoPipeline, utils.export_to_video = SanaSprintPipeline, SanaImageToVideoPipeline, export_to_video
transformers.AutoModel = types.SimpleNamespace(from_pretrained=lambda p, **k: (LOG.append(("load", p)), Part("enc"))[1])
SENT = []
runpod.serverless = types.SimpleNamespace(progress_update=lambda job, p: SENT.append(p))
sys.modules.update({"torch": torch, "diffusers": diffusers, "diffusers.utils": utils, "transformers": transformers, "runpod": runpod})
import handler as H, models as M, fetch_models as F

T2I = {"task": "t2i", "prompt": "a lighthouse", "width": 832, "height": 1216, "seed": 7}


def png(w=600, h=800):
    b = io.BytesIO(); Image.new("RGB", (w, h), "blue").save(b, "PNG"); return base64.b64encode(b.getvalue()).decode()


I2V = {"task": "i2v", "prompt": "she looks up", "image": png(), "width": 480, "height": 832, "num_frames": 81, "seed": 9}


def go(d):
    with contextlib.redirect_stderr(io.StringIO()): return H.handler({"id": "j", "input": d})


class T(unittest.TestCase):
    def setUp(self):
        for k in ("image", "video", "shared"): os.makedirs(os.path.join(TMP, k), exist_ok=True)
        H._pipes.clear(); H._shared.clear(); LOG.clear(); SENT.clear(); Pipe.made, Pipe.calls, Pipe.boom = [], [], None
        MP4.update(sizes=[2000], q=[]); M.TASKS[:] = ["image", "video"]; H.LIMIT.update(t2i=120, i2v=600)

    def test_image(self):
        r = go(T2I); im = Image.open(io.BytesIO(base64.b64decode(r["image"])))
        self.assertEqual((im.format, im.size, r["seed"], r["model"]), ("PNG", (832, 1216), 7, "SANA-Sprint 1.6B 1024px"))
        k = Pipe.calls[0]; self.assertEqual((k["num_inference_steps"], k["guidance_scale"], k["generator"]), (2, 4.5, ("gen", "cuda", 7)))
        self.assertNotIn("negative_prompt", k); self.assertEqual(SENT[0]["note"], "모델 올리는 중")
        go(T2I); self.assertEqual(len(Pipe.made), 1, "두 번째는 다시 안 올린다")

    def test_video(self):
        r = go(I2V); self.assertEqual((len(base64.b64decode(r["video"])), r["fps"], r["num_frames"]), (2000, 16, 81))
        k = Pipe.calls[0]; self.assertEqual((k["image"].size, k["frames"], k["num_inference_steps"], k["guidance_scale"]), ((480, 832), 81, 50, 6))
        self.assertTrue(k["prompt"].endswith(" motion score: 30.")); self.assertEqual(MP4["q"], [(81, 16, 8)])
        self.assertEqual(Pipe.made[0].kw["torch_dtype"]["default"], "fp32")

    def test_swap_keeps_one_on_gpu_and_shares_encoder(self):
        go(T2I); go(I2V); a, b = Pipe.made; self.assertEqual((a.transformer.at, a.vae.at, b.transformer.at), ("cpu", "cpu", "cuda"))
        go(T2I); self.assertEqual((a.transformer.at, b.transformer.at), ("cuda", "cpu")); self.assertEqual(len(Pipe.made), 2)
        self.assertEqual(sum(x[0] == "load" for x in LOG), 1); self.assertIs(a.kw["text_encoder"], b.kw["text_encoder"])

    def test_bad_input_never_touches_gpu(self):
        for d in (None, {}, {**T2I, "task": "x"}, {**T2I, "prompt": " "}, {**T2I, "prompt": "a" * 4001}, {**T2I, "width": 833}, {**T2I, "width": 2048, "height": 2048},
                  {**T2I, "seed": -1}, {**T2I, "seed": True}, {**T2I, "steps": 9}, {**I2V, "image": ""}, {**I2V, "image": "https://x/y.png"}, {**I2V, "image": "!!"},
                  {**I2V, "image": base64.b64encode(b"GIF89a....").decode()}, {**I2V, "width": 736, "height": 1280}, {**I2V, "num_frames": 80}, {**I2V, "num_frames": 200}):
            r = go(d); self.assertTrue(r["error"].startswith("BAD_INPUT"), r); self.assertNotIn("refresh_worker", r)
        self.assertEqual((Pipe.made, LOG), ([], []))

    def test_oom_restarts_worker(self):
        Pipe.boom = OutOfMemoryError("CUDA out of memory"); r = go(T2I); self.assertTrue(r["error"].startswith("OOM") and r["refresh_worker"])
        Pipe.boom = UnboundLocalError("video"); r = go(I2V); self.assertTrue(r["error"].startswith("OOM") and r["refresh_worker"])

    def test_other_errors_are_short(self):
        Pipe.boom = RuntimeError("/models/secret path"); self.assertEqual(go(T2I), {"error": "FAILED: RuntimeError"})

    def test_timeout(self):
        H.LIMIT["i2v"] = -1; self.assertTrue(go(I2V)["error"].startswith("TIMEOUT"))

    def test_too_big_tries_lower_quality_first(self):
        MP4["sizes"] = [H.MAX_OUT + 1, 3000]; self.assertIn("video", go(I2V)); self.assertEqual([q[2] for q in MP4["q"]], [8, 5])
        MP4.update(sizes=[H.MAX_OUT + 1], q=[]); self.assertTrue(go(I2V)["error"].startswith("TOO_BIG"))

    def test_missing_model(self):
        M.TASKS[:] = ["image"]; self.assertTrue(go(I2V)["error"].startswith("NO_MODEL")); os.rmdir(os.path.join(TMP, "shared")); self.assertTrue(go(T2I)["error"].startswith("NO_MODEL"))

    def test_download_plan_is_pinned_and_skips_second_encoder(self):
        got = []
        with contextlib.redirect_stdout(io.StringIO()): F.main(lambda **k: got.append(k))
        self.assertEqual([len(k["revision"]) for k in got], [40] * 3); self.assertEqual(sum("text_encoder/*" in k["allow_patterns"] for k in got), 1)
        self.assertTrue(all("token" not in k for k in got)); self.assertEqual(len(M.plan(["image"])), 2)
        with self.assertRaises(SystemExit): M.plan(["audio"])

    def test_dockerfile_goes_offline_after_download(self):
        d = (HERE / "Dockerfile").read_text(); self.assertLess(d.index("fetch_models.py &&"), d.index("HF_HUB_OFFLINE=1")); self.assertNotIn("HF_TOKEN", d)
        for f in ("requirements.txt", "models.py", "fetch_models.py", "handler.py"): self.assertIn("worker/sana/" + f, d)


class Once(unittest.TestCase):
    """그림 한 장 시험 도구: 주문은 딱 한 번, 막히면 취소, 엉뚱한 결과는 저장하지 않는다."""
    OK = {"workers": {"idle": 0, "unhealthy": 0}, "jobs": {"inQueue": 0, "inProgress": 0}}

    def play(self, states, health=None, png=None):
        import random, try_once as O
        im = Image.frombytes("RGB", (832, 1216), random.Random(1).randbytes(832 * 1216 * 3)) if png is None else png
        b = io.BytesIO(); im.save(b, "PNG"); img = base64.b64encode(b.getvalue()).decode(); calls, clock = [], [0]; states = iter(states)

        def call(path, body=None, post=False):
            calls.append(path.split("/")[1])
            if path.endswith("/health"): return health or self.OK
            if path.endswith("/run"): self.assertEqual(H.parse(body["input"])["task"], "t2i"); return {"id": "j1"}
            if "/cancel/" in path: return {}
            st = next(states, "IN_PROGRESS")
            if isinstance(st, Exception): raise st
            return {"status": st, "error": "OOM: x", "output": {"image": img, "seconds": 2}, "delayTime": 60000, "executionTime": 40000}

        def sleep(n): clock[0] += n
        out = os.path.join(tempfile.mkdtemp(), "a.png")
        try: r = O.go("myendpoint", out, call, sleep, lambda: clock[0], lambda *_: None)
        except O.Stop as e: r = str(e)
        return r, calls, os.path.exists(out)

    def test_one_order(self):
        r, c, saved = self.play(["IN_QUEUE", OSError("x"), "IN_PROGRESS", "COMPLETED"]); self.assertEqual((r["size"], saved, c.count("run"), c.count("cancel")), ((832, 1216), True, 1, 0))

    def test_failure_is_not_resent(self):
        r, c, saved = self.play(["FAILED"]); self.assertIn("OOM", r); self.assertEqual((saved, c.count("run")), (False, 1))

    def test_stuck_is_cancelled(self):
        r, c, _ = self.play([]); self.assertIn("제한 시간", r); self.assertEqual((c.count("run"), c.count("cancel")), (1, 1))
        r, c, _ = self.play([OSError("x")] * 9); self.assertEqual((c.count("run"), c.count("cancel")), (1, 1))

    def test_busy_or_sick_endpoint_sends_nothing(self):
        for h in ({"workers": {}, "jobs": {"inQueue": 1}}, {"workers": {"unhealthy": 1}, "jobs": {}}): self.assertNotIn("run", self.play(["COMPLETED"], h)[1])

    def test_wrong_picture_is_not_saved(self):
        for im in (Image.new("RGB", (832, 1216)), Image.effect_noise((512, 512), 90)): self.assertFalse(self.play(["COMPLETED"], png=im)[2])

    def test_image_only_dockerfile_matches(self):
        a, b = ([l for l in (HERE / n).read_text().splitlines() if not l.startswith("#")] for n in ("Dockerfile", "Dockerfile.image"))
        self.assertEqual([(x, y) for x, y in zip(a, b) if x != y], [("ARG SANA_TASKS=image,video", "ARG SANA_TASKS=image")]); self.assertEqual(len(a), len(b))


def check(d):
    try: H.parse(d); return "ok"
    except H.JobError as e: return str(e)


if __name__ == "__main__":
    if "--parse" in sys.argv:  # unit.test.mjs가 앱 주문서를 넣어 본다
        import json
        print(json.dumps([check(d) for d in json.load(sys.stdin)]))
    else: unittest.main()
