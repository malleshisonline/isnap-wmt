// Result messages shown by <PendingToast />. It sits outside the router, so a message
// stays on screen when the page changes or a drawer closes.
const SHOW_MS = { success: 5000, error: 8000 }; // errors need more reading time
const MAX_VISIBLE = 3;

let toasts = [];
let nextId = 1;
const listeners = new Set();

const update = (next) => {
  toasts = next;
  listeners.forEach((listener) => listener());
};

export const getToasts = () => toasts;

export const subscribeToToasts = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const dismissToast = (id) => update(toasts.filter((item) => item.id !== id));

const show = (type, message) => {
  const id = nextId++;
  // The same message again replaces the old one, and a success clears old errors:
  // "Not saved" must not stay next to "saved".
  const others = toasts.filter((item) =>
    item.message !== message && !(type === "success" && item.type === "error"));
  update([...others, { id, type, message }].slice(-MAX_VISIBLE));
  window.setTimeout(() => dismissToast(id), SHOW_MS[type]);
};

export const toast = {
  success: (message) => show("success", message),
  error: (message) => show("error", message),
};

// React Hook Form errors can be nested (lists of prices or slabs), so collect every message
const messagesIn = (errors) =>
  Object.entries(errors ?? {}).flatMap(([key, value]) => {
    if (key === "ref" || !value || typeof value !== "object") return [];
    return typeof value.message === "string" && value.message ? [value.message] : messagesIn(value);
  });

// Second argument of handleSubmit: says why nothing was saved, even when the
// problem field is scrolled out of view.
export const toastFormErrors = (errors) => {
  const messages = [...new Set(messagesIn(errors))];
  const more = messages.length - 1;
  toast.error(
    `Not saved. ${messages[0] ?? "Check the form and try again."}${more > 0 ? ` (and ${more} more to fix)` : ""}`,
  );
};
