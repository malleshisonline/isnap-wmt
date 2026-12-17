export const errorMessage = (error, fallback = "Something went wrong. Try again.") =>
  error?.response?.data?.message ?? fallback;