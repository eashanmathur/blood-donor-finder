import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, getFieldErrors } from "../api";
import { CITIES, titleCase } from "../constants";
import Field from "../components/Field";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    city: "",
    accountType: "user",
    registrationNumber: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setError("");
    setSubmitting(true);
    const data = { ...form };
    if (data.accountType !== "hospital") {
      delete data.registrationNumber;
    }
    try {
      await register(data);
      navigate("/");
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const isHospital = form.accountType === "hospital";

  return (
    <section>
      <h1>Create an account</h1>
      <form onSubmit={handleSubmit} noValidate>
        <div className="choice" role="radiogroup" aria-label="Account type">
          <label>
            <input type="radio" name="accountType" value="user" checked={!isHospital} onChange={update} />
            I want to donate or ask for blood
          </label>
          <label>
            <input type="radio" name="accountType" value="hospital" checked={isHospital} onChange={update} />
            I represent a hospital
          </label>
        </div>
        <Field label={isHospital ? "Hospital name" : "Full name"} error={errors.name}>
          <input name="name" value={form.name} onChange={update} autoComplete="name" />
        </Field>
        <Field label="Email" error={errors.email}>
          <input name="email" type="email" value={form.email} onChange={update} autoComplete="email" />
        </Field>
        <Field label="Password (at least 8 characters)" error={errors.password}>
          <input name="password" type="password" value={form.password} onChange={update} autoComplete="new-password" />
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          <input name="phone" inputMode="numeric" value={form.phone} onChange={update} autoComplete="tel-national" />
        </Field>
        <Field label="City" error={errors.city}>
          <select name="city" value={form.city} onChange={update}>
            <option value="">Choose your city</option>
            {CITIES.map((city) => (
              <option key={city} value={city}>{titleCase(city)}</option>
            ))}
          </select>
        </Field>
        {isHospital && (
          <Field label="Hospital registration number" error={errors.registrationNumber}>
            <input name="registrationNumber" value={form.registrationNumber} onChange={update} />
          </Field>
        )}
        {isHospital && (
          <p className="muted">You can verify blood requests once an admin approves your hospital.</p>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="muted">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}
