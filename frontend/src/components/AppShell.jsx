import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  ClipboardList,
  Leaf,
  Map,
  Menu,
  Globe2,
  PackagePlus,
  ShoppingBasket,
  SlidersHorizontal,
  Sprout,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import AccountGate from "./AccountGate";
import { useLang } from "../useLang";

const navigation = {
  farmer: [
    { to: "/farmer/lots", key: "overview", icon: Sprout },
    { to: "/farmer/listings", key: "myListings", icon: ClipboardList },
    { to: "/farmer/add", key: "addProduceNav", icon: PackagePlus },
    { to: "/map", key: "liveMap", icon: Map },
    { to: "/prices", key: "marketPrices", icon: WalletCards },
    { to: "/quality", key: "qualityGrading", icon: Leaf },
  ],
  buyer: [
    { to: "/buyer", key: "marketplace", icon: ShoppingBasket },
    { to: "/orders", key: "myOrders", icon: ClipboardList },
    { to: "/map", key: "liveMap", icon: Map },
    { to: "/prices", key: "marketPrices", icon: WalletCards },
  ],
  agent: [
    { to: "/deliveries", key: "myDeliveries", icon: ClipboardList },
    { to: "/agent", key: "deliveryTasks", icon: PackagePlus },
  ],
};

const titles = {
  "/farmer/lots": "Farmer overview",
  "/farmer/add": "Add produce",
  "/buyer": "Explore marketplace",
  "/agent": "Delivery workspace",
  "/map": "Live pooling map",
  "/prices": "Market prices",
  "/quality": "Quality grading",
  "/notifications": "Notifications",
  "/profile": "Profile",
  "/settings": "Settings",
};

export default function AppShell({ role: suppliedRole }) {
  const requestedRole = suppliedRole || window.localStorage.getItem("kisanpool-role") || "farmer";
  const role = navigation[requestedRole] ? requestedRole : "farmer";
  const { lang, setLang, t } = useLang();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (suppliedRole) window.localStorage.setItem("kisanpool-role", suppliedRole);
  }, [suppliedRole]);
  const title =
    location.pathname.startsWith("/order/") ? "Order tracking" :
      location.pathname.startsWith("/lot/") ? "Pooling lot details" :
        location.pathname === "/farmer/listings" ? t.myListings :
        location.pathname === "/deliveries" ? t.myDeliveries :
          location.pathname === "/orders" ? t.myOrders : titles[location.pathname] || "KisanPool";
  const roleLabel = role === "agent" ? t.deliveryAgent : role === "buyer" ? t.buyer : t.farmer;

  function closeMobile() {
    setMobileOpen(false);
  }

  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={closeMobile} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <Link className="brand-lockup" aria-label="KisanPool" to="/" onClick={closeMobile}>
          <span className="brand-mark"><Leaf size={21} strokeWidth={2.2} /></span>
          <span className="brand-copy"><strong>KisanPool</strong></span>
        </Link>
        <button className="mobile-close" aria-label="Close menu" onClick={closeMobile}><X size={19} /></button>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label={`${roleLabel} navigation`}>
          {navigation[role].map(({ to, key, icon: Icon }) => (
            <NavLink
              key={to}
              aria-label={t[key]}
              title={t[key]}
              to={to}
              onClick={closeMobile}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Icon size={19} />
              <span>{t[key]}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-divider" />
          <NavLink aria-label={t.notifications} title={t.notifications} to="/notifications" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <Bell size={19} /><span>{t.notifications}</span>
          </NavLink>
          <NavLink aria-label={t.profile} title={t.profile} to="/profile" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <UserRound size={19} /><span>{t.profile}</span>
          </NavLink>
          <NavLink aria-label={t.settings} title={t.settings} to="/settings" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <SlidersHorizontal size={19} /><span>{t.settings}</span>
          </NavLink>
          <Link to="/" className="sidebar-role" aria-label="Switch workspace" title="Switch workspace">
            <span className="role-avatar"><Leaf size={16} /></span>
            <span className="role-copy"><strong>{roleLabel}</strong><small>Switch workspace</small></span>
            <ArrowLeftRight size={16} />
          </Link>
        </div>
        <button className="collapse-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="mobile-menu" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
            <div>
              <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span><span>{title}</span></div>
              <h1>{title}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="language-control" aria-label="Select language">
              <Globe2 size={15} />
              <select value={lang} onChange={(event) => setLang(event.target.value)}>
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="ta">தமிழ்</option>
              </select>
              <ChevronDown size={14} />
            </label>
            <Link to="/notifications" className="icon-button notification-button" aria-label="Notifications"><Bell size={19} /></Link>
            <Link to="/profile" className="topbar-profile">
              <span className="profile-avatar">{roleLabel.charAt(0)}</span>
              <span className="profile-label"><strong>{roleLabel}</strong><small>Workspace</small></span>
              <ChevronDown size={15} />
            </Link>
            <Link to="/" className="help-button" aria-label="Switch role"><ArrowLeftRight size={18} /></Link>
          </div>
        </header>
        <main className="page-content"><AccountGate key={role} role={role}><Outlet /></AccountGate></main>
        <footer className="app-footer">
          <span>© 2026 KisanPool</span>
          <span>Built for a fairer harvest <Leaf size={13} /></span>
        </footer>
      </div>
    </div>
  );
}
