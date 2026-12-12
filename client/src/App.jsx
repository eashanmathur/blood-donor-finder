import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  const homeByRole = { user: "/feed", hospital: "/hospital", admin: "/admin" };
  return <Navigate to={homeByRole[user.role]} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="*"
              element={<p>That page does not exist. <Link to="/">Go to your home page</Link></p>}
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}