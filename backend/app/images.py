"""Картинки из кабинета магазина приходят как data URL (браузер уже уменьшил их)."""
import base64
import binascii
import re
import uuid
from pathlib import Path

from fastapi import HTTPException

MAGIC = {"jpg": b"\xff\xd8\xff", "png": b"\x89PNG", "webp": b"RIFF"}
MAX_BYTES = 3 * 1024 * 1024


def decode(data_url: str) -> tuple[str, bytes]:
    m = re.fullmatch(r"data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)", data_url or "")
    if not m:
        raise HTTPException(422, "Нужно фото в формате JPG, PNG или WebP")
    ext = {"jpeg": "jpg"}.get(m[1], m[1])
    try:
        raw = base64.b64decode(m[2], validate=True)
    except binascii.Error:
        raise HTTPException(422, "Файл фото повреждён")
    if len(raw) > MAX_BYTES or not raw.startswith(MAGIC[ext]):
        raise HTTPException(422, "Файл повреждён или больше 3 МБ")
    return ext, raw


def save(data_url: str, folder: Path) -> str:
    ext, raw = decode(data_url)
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.{ext}"
    (folder / name).write_bytes(raw)
    return name
