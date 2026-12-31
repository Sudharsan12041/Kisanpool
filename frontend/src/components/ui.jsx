import { useLang } from "../useLang";
import catalog from "../crops.json";
import { ArrowUpRight, MapPin, Sprout } from "lucide-react";

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, note, icon: Icon = Sprout, tone = "green" }) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={19} /></span></div>
      <div className="stat-value">{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </article>
  );
}

export function StatusBadge({ status }) {
  const { phrase } = useLang();
  const normalized = (status || "UNKNOWN").toLowerCase().replaceAll("_", " ");
  return <span className={`status-badge status-${(status || "unknown").toLowerCase()}`}>{phrase(normalized === "escrow held" ? "Payment held" : normalized.charAt(0).toUpperCase() + normalized.slice(1))}</span>;
}

export function CropArt({ crop, compact = false }) {
  return <div className={`crop-art crop-${crop?.toLowerCase()} ${compact ? "crop-art-compact" : ""}`} aria-hidden="true"><span>{catalog[crop]?.emoji || "🌿"}</span></div>;
}

export function EmptyState({ icon: Icon = Sprout, title, description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon size={25} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "Loading your data…" }) {
  const { phrase } = useLang();
  return <div className="loading-state"><span className="spinner" />{phrase(label)}</div>;
}

export function ErrorState({ message, onRetry }) {
  const { phrase, errorText } = useLang();
  return (
    <div className="error-state" role="alert">
      <div><strong>{phrase("We couldn’t load this data")}</strong><p>{errorText(message)}</p></div>
      {onRetry && <button className="button button-secondary" onClick={onRetry}>{phrase("Try again")} <ArrowUpRight size={15} /></button>}
    </div>
  );
}

export function LocationText({ children }) {
  const { phrase } = useLang();
  return <span className="location-text"><MapPin size={14} />{children || phrase("Location not available")}</span>;
}
