# SANA worker: 그림(Sprint 1.6B) + 영상(SANA-Video 2B 480p). 모델을 이미지 안에 굽는다.
# 저장소 맨 위에서 만든다:  docker build -f worker/sana/Dockerfile .
# 그림만:                  --build-arg SANA_TASKS=image
FROM pytorch/pytorch:2.11.0-cuda12.8-cudnn9-runtime

WORKDIR /app
COPY worker/sana/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

ARG SANA_TASKS=image,video
ENV SANA_TASKS=${SANA_TASKS} SANA_MODELS=/models PYTHONUNBUFFERED=1 PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True

COPY worker/sana/models.py worker/sana/fetch_models.py ./
RUN python fetch_models.py && rm -rf /root/.cache/huggingface

# 여기부터는 인터넷에서 모델을 받지 않는다. 파일이 없으면 받으러 가지 않고 실패한다
ENV HF_HUB_OFFLINE=1
COPY worker/sana/handler.py .
CMD ["python", "-u", "handler.py"]
