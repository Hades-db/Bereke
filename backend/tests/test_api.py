import io
import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/t.db"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp()

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app import services


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def register(c, phone):
    digits = "".join(ch for ch in phone if ch.isdigit())
    code = c.post("/api/auth/register/start", json={"phone": phone}).json()["dev_code"]
    r = c.post("/api/auth/register", json=dict(phone=phone, code=code, password="Secret123", name="Тестов Тест Тестович", pin=f"2{int(digits[-7:-5]) % 28 + 1:02d}{int(digits[-9:-7]) % 12 + 1:02d}1990{digits[-5:]}",
               passport="ID" + digits[-7:], city="Бишкек", address="ул. Тестовая 1",
               contacts=[{"relation": "Мама", "name": "Тестова Мама", "phone": "+996 555 999 001"}, {"relation": "Брат", "name": "Тестов Брат", "phone": "+996 555 999 002"}]))
    assert r.status_code == 200, r.text


def login(c, phone):
    code = c.post("/api/auth/request-otp", json={"phone": phone}).json()["dev_code"]
    r = c.post("/api/auth/verify", json={"phone": phone, "code": code})
    if r.status_code == 404:  # вход по SMS — только для зарегистрированных
        register(c, phone)
        code = c.post("/api/auth/request-otp", json={"phone": phone}).json()["dev_code"]
        r = c.post("/api/auth/verify", json={"phone": phone, "code": code})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["token"]}


GOOD_PIN = "22505199500482"  # по Түндүк: доход 93 000, стаж 1+ год, хорошая кредитная история
IMG = lambda: {"file": ("a.jpg", io.BytesIO(b"\xff\xd8\xff" + b"0" * 2000), "image/jpeg")}
CONTACT = {"relation": "Брат", "name": "Бакыт Исаков", "phone": "+996 550 987 654"}


def verified(c, phone, pin=GOOD_PIN, name="Исаков Бекзат Маратович"):
    """Клиент с заполненным профилем и пройденной идентификацией (документы + Түндүк)."""
    h = login(c, phone)
    c.patch("/api/me", json={"name": name, "pin": pin, "passport": "ID1234567", "city": "Бишкек", "address": "ул. Токтогула 10, кв 5"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        c.post(f"/api/kyc/{k}", files=IMG(), headers=h)
    me = c.post("/api/kyc/verify", headers=h).json()
    assert me["kyc_verified"] and me["tunduk"]["income"] > 0
    return h


def apply(c, h, name="iPhone 15", months=12, down=0, choose=True):
    p = next(x for x in c.get("/api/products").json() if x["name"] == name)
    c.post("/api/kyc/selfie_doc", files=IMG(), headers=h)
    a = c.post("/api/applications", headers=h, json=dict(product_id=p["id"], storage=p["storages"][0], months=months, down_pct=down, contact=CONTACT)).json()
    if choose and a["status"] == "offers":
        best = next(o for o in a["offers"] if o.get("best"))
        a = c.post(f"/api/applications/{a['id']}/choose", json={"lender": best["code"]}, headers=h).json()
    return a


IMEI = "490154203237518"  # корректный IMEI (контрольная сумма Луна)


def handover(c, h, a, seller_phone="+996 555 100 101", serial=IMEI):
    """Выдача в магазине: продавец показывает QR, покупатель сканирует и подписывает акт."""
    sh = login(c, seller_phone)
    qr = c.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": serial}, headers=sh).json()
    act = c.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=h).json()
    return c.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True, "geo": {"lat": 42.87, "lng": 74.59, "accuracy": 20}}, headers=h).json()


def sign(c, h, a):
    code = c.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    a = c.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    assert a["status"] == "awaiting"
    return handover(c, h, a)


def test_calc_rules():
    assert services.calc(89900, 12, 0)["overpayment"] == 0
    c = services.calc(100000, 24, 0)
    assert c["overpayment"] == 12000 and c["monthly"] == 4667
    with pytest.raises(ValueError):
        services.calc(1000, 5, 0)


def test_schedule_sums():
    rows = services.build_schedule(__import__("datetime").date(2026, 1, 31), 6, 100000, 10000)
    assert sum(r["amount"] for r in rows) == 90000
    assert rows[0]["due_date"].isoformat() == "2026-02-28"


