import { useEffect, useState } from "react";
import { Link } from "react-router";
import api, { getErrorMessage } from "../api";
import { titleCase, formatDate } from "../constants";
import BloodGroupTag from "../components/BloodGroupTag";

const STATUS_LABELS = {
  pending_verification: "Waiting for the hospital to check it",
  verified: "Open: donors can see it",
  rejected: "Not accepted by the hospital",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};

export default function MyRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/requests/mine")
      .then((res) => setRequests(res.data.requests))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="muted">Loading…</p>;
  if (error) return <p className="form-error" role="alert">{error}</p>;

  return (
    <section>
      <h1>My requests</h1>
      {requests.length === 0 ? (
        <p>
          You have not asked for blood yet. <Link to="/requests/new">Ask for blood</Link>
        </p>
      ) : (
        <ul className="request-list">
          {requests.map((request) => (
            <li key={request._id} className={`request-row ${request.urgency}`}>
              <BloodGroupTag group={request.bloodGroup} />
              <div>
                <p>
                  <strong>{request.patientName}</strong>
                </p>
                <p>
                  {request.hospital.name}, {titleCase(request.hospital.city)}
                </p>
                <p className="muted">
                  {request.unitsNeeded} {request.unitsNeeded === 1 ? "unit" : "units"} · sent on{" "}
                  {formatDate(request.createdAt)}
                </p>
                <p>
                  <span className={`status ${request.status}`}>{STATUS_LABELS[request.status]}</span>
                </p>
              </div>
              <Link to={`/requests/${request._id}`}>View details</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
