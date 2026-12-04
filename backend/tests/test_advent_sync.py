from datetime import datetime, timezone
import pytest
from backend.api import AdventImport
from backend.domain import advent_can_open
from pydantic import ValidationError

def test_advent_boundary_tashkent():
    assert not advent_can_open(4,datetime(2026,12,3,18,59,59,tzinfo=timezone.utc))
    assert advent_can_open(4,datetime(2026,12,3,19,0,0,tzinfo=timezone.utc))

def test_import_batch_size():
    assert AdventImport(days=[1,2]).days==[1,2]
    with pytest.raises(ValidationError):
        AdventImport(days=[])
    with pytest.raises(ValidationError):
        AdventImport(days=[1]*32)
