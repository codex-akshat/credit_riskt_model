const form = document.querySelector("#assessment-form");
const submitButton = document.querySelector("#submit-button");
const errorBox = document.querySelector("#form-error");
const resultEmpty = document.querySelector("#result-empty");
const resultContent = document.querySelector("#result-content");
const resultClassification = document.querySelector("#result-classification");
const resultProbability = document.querySelector("#result-probability");
const resultMeter = document.querySelector("#result-meter");
const resultThreshold = document.querySelector("#result-threshold");
let probabilityAnimationFrame = null;

const moneyFields = [
  { name: "person_income", min: 1, max: 10000000 },
  { name: "loan_amnt", min: 500, max: 1000000 }
];

function normalizeAmount(value) {
  return Number(String(value).replace(/[,\s]/g, ""));
}

for (const { name, min, max } of moneyFields) {
  const input = form.elements.namedItem(name);
  const validate = () => {
    input.setCustomValidity("");
    const value = input.value.trim();
    if (!value) {
      return;
    }

    const normalizedValue = value.replace(/[,\s]/g, "");
    if (!/^[0-9]+$/.test(normalizedValue)) {
      input.setCustomValidity("Enter a numeric amount.");
      return;
    }

    const amount = Number(normalizedValue);
    if (amount < min || amount > max) {
      input.setCustomValidity(`Enter a value from ${min.toLocaleString()} to ${max.toLocaleString()}.`);
    }
  };

  input.addEventListener("input", validate);
  input.addEventListener("blur", validate);
  input.addEventListener("invalid", validate);
}

const exampleValues = {
  person_age: "29",
  person_income: "68000",
  person_home_ownership: "RENT",
  person_emp_length: "4.5",
  loan_intent: "MEDICAL",
  loan_grade: "B",
  loan_amnt: "12000",
  loan_int_rate: "11.5",
  loan_percent_income: "18",
  cb_person_default_on_file: "N",
  cb_person_cred_hist_length: "6"
};

function getPayload() {
  const values = new FormData(form);

  return {
    person_age: Number(values.get("person_age")),
    person_income: normalizeAmount(values.get("person_income")),
    person_home_ownership: values.get("person_home_ownership"),
    person_emp_length: Number(values.get("person_emp_length")),
    loan_intent: values.get("loan_intent"),
    loan_grade: values.get("loan_grade"),
    loan_amnt: normalizeAmount(values.get("loan_amnt")),
    loan_int_rate: Number(values.get("loan_int_rate")),
    loan_percent_income: Number(values.get("loan_percent_income")) / 100,
    cb_person_default_on_file: values.get("cb_person_default_on_file"),
    cb_person_cred_hist_length: Number(values.get("cb_person_cred_hist_length"))
  };
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function clearError() {
  errorBox.textContent = "";
  errorBox.hidden = true;
}

function formatApiError(detail) {
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || "Invalid value").join(" ");
  }
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  return "The assessment could not be completed. Please check the details and try again.";
}

async function readResponse(response) {
  const body = await response.text();
  let data;

  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    data = { detail: body };
  }

  if (!response.ok) {
    throw new Error(formatApiError(data.detail));
  }
  return data;
}

function animateProbability(probability) {
  if (probabilityAnimationFrame !== null) {
    cancelAnimationFrame(probabilityAnimationFrame);
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = probability * 100;

  if (reduceMotion) {
    resultProbability.textContent = `${target.toFixed(1)}%`;
    probabilityAnimationFrame = null;
    return;
  }

  const startedAt = performance.now();
  const duration = 720;

  function update(now) {
    const progress = Math.min((now - startedAt) / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    resultProbability.textContent = `${(Math.round(target * eased * 10) / 10).toFixed(1)}%`;
    if (progress < 1) {
      probabilityAnimationFrame = requestAnimationFrame(update);
    } else {
      probabilityAnimationFrame = null;
    }
  }

  probabilityAnimationFrame = requestAnimationFrame(update);
}

function renderResult(data) {
  const probability = Number(data.default_probability);
  const threshold = Number(data.threshold);
  const prediction = Number(data.default_prediction);

  if (!Number.isFinite(probability) || probability < 0 || probability > 1 ||
      !Number.isFinite(threshold) || ![0, 1].includes(prediction)) {
    throw new Error("The model returned an invalid assessment. Please try again.");
  }

  const isHighRisk = prediction === 1;
  resultEmpty.hidden = true;
  resultContent.hidden = false;
  resultContent.classList.toggle("risk-high", isHighRisk);
  resultContent.classList.toggle("risk-low", !isHighRisk);
  resultClassification.textContent = isHighRisk ? "Higher default risk" : "Lower default risk";
  resultThreshold.textContent = isHighRisk
    ? `At or above the model’s ${Math.round(threshold * 100)}% classification threshold.`
    : `Below the model’s ${Math.round(threshold * 100)}% classification threshold.`;
  resultMeter.style.width = `${probability * 100}%`;
  animateProbability(probability);
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.classList.toggle("is-loading", isLoading);
  submitButton.setAttribute("aria-busy", String(isLoading));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  if (!form.reportValidity()) {
    return;
  }

  setLoading(true);
  try {
    const response = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getPayload())
    });
    renderResult(await readResponse(response));
  } catch (error) {
    showError(error instanceof Error
      ? error.message
      : "The assessment could not be completed. Please try again.");
  } finally {
    setLoading(false);
  }
});

document.querySelector("#example-button").addEventListener("click", () => {
  for (const [name, value] of Object.entries(exampleValues)) {
    const input = form.elements.namedItem(name);
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  clearError();
  form.elements.namedItem("person_age").focus();
});

form.addEventListener("reset", () => {
  if (probabilityAnimationFrame !== null) {
    cancelAnimationFrame(probabilityAnimationFrame);
    probabilityAnimationFrame = null;
  }
  clearError();
  resultEmpty.hidden = false;
  resultContent.hidden = true;
  resultContent.classList.remove("risk-high", "risk-low");
  resultMeter.style.width = "0";
  resultProbability.textContent = "0%";
});