def test_auth_wrong_code_and_unauth(client):
    client.post("/api/auth/request-otp", json={"phone": "+996700111222"})
    r = client.post("/api/auth/verify", json={"phone": "+996700111222", "code": "abcd"})
    assert r.status_code == 400
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/admin/stats").status_code == 401
    code = client.post("/api/auth/request-otp", json={"phone": "+996700111222"}).json()["dev_code"]
    r = client.post("/api/auth/verify", json={"phone": "+996700111222", "code": code})
    assert r.status_code == 404 and "зарегистрируйтесь" in r.json()["detail"]  # аккаунт создаётся только регистрацией


def test_full_flow(client):
    h = login(client, "+996 700 123 456")
    prods = client.get("/api/products").json()
    p0 = next(p for p in prods if p["name"] == "iPhone 15")
    pid = p0["id"]
    assert len(p0["colors"]) == 3 and p0["seller"]["name"] == "Ай-Стор Бишкек" and p0["seller"]["legal_name"].startswith("ОсОО")
    body = dict(product_id=pid, storage=p0["storages"][0], months=12, color="Blue", down_pct=0, contact=CONTACT)
    # без идентификации заявку не отправить
    assert client.post("/api/applications", json=body, headers=h).status_code == 400
    assert client.post("/api/kyc/verify", headers=h).status_code == 400  # документы не загружены
    client.patch("/api/me", json={"name": "Токтогулов Азамат Маратович", "pin": GOOD_PIN, "city": "Бишкек", "address": "ул. Ленина 1"}, headers=h)
    assert client.patch("/api/me", json={"pin": "12345"}, headers=h).status_code == 422
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files=IMG(), headers=h)
    me = client.post("/api/kyc/verify", headers=h).json()
    assert me["kyc_verified"] and me["tunduk"]["employer"] and me["birth_date"] == "1995-05-25"
    assert client.patch("/api/me", json={"pin": "21509199501234"}, headers=h).status_code == 400  # ПИН подтверждён
    # нужно свежее селфи с документом и корректное контактное лицо
    assert client.post("/api/applications", json=body, headers=h).status_code == 400
    client.post("/api/kyc/selfie_doc", files=IMG(), headers=h)
    assert client.post("/api/applications", json={**body, "contact": {**CONTACT, "relation": "Сосед"}}, headers=h).status_code == 422
    assert client.post("/api/applications", json={**body, "contact": {**CONTACT, "phone": "+996 700 123 456"}}, headers=h).status_code == 422
    a = client.post("/api/applications", json=body, headers=h).json()
    assert a["status"] == "offers" and a["color"] == "Blue" and len(a["offers"]) == 6 and a["contact_info"]["relation"] == "Брат"
    ok = [o for o in a["offers"] if o["status"] == "approved"]
    assert ok and sum(1 for o in ok if o.get("best")) == 1
    declined = [o for o in a["offers"] if o["status"] == "declined"]
    assert all(o["reason"] for o in declined)
    # нельзя выбрать отказавшую организацию и нельзя подписать до выбора
    if declined:
        assert client.post(f"/api/applications/{a['id']}/choose", json={"lender": declined[0]["code"]}, headers=h).status_code == 400
    assert client.post(f"/api/applications/{a['id']}/sign-code", headers=h).status_code == 400
    pick = max(ok, key=lambda o: o["overpayment"])  # клиент может выбрать любое одобрение, не только лучшее
    a = client.post(f"/api/applications/{a['id']}/choose", json={"lender": pick["code"]}, headers=h).json()
    assert a["status"] == "approved" and a["lender"]["code"] == pick["code"] and a["monthly"] == pick["monthly"]

    # sign with wrong then right code
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    wrong = "0000" if code != "0000" else "1111"
    assert client.post(f"/api/applications/{a['id']}/sign", json={"code": wrong}, headers=h).status_code == 400
    a = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    assert a["status"] == "awaiting" and a["handover_deadline"] and client.get("/api/installments", headers=h).json() == []  # до выдачи долга нет
    inst = handover(client, h, a)
    assert inst["months_total"] == 12 and inst["months_paid"] == 0 and inst["product"]["id"] == pid
    assert inst["remaining"] == pick["total"] - a["down_amount"]

    # another user can't touch it
    h2 = login(client, "+996 700 999 888")
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h2).status_code == 404

    r = client.post(f"/api/installments/{inst['id']}/pay", headers=h).json()
    assert r["months_paid"] == 1
    r = client.post(f"/api/installments/{inst['id']}/pay-early", headers=h).json()
    assert r["status"] == "Погашена" and r["remaining"] == 0
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h).status_code == 400


