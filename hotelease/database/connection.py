"""Thread-safe SQLite connection and transaction management."""

from __future__ import annotations

import shutil
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Iterator, Optional

from hotelease.config import BACKUPS_DIR, DB_PATH


class DatabaseManager:
    """Manages SQLite connections, PRAGMA settings, transactions, and backups."""

    def __init__(self, db_path: Optional[Path | str] = None) -> None:
        self.db_path = Path(db_path) if db_path else DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()

    def connect(self) -> sqlite3.Connection:
        """Create a configured SQLite connection with foreign keys and Row factory."""
        conn = sqlite3.connect(
            str(self.db_path),
            timeout=30.0,
            isolation_level=None,  # Explicit transaction control
            check_same_thread=False,
        )
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        return conn

    @contextmanager
    def transaction(self, immediate: bool = False) -> Iterator[sqlite3.Connection]:
        """Provide an atomic database transaction with automatic commit/rollback."""
        with self._lock:
            conn = self.connect()
            try:
                conn.execute("BEGIN IMMEDIATE;" if immediate else "BEGIN;")
                yield conn
                conn.execute("COMMIT;")
            except Exception:
                try:
                    conn.execute("ROLLBACK;")
                except sqlite3.Error:
                    pass
                raise
            finally:
                conn.close()

    @contextmanager
    def read_connection(self) -> Iterator[sqlite3.Connection]:
        """Provide a read-only style connection closed cleanly on exit."""
        with self._lock:
            conn = self.connect()
            try:
                yield conn
            finally:
                conn.close()

    def execute_query(self, sql: str, params: tuple = ()) -> list[dict]:
        """Run a parameterized SELECT query and return list of dicts."""
        with self.read_connection() as conn:
            cursor = conn.execute(sql, params)
            return [dict(row) for row in cursor.fetchall()]

    def execute_one(self, sql: str, params: tuple = ()) -> Optional[dict]:
        """Run a parameterized SELECT query and return a single dict or None."""
        with self.read_connection() as conn:
            cursor = conn.execute(sql, params)
            row = cursor.fetchone()
            return dict(row) if row else None

    def execute_write(self, sql: str, params: tuple = ()) -> int:
        """Run a parameterized INSERT/UPDATE/DELETE inside a transaction and return lastrowid."""
        with self.transaction() as conn:
            cursor = conn.execute(sql, params)
            return cursor.lastrowid

    def check_integrity(self) -> tuple[bool, str]:
        """Run SQLite PRAGMA integrity_check."""
        row = self.execute_one("PRAGMA integrity_check;")
        result = row.get("integrity_check", "unknown") if row else "unknown"
        return result == "ok", str(result)

    def create_backup(self, target_dir: Optional[Path] = None) -> Path:
        """Create a consistent SQLite online backup file."""
        dest_dir = target_dir or BACKUPS_DIR
        dest_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_path = dest_dir / f"hotelease_backup_{stamp}.db"
        with self._lock:
            src = self.connect()
            dst = sqlite3.connect(str(backup_path))
            try:
                src.backup(dst)
            finally:
                dst.close()
                src.close()
        return backup_path


_default_db: Optional[DatabaseManager] = None


def get_db(db_path: Optional[Path | str] = None) -> DatabaseManager:
    """Return the singleton DatabaseManager (or a new one when db_path is specified)."""
    global _default_db
    if db_path is not None:
        return DatabaseManager(db_path)
    if _default_db is None:
        _default_db = DatabaseManager(DB_PATH)
    return _default_db


def reset_default_db(db_path: Optional[Path | str] = None) -> DatabaseManager:
    """Reset the singleton DatabaseManager (useful for testing)."""
    global _default_db
    _default_db = DatabaseManager(db_path or DB_PATH)
    return _default_db
