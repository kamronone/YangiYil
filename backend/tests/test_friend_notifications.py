from backend.friend_notifications import format_result, QUESTIONS

def test_quiz_notification_includes_all_answers(monkeypatch):
    monkeypatch.setattr("backend.friend_notifications.configured_bot_username", lambda: "YangiYil202Bot")
    msg = format_result("Friend", "friend", [0]*10, [0]*8+[1]*2, 1, "tree")
    assert "8/10 (80%)" in msg
    assert "@friend" in msg
    assert "Uriniş: 1" in msg
    assert msg.count("Toʻğri javob:") == 2
    assert all(q[0] in msg for q in QUESTIONS)
    assert "startapp=friends_tree" in msg

def test_perfect_retry(monkeypatch):
    monkeypatch.setattr("backend.friend_notifications.configured_bot_username", lambda: "")
    msg = format_result("Friend", None, [3]*10, [3]*10, 2, "tree")
    assert "⭐" in msg and "10/10 (100%)" in msg
    assert "Uriniş: 2" in msg
    assert "Toʻğri javob:" not in msg

def test_delivery_only_to_owner(monkeypatch):
    from backend import friend_notifications as n
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "synthetic")
    monkeypatch.setattr(n, "configured_bot_username", lambda: "")
    calls = []
    class Conn:
        def execute(self, sql, params):
            assert params == ("owner", "guest")
            return self
        def fetchone(self):
            return {"telegram_id":123,"display_name":"Friend","telegram_username":"friend"}
    monkeypatch.setattr(n,"deliver",lambda client,token,chat_id,text: calls.append((chat_id,text)) or "sent")
    n.notify_completed(Conn(),"owner","guest","tree",[0]*10,[0]*10,1)
    assert len(calls)==1 and calls[0][0]==123 and "10/10" in calls[0][1]
    monkeypatch.setenv("VERCEL_ENV","preview")
    n.notify_completed(None,"owner","guest","tree",[0]*10,[0]*10,1)
    assert len(calls)==1

def test_legacy_worker_only_notifies_gift_votes():
    from backend.notification_worker import ENQUEUE
    sql=next(s for s in ENQUEUE if "'friends'" in s)
    assert "t.theme='gifts'" in sql