def test_scoring_review_and_admin(client):
    h = verified(client, "+996 555 111 000")
    adm = owner_login(client)
    a = next(x for x in client.get("/api/admin/applications?status=review", headers=adm).json())  # из демо-истории
    assert client.get("/api/admin/stats", headers=h).status_code == 403
    adm = owner_login(client)
    r = client.post(f"/api/admin/applications/{a['id']}/approve", headers=adm).json()
    assert r["status"] == "approved" and r["kyc"] == "Проверен"
    assert client.post(f"/api/admin/applications/{a['id']}/reject", headers=adm).status_code == 400
    stats = client.get("/api/admin/stats", headers=adm).json()
    assert "npl_pct" in stats

    p = client.post("/api/admin/products", headers=adm, json=dict(
        brand="Apple", name="iPhone 16", price=96900, color_name="Ультрамарин", color_hex="#3B82F6",
        storages=["128 ГБ"])).json()
    assert any(x["id"] == p["id"] for x in client.get("/api/products").json())
    cid = client.get("/api/admin/clients", headers=adm).json()[0]["id"]
    assert client.put(f"/api/admin/clients/{cid}/limit", json={"credit_limit": 200000}, headers=adm).status_code == 200


def test_all_lenders_decline(client):
    h = verified(client, "+996 777 000 111", pin="11111199000000")  # плохая или пустая история, небольшой доход
    tk = client.get("/api/me", headers=h).json()["tunduk"]
    a = apply(client, h, name="MacBook Air 13 M3", months=3)
    assert a["status"] == "rejected" and all(o["status"] == "declined" for o in a["offers"]), (tk, a["offers"])


def test_categories(client):
    cats = client.get("/api/categories").json()
    assert len(cats) == 10 and all(c["count"] > 0 for c in cats)
    tvs = client.get("/api/products?category=tv").json()
    assert tvs and all(p["category"] == "tv" and p["option_label"] == "Диагональ" for p in tvs)
    tv = tvs[0]
    big = client.post("/api/calc", json=dict(product_id=tv["id"], storage=tv["storages"][1], months=12)).json()
    assert big["price"] == tv["price"] + tv["option_step"]


def test_gold_and_jewelry(client):
    bar = client.get("/api/products?category=gold").json()[0]
    assert bar["option_label"] == "Вес" and len(bar["option_prices"]) == len(bar["storages"])
    for i, w in enumerate(bar["storages"]):
        c = client.post("/api/calc", json=dict(product_id=bar["id"], storage=w, months=12)).json()
        assert c["price"] == bar["option_prices"][i]
    ring = next(p for p in client.get("/api/products?category=jewelry").json() if "Кольцо" in p["name"])
    prices = {client.post("/api/calc", json=dict(product_id=ring["id"], storage=s, months=6)).json()["price"] for s in ring["storages"]}
    assert prices == {ring["price"]}  # размер кольца не меняет цену


