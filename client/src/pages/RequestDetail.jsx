import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage, getFieldErrors } from "../api";
import { titleCase, formatDate } from "../constants";
import Field from "../components/Field";
import BloodGroupTag from "../components/BloodGroupTag";

const STATUS_LABELS = {
  pending_verification: "Waiting for the hospital to check it",
  verified: "Open: donors can see it",
  rejected: "Not accepted by the hospital",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};

const URGENCY_LABELS = {
  critical: "Needed urgently",
  urgent: "Needed soon",
  normal: "Planned",
};

function fetchDetail(id) {
  return Promise.all([api.get(`/requests/${id}`), api.get(`/requests/${id}/matches`)]).then(
    ([requestRes, matchesRes]) => ({
      request: requestRes.data.request,
      matchCount: matchesRes.data.count,
    })
  );
}

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [selectedDonors, setSelectedDonors] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetchDetail(id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function runAction(action, successMessage) {
    setActionError("");
    setReasonError("");
    setSuccess("");
    setBusy(true);
    try {
      await action();
      setDetail(await fetchDetail(id));
      setSuccess(successMessage);
      return true;
    } catch (err) {
      setReasonError(getFieldErrors(err).reason || "");
      setActionError(getErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function handleCancel() {
    return runAction(() => api.patch(`/requests/${id}/cancel`), "This request has been cancelled.");
  }

  function handleVerify() {
    return runAction(
      () => api.patch(`/requests/${id}/verify`),
      "The request is verified. Donors near the hospital can now see it."
    );
  }

  async function handleReject(e) {
    e.preventDefault();
    const done = await runAction(
      () => api.patch(`/requests/${id}/reject`, { reason }),
      "The request has been rejected. The family can see your reason."
    );
    if (done) {
      setShowReject(false);
      setReason("");
    }
  }

  function handleFulfill() {
    return runAction(
      () => api.patch(`/requests/${id}/fulfill`, { donorIds: selectedDonors }),
      "The request is marked as fulfilled. Thank you."
    );
  }

  function toggleDonor(donorId) {
    setSelectedDonors((current) =>
      current.includes(donorId) ? current.filter((d) => d !== donorId) : [...current, donorId]
    );
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

  const { request, matchCount } = detail;
  const isRequester = request.requestedBy._id === user._id;
  const isOwnHospital = user.role === "hospital" && request.hospital._id === user._id;
  const canCancel =
    isRequester && ["pending_verification", "verified"].includes(request.status);
  const canDecide = isOwnHospital && request.status === "pending_verification";
  const canFulfill = isOwnHospital && request.status === "verified";

  return (
    <section>
      <h1>Blood request for {request.patientName}</h1>
      <BloodGroupTag group={request.bloodGroup} size="lg" />

      <p>
        <span className={`status ${request.status}`}>{STATUS_LABELS[request.status]}</span>
      </p>
      <p>
        {request.unitsNeeded} {request.unitsNeeded === 1 ? "unit" : "units"} needed
        {request.neededBy && ` by ${formatDate(request.neededBy)}`}
      </p>
      <p className={`urgency ${request.urgency}`}>{URGENCY_LABELS[request.urgency]}</p>
      <p>
        Hospital: <strong>{request.hospital.name}</strong>, {titleCase(request.hospital.city)}
        {request.hospital.phone && (
          <>
            {" "}
            · <a href={`tel:${request.hospital.phone}`}>{request.hospital.phone}</a>
          </>
        )}
      </p>
      {!isRequester && (
        <p>
          Requested by: <strong>{request.requestedBy.name}</strong>
          {request.requestedBy.phone && (
            <>
              {" "}
              · <a href={`tel:${request.requestedBy.phone}`}>{request.requestedBy.phone}</a>
            </>
          )}
        </p>
      )}
      {request.notes && <p>Note from the family: {request.notes}</p>}
      {request.status === "rejected" && request.rejectionReason && (
        <p className="form-error">Reason given by the hospital: {request.rejectionReason}</p>
      )}

      <h2>Donors nearby</h2>
      <p>
        {matchCount === 0
          ? "No registered donors nearby match this request yet."
          : `${matchCount} registered ${matchCount === 1 ? "donor" : "donors"} nearby could give blood for this request.`}
      </p>

      <h2>People who offered to donate</h2>
      {request.responders.length === 0 ? (
        <p className="muted">Nobody has offered yet.</p>
      ) : (
        <ul className="request-list">
          {request.responders.map(({ donor }) => (
            <li key={donor._id} className="request-row">
              <BloodGroupTag group={donor.bloodGroup} />
              <div>
                <p>
                  <strong>{donor.user.name}</strong>
                </p>
                <p>
                  <a href={`tel:${donor.user.phone}`}>{donor.user.phone}</a>
                </p>
              </div>
              {canFulfill && (
                <label className="choice">
                  <span>
                    <input
                      type="checkbox"
                      checked={selectedDonors.includes(donor._id)}
                      onChange={() => toggleDonor(donor._id)}
                    />{" "}
                    Gave blood
                  </span>
                </label>
              )}
            </li>
          ))}
        </ul>
      )}

      {canCancel && (
        <>
          <h2>Cancel this request</h2>
          <p className="muted">Cancel it if you no longer need the blood.</p>
          <button type="button" className="secondary" disabled={busy} onClick={handleCancel}>
            {busy ? "Please wait…" : "Cancel request"}
          </button>
        </>
      )}

      {canDecide && (
        <>
          <h2>Check this request</h2>
          <p className="muted">
            Verify the request if the patient is at your hospital and needs this blood. Donors can
            only see it once you verify it.
          </p>
          <button type="button" disabled={busy} onClick={handleVerify}>
            {busy ? "Please wait…" : "Verify request"}
          </button>{" "}
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => setShowReject(!showReject)}
          >
            Reject request
          </button>
          {showReject && (
            <form onSubmit={handleReject} noValidate>
              <Field label="Why are you rejecting it? The family will see this." error={reasonError}>
                <textarea
                  rows="3"
                  maxLength="300"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
              <button type="submit" disabled={busy}>
                {busy ? "Please wait…" : "Send rejection"}
              </button>
            </form>
          )}
        </>
      )}

      {canFulfill && (
        <>
          <h2>Mark as fulfilled</h2>
          <p className="muted">
            Tick the donors above who gave blood, then mark the request as fulfilled. Their
            donation will be recorded.
          </p>
          <button type="button" disabled={busy} onClick={handleFulfill}>
            {busy ? "Please wait…" : "Mark fulfilled"}
          </button>
        </>
      )}

      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {success && <p className="form-success" role="status">{success}</p>}

      <p>
        <Link to={user.role === "user" ? "/requests/mine" : "/"}>Back</Link>
      </p>
    </section>
  );
}
