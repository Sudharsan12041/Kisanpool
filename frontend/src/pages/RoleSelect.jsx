import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Globe2, MapPin, ShoppingBasket, Sprout, Truck, Weight } from "lucide-react";
import harvest from "../assets/harvest.jpg";
import { useLang } from "../useLang";

const roles = [
  { path: "/farmer/add", label: "farmer", action: "addProduceNav", icon: Sprout },
  { path: "/buyer", label: "buyer", action: "browseLots", icon: ShoppingBasket },
  { path: "/deliveries", label: "deliveryAgent", action: "myDeliveries", icon: Truck },
];

export default function RoleSelect() {
  const { lang, setLang, t, phrase } = useLang();
  return (
    <div className="landing-page" lang={lang}>
      <header className="landing-nav">
        <Link className="brand-lockup" to="/"><span className="brand-mark"><Sprout /></span><strong>KisanPool</strong></Link>
        <label className="language-control"><Globe2 size={16} />
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={phrase("Language")}>
            <option value="en">English</option><option value="hi">हिन्दी</option><option value="ta">தமிழ்</option>
          </select>
        </label>
      </header>
      <main>
        <section className="harvest-banner">
          <img src={harvest} alt="" fetchPriority="high" />
          <div className="harvest-copy">
            <p><MapPin size={16} />{t.region}</p>
            <h1>{t.harvestHeading}</h1>
            <div>{t.harvestIntro}</div>
          </div>
        </section>
        <section className="workspace-picker">
          <h2>{t.chooseRole}</h2>
          <div className="role-grid">
            {roles.map(({ path, label, action, icon: Icon }) => (
              <Link to={path} key={path} className={`role-card role-${label}`}>
                <span className="role-symbol"><Icon size={24} /></span>
                <span className="role-text"><strong>{t[label]}</strong><small>{t[action]}</small></span>
                <ArrowUpRight size={19} />
              </Link>
            ))}
          </div>
        </section>
        <section className="pool-rules">
          <h2>{t.poolRules}</h2>
          <span><MapPin />{t.radius}</span><span><CalendarDays />{t.window}</span><span><Weight />{t.target}</span>
        </section>
      </main>
      <footer className="landing-footer">© 2026 KisanPool</footer>
    </div>
  );
}