def test_password_auth(client):
    # демо-клиент входит по паролю
    r = client.post("/api/auth/login", json={"phone": "+996 777 123 456", "password": "Bereke2026"})
    assert r.status_code == 200 and r.json()["user"]["has_password"]
    assert client.post("/api/auth/login", json={"phone": "+996 777 123 456", "password": "wrong123"}).status_code == 401
    # регистрация: занятый номер, слабый пароль, неверный и верный код
    assert client.post("/api/auth/register/start", json={"phone": "+996777123456"}).status_code == 409
    ph = "+996 701 222 333"
    code = client.post("/api/auth/register/start", json={"phone": ph}).json()["dev_code"]
    bad = "0000" if code != "0000" else "1111"
    assert client.post("/api/auth/check-code/register", json={"phone": ph, "code": bad}).status_code == 400
    assert client.post("/api/auth/check-code/register", json={"phone": ph, "code": code}).status_code == 200
    reg = dict(phone=ph, code=code, password="Secret123", name="Абдыкадыров Нурлан Бакытович", pin="21003199012345", passport="id 7654321",
               city="Ош", address="ул. Ленина 205, кв 3",
               contacts=[{"relation": "Мама", "name": "Абдыкадырова Жылдыз", "phone": "+996 555 333 222"}, {"relation": "Брат", "name": "Абдыкадыров Улан", "phone": "+996 700 333 222"}])
    assert client.post("/api/auth/register", json={**reg, "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "password": "onlyletters"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "name": "Нурлан"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "pin": "21003201512345"}).json()["detail"] == "Рассрочка доступна с 18 до 75 лет"
    assert client.post("/api/auth/register", json={**reg, "passport": "123"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "contacts": reg["contacts"][:1]}).json()["detail"] == "Укажите минимум 2 контакта членов семьи"
    assert client.post("/api/auth/register", json={**reg, "contacts": [reg["contacts"][0]] * 2}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "contacts": [reg["contacts"][0], {**reg["contacts"][1], "relation": "Сосед"}]}).status_code == 422
    r = client.post("/api/auth/register", json=reg)
    assert r.status_code == 200 and r.json() == {"registered": True, "phone": "+996 701 222 333"}  # токен не выдаётся: дальше вход
    r = client.post("/api/auth/login", json={"phone": ph, "password": "Secret123"})
    me = r.json()["user"]
    assert me["name"] == "Абдыкадыров Нурлан Бакытович" and me["passport"] == "ID7654321" and len(me["contacts"]) == 2 and not me["kyc_verified"]
    old = {"Authorization": "Bearer " + r.json()["token"]}
    # контакты семьи можно изменить в профиле (минимум 2)
    assert client.put("/api/me/contacts", json={"contacts": reg["contacts"][:1]}, headers=old).status_code == 422
    assert len(client.put("/api/me/contacts", json={"contacts": reg["contacts"] + [{"relation": "Супруга", "name": "Айжан", "phone": "+996 777 333 222"}]}, headers=old).json()["contacts"]) == 3
    # блокировка после 5 неверных паролей
    for _ in range(5):
        client.post("/api/auth/login", json={"phone": ph, "password": "Wrong1234"})
    assert client.post("/api/auth/login", json={"phone": ph, "password": "Secret123"}).status_code == 429
    # восстановление пароля снимает блокировку и завершает старые сессии
    assert client.post("/api/auth/reset/start", json={"phone": "+996 709 000 000"}).status_code == 404
    code = client.post("/api/auth/reset/start", json={"phone": ph}).json()["dev_code"]
    r = client.post("/api/auth/reset", json={"phone": ph, "code": code, "password": "NewPass2026"})
    assert r.status_code == 200
    assert client.get("/api/me", headers=old).status_code == 401
    assert client.post("/api/auth/login", json={"phone": ph, "password": "NewPass2026"}).status_code == 200
    # смена пароля из профиля
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert client.post("/api/me/password", json={"old_password": "nope", "new_password": "Another2026"}, headers=h).status_code == 400
    assert client.post("/api/me/password", json={"old_password": "NewPass2026", "new_password": "Another2026"}, headers=h).status_code == 200
    client.post("/api/auth/logout", headers=h)
    assert client.get("/api/me", headers=h).status_code == 401


def test_notifications_and_reminders(client):
    h = verified(client, "+996 700 555 777")
    assert client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).status_code == 400
    inst = sign(client, h, apply(client, h, months=3))
    feed = client.get("/api/notifications", headers=h).json()
    assert feed["unread"] == 3 and feed["items"][0]["title"] == "Товар получен — рассрочка активна" and feed["items"][2]["title"].startswith("Одобрили")
    # напоминание за 3 дня, повтор не дублирует
    r = client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).json()
    assert r["created"]["reminder"] == 1
    assert client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).json()["created"]["reminder"] == 0
    # клиент отключил «за 1 день» — такое напоминание не создаётся
    s = client.put("/api/me/notify", json={"push": True, "sms": False, "days": [3, 0], "time": "09:00"}, headers=h).json()
    assert s["days"] == [3, 0] and s["sms"] is False
    assert client.post("/api/notifications/simulate", json={"scenario": "remind1"}, headers=h).json()["created"]["reminder"] == 0
    # просрочка (без автосписания) и автосписание в день платежа
    r = client.post("/api/notifications/simulate", json={"scenario": "overdue"}, headers=h).json()
    assert r["created"]["overdue"] == 2  # 1 и 3 дня
    r = client.post("/api/notifications/simulate", json={"scenario": "due"}, headers=h).json()
    assert r["created"]["autopay"] == 1
    assert client.get("/api/installments", headers=h).json()[0]["months_paid"] == 1
    kinds = [n["kind"] for n in client.get("/api/notifications", headers=h).json()["items"]]
    assert {"contract", "reminder", "overdue", "autopay"} <= set(kinds)
    client.post(f"/api/installments/{inst['id']}/pay", headers=h)
    assert client.get("/api/notifications", headers=h).json()["items"][0]["kind"] == "paid"
    client.post("/api/notifications/read", json={}, headers=h)
    assert client.get("/api/notifications", headers=h).json()["unread"] == 0
    adm = owner_login(client)
    assert "reminder" in client.post("/api/admin/reminders/run", json={}, headers=adm).json()["created"]
    assert isinstance(client.get("/api/admin/upcoming?days=120", headers=adm).json(), list)
    assert client.get("/api/admin/stats", headers=adm).json()["notifications"] > 0


