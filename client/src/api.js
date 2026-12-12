import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    "Could not reach the server. Check that the backend is running and try again."
  );
}

export function getFieldErrors(error) {
  return error.response?.data?.errors || {};
}

export default api;
