import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage, getFieldErrors } from "../api";
import { BLOOD_GROUPS, CITIES, titleCase, formatDate } from "../constants";
import Field from "../components/Field";
import BloodGroupTag from "../components/BloodGroupTag";

const SEX_LABELS = { male: "Male", female: "Female", other: "Other" };

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

export default function DonorProfile() {
  const { user } = useAuth();
  const [donor, setDonor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);

  const [form, setForm] = useState({
    bloodGroup: "",
    sex: "",
    city: user.city || "",
    lastDonationDate: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get("/donors/me")
      .then((res) => setDonor(res.data.donor))
      .catch((err) => {
        if (err.response?.status === 404) {
          setNeedsProfile(true);
        } else {
          setLoadError(getErrorMessage(err));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleCreate(e) {
    e.preventDefault();
    setErrors({});
    setError("");
    setSubmitting(true);
    const data = {
      bloodGroup: form.bloodGroup,
      sex: form.sex,
      city: form.city,
    };
    if (form.lastDonationDate) {
      data.lastDonationDate = form.lastDonationDate;
    }
    try {
      const res = await api.post("/donors/me", data);
      setDonor(res.data.donor);
      setNeedsProfile(false);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function saveChange(changes, successMessage) {
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.patch("/donors/me", changes);
      setDonor(res.data.donor);
      setSuccess(successMessage);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

  if (needsProfile) {
    return (
      <section>
        <h1>Become a donor</h1>
        <p className="muted">
          Tell us your blood group and where you live. We will show you requests from families and
          hospitals near you that you can help with.
        </p>
        <form onSubmit={handleCreate} noValidate>
          <Field label="Blood group" error={errors.bloodGroup}>
            <select name="bloodGroup" value={form.bloodGroup} onChange={update}>
              <option value="">Choose your blood group</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>{group}</option>
              ))}
            </select>
          </Field>
          <Field label="Sex" error={errors.sex}>
            <select name="sex" value={form.sex} onChange={update}>
              <option value="">Choose one</option>
              {Object.entries(SEX_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>
          <p className="muted">
            We ask this only to work out how long you should wait between donations.
          </p>
          <Field label="City" error={errors.city}>
            <select name="city" value={form.city} onChange={update}>
              <option value="">Choose your city</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>{titleCase(city)}</option>
              ))}
            </select>
          </Field>
          <Field label="Last time you donated blood (leave empty if never)" error={errors.lastDonationDate}>
            <input
              name="lastDonationDate"
              type="date"
              max={todayInputValue()}
              value={form.lastDonationDate}
              onChange={update}
            />
          </Field>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Create donor profile"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section>
      <h1>Your donor profile</h1>
      <BloodGroupTag group={donor.bloodGroup} size="lg" />

      <p>
        <strong>
          {donor.isEligible
            ? "You can donate now"
            : `You can donate again on ${formatDate(donor.nextEligibleDate)}`}
        </strong>
      </p>
      <p>
        Donations through this site: <strong>{donor.donationCount}</strong>
      </p>

      <h2>Your badges</h2>
      {donor.badges.length > 0 ? (
        <ul className="badges">
          {donor.badges.map((badge) => (
            <li key={badge}>{badge}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">You will earn your first badge after your first donation.</p>
      )}

      <h2>Availability</h2>
      <p>
        {donor.isAvailable
          ? "You are available. Families and hospitals can find you."
          : "You are paused. You will not be matched with new requests."}
      </p>
      <button
        type="button"
        className="secondary"
        disabled={submitting}
        onClick={() =>
          saveChange(
            { isAvailable: !donor.isAvailable },
            donor.isAvailable ? "You are now paused." : "You are now available."
          )
        }
      >
        {donor.isAvailable ? "Pause my availability" : "Make me available"}
      </button>

      <h2>Your city</h2>
      <form onSubmit={(e) => e.preventDefault()}>
        <Field label="City">
          <select
            value={donor.city}
            disabled={submitting}
            onChange={(e) => saveChange({ city: e.target.value }, "Your city has been updated.")}
          >
            {CITIES.map((city) => (
              <option key={city} value={city}>{titleCase(city)}</option>
            ))}
          </select>
        </Field>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}
      {success && <p className="form-success" role="status">{success}</p>}
    </section>
  );
}
