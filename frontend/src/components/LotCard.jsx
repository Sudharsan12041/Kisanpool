import { Link } from "react-router-dom";
import { ArrowUpRight, MapPin, UsersRound } from "lucide-react";
import { useLang } from "../useLang";
import { CropArt, StatusBadge } from "./ui";

export default function LotCard({ lot, canOrder, onOrder, ordering }) {
  const { t, phrase } = useLang();
  const threshold = Number(lot.thresholdKg) || 0;
  const total = Number(lot.totalKg) || 0;
  const percent = threshold ? Math.min(100, (total / threshold) * 100) : 0;
  const remaining = Math.max(0, threshold - total);
  const ready = lot.status === "READY";

  return (
    <article className="lot-card">
      <div className="lot-card-art"><CropArt crop={lot.crop} /><StatusBadge status={lot.status} /></div>
      <div className="lot-card-body">
        <div className="lot-title-row"><div><p className="lot-id">{phrase("Lot")} #{lot.id}</p><h3>{phrase(lot.crop)}</h3></div><Link className="icon-button subtle-icon" to={`/lot/${lot.id}`} aria-label={`${phrase("View lot details")} · ${phrase(lot.crop)}`}><ArrowUpRight size={17} /></Link></div>
        <p className="lot-location"><MapPin size={14} />{phrase(lot.village)}</p>
        <div className="lot-metrics"><span><strong>{total.toLocaleString()}</strong> {phrase("kg pooled")}</span><span><UsersRound size={14} />{lot.farmers} {phrase("farmers")}</span></div>
        <div className="progress-label"><span>{phrase("Pooling progress")}</span><strong>{Math.round(percent)}%</strong></div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${percent}%` }} /></div>
        <p className="lot-hint">{ready ? phrase("This lot is ready for buyers") : `${remaining.toLocaleString()} ${phrase("kg needed to complete this lot")}`}</p>
        {ready && lot.unitPrice != null && <p className="lot-hint">{phrase("Demo sale")} · ₹{lot.unitPrice}/{phrase("kg")} · <strong>₹{(lot.unitPrice * total).toLocaleString("en-IN")} {phrase("total")}</strong></p>}
        <div className="lot-card-footer">
          <div><small>{phrase("Suggested price")}</small><strong>₹{lot.priceMin}–{lot.priceMax}<small> / {phrase("kg")}</small></strong></div>
          <button className={`button ${ready ? "button-primary" : "button-disabled"}`} disabled={!ready || lot.unitPrice == null || !canOrder || ordering} onClick={onOrder}>
            {ordering ? phrase("Placing…") : ready ? t.orderLot : phrase("Pooling")}
          </button>
        </div>
      </div>
    </article>
  );
}
