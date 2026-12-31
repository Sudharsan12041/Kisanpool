import { useLang } from "../useLang";
import catalog from "../crops.json";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Check, Clock3, MapPin, Package, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { getOrderStatus } from "../api";
import { ErrorState, LoadingState, PageHeading, StatusBadge } from "../components/ui";

const stages = [
  { status: "ORDER_CREATED", title: "Order created", detail: "The order was accepted by KisanPool.", icon: Package },
  { status: "ESCROW_HELD", title: "Payment held", detail: "Payment hold is simulated in this demo.", icon: ShieldCheck },
  { status: "PICKUP_SCHEDULED", title: "Pickup scheduled", detail: "Pickup has been scheduled.", icon: Clock3 },
  { status: "DELIVERED", title: "Delivered", detail: "Buyer OTP verified by the delivery agent.", icon: Truck },
  { status: "PAYMENT_RELEASED", title: "Payment released", detail: "Farmers can see their simulated shares in My Listings after delivery.", icon: ShieldCheck },
];
const statusIndex = Object.fromEntries(stages.map((stage, index) => [stage.status, index]));
statusIndex.GRADED = statusIndex.DELIVERED; // Older orders already completed delivery.
statusIndex.ORDER_PLACED = statusIndex.ORDER_CREATED;

export default function OrderStatus() {
  const { t, phrase } = useLang();
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    getOrderStatus(orderId)
      .then((data) => { if (active) { setOrder(data); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId, refreshKey]);

  function refreshStatus() {
    setLoading(true);
    setRefreshKey((key) => key + 1);
  }

  if (loading) return <LoadingState label={phrase("Refreshing order status…")} />;
  if (error) return <ErrorState message={error} onRetry={refreshStatus} />;

  const currentIndex = statusIndex[order.status] ?? -1;
  const delivered = currentIndex >= statusIndex.DELIVERED;
  return (
    <div className="page-stack">
      <PageHeading eyebrow={`${t.orderNumber} #${order.orderId}`} title={phrase("Your order, at a glance.")} description={`${phrase("Lot")} #${order.lotId}`} action={<StatusBadge status={order.status} />} />
      <div className="order-detail-grid">
        <section className="panel order-summary-panel">
          <div className="panel-heading"><div><p className="eyebrow">{phrase("ORDER SUMMARY")}</p><h3>{phrase(order.crop || "Produce order")}</h3></div><span className="order-crop-emoji">{catalog[order.crop]?.emoji || "🌿"}</span></div>
          <div className="order-facts">
            <div><small>{phrase("Quantity")}</small><strong>{order.quantityKg?.toLocaleString?.() ?? order.quantityKg} {phrase("kg")}</strong></div>
            <div><small>{phrase("Agreed sale price")}</small><strong>{order.unitPrice != null ? `₹${order.unitPrice} / ${phrase("kg")}` : phrase("Price was not recorded")}</strong></div>
            {order.totalPrice != null && <div><small>{phrase("Demo order total")}</small><strong>₹{order.totalPrice.toLocaleString("en-IN")}</strong></div>}
            <div><small>{phrase("Harvest date")}</small><strong>{order.harvestDate || phrase("Not provided")}</strong></div>
            <div><small>{phrase("Pickup location")}</small><strong><MapPin size={14} />{phrase(order.village || "Not provided")}</strong></div>
          </div>
          {!delivered && (
            <div className="otp-card"><span className="otp-shield"><ShieldCheck size={19} /></span><div><small>{phrase("Share this OTP with your assigned agent")}</small><strong>{order.otp}</strong><span>{phrase("Only provide this code when your produce arrives.")}</span></div></div>
          )}
          {delivered && <div className="delivered-note"><Check size={17} /> {phrase("Delivery verified. The OTP is hidden after delivery.")}</div>}
          <div className="order-help-links"><Link to="/orders">{phrase("My orders")} <ArrowRight size={15} /></Link><button onClick={refreshStatus}><RefreshCw size={14} /> {phrase("Refresh status")}</button></div>
        </section>
        <section className="panel timeline-panel">
          <div className="panel-heading"><div><p className="eyebrow">{phrase("ORDER JOURNEY")}</p><h3>{phrase("Delivery progress")}</h3></div></div>
          <ol className="order-timeline">
            {stages.map((stage, index) => {
              if (stage.status === "PICKUP_SCHEDULED" && order.status !== stage.status) return null;
              if (index > statusIndex.DELIVERED && index > currentIndex) return null;
              const isDone = currentIndex >= 0 && index < currentIndex;
              const isCurrent = index === currentIndex;
              const Icon = stage.icon;
              return <li key={stage.status} className={`order-timeline-item ${isDone ? "done" : ""} ${isCurrent ? "current" : ""}`}>
                <span className="timeline-icon">{isDone ? <Check size={16} /> : <Icon size={16} />}</span>
                <span className="timeline-copy"><strong>{phrase(stage.title)}</strong><small>{phrase(stage.detail)}</small></span>
                {isCurrent && <span className="timeline-now">{phrase("CURRENT")}</span>}
              </li>;
            })}
          </ol>
          <p className="timeline-disclaimer">{phrase("Delivery confirmation makes each farmer’s simulated share available in My Listings when the sale price was recorded.")}</p>
        </section>
      </div>
    </div>
  );
}
