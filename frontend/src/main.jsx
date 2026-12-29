import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./features/auth/context/AuthContext.jsx";
import { MutationCache, QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { ThemeProvider } from "./app/providers/ThemeProvider.jsx";
import PendingToast from "./components/ui/PendingToast.jsx";
import { errorMessage } from "./lib/errorMessage.js";
import { toast } from "./lib/toast.js";

// Every failed save, delete or upload in the app tells the user why, in one place.
// A mutation can set meta.errorFallback (text) or meta.errorMessage (function) for better wording.
const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _onMutateResult, mutation) => {
      const { errorMessage: describe = errorMessage, errorFallback } = mutation.meta ?? {};
      toast.error(describe(error, errorFallback));
    },
  }),
});
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
          <PendingToast />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
