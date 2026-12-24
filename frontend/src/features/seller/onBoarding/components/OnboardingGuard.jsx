import { Headset, User } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { TOKEN_KEY } from "../api/onboardingClient";
import { onboardingErrorMessage, useOnboardingSession } from "../hooks/useBusinessInfo";
import OnboardingSteps, { STEPS } from "./OnboardingSteps";

const SUPPORT_EMAIL = "support@example.com"; // replace with your support address

// Only SERVICE_SELECTION is confirmed. Match the others to your backend's status names.
const STATUS_PATHS = {
  SERVICE_SELECTION: "services",
  CONTRACT: "contract",
  PAYMENT: "payment",
  COMPLETED: "completion",
};

const Message = ({ children }) => (
  <p role="status" className="grid min-h-screen place-items-center p-6 text-center text-muted">{children}</p>
);

export default function OnboardingGuard() {
  const { pathname, state } = useLocation();
  const hasToken = Boolean(sessionStorage.getItem(TOKEN_KEY));
  const { data, error, isPending } = useOnboardingSession(hasToken);

//   if (!hasToken || error?.response?.status === 401) {
//     return <Message>Your session has ended. Open the link in your email again.</Message>;
//   }
  if (!data && error) return <Message>{onboardingErrorMessage(error)}</Message>;
  if (isPending) return <Message>Loading...</Message>;

  const reached = STATUS_PATHS[data.status] ?? "business-info";
  const page = pathname.split("/")[2];
  const index = (path) => STEPS.findIndex(([p]) => p === path);
  const goingBack = state?.back && index(page) < index(reached);
  if (page !== reached && !goingBack) return <Navigate to={`/onboarding/${reached}`} replace />;

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center justify-between border-b border-line px-6 py-3">
        <div>
          <p className="text-2xl font-extrabold text-ink">iSnap <span className="text-[#268b1a]">WMT</span></p>
          <p className="text-xs text-muted">Your Business Growth Partner</p>
        </div>
        <p className="flex items-center gap-2 text-sm text-ink">
          <User size={32} className="rounded-full bg-field p-1.5" />
          {data.profile.businessName || data.profile.sellerName}
        </p>
      </header>
      <div className="md:grid md:grid-cols-[260px_1fr]">
        <aside className="relative overflow-hidden border-line p-4 md:border-r md:pb-48">
          <OnboardingSteps current={page} reached={reached} />
          <div className="mt-6 hidden rounded-xl border border-line bg-field p-4 md:block">
            <p className="flex items-center gap-2 font-semibold text-ink"><Headset className="text-[#268b1a]" /> Need Help?</p>
            <p className="mt-1 text-xs text-muted">Our team is here to assist you.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 block rounded-full border border-[#268b1a] py-2 text-center text-sm font-semibold text-[#1f6b1f]">Contact Support</a>
          </div>
          <div aria-hidden="true" className="absolute -bottom-24 -left-16 hidden size-64 rounded-full bg-green-200/60 md:block" />
          <div aria-hidden="true" className="absolute -bottom-36 -left-8 hidden size-64 rounded-full bg-[#268b1a]/70 md:block" />
        </aside>
        <main className="min-w-0 p-4 md:p-8">
          <Outlet context={data} />
        </main>
      </div>
    </div>
  );
}
