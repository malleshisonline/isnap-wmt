// export const errorMessage = (error, fallback = "Something went wrong. Try again.") =>
//   error?.response?.data?.message ?? fallback;

// Turns any error into text that is safe and useful to show a user.
// The backend's own message is shown only when it was written for users (validation and
// business rules such as 400, 409, 422). Technical failures get a plain message instead.

const TECHNICAL_404 = /^(route not found|cannot (get|post|put|patch|delete)\b)/i;
const DEFAULT = "Something went wrong. Please try again in a moment. If it keeps happening, contact support.";

export const errorMessage = (error, fallback) => {
  // What to say when we can't show the server's text, for example "Couldn't load leads."
  const generic = fallback ? `${fallback} Please try again in a moment.` : DEFAULT;

  // Errors our own code throws can carry a message that is safe to show.
  if (error?.userMessage) return error.userMessage;

  // Not an answer from the server (a bug in the app): never show the raw text.
  if (!error?.isAxiosError) return generic;

  // The request never got an answer.
  if (!error.response) {
    return error.code === "ECONNABORTED" || error.code === "ETIMEDOUT"
      ? "The server took too long to respond. Please try again."
      : "Can't reach the server. Check your internet connection and try again.";
  }

  const { status, data } = error.response;
  const serverText = typeof data?.message === "string" ? data.message.trim() : "";
  // "Validation failed" alone doesn't help, so show the first problem the server listed.
  const message = /^validation failed\.?$/i.test(serverText)
    ? data.errors?.[0]?.message ?? "Some details are not valid. Check the form and try again."
    : serverText;

  if (status === 401) return "Your session has expired. Please log in again.";
  if (status === 403) return "You don't have permission to do this.";
  if (status === 413) return "The file is too large. Choose a smaller file.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status >= 500) return generic; // never show server internals

  if (status === 404) {
    if (!message) return "We couldn't find what you were looking for.";
    if (TECHNICAL_404.test(message)) return "This action isn't available right now. Please contact support.";
  }

  return message || generic;
};