from uuid import UUID
from backend.api import wish_key,WishImport,Text
from pydantic import ValidationError
import pytest

def test_wish_ids_are_stable_and_account_scoped():
    a=UUID("11111111-1111-4111-8111-111111111111")
    b=UUID("22222222-2222-4222-8222-222222222222")
    assert wish_key(a,"legacy","0:test")==wish_key(a,"legacy","0:test")
    assert wish_key(a,"legacy","0:test")!=wish_key(b,"legacy","0:test")
    assert wish_key(a,"legacy","0:test")!=wish_key(a,"legacy","1:test")
    assert wish_key(a,"legacy","0:test")!=wish_key(a,"request","0:test")

def test_import_batch_validation():
    assert len(WishImport(items=[{"body":"a","occurrence":0}]).items)==1
    with pytest.raises(ValidationError):
        WishImport(items=[{"body":"a","occurrence":0}]*21)
    with pytest.raises(ValidationError):
        Text(body="x"*201)
