import { isSalesEmployee } from "../../../config/navigation";
import { useAuth } from "../../auth/context/AuthContext";
import { usePermissions } from "../../auth/hooks/usePermissions";
import DueBills from "../../seller/bills/components/DueBills";
import PendingDocuments from "../../seller/documents/components/PendingDocuments";
import LeadsDashboard from "../components/LeadsDashboard";
import WelcomeBanner from "../components/WelcomeBanner";

export default function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  // Only for team members in Sales. Everyone else sees the welcome banner for now.
  const showLeads = isSalesEmployee(user) && can("leads.view");

  return (
    <div className="space-y-3">
      <WelcomeBanner
        user={user}
        decorated={showLeads}
        subtitle={showLeads ? "Track, manage and convert your leads efficiently." : undefined}
      />
      {showLeads && <LeadsDashboard />}
      {user.role === "SELLER" && <PendingDocuments />}
      {user.role === "SELLER" && <DueBills />}
    </div>
  );
}
