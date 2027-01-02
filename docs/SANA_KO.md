# 🟢 SANA 엔진 안내 (2027-01-02 조사)

SANA는 내 RunPod에 올린 worker 하나([worker/sana](../worker/sana))로만 돈다. fal·WaveSpeed·Hugging Face 데모는 부르지 않는다.

**지금 상태: 코드와 모의 시험까지. worker 이미지는 만든 적이 없고, 모델을 받은 적도 GPU를 켠 적도 없다.** 엔드포인트 번호를 넣기 전에는 앱이 아무것도 보내지 않고 이유를 말한다. NovelAI가 기본인 것은 그대로다.

## 고른 모델

| | 그림 | 영상 |
| --- | --- | --- |
| 모델 | SANA-Sprint 1.6B 1024px | SANA-Video 2B 480p |
| 쓰는 자리 | 그림책·만화·잡지, 비디오 스틸 | 비디오 (첫 그림 → 영상) |
| 규격 | 약 1백만 화소, 2단계, CFG 4.5 | 480×832 또는 832×480, 16fps, 3~5초, 50단계, CFG 6. **소리 없음** |
| 저장소 표시 라이선스 | Apache 2.0 | Apache 2.0 |
| 약한 곳 | 손가락, 읽을 수 있는 글자, 완벽한 실사 (모델 카드) | 480p, 5초까지, 대사 없음 |
| 파일 | 9.74GB | 14.0GB |

- 두 저장소의 글 해석기(Gemma 2, 5.23GB)는 sha256이 같아서 한 벌만 담는다. 합계 **약 18.5GB**.
- Sprint 모델 카드의 "직접 사용" 칸에는 연구용이라고 적혀 있다.
- 글 해석기가 구글 Gemma 2라서 Gemma 이용 약관과 금지 용도 정책도 걸린다고 보는 편이 안전하다. 금지 용도 원문은 여기서 열지 못해 확인하지 못했다. 그래서 앱은 노골 장면을 SANA로 보내지 않는다 (NovelAI나 기존 RunPod로 간다).
- **안 고른 것.** SANA-Video 2.0 5B: 720p지만 체크포인트 17.9GB에 LTX VAE와 약관 동의가 필요한 Gemma가 따로 붙고, diffusers판을 못 찾았다. SANA-Video 2.5: 글만 받고 5초에 약 46GB, 빠른 판은 대한민국을 뺀 MiniMax H3 라이선스가 걸린다고 저장소가 적는다.

## 어디에 둘까

기존 볼륨 `painter-models`는 120GB 중 약 11.5GB가 남았다 (2026-12-17 목록. 지금 값은 RunPod 화면에서 확인).

| 방법 | 볼륨 | 판단 |
| --- | --- | --- |
| **이미지 안에 굽기** | 안 씀 | **추천.** 지울 것도 늘릴 것도 없고 지역에 안 묶인다. RunPod 문서는 이미지 받는 시간에 돈을 안 매긴다고 적는다 |
| 그림만 굽기 (`Dockerfile.image`) | 안 씀 | 9.7GB. **첫 시험은 이것.** 영상은 못 쓴다 |
| 기존 볼륨에 넣기 | 그림만 겨우, 둘 다는 불가 | 약 1.8GB만 남는다. 권하지 않는다 |
| 새 볼륨 25GB | 월 약 $1.75 | 지역에 묶인다. worker 환경변수 `SANA_MODELS=/runpod-volume/sana` |
| RunPod 모델 캐시 | 안 씀 | 엔드포인트마다 모델 하나만 된다. 둘로 쪼개야 하고 지금 worker는 지원하지 않는다 |

## 값과 시간 (전부 어림, 잰 적 없음)

초당 값은 24GB급(L4·A5000·3090) $0.000208, RTX 4090 $0.000372로 본다. 2027-01-01 제3자 집계라서 만들 때 콘솔에 뜨는 값이 우선이다. 아래 표는 RTX 4090 쪽으로 넉넉하게 잡았다.

| | GPU 시간 | 값 |
| --- | --- | --- |
| 그림 한 장 (깨어 있을 때) | 2~5초 | $0.0005~0.002 |
| 5초 영상 한 컷 (깨어 있을 때) | 40~110초 | $0.013~0.038 |
| 잠든 GPU 깨우기 (모델 올리기) | 30~120초 | $0.01~0.045, 깨울 때마다 |
| 아무것도 안 할 때 | 0 | $0 (Active workers 0일 때) |

- 영상 어림의 근거: 공식 720p 5초가 RTX 5090에서 71초. 480p는 화소가 절반이 안 된다.
- GPU 메모리: 파일 크기로 셈하면 그림 약 10GB, 영상 약 10GB에 작업 공간이 더 붙는다. 24GB면 될 것으로 보지만 재지 않았다. worker는 그림과 영상 모델 중 쉬는 쪽을 CPU로 내린다.
- 한 장씩 띄엄띄엄 시키면 깨우는 값이 그림 값보다 크다. 여러 장을 한 번에 시키는 편이 싸다.

## 첫 시험: 그림 한 장 (형이 허락한 뒤에만)

