import { LogOut } from "lucide-react";
import { errorMessage } from "../../../lib/errorMessage";
import { useLogout } from "../../auth/hooks/useLogout";
import AccountCard from "../components/AccountCard";
import PasswordForm from "../components/PasswordForm";
import ProfileForm from "../components/ProfileForm";
import ProfileHeader from "../components/ProfileHeader";
import { plainButton } from "../components/styles";
import { useProfile } from "../hooks/useAccount";
import Loading from "../../../components/ui/Loading";

export default function ProfilePage() {
  const { data: profile, isPending, error, refetch } = useProfile();
  const logout = useLogout();

  return (
    <div className="space-y-4">
      {isPending && <Loading label="Loading your profile..." />}
      {!profile && error && (
        <div role="alert" className="p-4">
          <p className="text-red-600">{errorMessage(error, "Couldn't load your profile.")}</p>
          <button type="button" onClick={() => refetch()} className={`mt-3 ${plainButton}`}>Try again</button>
        </div>
      )}
      {profile && <ProfileHeader profile={profile} />}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {profile && <ProfileForm profile={profile} />}
        <div className="space-y-4">
          <PasswordForm />
          <AccountCard title="Logout" text="Ends your session on this device.">
            <button type="button" onClick={logout} className={`${plainButton} text-red-600`}>
              <LogOut size={18} aria-hidden="true" /> Logout
            </button>
          </AccountCard>
        </div>
      </div>
    </div>
  );
}
