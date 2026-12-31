import { isSalesEmployee } from "../../../config/navigation";
import { useAuth } from "../../auth/context/AuthContext";
import { usePermissions } from "../../auth/hooks/usePermissions";
import SellerDashboard from "../../seller/dashboard/components/SellerDashboard";
import LeadsDashboard from "../components/LeadsDashboard";
import WelcomeBanner from "../components/WelcomeBanner";

export default function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  if (user.role === "SELLER") return <SellerDashboard />;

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
    </div>
  );
}
