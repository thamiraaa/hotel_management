from pathlib import Path

import pytest

from hotelease.database.connection import DatabaseManager
from hotelease.database.seed import seed_database


@pytest.fixture
def db(tmp_path: Path) -> DatabaseManager:
    database = DatabaseManager(tmp_path / "test_hotelease.db")
    seed_database(database)
    return database
