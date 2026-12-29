import { useAuth } from "../../auth/context/AuthContext";
import DueBills from "../../seller/bills/components/DueBills";


export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div className="space-y-3">

      <h1>Welcome {user.name} {user.role}</h1>
      {user.role === "SELLER" && <DueBills />}


    </div>
  );
}