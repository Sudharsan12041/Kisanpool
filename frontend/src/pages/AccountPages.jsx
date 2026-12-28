import { Bell, Languages, UserRound } from "lucide-react";
import { useLang } from "../useLang";
import { EmptyState, PageHeading } from "../components/ui";

const roleName = {
  farmer: "Farmer",
  buyer: "Buyer",
  agent: "Delivery agent",
};

export function NotificationsPage() {
  return (
    <div className="page-stack">
      <PageHeading eyebrow="UPDATES" title="Notifications" />
      <section className="panel notifications-panel">
        <EmptyState icon={Bell} title="Notifications are unavailable in this demo" description="Open your workspace to see the latest status of your lots, orders or deliveries." />
      </section>
    </div>
  );
}

export function ProfilePage() {
  const role = window.localStorage.getItem("kisanpool-role") || "farmer";
  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR ACCOUNT" title="Profile" />
      <section className="panel profile-panel">
        <div className="profile-large-avatar"><UserRound size={28} /></div>
        <div className="profile-details"><p className="eyebrow">CURRENT WORKSPACE</p><h3>{roleName[role]}</h3></div>
      </section>
    </div>
  );
}

export function SettingsPage() {
  const { lang, setLang } = useLang();
  return (
    <div className="page-stack">
      <PageHeading eyebrow="PREFERENCES" title="Settings" description="Choose how KisanPool appears for this browser." />
      <section className="panel settings-panel">
        <div className="settings-section-head"><span className="settings-icon"><Languages size={19} /></span><div><h3>Language</h3><p>Your selection is saved on this device.</p></div></div>
        <label className="settings-language"><span>Display language</span><select className="form-control" value={lang} onChange={(event) => setLang(event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="ta">தமிழ்</option></select></label>
      </section>
    </div>
  );
}
