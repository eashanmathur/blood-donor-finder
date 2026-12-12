import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage, getFieldErrors } from "../api";
import { BLOOD_GROUPS, CITIES, titleCase } from "../constants";
import Field from "../components/Field";

const URGENCY_OPTIONS = [
  { value: "normal", label: "Planned: needed in the next few days" },
  { value: "urgent", label: "Needed soon: within a day or two" },
  { value: "critical", label: "Needed urgently: right now" },
];

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

export default function NewRequest() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [city, setCity] = useState(user.city || "");
  // The hospitals we have for one city. Loading is "we have not got this city yet".
  const [hospitalData, setHospitalData] = useState({ city: null, hospitals: [], error: "" });
  const [form, setForm] = useState({
    hospitalId: "",
    patientName: "",
    bloodGroup: "",
    unitsNeeded: "1",
    urgency: "normal",
    neededBy: "",
    notes: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!city) return;
    let cancelled = false;
    api
      .get("/requests/hospitals", { params: { city } })
      .then((res) => {
        if (!cancelled) setHospitalData({ city, hospitals: res.data.hospitals, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setHospitalData({ city, hospitals: [], error: getErrorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [city]);

  const loadingHospitals = Boolean(city) && hospitalData.city !== city;

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function changeCity(e) {
    setCity(e.target.value);
    setForm({ ...form, hospitalId: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setError("");
    setSubmitting(true);
    const data = {
      hospitalId: form.hospitalId,
      patientName: form.patientName,
      bloodGroup: form.bloodGroup,
      unitsNeeded: form.unitsNeeded,
      urgency: form.urgency,
    };
    if (form.neededBy) data.neededBy = form.neededBy;
    if (form.notes.trim()) data.notes = form.notes;
    try {
      const res = await api.post("/requests", data);
      navigate(`/requests/${res.data.request._id}`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1>Ask for blood</h1>
      <p className="muted">
        Send your request to the hospital where the patient is. The hospital checks it before
        donors can see it.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <Field label="City of the hospital">
          <select value={city} onChange={changeCity}>
            <option value="">Choose a city</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>{titleCase(c)}</option>
            ))}
          </select>
        </Field>
        <Field label="Hospital" error={errors.hospitalId}>
          <select
            name="hospitalId"
            value={form.hospitalId}
            onChange={update}
            disabled={!city || loadingHospitals}
          >
            <option value="">
              {loadingHospitals ? "Loading hospitals…" : "Choose a hospital"}
            </option>
            {hospitalData.city === city &&
              hospitalData.hospitals.map((hospital) => (
                <option key={hospital._id} value={hospital._id}>{hospital.name}</option>
              ))}
          </select>
        </Field>
        {hospitalData.city === city && hospitalData.error && (
          <p className="form-error" role="alert">{hospitalData.error}</p>
        )}
        {hospitalData.city === city && !hospitalData.error && hospitalData.hospitals.length === 0 && (
          <p className="muted">
            No approved hospitals in {titleCase(city)} yet. Try another city, or ask the hospital to
            register on this site.
          </p>
        )}
        <Field label="Patient name" error={errors.patientName}>
          <input name="patientName" value={form.patientName} onChange={update} />
        </Field>
        <Field label="Blood group needed" error={errors.bloodGroup}>
          <select name="bloodGroup" value={form.bloodGroup} onChange={update}>
            <option value="">Choose a blood group</option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>{group}</option>
            ))}
          </select>
        </Field>
        <Field label="Units of blood (1 to 10)" error={errors.unitsNeeded}>
          <input
            name="unitsNeeded"
            type="number"
            min="1"
            max="10"
            step="1"
            value={form.unitsNeeded}
            onChange={update}
          />
        </Field>
        <Field label="How urgent is it?" error={errors.urgency}>
          <select name="urgency" value={form.urgency} onChange={update}>
            {URGENCY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Needed by (optional)" error={errors.neededBy}>
          <input
            name="neededBy"
            type="date"
            min={todayInputValue()}
            value={form.neededBy}
            onChange={update}
          />
        </Field>
        <Field label="Anything else donors should know (optional)" error={errors.notes}>
          <textarea name="notes" rows="3" maxLength="500" value={form.notes} onChange={update} />
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "Sending request…" : "Send request"}
        </button>
      </form>
    </section>
  );
}
