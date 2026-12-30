from fastapi.testclient import TestClient

from main import app


VALID_APPLICATION = {
    "person_age": 29,
    "person_income": 68000,
    "person_home_ownership": "RENT",
    "person_emp_length": 4.5,
    "loan_intent": "MEDICAL",
    "loan_grade": "B",
    "loan_amnt": 12000,
    "loan_int_rate": 11.5,
    "loan_percent_income": 0.18,
    "cb_person_default_on_file": "N",
    "cb_person_cred_hist_length": 6,
}


def test_home_page() -> None:
    with TestClient(app) as client:
        response = client.get("/")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "model": "loaded"}


def test_predict() -> None:
    with TestClient(app) as client:
        response = client.post("/predict", json=VALID_APPLICATION)

    assert response.status_code == 200
    body = response.json()
    assert 0 <= body["default_probability"] <= 1
    assert body["default_prediction"] in (0, 1)
    assert body["threshold"] == 0.5
    assert body["result"] in ("high risk", "low risk")


def test_predict_rejects_invalid_application() -> None:
    payload = {**VALID_APPLICATION, "person_age": 17}
    with TestClient(app) as client:
        response = client.post("/predict", json=payload)

    assert response.status_code == 422