def test_cards_and_checkout(client):
    h = verified(client, "+996 700 444 333")
    cards = client.get("/api/cards", headers=h).json()
    assert [c["last4"] for c in cards] == ["4821", "9104"] and cards[0]["is_default"]
    bad = lambda **kw: client.post("/api/cards", json={"number": "4111111111111111", "exp": "12/30", "cvv": "123", **kw}, headers=h)
    assert bad(number="4111111111111112").status_code == 422
    assert bad(exp="01/20").json()["detail"] == "Срок действия карты истёк"
    assert bad(cvv="12").status_code == 422
    visa = bad(make_default=True).json()
    assert visa["brand"] == "visa" and visa["is_default"] and "number" not in visa
    assert client.get("/api/me", headers=h).json()["card"] == "Visa •••• 1111"
    inst = sign(client, h, apply(client, h, months=6))
    # оплата 2 платежей сохранённой картой с 3-D Secure
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "count", "count": 2, "card_id": cards[1]["id"]}, headers=h).json()
    assert r["tx"]["status"] == "pending" and r["tx"]["payments"] == [1, 2]
    wrong = "0000" if r["dev_code"] != "0000" else "1111"
    assert client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": wrong}, headers=h).status_code == 400
    ok = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert ok["tx"]["status"] == "success" and ok["installment"]["months_paid"] == 2 and ok["tx"]["card"]["last4"] == "9104"
    assert "Visa •••• 9104" in client.get("/api/notifications", headers=h).json()["items"][0]["body"]
    # отказ банка по новой разовой карте
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "next", "new_card": {"number": "4000 0000 0000 0002", "exp": "12/30", "cvv": "123", "save": False}}, headers=h).json()
    d = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert d["tx"]["status"] == "declined" and d["tx"]["reason"] == "Недостаточно средств на карте" and d["installment"]["months_paid"] == 2
    assert len(client.get("/api/cards", headers=h).json()) == 3  # разовая карта не сохранилась
    hist = client.get("/api/transactions", headers=h).json()
    assert [t["status"] for t in hist] == ["declined", "success"]
    # автосписание с отклоняемой карты не проходит и уведомляет
    bad_card = client.post("/api/cards", json={"number": "4000000000000002", "exp": "12/30", "cvv": "123", "make_default": True}, headers=h).json()
    s = client.post("/api/notifications/simulate", json={"scenario": "due"}, headers=h).json()
    assert s["created"]["autopay_fail"] == 1 and s["created"]["autopay"] == 0
    assert client.get("/api/installments", headers=h).json()[0]["months_paid"] == 2
    # удаление основной карты переназначает основную
    left = client.delete(f"/api/cards/{bad_card['id']}", headers=h).json()
    assert any(c["is_default"] for c in left) and all(c["id"] != bad_card["id"] for c in left)
    # полное погашение
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "full"}, headers=h).json()
    ok = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert ok["installment"]["status"] == "Погашена" and ok["tx"]["kind"] == "early"


