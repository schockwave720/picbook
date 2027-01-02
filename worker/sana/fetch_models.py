"""이미지를 만들 때 한 번만 도는 내려받기. 작업 중에는 절대 안 받는다(HF_HUB_OFFLINE=1).

두 저장소 모두 공개라 Hugging Face 토큰이 필요 없다. 합계 약 18.5GB, 그림만이면 약 9.7GB.
"""
import models


def main(download=None):
    if download is None:
        from huggingface_hub import snapshot_download as download
    for repo, revision, files, folder in models.plan():
        print(f"{repo}@{revision[:8]} {files} -> {folder}", flush=True)
        download(repo_id=repo, revision=revision, allow_patterns=files, local_dir=folder)


if __name__ == "__main__":
    main()
