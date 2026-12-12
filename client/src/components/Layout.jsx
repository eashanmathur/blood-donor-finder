import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";

const NAV = {
  user: [
    { to: "/feed", label: "Requests near you" },
    { to: "/donor", label: "Donor profile" },
    { to: "/requests/new", label: "Ask for blood" },
    { to: "/requests/mine", label: "My requests" },
  ],
  hospital: [{ to: "/hospital", label: "Verification queue" }],
  admin: [{ to: "/admin", label: "Hospital approvals" }],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Blood Donor Finder
        </Link>
        {user && (
          <nav className="nav">
            {NAV[user.role].map((item) => (
              <NavLink key={item.to} to={item.to}>
                {item.label}
              </NavLink>
            ))}
            <button type="button" className="link-button" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        )}
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