def owner_login(c):
    r = c.post("/api/auth/login", json={"phone": "+996 700 000 000", "password": "Owner2026"})
    assert r.status_code == 200 and r.json()["need_2fa"]
    assert c.post("/api/auth/2fa", json={"phone": "+996700000000", "code": "0000" if r.json()["dev_code"] != "0000" else "1111"}).status_code == 400
    r = c.post("/api/auth/login", json={"phone": "+996 700 000 000", "password": "Owner2026"})
    r = c.post("/api/auth/2fa", json={"phone": "+996700000000", "code": r.json()["dev_code"]})
    assert r.status_code == 200 and r.json()["user"]["role"] == "owner"
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_owner_access_and_dataset(client):
    # владелец не входит по одному SMS-коду и не сбрасывает пароль по SMS
    client.post("/api/auth/request-otp", json={"phone": "+996700000000"})
    assert client.post("/api/auth/reset/start", json={"phone": "+996700000000"}).status_code == 403
    seller = login(client, "+996 555 100 101")
    assert client.get("/api/owner/dataset", headers=seller).status_code == 403
    assert client.get("/api/admin/applications", headers=seller).status_code == 403
    h = owner_login(client)
    assert client.get("/api/admin/stats", headers=h).status_code == 200  # владельцу доступна и CRM
    d = client.get("/api/owner/dataset", headers=h).json()
    assert len(d["sellers"]) == 10 and len(d["apps"]) >= 290 and d["payouts"]
    signed = [a for a in d["apps"] if a["status"] == "signed" and a["demo"]]
    assert signed and all(a["inst"] and a["seller_id"] and a["commission_pct"] > 0 for a in signed)
    # история согласована: оплачено всё, что не в просрочке и не в будущем; есть просрочка и досрочные погашения
    today = __import__("datetime").date.today().isoformat()
    overdue = [p for p in d["payments"] if p[4] is None and p[2] < today]
    assert overdue and any(t[4] == "early" for t in d["txs"]) and any(t[5] == "declined" for t in d["txs"])
    # выплаты продавцам не превышают их долю по договорам
    for s in d["sellers"]:
        owed = sum(a["price"] - a["down"] - services.commission(a["price"], a["commission_pct"]) for a in signed if a["seller_id"] == s["id"])
        assert sum(p["amount"] for p in d["payouts"] if p["seller_id"] == s["id"]) <= owed


def test_owner_sellers_and_blocking(client):
    h = owner_login(client)
    d = client.get("/api/owner/dataset", headers=h).json()
    # продавец на проверке: его товары не на витрине
    s = client.post("/api/owner/sellers", json={"name": "Тест Маркет", "inn": "01234567890123", "commission_pct": 4.5}, headers=h).json()
    assert s["status"] == "pending"
    assert client.post("/api/owner/sellers", json={"name": "X", "inn": "123"}, headers=h).status_code == 422
    seller = next(x for x in d["sellers"] if x["name"] == "ГеймХаб")
    n_before = len(client.get("/api/products").json())
    assert client.put(f"/api/owner/sellers/{seller['id']}", json={"status": "blocked"}, headers=h).json()["status"] == "blocked"
    assert len(client.get("/api/products").json()) == n_before - 4
    assert client.post(f"/api/owner/sellers/{seller['id']}/payout", headers=h).status_code == 400
    client.put(f"/api/owner/sellers/{seller['id']}", json={"status": "active", "commission_pct": 6}, headers=h)
    assert len(client.get("/api/products").json()) == n_before
    # выплата: создаётся на остаток, повторная — нечего платить
    r = client.post(f"/api/owner/sellers/{seller['id']}/payout", headers=h)
    if r.status_code == 200:
        assert r.json()["amount"] > 0 and r.json()["reference"].startswith("ПП-")
    assert client.post(f"/api/owner/sellers/{seller['id']}/payout", headers=h).status_code == 400
    # блокировка пользователя завершает сессии и запрещает вход
    uh = login(client, "+996 700 555 444")
    uid = client.get("/api/me", headers=uh).json()["id"]
    assert client.put(f"/api/owner/users/{uid}", json={"blocked": True, "credit_limit": 90000}, headers=h).json() == {"id": uid, "credit_limit": 90000, "blocked": True}
    assert client.get("/api/me", headers=uh).status_code == 401
    client.post("/api/auth/request-otp", json={"phone": "+996700555444"})
    code = client.post("/api/auth/request-otp", json={"phone": "+996700555444"}).json()["dev_code"]
    assert client.post("/api/auth/verify", json={"phone": "+996700555444", "code": code}).status_code == 403
    client.put(f"/api/owner/users/{uid}", json={"blocked": False}, headers=h)
    assert login(client, "+996 700 555 444")


