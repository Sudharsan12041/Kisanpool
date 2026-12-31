import { useLang } from "../../useLang";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { Marker, Popup, useMap } from "react-leaflet";
import { StatusBadge } from "../ui";

import catalog from "../../crops.json";

export default function MapMarker({ lot, onSelectLot }) {
  const { phrase } = useLang();
  const map = useMap();
  const icon = useMemo(() => L.divIcon({
    className: `lot-marker-icon marker-${String(lot.status).toLowerCase()}`,
    html: `<span class="marker-pin"><span class="marker-emoji">${catalog[lot.crop]?.emoji || "🌿"}</span></span>`,
    iconSize: [42, 48],
    iconAnchor: [21, 43],
    popupAnchor: [0, -39],
  }), [lot.crop, lot.status]);

  return (
    <Marker title={phrase(lot.crop)} position={[Number(lot.latitude), Number(lot.longitude)]} icon={icon} eventHandlers={{ click: () => onSelectLot?.(lot.id) }}>
      <Popup closeButton={false}>
        <div className="map-popup">
          <button className="leaflet-popup-close-button" aria-label={phrase("Close popup")} onClick={() => map.closePopup()}>×</button>
          <span className="popup-lot-id">{phrase("Lot")} #{lot.id}</span>
          <strong>{phrase(lot.crop)} · {phrase(lot.village)}</strong>
          <span>{Number(lot.totalKg).toLocaleString()} {phrase("kg")} · ₹{lot.priceMin}–{lot.priceMax}/{phrase("kg")}</span>
          <StatusBadge status={lot.status} />
          <Link to={`/lot/${lot.id}`}>{phrase("View lot details")} →</Link>
        </div>
      </Popup>
    </Marker>
  );
}
