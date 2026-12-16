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


def login(c, phone):
    code = c.post("/api/auth/request-otp", json={"phone": phone}).json()["dev_code"]
    r = c.post("/api/auth/verify", json={"phone": phone, "code": code})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["token"]}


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


def test_full_flow(client):
    h = login(client, "+996 700 123 456")
    client.patch("/api/me", json={"name": "Азамат Токтогулов"}, headers=h)
    prods = client.get("/api/products").json()
    p0 = next(p for p in prods if p["name"] == "iPhone 15")
    pid = p0["id"]
    assert len(p0["colors"]) == 3

    # KYC required
    body = dict(product_id=pid, storage=p0["storages"][0], months=12, color="Blue", down_pct=0,
                employer="Ала-Тоо", income=65000, contact="+996 550 987 654")
    assert client.post("/api/applications", json=body, headers=h).status_code == 400
    for k in ("id", "id_back"):
        client.post(f"/api/kyc/{k}", files={"file": ("a.jpg", io.BytesIO(b"\xff\xd8fake"), "image/jpeg")}, headers=h)
    img = {"file": ("b.jpg", io.BytesIO(b"\xff\xd8fake"), "image/jpeg")}
    assert client.post("/api/kyc/selfie", files=img, headers=h).json()["kyc_selfie"]
    assert client.post("/api/applications", json=body, headers=h).status_code == 400  # PIN missing
    assert client.patch("/api/me", json={"pin": "12345"}, headers=h).status_code == 422
    assert client.patch("/api/me", json={"pin": "21509199501234"}, headers=h).json()["pin"] == "21509199501234"

    a = client.post("/api/applications", json=body, headers=h).json()
    assert a["status"] == "approved" and a["monthly"] == 6658 and a["color"] == "Blue"
    assert a["number"].startswith("BR-")

    # sign with wrong then right code
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    wrong = "0000" if code != "0000" else "1111"
    assert client.post(f"/api/applications/{a['id']}/sign", json={"code": wrong}, headers=h).status_code == 400
    inst = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    assert inst["months_total"] == 12 and inst["months_paid"] == 0 and inst["product"]["id"] == pid

    # another user can't touch it
    h2 = login(client, "+996 700 999 888")
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h2).status_code == 404

    r = client.post(f"/api/installments/{inst['id']}/pay", headers=h).json()
    assert r["months_paid"] == 1
    r = client.post(f"/api/installments/{inst['id']}/pay-early", headers=h).json()
    assert r["status"] == "Погашена" and r["remaining"] == 0
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h).status_code == 400


def test_scoring_review_and_admin(client):
    h = login(client, "+996 555 111 000")
    client.patch("/api/me", json={"name": "Бекзат Исаков"}, headers=h)
    client.patch("/api/me", json={"pin": "11111199000000"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files={"file": ("x.png", io.BytesIO(b"x"), "image/png")}, headers=h)
    pid = next(p for p in client.get("/api/products").json() if p["name"] == "iPhone 15")["id"]
    # income 16000 -> monthly 6658 = 42% -> manual review
    a = client.post("/api/applications", headers=h, json=dict(
        product_id=pid, storage="128 ГБ", months=12, down_pct=0, employer="X Co", income=16000, contact="123")).json()
    assert a["status"] == "review"

    assert client.get("/api/admin/stats", headers=h).status_code == 403
    adm = login(client, "+996555000000")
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


def test_over_limit_rejected(client):
    h = login(client, "+996 777 000 111")
    client.patch("/api/me", json={"name": "Тест Клиент"}, headers=h)
    client.patch("/api/me", json={"pin": "11111199000000"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files={"file": ("x.png", io.BytesIO(b"x"), "image/png")}, headers=h)
    prods = client.get("/api/products").json()
    top = max(prods, key=lambda p: p["price"])
    a = client.post("/api/applications", headers=h, json=dict(
        product_id=top["id"], storage=top["storages"][-1], months=24, down_pct=0,
        employer="Yy Co", income=500000, contact="123")).json()
    assert a.get("status") == "rejected", a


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
    assert client.post("/api/auth/register", json={"phone": ph, "code": code, "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={"phone": ph, "code": code, "password": "onlyletters"}).status_code == 422
    r = client.post("/api/auth/register", json={"phone": ph, "code": code, "password": "Secret123", "name": "Нурлан Абдыкадыров"})
    assert r.status_code == 200 and r.json()["user"]["name"] == "Нурлан Абдыкадыров"
    old = {"Authorization": "Bearer " + r.json()["token"]}
    assert client.post("/api/auth/login", json={"phone": ph, "password": "Secret123"}).status_code == 200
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
    h = login(client, "+996 700 555 777")
    client.patch("/api/me", json={"name": "Уведомлений Тест", "pin": "21509199501234"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files={"file": ("x.png", io.BytesIO(b"x"), "image/png")}, headers=h)
    pid = next(p for p in client.get("/api/products").json() if p["name"] == "iPhone 15")["id"]
    assert client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).status_code == 400
    a = client.post("/api/applications", headers=h, json=dict(product_id=pid, storage="128 ГБ", months=3, down_pct=0,
                    employer="Ала-Тоо", income=200000, contact="+996 555 000")).json()
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    inst = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    feed = client.get("/api/notifications", headers=h).json()
    assert feed["unread"] == 1 and feed["items"][0]["kind"] == "contract"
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
    adm = login(client, "+996555000000")
    assert "reminder" in client.post("/api/admin/reminders/run", json={}, headers=adm).json()["created"]
    assert isinstance(client.get("/api/admin/upcoming?days=120", headers=adm).json(), list)
    assert client.get("/api/admin/stats", headers=adm).json()["notifications"] > 0


def test_cards_and_checkout(client):
    h = login(client, "+996 700 444 333")
    client.patch("/api/me", json={"name": "Картов Тест", "pin": "21509199501234"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files={"file": ("x.png", io.BytesIO(b"x"), "image/png")}, headers=h)
    cards = client.get("/api/cards", headers=h).json()
    assert [c["last4"] for c in cards] == ["4821", "9104"] and cards[0]["is_default"]
    bad = lambda **kw: client.post("/api/cards", json={"number": "4111111111111111", "exp": "12/30", "cvv": "123", **kw}, headers=h)
    assert bad(number="4111111111111112").status_code == 422
    assert bad(exp="01/20").json()["detail"] == "Срок действия карты истёк"
    assert bad(cvv="12").status_code == 422
    visa = bad(make_default=True).json()
    assert visa["brand"] == "visa" and visa["is_default"] and "number" not in visa
    assert client.get("/api/me", headers=h).json()["card"] == "Visa •••• 1111"
    pid = next(p for p in client.get("/api/products").json() if p["name"] == "iPhone 15")["id"]
    a = client.post("/api/applications", headers=h, json=dict(product_id=pid, storage="128 ГБ", months=6, down_pct=0,
                    employer="Ала-Тоо", income=200000, contact="+996 555 000")).json()
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    inst = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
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
