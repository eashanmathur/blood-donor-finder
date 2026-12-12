import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { titleCase } from "../constants";

const TABS = [
  { status: "pending", label: "Waiting for approval" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

function fetchHospitals(status) {
  return api
    .get("/admin/hospitals", { params: { status } })
    .then((res) => res.data.hospitals);
}

export default function AdminHospitals() {
  const [status, setStatus] = useState("pending");
  // The list we have for one status. Loading is "we have not got this status yet".
  const [data, setData] = useState({ status: null, hospitals: [] });
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchHospitals(status)
      .then((hospitals) => {
        if (cancelled) return;
        setLoadError("");
        setData({ status, hospitals });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(getErrorMessage(err));
        setData({ status, hospitals: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const loading = data.status !== status;

  function changeStatus(next) {
    setStatus(next);
    setActionError("");
    setSuccess("");
  }

  async function decide(hospital, decision) {
    setActionError("");
    setSuccess("");
    setBusyId(hospital._id);
    try {
      await api.patch(`/admin/hospitals/${hospital._id}/${decision}`);
      setData({ status, hospitals: await fetchHospitals(status) });
      setSuccess(
        decision === "approve"
          ? `${hospital.name} is approved and can now verify requests.`
          : `${hospital.name} was rejected.`
      );
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <section>
      <h1>Hospital approvals</h1>
      <p className="muted">
        Check each hospital's registration number before you approve it. Only approved hospitals can
        verify blood requests.
      </p>

      <div role="group" aria-label="Hospital status">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            className={tab.status === status ? undefined : "secondary"}
            aria-pressed={tab.status === status}
            onClick={() => changeStatus(tab.status)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {success && <p className="form-success" role="status">{success}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : loadError ? (
        <p className="form-error" role="alert">{loadError}</p>
      ) : data.hospitals.length === 0 ? (
        <p className="muted">There are no hospitals in this list.</p>
      ) : (
        <ul className="request-list">
          {data.hospitals.map((hospital) => (
            <li key={hospital._id} className="request-row">
              <span className={`status ${hospital.hospitalStatus}`}>
                {titleCase(hospital.hospitalStatus)}
              </span>
              <div>
                <p>
                  <strong>{hospital.name}</strong>, {titleCase(hospital.city)}
                </p>
                <p className="muted">Registration number: {hospital.registrationNumber}</p>
                <p className="muted">
                  {hospital.email} · {hospital.phone}
                </p>
              </div>
              <div>
                {hospital.hospitalStatus !== "approved" && (
                  <button
                    type="button"
                    disabled={busyId === hospital._id}
                    onClick={() => decide(hospital, "approve")}
                  >
                    Approve
                  </button>
                )}{" "}
                {hospital.hospitalStatus !== "rejected" && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busyId === hospital._id}
                    onClick={() => decide(hospital, "reject")}
                  >
                    Reject
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
