import { useAuth } from "../../auth/context/AuthContext";


export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div className="space-y-3">

      <h1>Welcome {user.name} {user.role}</h1>


    </div>
  );
}