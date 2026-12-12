import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import DonorProfile from "./pages/DonorProfile";
import Feed from "./pages/Feed";
import NewRequest from "./pages/NewRequest";
import MyRequests from "./pages/MyRequests";
import RequestDetail from "./pages/RequestDetail";
import HospitalQueue from "./pages/HospitalQueue";
import AdminHospitals from "./pages/AdminHospitals";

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
              path="/donor"
              element={<ProtectedRoute roles={["user"]}><DonorProfile /></ProtectedRoute>}
            />
            <Route
              path="/feed"
              element={<ProtectedRoute roles={["user"]}><Feed /></ProtectedRoute>}
            />
            <Route
              path="/requests/new"
              element={<ProtectedRoute roles={["user"]}><NewRequest /></ProtectedRoute>}
            />
            <Route
              path="/requests/mine"
              element={<ProtectedRoute roles={["user"]}><MyRequests /></ProtectedRoute>}
            />
            <Route
              path="/requests/:id"
              element={
                <ProtectedRoute roles={["user", "hospital", "admin"]}>
                  <RequestDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hospital"
              element={<ProtectedRoute roles={["hospital"]}><HospitalQueue /></ProtectedRoute>}
            />
            <Route
              path="/admin"
              element={<ProtectedRoute roles={["admin"]}><AdminHospitals /></ProtectedRoute>}
            />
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
