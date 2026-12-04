"""Foundation tests for M1: app factory, routes, health, config."""
from __future__ import annotations

from config import get_config, DevelopmentConfig, TestingConfig


def test_dev_config_defaults():
    cfg = DevelopmentConfig()
    assert cfg.DEBUG is True
    assert cfg.SQLALCHEMY_TRACK_MODIFICATIONS is False
    assert cfg.SUPABASE_ENABLED is False


def test_testing_config_uses_memory_db():
    cfg = TestingConfig()
    assert cfg.TESTING is True
    assert "sqlite:///:memory:" in cfg.SQLALCHEMY_DATABASE_URI
    assert cfg.SUPABASE_ENABLED is False


def test_get_config_unknown_falls_back_to_dev():
    assert get_config("nope") is DevelopmentConfig


def test_title_page(client):
    resp = client.get("/")
    assert resp.status_code == 200
    assert b"PONGUE" in resp.data


def test_health_endpoint(client):
    resp = client.get("/healthz")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] in ("ok", "degraded")
    assert data["supabase"] == "disabled"


def test_new_run_page(client):
    resp = client.get("/new-run")
    assert resp.status_code == 200


def test_help_page(client):
    resp = client.get("/help")
    assert resp.status_code == 200
