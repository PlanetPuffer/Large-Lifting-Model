import importlib
import os

import pytest

from config import settings as project_settings


def test_health(client):
    response = client.get("/api/health/")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_config_reflects_settings(client, settings):
    settings.DEMO_MODE = True
    settings.GOOGLE_CLIENT_ID = "abc.apps.googleusercontent.com"

    assert client.get("/api/config/").json() == {
        "demo_mode": True,
        "google_client_id": "abc.apps.googleusercontent.com",
    }


def test_config_without_google(client, settings):
    settings.DEMO_MODE = False
    settings.GOOGLE_CLIENT_ID = ""

    assert client.get("/api/config/").json() == {"demo_mode": False, "google_client_id": None}


def reload_settings(monkeypatch, **env):
    for name in ("DJANGO_SECRET_KEY", "DEMO_MODE", "GOOGLE_CLIENT_ID", "CORS_ALLOWED_ORIGINS"):
        monkeypatch.delenv(name, raising=False)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    return importlib.reload(project_settings)


@pytest.fixture(autouse=True)
def restore_settings():
    saved = dict(os.environ)
    yield
    os.environ.clear()
    os.environ.update(saved)
    importlib.reload(project_settings)


def test_secret_key_required_outside_demo_mode(monkeypatch):
    with pytest.raises(RuntimeError, match="DJANGO_SECRET_KEY"):
        reload_settings(monkeypatch)


def test_demo_mode_uses_fixed_key_and_warns(monkeypatch, caplog):
    loaded = reload_settings(monkeypatch, DEMO_MODE="true")

    assert loaded.SECRET_KEY
    assert loaded.DEMO_MODE is True
    assert "DEMO_MODE" in caplog.text


def test_env_values_are_parsed(monkeypatch):
    loaded = reload_settings(
        monkeypatch,
        DJANGO_SECRET_KEY="real",
        CORS_ALLOWED_ORIGINS="http://a.test, http://b.test",
    )

    assert loaded.SECRET_KEY == "real"
    assert loaded.CORS_ALLOWED_ORIGINS == ["http://a.test", "http://b.test"]
