from backend.chat_games import game_payload, callback_edit

def query(kind,lang="uz",n=0,score=0,action="add",sender=12):
    payload=game_payload(kind,lang,n,score)
    return {"id":"cb","from":{"id":sender},"message":{"chat":{"id":12,"type":"private"},"message_id":7,**payload},"data":f"yyg:{kind}:{lang}:{n}:{score}:{action}"}

def test_tree_steps_and_restart():
    for n in range(10):
        p=callback_edit(query("tree",n=n))
        assert p["chat_id"]==12 and p["message_id"]==7
        assert f"{n+1}/10" in p["text"]
    assert callback_edit(query("tree",n=10)) is None
    assert "0/10" in callback_edit(query("tree",n=10,action="reset"))["text"]

def test_quiz_score_and_rejections():
    assert "1/1" in callback_edit(query("quiz",action="0"))["text"]
    assert "0/1" in callback_edit(query("quiz",action="1"))["text"]
    assert "10/10" in callback_edit(query("quiz",n=9,score=9,action="0"))["text"]
    assert callback_edit(query("tree",sender=13)) is None
    q=query("tree")
    q["message"]["chat"]["type"]="group"
    assert callback_edit(q) is None
    q=query("tree")
    q["message"]["reply_markup"]={"inline_keyboard":[]}
    assert callback_edit(q) is None

def test_card_and_timer():
    assert "Yangi yilingiz muborak" in callback_edit(query("card",action="open"))["text"]
    assert "Yangi yilga qoldi" in callback_edit(query("timer",action="refresh"))["text"]