def test_new_application_snapshots_seller(client):
    h = verified(client, "+996 700 777 888")
    p = next(x for x in client.get("/api/products").json() if x["name"] == "iPhone 15")
    a = apply(client, h, months=6, choose=False)
    assert a["number"] not in {x["number"] for x in client.get("/api/owner/dataset", headers=owner_login(client)).json()["apps"] if x["demo"]}
    row = next(x for x in client.get("/api/owner/dataset", headers=owner_login(client)).json()["apps"] if x["id"] == a["id"])
    assert row["seller_id"] == p["seller_id"] and row["commission_pct"] == 5.0 and not row["demo"]


def test_seller_cabinet(client):
    h = login(client, "+996 555 100 101")  # Ай-Стор Бишкек
    me = client.get("/api/seller/me", headers=h).json()
    assert me["name"] == "Ай-Стор Бишкек" and me["status"] == "active"
    prods = client.get("/api/seller/products", headers=h).json()
    assert len(prods) == 6 and all(p["seller_id"] == prods[0]["seller_id"] for p in prods) and sum(p["sold"] for p in prods) > 0
    sales = client.get("/api/seller/sales", headers=h).json()
    assert sales and all("commission" not in x and "phone" not in x for x in sales)
    assert sales[0]["buyer"].endswith(".")
    # чужой товар недоступен; клиент не попадает в кабинет
    other = next(p for p in client.get("/api/products").json() if p["seller_id"] != prods[0]["seller_id"])
    assert client.put(f"/api/seller/products/{other['id']}", json={"active": False}, headers=h).status_code == 404
    assert client.get("/api/seller/products", headers=login(client, "+996 700 999 111")).status_code == 403
    # добавить → скрыть → показать → удалить
    body = dict(category="phones", brand="Apple", name="iPhone 16e", price=69900, color_name="Black", color_hex="#222222",
                storages=["128 ГБ", "256 ГБ"], option_label="Память", option_step=10000, colors=[{"name": "Black", "hex": "#222222"}, {"name": "White", "hex": "#F4F4F2"}])
    p = client.post("/api/seller/products", json=body, headers=h).json()
    catalog = lambda: {x["id"] for x in client.get("/api/products").json()}
    assert p["id"] in catalog()
    client.put(f"/api/seller/products/{p['id']}", json={"active": False}, headers=h)
    assert p["id"] not in catalog()
    client.put(f"/api/seller/products/{p['id']}", json={"active": True, "price": 67900}, headers=h)
    assert next(x for x in client.get("/api/products").json() if x["id"] == p["id"])["price"] == 67900
    assert client.delete(f"/api/seller/products/{p['id']}", headers=h).json() == {"ok": True}
    assert p["id"] not in catalog() and p["id"] not in {x["id"] for x in client.get("/api/seller/products", headers=h).json()}
    assert client.post("/api/calc", json={"product_id": p["id"], "storage": "128 ГБ", "months": 6}).status_code == 404
    # новый продавец от владельца получает вход по SMS; занятый номер — ошибка
    oh = owner_login(client)
    s = client.post("/api/owner/sellers", json={"name": "Смарт Плюс", "phone": "+996 555 200 300", "contact": "Айбек"}, headers=oh).json()
    assert client.get("/api/seller/me", headers=login(client, "+996 555 200 300")).json()["status"] == "pending"
    assert client.post("/api/owner/sellers", json={"name": "Дубль", "phone": "+996 777 123 456"}, headers=oh).status_code == 409


