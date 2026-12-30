# Credit Risk Assessment

A FastAPI application that estimates the probability of loan default from an applicant's and loan's characteristics. The project includes a responsive web interface and a JSON API.

## Features

- Responsive browser interface
- Pydantic request validation
- Pre-trained scikit-learn pipeline
- Configurable classification threshold
- Health and OpenAPI endpoints
- Automated API tests

> **Responsible use:** model predictions are estimates, not lending decisions. This project is for educational and demonstration purposes.

## Requirements

- Python 3.13+

## Setup

```powershell
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## Run locally

```powershell
uvicorn main:app --reload
```

Open `http://127.0.0.1:8000`. API documentation is available at `http://127.0.0.1:8000/docs`.

To change the default classification threshold:

```powershell
$env:RISK_THRESHOLD="0.4"
uvicorn main:app
```

## Test

```powershell
python -m pip install -r requirements-dev.txt
pytest
```

## API

### `GET /health`

Returns service and model status.

### `POST /predict`

Example request:

```json
{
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
  "cb_person_cred_hist_length": 6
}
```

## Docker

```powershell
docker build -t credit-risk-assessment .
docker run --rm -p 8000:8000 credit-risk-assessment
```

## Model artifact

`credit_risk_model.pkl` is a serialized scikit-learn pipeline and contains executable Python objects. Only load model artifacts that come from a trusted source.
