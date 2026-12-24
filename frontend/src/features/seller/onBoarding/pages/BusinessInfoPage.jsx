import { useOutletContext } from "react-router-dom";
import BusinessInfoForm from "../components/BusinessInfoForm";

export default function BusinessInfoPage() {
  const { profile } = useOutletContext();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Business information</h1>
        <p className="mt-1 text-sm text-muted">Tell us about your business. You can save a draft and finish later.</p>
      </div>
      <BusinessInfoForm profile={profile} />
    </div>
  );
}
