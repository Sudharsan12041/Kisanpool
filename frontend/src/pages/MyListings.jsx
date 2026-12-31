import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { getMyListings } from "../api";
import { EmptyState, ErrorState, LoadingState, PageHeading, StatusBadge } from "../components/ui";
import { useLang } from "../useLang";

export default function MyListings() {
  const { t, phrase } = useLang();
  const [listings, setListings] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    getMyListings().then((rows) => { if (active) setListings(rows); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [refresh]);

  function reload() {
    setListings(null);
    setError("");
    setRefresh((n) => n + 1);
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!listings) return <LoadingState label={phrase("Loading your produce listings…")} />;
  const totalPayout = listings.reduce((sum, row) => sum + (row.simulatedPayout ?? 0), 0);
  return <div className="page-stack">
    <PageHeading title={t.myListings} description={phrase("Your contributions and the current status of each lot.")}
      action={<Link className="button button-primary" to="/farmer/add">{t.addProduceNav}</Link>} />
    <section className="panel listings-panel">
      {listings.length ? <>
        <div className="panel-heading"><h3>{t.simulatedPayoutTotal}<strong className="payout-total">₹{totalPayout.toLocaleString("en-IN")}</strong></h3><button className="button button-quiet" onClick={reload}><RefreshCw size={15} /> {phrase("Refresh")}</button></div>
        <div className="data-list">{listings.map((listing) =>
          <Link key={listing.id} className="data-list-row" to={`/lot/${listing.lotId}`}>
            <span className="list-main"><strong>{phrase(listing.crop)} · {listing.quantityKg.toLocaleString()} {phrase("kg")}</strong>
              <small>{phrase("Lot")} #{listing.lotId} · {phrase(listing.village)} · {phrase("Harvest")} {listing.harvestDate}</small></span>
            {listing.simulatedPayout != null ? <span className="listing-payout">
              <span>{t.simulatedShare} <strong>₹{listing.simulatedPayout.toLocaleString("en-IN")}</strong></span>
              <span>{listing.quantityKg.toLocaleString("en-IN")} {phrase("kg")} × ₹{listing.unitPrice}/{phrase("kg")}</span>
            </span> : listing.status === "ORDERED" && <span className="listing-payout">{listing.unitPrice == null ? t.priceMissing : t.awaitingDelivery}</span>}
            <StatusBadge status={listing.status === "OPEN" ? "Pooling" : listing.status} />
            <ArrowRight className="list-arrow" size={17} />
          </Link>
        )}</div>
      </> : <EmptyState title={phrase("No produce listed yet")} description={phrase("Add your first harvest to start tracking its lot here.")} />}
    </section>
  </div>;
}
