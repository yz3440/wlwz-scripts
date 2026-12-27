"""Fetch the two pinned MLX checkpoints for offline use."""

from pathlib import Path

from huggingface_hub import snapshot_download

MODELS = Path(__file__).resolve().parent / "models"
CHECKPOINTS = {
    "align": (
        "Qwen3-ForcedAligner-0.6B-bf16",
        "53c8c0e46733eec430e4b53dd6471d0e5dee45f8",
    ),
    "qwen": (
        "Qwen3-TTS-12Hz-1.7B-Base-8bit",
        "e7dd0585652209fa0d7783659aad4e8a324de11c",
    ),
}

if __name__ == "__main__":
    for directory, (name, revision) in CHECKPOINTS.items():
        snapshot_download(
            f"mlx-community/{name}",
            revision=revision,
            local_dir=MODELS / directory,
            allow_patterns=["*.txt", "*.json", "*.safetensors"],
        )
