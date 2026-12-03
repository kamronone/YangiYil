import pytest
from pydantic import ValidationError
from backend.friends import Quiz,score_answers
def test_scores():
    assert score_answers([0]*10,[0]*10)==10
    assert score_answers([0]*10,[1]*10)==0
    assert score_answers([0]*10,[0]*7+[1]*3)==7
@pytest.mark.parametrize("answers",[[0]*9,[4]*10,[True]*10,["0"]*10])
def test_invalid_answers(answers):
    with pytest.raises(ValidationError): Quiz(nickname="Friend",answers=answers)
def test_empty_name():
    with pytest.raises(ValidationError): Quiz(nickname="  ",answers=[0]*10)
