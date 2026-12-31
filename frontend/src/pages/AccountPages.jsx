import { Bell, Languages, UserRound } from "lucide-react";
import { useLang } from "../useLang";
import { EmptyState, PageHeading } from "../components/ui";

export function NotificationsPage() {
  const { phrase } = useLang();
  return (
    <div className="page-stack">
      <PageHeading eyebrow={phrase("UPDATES")} title={phrase("Notifications")} />
      <section className="panel notifications-panel">
        <EmptyState icon={Bell} title={phrase("Notifications are unavailable in this demo")} description={phrase("Open your workspace to see the latest status of your lots, orders or deliveries.")} />
      </section>
    </div>
  );
}

export function ProfilePage() {
  const { phrase, t } = useLang();
  const role = window.localStorage.getItem("kisanpool-role") || "farmer";
  return (
    <div className="page-stack">
      <PageHeading eyebrow={phrase("YOUR ACCOUNT")} title={phrase("Profile")} />
      <section className="panel profile-panel">
        <div className="profile-large-avatar"><UserRound size={28} /></div>
        <div className="profile-details"><p className="eyebrow">{phrase("CURRENT WORKSPACE")}</p><h3>{t[role === "agent" ? "deliveryAgent" : role]}</h3></div>
      </section>
    </div>
  );
}

export function SettingsPage() {
  const { lang, setLang, phrase } = useLang();
  return (
    <div className="page-stack">
      <PageHeading eyebrow={phrase("PREFERENCES")} title={phrase("Settings")} description={phrase("Choose how KisanPool appears for this browser.")} />
      <section className="panel settings-panel">
        <div className="settings-section-head"><span className="settings-icon"><Languages size={19} /></span><div><h3>{phrase("Language")}</h3><p>{phrase("Your selection is saved on this device.")}</p></div></div>
        <label className="settings-language"><span>{phrase("Display language")}</span><select className="form-control" value={lang} onChange={(event) => setLang(event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="ta">தமிழ்</option></select></label>
      </section>
    </div>
  );
}
