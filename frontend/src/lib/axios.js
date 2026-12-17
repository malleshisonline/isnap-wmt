import axios from "axios";

export const api=axios.create({
    baseURL:import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000/api/v1",
  withCredentials: true,
});

// The server can end a session while the browser still thinks the user is logged in
// (account deactivated, password reset, session deleted, backend restart).
// After that every call returns 401, so send the user to login instead of
// leaving them on a page where nothing loads.
//
// Requests that *expect* a 401 (e.g. "am I logged in?" on app load, a wrong
// password on the login form) pass { skipAuthRedirect: true } and handle it themselves.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const skipRedirect = error.config?.skipAuthRedirect;
    const onLoginPage = window.location.pathname === "/login";

    if (status === 401 && !skipRedirect && !onLoginPage) {
      window.location.assign("/login");
    }

    return Promise.reject(error);
  }
);
