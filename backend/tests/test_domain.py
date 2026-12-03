from datetime import date, datetime, timezone
import pytest
from fastapi.testclient import TestClient
from backend.domain import draw_santa, capsule_can_open, advent_can_open, new_year_seconds
from backend.main import app

@pytest.mark.parametrize("size", [2, 3, 10, 50])
def test_draw(size):
    ids = [str(i) for i in range(size)]
    for _ in range(20):
        result = draw_santa(ids)
        assert set(result) == set(ids)
        assert set(result.values()) == set(ids)
        assert all(a != b for a, b in result.items())

@pytest.mark.parametrize("ids", [[], ["a"], ["a", "a"], ["a", " "], ["a"] * 51])
def test_invalid_draw(ids):
    with pytest.raises(ValueError):
        draw_santa(ids)

def test_tashkent_midnight():
    before = datetime(2026, 12, 31, 18, 59, 59, tzinfo=timezone.utc)
    after = datetime(2026, 12, 31, 19, 0, tzinfo=timezone.utc)
    assert not capsule_can_open(date(2027, 1, 1), before)
    assert capsule_can_open(date(2027, 1, 1), after)
    assert new_year_seconds(before) == 1
    assert new_year_seconds(after) == 0

def test_advent():
    now = datetime(2026, 12, 2, 19, tzinfo=timezone.utc)
    assert advent_can_open(3, now)
    assert not advent_can_open(4, now)
    with pytest.raises(ValueError):
        advent_can_open(32, now)

def test_naive_datetime_rejected():
    with pytest.raises(ValueError):
        capsule_can_open(date(2027, 1, 1), datetime(2026, 12, 31))

def test_health():
    response = TestClient(app).get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
