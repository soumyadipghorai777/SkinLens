"""Queues: Supabase Queues (PGMQ over Postgres) with a local file fallback.

The worker only needs ``send`` / ``read`` / ``delete`` / ``archive``. When
Supabase is configured with a database URL the queue is PGMQ, so inserts into
``public.products`` trigger jobs through the database trigger in
``supabase/image_pipeline.sql``. Without Supabase the same interface is backed
by a JSON file so the worker is fully usable offline.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Protocol

from .config import Settings
from .util import atomic_write_text, ensure_dir, get_logger

QUEUE_NAME_RE = re.compile(r"^[a-z0-9_]+$")


@dataclass
class Message:
    id: int
    payload: dict[str, Any]
    attempts: int = 0
    raw: Any = field(default=None, repr=False)

    @property
    def slug(self) -> str:
        value = self.payload.get("product_slug") or self.payload.get("slug") or ""
        return str(value)


class Queue(Protocol):
    backend: str

    def send(self, payload: dict[str, Any]) -> int: ...
    def read(self, limit: int = 1, visibility_timeout: int = 120) -> list[Message]: ...
    def delete(self, message: Message) -> None: ...
    def archive(self, message: Message) -> None: ...
    def depth(self) -> int: ...


class LocalQueue:
    """Durable single-file queue for local runs and tests."""

    backend = "local"

    def __init__(self, state_dir: Path) -> None:
        self.path = ensure_dir(state_dir) / "queue.json"
        self.log = get_logger()

    def _load(self) -> dict[str, Any]:
        if not self.path.exists():
            return {"next_id": 1, "messages": []}
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            self.log.warning("Queue file at %s is unreadable; starting empty.", self.path)
            return {"next_id": 1, "messages": []}
        if not isinstance(data, dict) or "messages" not in data:
            return {"next_id": 1, "messages": []}
        return data

    def _save(self, data: dict[str, Any]) -> None:
        atomic_write_text(self.path, json.dumps(data, indent=2, ensure_ascii=False) + "\n")

    def send(self, payload: dict[str, Any]) -> int:
        data = self._load()
        message_id = int(data.get("next_id", 1))
        data["next_id"] = message_id + 1
        data["messages"].append(
            {
                "id": message_id,
                "payload": payload,
                "attempts": 0,
                "enqueued_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        self._save(data)
        return message_id

    def read(self, limit: int = 1, visibility_timeout: int = 120) -> list[Message]:
        del visibility_timeout  # single-worker fallback; messages stay until acked
        data = self._load()
        messages = [
            Message(id=int(item["id"]), payload=dict(item.get("payload") or {}), attempts=int(item.get("attempts", 0)))
            for item in data.get("messages", [])[:limit]
        ]
        return messages

    def _drop(self, message_id: int) -> None:
        data = self._load()
        data["messages"] = [item for item in data.get("messages", []) if int(item["id"]) != message_id]
        self._save(data)

    def delete(self, message: Message) -> None:
        self._drop(message.id)

    def archive(self, message: Message) -> None:
        self._drop(message.id)

    def depth(self) -> int:
        return len(self._load().get("messages", []))


class SupabaseQueue:
    """PGMQ queue accessed over the Supabase Postgres connection string."""

    backend = "supabase"

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_db_url:
            raise RuntimeError("SUPABASE_DB_URL is required for the Supabase queue")
        if not QUEUE_NAME_RE.match(settings.queue_name):
            raise ValueError(f"invalid queue name: {settings.queue_name!r}")
        self.settings = settings
        self.queue = settings.queue_name
        self.log = get_logger()

    def _connect(self):
        try:
            import psycopg
        except ImportError as error:  # pragma: no cover
            raise RuntimeError(
                "psycopg is required for Supabase Queues: pip install -r requirements.txt"
            ) from error
        return psycopg.connect(self.settings.supabase_db_url, autocommit=True, connect_timeout=15)

    def send(self, payload: dict[str, Any]) -> int:
        with self._connect() as connection:
            row = connection.execute(
                "select pgmq.send(%s, %s::jsonb)", (self.queue, json.dumps(payload))
            ).fetchone()
            return int(row[0]) if row else 0

    def read(self, limit: int = 1, visibility_timeout: int = 120) -> list[Message]:
        with self._connect() as connection:
            rows = connection.execute(
                "select msg_id, read_ct, message from pgmq.read(%s, %s, %s)",
                (self.queue, visibility_timeout, limit),
            ).fetchall()
        messages: list[Message] = []
        for msg_id, read_ct, message in rows:
            payload = json.loads(message) if isinstance(message, str) else dict(message or {})
            messages.append(Message(id=int(msg_id), payload=payload, attempts=int(read_ct or 0), raw=msg_id))
        return messages

    def delete(self, message: Message) -> None:
        with self._connect() as connection:
            connection.execute("select pgmq.delete(%s, %s)", (self.queue, message.id))

    def archive(self, message: Message) -> None:
        with self._connect() as connection:
            connection.execute("select pgmq.archive(%s, %s)", (self.queue, message.id))

    def depth(self) -> int:
        # Queue name is validated above, so interpolation here is safe.
        with self._connect() as connection:
            row = connection.execute(f"select count(*) from pgmq.q_{self.queue}").fetchone()
        return int(row[0]) if row else 0


def make_queue(settings: Settings) -> Queue:
    if settings.queue_backend == "supabase":
        return SupabaseQueue(settings)
    return LocalQueue(settings.state_dir)