| 항목 | 값 |
| --- | --- |
| 엔드포인트 | 새로 하나, Queue 방식, 이름 `picbook-sana`. 기존 엔드포인트는 안 건드린다 |
| 코드 | picbook 저장소, 브랜치 `claude/project-thread-rqhvcp`, Dockerfile Path `worker/sana/Dockerfile.image` |
| 모델 | SANA-Sprint 1.6B 9.74GB. RunPod의 빌드 서버가 공개 저장소에서 받는다. 토큰 없음 |
| 볼륨 | 없음 |
| GPU | 24GB급(L4·A5000·3090) 먼저, RTX 4090을 예비로. 1개 |
| worker | **Active 0, Max 1**, Idle timeout 5초, FlashBoot 켬 |
| 제한 | Execution timeout 300초, CUDA 12.8 이상만 |
| 환경변수·비밀값 | 없음 |

1. RunPod 콘솔 → Settings → Connections → GitHub가 연결돼 있는지 본다. 안 돼 있으면 picbook 저장소 하나만 고른다. **새 연결 권한이라 형이 직접 한다.**
2. Serverless → New Endpoint → Import Git Repository에서 위 표대로 넣는다. 빌드에 드는 돈은 공식 문서에서 찾지 못했으니 화면에 값이 뜨면 거기서 멈춘다.
3. 빌드가 끝나면 번호로 상태만 본다 (공짜): `python3 worker/sana/try_once.py 번호`
4. 그림 한 장: `python3 worker/sana/try_once.py 번호 --go a.png`. 주문은 한 번만 나가고 15분이 넘으면 취소한다.
5. 앱의 ⚙️ 설정 → 🔑 키 → 🏃 RunPod 연결 → "SANA 그림·영상" 칸에 번호를 넣고 그림책 1장을 그린다. PR을 병합하기 전이면 내 PC에서 이 브랜치를 열어야 한다.

| 그림 한 장의 값 | GPU가 켜진 시간 | 값 |
| --- | --- | --- |
| 예상 | 40~130초 (모델 올리기 30~120초 + 그리기 + 쉬는 5초) | $0.01~0.05 |
| 최악 | 약 12분 (켜지는 데 420초 + 실행 제한 300초 + 쉬는 5초) | 약 $0.27 |

시험이 끝나면 Active 0이라 GPU 값은 안 나간다. RunPod은 7일 동안 주문이 없으면 Max를 2로, 14일이면 0으로 내린다. 그때는 콘솔에서 다시 올려야 한다.

영상까지 쓰려면 Dockerfile Path를 `worker/sana/Dockerfile`로 바꿔 다시 만든다 (18.5GB).

RunPod의 GitHub 빌드는 docker 단계가 30분을 넘으면 실패한다. 그러면 PC에서 `docker build -f worker/sana/Dockerfile .`로 만들어 이미지 저장소에 올려야 한다.

## worker가 받는 것과 주는 것

```json
{"input":{"task":"t2i","prompt":"…","width":832,"height":1216,"steps":2,"guidance":4.5,"seed":7},
 "policy":{"executionTimeout":300000,"ttl":1200000}}
{"input":{"task":"i2v","image":"<PNG base64>","prompt":"…","width":480,"height":832,"num_frames":81,"steps":50,"guidance":6,"motion_score":30,"seed":7},
 "policy":{"executionTimeout":900000,"ttl":1200000}}
```

돌려줄 때는 `{"image":"<PNG base64>"}` 또는 `{"video":"<MP4 base64>"}`.

| 상황 | 앱이 하는 일 |
| --- | --- |
| 줄 서는 중·모델 올리는 중·찍는 중 | 상태와 초, 영상은 %까지 보여 준다 |
| 멈추기 | RunPod 작업도 취소한다 |
| 20분 넘김 | 취소한다. 창을 닫았어도 RunPod이 같은 시간에 작업을 버린다 |
| `BAD_INPUT` · `NO_MODEL` | 이유를 말하고 다시 보내지 않는다 |
| `OOM` | 이유를 말한다. worker는 새로 켜진다 |
| 비디오 모드에서 새로 고침 | 작업 번호로 이어받는다. RunPod은 결과를 30분만 들고 있다 |
| 그림책·만화·잡지에서 새로 고침 | 그리던 장은 이어받지 못한다 (다른 RunPod 화가와 같다) |

지시문은 약 300토큰까지만 읽는다. 결과 그림은 기존 갤러리에, 영상은 브라우저 저장소에 다른 엔진과 똑같이 저장된다.

## 시험

패키지 조합은 Python 3.12(바탕 이미지의 판)로 맞춰 봤다: torch와 accelerate를 뺀 나머지가 서로 안 부딪친다. 설치하지 않고 풀어만 본 것이다.

```
python3 tests/sana_worker_test.py     # worker와 한 장 시험 도구: 가짜 torch·diffusers·RunPod
node --test tests/unit.test.mjs       # 앱 주문서를 진짜 worker 검사기에 넣어 본다
node tests/e2e-sana.mjs               # 화면: 가짜 RunPod
```

## 출처

- https://huggingface.co/Efficient-Large-Model/Sana_Sprint_1.6B_1024px_diffusers
- https://huggingface.co/Efficient-Large-Model/SANA-Video_2B_480p_diffusers · https://github.com/NVlabs/Sana/blob/main/docs/sana_video.md
- 2.0과 2.5: https://huggingface.co/Efficient-Large-Model/SANA-Video_2.0_5B_720p · https://github.com/NVlabs/Sana/blob/main/docs/sana_video25.md
- RunPod 과금·캐시·빌드 한도: https://github.com/runpod/docs (serverless/pricing, endpoints/model-caching, workers/github-integration)
- Gemma 약관: https://ai.google.dev/gemma/terms