def test_handover_by_seller_qr(client):
    h = verified(client, "+996 700 321 654")
    a = apply(client, h)
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    a = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    sh = login(client, "+996 555 100 101")
    orders = client.get("/api/seller/orders", headers=sh).json()
    assert any(o["id"] == a["id"] and o["buyer"].endswith(".") for o in orders["awaiting"])
    other_seller = login(client, "+996 555 100 103")
    assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=other_seller).status_code == 404
    assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": "490154203237519"}, headers=sh).status_code == 422  # не проходит Луна
    qr = client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": "4901 5420 3237 518"}, headers=sh).json()
    assert qr["payload"].startswith("BRK1:") and len(qr["code"]) == 6 and qr["ttl"] == 180
    assert client.post(f"/api/seller/handovers/{qr['id']}/photo", files=IMG(), headers=sh).json()["photo"]
    # чужой покупатель не может отсканировать, мусорный QR не принимается, подписать без скана нельзя
    stranger = verified(client, "+996 700 321 655")
    assert client.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=stranger).status_code == 403
    assert client.post("/api/handover/scan", json={"code": qr["code"]}, headers=stranger).status_code == 404
    assert client.post("/api/handover/scan", json={"payload": "https://example.com"}, headers=h).status_code == 400
    assert client.post(f"/api/handover/{qr['id']}/confirm", json={"code": "1234", "agree": True}, headers=h).status_code == 400
    # ручной ввод 6 цифр, акт с IMEI и продавцом
    act = client.post("/api/handover/scan", json={"code": qr["code"]}, headers=h).json()
    assert "490154203237518" in act["act_text"] and "ОсОО «Ай Стор Азия»" in act["act_text"] and act["is_imei"]
    assert client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": False}, headers=h).status_code == 422
    inst = client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True, "geo": {"lat": 42.87, "lng": 74.59}}, headers=h).json()
    assert inst["months_paid"] == 0 and client.get(f"/api/seller/handovers/{qr['id']}", headers=sh).json()["status"] == "confirmed"
    assert client.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=h).status_code == 400  # повторно нельзя
    assert any(o["id"] == a["id"] and o["imei"] == IMEI for o in client.get("/api/seller/orders", headers=sh).json()["handed"])
    # пакет доказательств для владельца
    ev = client.get(f"/api/owner/acts/{a['id']}", headers=owner_login(client)).json()
    assert len(ev["act_hash"]) == 64 and ev["evidence"]["geo"]["lat"] == 42.87 and ev["evidence"]["imei"] == IMEI and ev["photo"]
    # отказ от покупки до выдачи и автоотмена через 72 часа
    a2 = apply(client, h, months=6)
    code = client.post(f"/api/applications/{a2['id']}/sign-code", headers=h).json()["dev_code"]
    a2 = client.post(f"/api/applications/{a2['id']}/sign", json={"code": code}, headers=h).json()
    assert client.post(f"/api/applications/{a2['id']}/cancel", headers=h).json()["status"] == "canceled"
    a3 = apply(client, h, months=3)
    code = client.post(f"/api/applications/{a3['id']}/sign-code", headers=h).json()["dev_code"]
    client.post(f"/api/applications/{a3['id']}/sign", json={"code": code}, headers=h)
    from app.db import SessionLocal
    from app.models import Application
    from datetime import datetime, timedelta
    with SessionLocal() as db:
        db.get(Application, a3["id"]).handover_deadline = datetime.utcnow() - timedelta(minutes=1)
        db.commit()
    st = {x["id"]: x["status"] for x in client.get("/api/applications", headers=h).json()}
    assert st[a3["id"]] == "canceled"
    assert client.post(f"/api/seller/orders/{a3['id']}/handover", json={"imei": IMEI}, headers=sh).status_code == 400
