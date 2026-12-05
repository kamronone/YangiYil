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
