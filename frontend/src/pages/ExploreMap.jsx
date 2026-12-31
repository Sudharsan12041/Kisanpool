import { useLang } from "../useLang";
import catalog from "../crops.json";
import { useEffect, useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import PoolingMap from "../components/map/PoolingMap";
import { getLots } from "../api";
import { EmptyState, ErrorState, LoadingState, PageHeading, StatusBadge } from "../components/ui";

export default function ExploreMap() {
  const { phrase } = useLang();
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [selectedLot, setSelectedLot] = useState(null);

  useEffect(() => {
    let active = true;
    getLots()
      .then((data) => { if (active) { setLots(data); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const mappedLots = useMemo(() => lots.filter((lot) =>
    Number.isFinite(Number(lot.latitude)) &&
    Number.isFinite(Number(lot.longitude)) &&
    lot.latitude !== null && lot.longitude !== null
  ), [lots]);
  const filteredLots = useMemo(() => mappedLots.filter((lot) => {
    if (category === "ready" && lot.status !== "READY") return false;
    if (category === "pooling" && lot.status !== "OPEN") return false;
    return `${lot.crop} ${phrase(lot.crop)} ${lot.village} ${phrase(lot.village)} ${lot.id}`.toLowerCase().includes(search.trim().toLowerCase());
  }), [mappedLots, category, search, phrase]);

  if (loading) return <LoadingState label={phrase("Loading mapped pooling lots…")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="page-stack map-page-stack">
      <PageHeading eyebrow={phrase("KISANPOOL NETWORK")} title={phrase("See the harvest coming together.")} description={phrase("Explore pooled produce at the coordinates stored for each lot.")} />
      {mappedLots.length ? (
        <section className="map-workspace">
          <aside className="map-sidebar">
            <div className="map-sidebar-heading"><div><p className="eyebrow">{phrase("LIVE NETWORK")}</p><h3>{phrase("Pooling locations")}</h3></div><span className="map-count">{filteredLots.length}</span></div>
            <label className="search-field map-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={phrase("Search crop or village")} aria-label={phrase("Search mapped lots")} /></label>
            <div className="map-filters" role="group" aria-label={phrase("Filter map by status")}>
              {[["all", "All lots"], ["ready", "Ready"], ["pooling", "Pooling"]].map(([value, label]) => <button key={value} className={category === value ? "map-filter active" : "map-filter"} onClick={() => setCategory(value)}>{phrase(label)}</button>)}
            </div>
            <div className="map-lot-list">
              {filteredLots.map((lot) => <button key={lot.id} className={`map-lot-item ${selectedLot === lot.id ? "selected" : ""}`} onClick={() => setSelectedLot(lot.id)}>
                <span className="map-list-emoji">{catalog[lot.crop]?.emoji || "🌿"}</span>
                <span className="map-list-copy"><strong>{phrase(lot.crop)}</strong><small><MapPin size={12} />{phrase(lot.village)} · {Number(lot.totalKg).toLocaleString()} {phrase("kg")}</small></span>
                <StatusBadge status={lot.status} />
              </button>)}
              {!filteredLots.length && <p className="map-list-empty">{phrase("No lots match this search or filter.")}</p>}
            </div>
            <div className="map-legend"><span><i className="legend-dot legend-green" />{phrase("Ready to order")}</span><span><i className="legend-dot legend-lime" />{phrase("Pooling")}</span></div>
          </aside>
          {filteredLots.length ? <PoolingMap lots={filteredLots} selectedLot={selectedLot} onSelectLot={setSelectedLot} /> : <div className="map-no-results"><EmptyState title={phrase("No locations match")} description={phrase("Change your search or choose a different status filter.")} /></div>}
        </section>
      ) : (
        <div className="panel"><EmptyState icon={MapPin} title={phrase("No mapped locations available")} description={phrase("Lots appear here when they have a mapped location.")} /></div>
      )}
      <p className="map-attribution-note">{phrase("Map tiles © OpenStreetMap contributors. Pins show pooled lot locations.")}</p>
    </div>
  );
}
