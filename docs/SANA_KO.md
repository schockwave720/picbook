# 🟢 SANA 엔진 안내 (2027-01-02 조사)

## 지금 되는 것과 안 되는 것

| 자리 | 모델 | 어디서 도나 | 상태 |
| --- | --- | --- | --- |
| 그림책·만화·잡지 그림, 비디오 스틸 | SANA Sprint 1.6B | fal 유료 API `fal-ai/sana/sprint` | 코드와 모의 시험은 끝. **진짜 키로는 아직 안 돌려 봤다** |
| 비디오 | SANA-Video 2.0 5B (첫 그림 → 영상) | 공용 API 없음. 내 RunPod에 따로 올려야 한다 | **백엔드 없음.** 누르면 돈 쓰기 전에 막는다 |

NovelAI가 기본인 것은 그대로다. SANA는 ⚙️ 설정 → 🤖 AI에서 직접 골라야 쓴다 (키가 fal 하나뿐이고 연결된 구독도 없을 때만 저절로 고른다).

## 그림: SANA Sprint 1.6B

- 값: fal 표시가 $0.0025/백만 화소. 832×1216 한 장이 약 $0.0025, 올림해서 받으면 $0.005.
- 필요한 것: fal 키와 잔액. 앱은 키를 `Authorization` 머리말로 `queue.fal.run`에만 보낸다.
- 화면의 "이 창에서 약 $…"는 보낸 장수로 셈한 어림이다. 실제 청구는 fal 화면에서 본다.
- fal은 키를 브라우저에 두지 말라고 적는다. 이 앱은 형 혼자 쓰는 정적 페이지라 다른 키처럼 이 브라우저 금고에 두고 바로 부른다. 공용 PC에서는 쓰지 말고, 남에게 열어 줄 거면 중계 서버로 옮겨야 한다.
- 가중치와 코드는 Apache 2.0. 다만 모델 카드의 "직접 사용" 칸에는 연구용이라고 적혀 있다.
- 모델 카드가 스스로 적은 약점: 손가락, 읽을 수 있는 글자, 완벽한 실사.
- 지시문은 약 300토큰까지만 읽는다(diffusers 기본값). 길면 뒤가 잘린다. 네거티브와 참조 그림은 안 보낸다.
- fal 안전검사는 기본값(켜짐) 그대로다. 걸리면 검은 그림이 오고 앱이 그렇게 말한다.
- NovelAI와 품질이 같은지는 **비교하지 않았다.**

## 비디오: 왜 2.0이고 왜 아직 안 되나

- 공용 API를 못 찾았다. fal에 있던 `fal-ai/sana-video`는 2027-01-02에 404다.
- **2.5 (16B)** 는 글만 받는다. 첫 그림을 못 받으니 스틸을 먼저 뽑는 이 앱의 흐름과 안 맞는다. 5초에 GPU 메모리 약 46GB. 저장소 문서는 빠른 체크포인트와 오디오 VAE에 MiniMax H3 커뮤니티 라이선스가 걸린다고 적고, 그 라이선스는 대한민국을 허용 지역에서 뺀다. 모델 카드는 Apache 2.0이라고만 적어 서로 어긋난다.
- **2.0 5B** 는 첫 그림을 받고 Apache 2.0이다. 소리는 없다. 50단계라 빠르지 않다. 4단계 미리보기 판은 글만 받는다.

### 올리려면 필요한 것

1. RunPod 서버리스 엔드포인트 하나와 전용 worker. ComfyUI 작업표가 아니라 아래 주문서를 받아야 한다.
2. 받을 파일: 체크포인트 17.9GB, 글 해석기 `google/gemma-2-2b-it`(사용 약관 동의 필요), LTX 2.3 VAE. 지금 쓰는 볼륨은 남은 자리가 약 11GB라 안 들어간다 (2026-12-17 목록 기준).
3. 엔드포인트 번호를 ⚙️ 설정 → 🔑 키 → 🏃 RunPod 연결 → "SANA-Video 2.0" 칸에 넣는다.

worker가 받는 `input`:

```json
{"task":"ti2v","model":"SANA-Video_2.0_5B_720p","image":"<PNG base64>","prompt":"…",
 "width":736,"height":1280,"num_frames":121,"fps":24,"steps":50,"cfg_scale":8,"flow_shift":12,"motion_score":20,"seed":7}
```

돌려줄 `output`: `{"video":"<mp4 base64 또는 https 주소>"}`. 주소로 줄 때는 브라우저가 받을 수 있게 CORS를 열어야 한다.

공식으로 확인된 크기는 가로 1280×736, 193프레임이다. 세로와 더 짧은 길이는 시험이 필요하다. 앱이 보여 주는 5초 한 컷 $0.06~0.31은 GPU 2~10분으로 잡은 **어림**이고 잰 적이 없다.

## 무료 공개 데모를 안 붙인 이유

- 공식 SanaSprint Space는 로그인한 PRO 계정으로 그림이 나온다 (2027-01-02 사용자 확인). 공식 안내에는 본인 HF 토큰으로 부르는 길도 있다. 브라우저에서 바로 부르는 것도 막혀 있지 않다 (CORS 사전 확인만 했고 생성은 안 해 봤다). 부르는 곳은 `/infer`.
- 한도는 하루 GPU 시간이다: 비로그인 2분, 무료 5분, PRO 40분. PRO가 한도를 넘으면 **충전해 둔 크레딧에서 10분당 $1이 저절로 빠진다.**
- 남의 데모라 예고 없이 바뀌거나 멈출 수 있다. 그래서 기본 백엔드로 삼지 않았다.
- SANA-Video 2.5 Space는 첫 시도에서 60초 안에 GPU를 못 잡았고, 재시도에서는 한도 안내가 떴다 (같은 날 사용자 확인).

## 출처

- 그림 모델 카드: https://huggingface.co/Efficient-Large-Model/Sana_Sprint_1.6B_1024px
- fal 값: https://fal.ai/models/fal-ai/sana/sprint · 형식: npm `@fal-ai/client` 1.11.0
- 비디오 2.0: https://huggingface.co/Efficient-Large-Model/SANA-Video_2.0_5B_720p
- 비디오 2.5: https://github.com/NVlabs/Sana/blob/main/docs/sana_video25.md · https://huggingface.co/MiniMaxAI/MiniMax-H3/blob/main/LICENSE
- ZeroGPU 한도: https://huggingface.co/docs/hub/spaces-zerogpu
