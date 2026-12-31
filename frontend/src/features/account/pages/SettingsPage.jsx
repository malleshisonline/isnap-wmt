import { useSyncExternalStore } from "react";
import { useTheme } from "../../../app/providers/ThemeProvider";
import Switch from "../../../components/ui/Switch";
import {
  areNotificationsOn, isSoundOn, setNotificationsOn, setSoundOn, subscribeToSettings,
} from "../../notifications/utils/sound";
import AccountCard from "../components/AccountCard";

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const notifications = useSyncExternalStore(subscribeToSettings, areNotificationsOn);
  const sound = useSyncExternalStore(subscribeToSettings, isSoundOn);

  return (
    <div className="max-w-3xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-muted">These settings are saved in this browser.</p>
      </header>
      <AccountCard title="Notifications">
        <div className="-my-4 divide-y divide-line">
          <Switch
            label="Notifications"
            text="Show the number of new notifications. When this is off, they are still saved on the Notifications page."
            checked={notifications}
            onChange={setNotificationsOn}
          />
          <Switch
            label="Notification sound"
            text="Play a short sound when something new arrives."
            checked={notifications && sound}
            disabled={!notifications}
            onChange={setSoundOn}
          />
        </div>
      </AccountCard>
      <AccountCard title="Appearance">
        <div className="-my-4">
          <Switch label="Dark theme" text="Use dark colours on every page." checked={theme === "dark"} onChange={toggleTheme} />
        </div>
      </AccountCard>
    </div>
  );
}
