"""Application file logger and database activity log helper."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Optional

from hotelease.config import DATA_DIR
from hotelease.database.connection import DatabaseManager


def get_app_logger(log_dir: Optional[Path] = None) -> logging.Logger:
    logger = logging.getLogger("hotelease")
    if logger.handlers:
        return logger
    logger.setLevel(logging.INFO)
    target_dir = log_dir or DATA_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    handler = logging.FileHandler(target_dir / "hotelease.log", encoding="utf-8")
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    return logger


def record_activity(
    db: DatabaseManager,
    action: str,
    module: str,
    details: str = "",
    user_id: Optional[int] = None,
    username: str = "system",
    role: str = "System",
) -> None:
    """Persist an audit entry in activity_logs without interrupting primary workflow."""
    try:
        db.execute_write(
            """
            INSERT INTO activity_logs (user_id, username, role, action, module, details)
            VALUES (?, ?, ?, ?, ?, ?);
            """,
            (user_id, username, role, action, module, details),
        )
    except Exception as exc:
        get_app_logger().warning("Failed to write activity log: %s", exc)
