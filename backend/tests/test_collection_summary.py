from backend.api import collection_summary
def test_collection_uses_only_current_account():
    class Row:
        def fetchone(self):return {"wishes":1,"days":2,"quizzes":1,"best":10,"santa":0,"capsules":0}
    class Conn:
        def execute(self,sql,params):
            assert params==("user",)*6
            assert "r.participant_user_id=%s" in sql and "t.theme<>'gifts'" in sql
            assert "GREATEST(r.score,COALESCE(q.score,r.score))" in sql
            assert "nickname" not in sql and "body" not in sql
            return Row()
    assert collection_summary("user",Conn())["best"]==10
