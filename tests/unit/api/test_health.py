from fastapi.testclient import TestClient

from research_quest_api.main import app, create_app
from research_quest_api.settings import Settings


def test_health_returns_ok() -> None:
    response = TestClient(app).get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_allows_only_configured_web_origin() -> None:
    test_app = create_app(
        Settings(
            _env_file=None,
            cors_origins=("http://web.test",),
        )
    )
    client = TestClient(test_app)
    headers = {
        "Origin": "http://web.test",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    }

    allowed = client.options("/api/tasks", headers=headers)
    denied = client.options(
        "/api/tasks",
        headers={**headers, "Origin": "https://untrusted.example"},
    )

    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "http://web.test"
    assert "access-control-allow-origin" not in denied.headers
