// Simple hardcoded administrator login for the admin panel.
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "admin@123";
const STORAGE_KEY = "rz-admin-session";

export function checkAdminCredentials(username: string, password: string) {
  return username.trim().toLowerCase() === ADMIN_USERNAME && password === ADMIN_PASSWORD;
}

export function isAdminSignedIn() {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAdminSignedIn(value: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (value) window.sessionStorage.setItem(STORAGE_KEY, "1");
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore blocked session storage; the panel still works for this page view.
  }
}
