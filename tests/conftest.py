"""PONGUE test configuration and fixtures."""
from __future__ import annotations

import os

import pytest

from pongue import create_app


@pytest.fixture
def app():
    # File-based SQLite DB shared across all connections within one app
    # instance (SQLite `:memory:` gives a fresh empty DB per connection, so
    # tables created by create_all() would be invisible to the test client).
    db_path = os.path.join(os.getcwd(), "instance", "test_pongue.db")
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    if os.path.exists(db_path):
        os.remove(db_path)
    os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
    app = create_app("testing")
    with app.app_context():
        yield app
    if os.path.exists(db_path):
        os.remove(db_path)
    os.environ.pop("DATABASE_URL", None)


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def socket_client(app):
    return app.test_client()


def test_app_creates(app):
    assert app is not None
