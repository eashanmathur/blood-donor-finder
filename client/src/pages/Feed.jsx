import { useEffect, useState } from "react";
import { Link } from "react-router";
import api, { getErrorMessage } from "../api";
import { titleCase, formatDate } from "../constants";
import BloodGroupTag from "../components/BloodGroupTag";

const URGENCY_LABELS = {
  critical: "Needed urgently",
  urgent: "Needed soon",
  normal: "Planned",
};

export default function Feed() {
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);

  const [respondingId, setRespondingId] = useState("");
  const [messages, setMessages] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    api
      .get("/requests/feed")
      .then((res) => setFeed(res.data))
      .catch((err) => {
        if (err.response?.status === 404) {
          setNeedsProfile(true);
        } else {
          setLoadError(getErrorMessage(err));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleRespond(requestId) {
    setRespondingId(requestId);
    setErrors((current) => ({ ...current, [requestId]: "" }));
    try {
      const res = await api.post(`/requests/${requestId}/respond`);
      setMessages((current) => ({ ...current, [requestId]: res.data.message }));
      setFeed((current) => ({
        ...current,
        requests: current.requests.map((request) =>
          request._id === requestId ? { ...request, hasResponded: true } : request
        ),
      }));
    } catch (err) {
      setErrors((current) => ({ ...current, [requestId]: getErrorMessage(err) }));
    } finally {
      setRespondingId("");
    }
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

  if (needsProfile) {
    return (
      <section>
        <h1>Requests near you</h1>
        <p>
          To see who needs blood near you, first <Link to="/donor">create your donor profile</Link>.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1>Requests near you</h1>
      {!feed.isEligible && (
        <p className="form-error" role="status">
          You cannot donate right now because it has not been long enough since your last donation.
          You can see the requests below, but you cannot respond yet. Check your{" "}
          <Link to="/donor">donor profile</Link> to see when you can donate again.
        </p>
      )}

      {feed.requests.length === 0 ? (
        <p className="muted">
          There are no open requests in your city that match your blood group right now. Check back
          later.
        </p>
      ) : (
        <ul className="request-list">
          {feed.requests.map((request) => (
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
                  {request.unitsNeeded} {request.unitsNeeded === 1 ? "unit" : "units"} needed
                  {request.neededBy && ` by ${formatDate(request.neededBy)}`}
                </p>
                <p className={`urgency ${request.urgency}`}>{URGENCY_LABELS[request.urgency]}</p>
                {messages[request._id] && (
                  <p className="form-success" role="status">{messages[request._id]}</p>
                )}
                {errors[request._id] && (
                  <p className="form-error" role="alert">{errors[request._id]}</p>
                )}
              </div>
              <button
                type="button"
                disabled={!feed.isEligible || request.hasResponded || respondingId === request._id}
                onClick={() => handleRespond(request._id)}
              >
                {request.hasResponded
                  ? "You responded"
                  : respondingId === request._id
                    ? "Sending…"
                    : "I can donate"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
