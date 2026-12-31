import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ClipboardList, RefreshCw } from "lucide-react";
import { getMyDeliveries, getMyOrders } from "../api";
import { EmptyState, ErrorState, LoadingState, PageHeading, StatusBadge } from "../components/ui";
import { useLang } from "../useLang";

export default function MyOrders({ deliveries = false }) {
  const { t, phrase } = useLang();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const load = deliveries ? getMyDeliveries : getMyOrders;
    load()
      .then((rows) => { if (active) setOrders(rows); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [deliveries, refresh]);

  function reload() {
    setOrders(null);
    setError("");
    setRefresh((n) => n + 1);
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!orders) return <LoadingState label={deliveries ? phrase("Loading your deliveries…") : phrase("Loading your orders…")} />;

  return <div className="page-stack">
    <PageHeading title={deliveries ? t.myDeliveries : t.myOrders} action={<button className="button button-secondary" onClick={reload}><RefreshCw size={16} /> {phrase("Refresh")}</button>} />
    <section className="panel">
      {orders.length ? <div className="data-list">
        {orders.map((order) => {
          const content = <>
            <span className="list-main"><strong>{phrase("Order")} #{order.orderId}</strong><small>{phrase(order.crop)} · {phrase(order.village)}</small></span>
            <StatusBadge status={order.status} />
          </>;
          if (deliveries && order.status === "DELIVERED") {
            return <div className="data-list-row" key={order.orderId}>{content}</div>;
          }
          const path = deliveries ? `/agent?order=${order.orderId}` : `/order/${order.orderId}`;
          return <Link className="data-list-row" key={order.orderId} to={path}>
            {content}{deliveries && <span>{phrase("Confirm delivery")}</span>}<ArrowRight className="list-arrow" size={17} />
          </Link>;
        })}
      </div> : <EmptyState icon={ClipboardList} title={deliveries ? phrase("No assigned deliveries yet") : phrase("No orders yet")} description={deliveries ? phrase("Orders appear here when a buyer selects you for delivery.") : phrase("Once you order a lot, you can track its delivery here.")}
        action={!deliveries && <Link className="button button-primary" to="/buyer">{t.marketplace}</Link>} />}
    </section>
  </div>;
}
