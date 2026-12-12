import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage } from "../api";
import { formatDate } from "../constants";
import BloodGroupTag from "../components/BloodGroupTag";

const STATUS_LABELS = {
  pending_verification: "Needs your check",
  verified: "Verified: open to donors",
  rejected: "Rejected",
  fulfilled: "Fulfilled",
};

function pendingFirst(requests) {
  const rank = (request) => (request.status === "pending_verification" ? 0 : 1);
  return [...requests].sort((a, b) => rank(a) - rank(b));
}

export default function HospitalQueue() {
  const { user } = useAuth();
  const approved = user.hospitalStatus === "approved";

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!approved) return;
    api
      .get("/requests/queue")
      .then((res) => setRequests(pendingFirst(res.data.requests)))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [approved]);

  if (user.hospitalStatus === "pending") {
    return (
      <section>
        <h1>Verification queue</h1>
        <p>
          Your hospital is waiting for approval. Once an admin approves it, blood requests sent to
          your hospital will appear here for you to check.
        </p>
      </section>
    );
  }

  if (user.hospitalStatus === "rejected") {
    return (
      <section>
        <h1>Verification queue</h1>
        <p className="form-error">
          Your hospital was not approved, so you cannot verify blood requests. If you think this is
          a mistake, please contact the site admin.
        </p>
      </section>
    );
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (error) return <p className="form-error" role="alert">{error}</p>;

  return (
    <section>
      <h1>Verification queue</h1>
      {requests.length === 0 ? (
        <p className="muted">No blood requests have been sent to your hospital yet.</p>
      ) : (
        <ul className="request-list">
          {requests.map((request) => (
            <li key={request._id} className={`request-row ${request.urgency}`}>
              <BloodGroupTag group={request.bloodGroup} />
              <div>
                <p>
                  <strong>{request.patientName}</strong>
                </p>
                <p className="muted">
                  {request.unitsNeeded} {request.unitsNeeded === 1 ? "unit" : "units"} · asked by{" "}
                  {request.requestedBy.name} on {formatDate(request.createdAt)}
                </p>
                <p>
                  <span className={`status ${request.status}`}>{STATUS_LABELS[request.status]}</span>
                </p>
              </div>
              <Link to={`/requests/${request._id}`}>
                {request.status === "pending_verification" ? "Review" : "View details"}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
