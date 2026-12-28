import { useLang } from "../useLang";
import catalog from "../crops.json";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, PackageCheck, PackagePlus, RefreshCw, Sprout, Truck } from "lucide-react";
import { getLots } from "../api";
import { EmptyState, ErrorState, LoadingState, PageHeading, StatCard, StatusBadge } from "../components/ui";

export default function FarmerLots() {
  const { phrase } = useLang();
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    getLots()
      .then((data) => { if (active) { setLots(data); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  function reloadLots() {
    setLoading(true);
    setRefreshKey((key) => key + 1);
  }

  const summary = useMemo(() => ({
    totalKg: lots.reduce((sum, lot) => sum + Number(lot.totalKg || 0), 0),
    active: lots.filter((lot) => lot.status === "OPEN").length,
    ready: lots.filter((lot) => lot.status === "READY").length,
    ordered: lots.filter((lot) => lot.status === "ORDERED").length,
  }), [lots]);
  const activeLots = lots.filter((lot) => lot.status !== "ORDERED");

  if (loading) return <LoadingState label="Loading the pooling network…" />;
  if (error) return <ErrorState message={error} onRetry={reloadLots} />;

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="FARMER WORKSPACE"
        title="Good things grow together."
        description="View pooled produce across the network."
        action={<Link to="/farmer/add" className="button button-primary"><PackagePlus size={17} /> Add produce</Link>}
      />
      <div className="stats-grid">
        <StatCard label="Produce in network" value={`${summary.totalKg.toLocaleString()} kg`} note={`${lots.length} active and completed lots`} icon={Sprout} />
        <StatCard label="Pooling lots" value={summary.active} note="Still gathering produce" icon={Truck} tone="lime" />
        <StatCard label="Ready for buyers" value={summary.ready} note="Full lots available to order" icon={PackageCheck} tone="blue" />
        <StatCard label="Ordered lots" value={summary.ordered} note="Reserved by buyers" icon={Sprout} tone="amber" />
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div><p className="eyebrow">POOLING ACTIVITY</p><h3>Lots across the network</h3></div>
          <button className="button button-quiet" onClick={reloadLots}><RefreshCw size={15} /> {phrase("Refresh")}</button>
        </div>
        {activeLots.length ? (
          <div className="data-list">
            {activeLots.map((lot) => {
              const progress = lot.thresholdKg ? Math.min(100, (lot.totalKg / lot.thresholdKg) * 100) : 0;
              return (
                <Link to={`/lot/${lot.id}`} className="data-list-row" key={lot.id}>
                  <span className="list-crop-icon">{catalog[lot.crop]?.emoji || "🌿"}</span>
                  <span className="list-main"><strong>{phrase(lot.crop)} · {lot.village}</strong><small>{phrase("Lot")} #{lot.id} · {lot.farmers} contributing farmers</small></span>
                  <span className="list-progress"><span className="progress-track"><span className="progress-fill" style={{ width: `${progress}%` }} /></span><small>{lot.totalKg.toLocaleString()} / {lot.thresholdKg.toLocaleString()} kg</small></span>
                  <StatusBadge status={lot.status} />
                  <ArrowRight className="list-arrow" size={17} />
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState title="No open pooling lots yet" description="Add your produce to start or join a nearby pool." action={<Link className="button button-primary" to="/farmer/add">Add produce</Link>} />
        )}
      </section>
      <Link className="back-link" to="/farmer/listings">View my listings <ArrowRight size={16} /></Link>
    </div>
  );
}
