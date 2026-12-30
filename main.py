from contextlib import asynccontextmanager
import os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
MODEL_PATH = BASE_DIR / "credit_risk_model.pkl"
DEFAULT_THRESHOLD = float(os.getenv("RISK_THRESHOLD", "0.5"))

if not 0.0 <= DEFAULT_THRESHOLD <= 1.0:
    raise RuntimeError("RISK_THRESHOLD must be between 0 and 1")

ml_model: dict[str, object] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not MODEL_PATH.is_file():
        raise RuntimeError(f"Model artifact not found: {MODEL_PATH}")

    ml_model["model"] = joblib.load(MODEL_PATH)
    ml_model["threshold"] = DEFAULT_THRESHOLD
    try:
        yield
    finally:
        ml_model.clear()


class LoadApplication(BaseModel):
    model_config = ConfigDict(extra="forbid")

    person_age: int = Field(ge=18, le=120)
    person_income: int = Field(ge=1, le=10_000_000)
    person_home_ownership: Literal["RENT", "MORTGAGE", "OWN", "OTHER"]
    person_emp_length: float = Field(ge=0, le=123)
    loan_intent: Literal[
        "PERSONAL",
        "EDUCATION",
        "MEDICAL",
        "VENTURE",
        "HOMEIMPROVEMENT",
        "DEBTCONSOLIDATION",
    ]
    loan_grade: Literal["A", "B", "C", "D", "E", "F", "G"]
    loan_amnt: float = Field(ge=500, le=1_000_000)
    loan_int_rate: float = Field(ge=0, le=100)
    loan_percent_income: float = Field(ge=0, le=5)
    cb_person_default_on_file: Literal["Y", "N"]
    cb_person_cred_hist_length: int = Field(ge=0, le=80)

app = FastAPI(
    title="Credit Risk Assessment API",
    description="Serves probability estimates from a trained credit risk model.",
    version="1.0.0",
    lifespan=lifespan,
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok", "model": "loaded" if "model" in ml_model else "not_loaded"}


@app.post("/predict", tags=["assessment"])
def predict(data: LoadApplication) -> dict[str, float | int | str]:
    model = ml_model.get("model")
    threshold = ml_model.get("threshold")
    if model is None or threshold is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The risk model is not available.",
        )

    input_df = pd.DataFrame([data.model_dump()])
    probability = float(model.predict_proba(input_df)[0, 1])  # type: ignore[union-attr]
    prediction = int(probability >= float(threshold))

    return {
        "default_probability": probability,
        "default_prediction": prediction,
        "threshold": float(threshold),
        "result": "high risk" if prediction == 1 else "low risk",
    }
