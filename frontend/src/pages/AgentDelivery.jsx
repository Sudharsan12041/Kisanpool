import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ImagePlus } from "lucide-react";
import { useLang } from "../useLang";
import { confirmDelivery } from "../api";
import { PageHeading } from "../components/ui";

const digitsOnly = (value) => value.replace(/\D/g, "");

export default function AgentDelivery() {
  const { t, phrase, errorText } = useLang();
  const [searchParams] = useSearchParams();
  const [orderId, setOrderId] = useState(digitsOnly(searchParams.get("order") || ""));
  const [otp, setOtp] = useState("");
  const [photoUrl, setPhotoUrl] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
  }

  async function handleConfirm(event) {
    event.preventDefault();
    if (!orderId) { setError("Enter the order number."); return; }
    if (otp.length !== 4) { setError("Enter the 4-digit OTP from the buyer."); return; }
    setError("");
    setConfirming(true);
    try {
      await confirmDelivery(orderId, otp);
      setConfirmed(true);
    } catch (requestError) {
      setError(requestError.message.startsWith("Cannot move order") ? "This order has already been delivered." : requestError.message);
    } finally {
      setConfirming(false);
    }
  }

  if (confirmed) {
    return <section className="success-panel"><span className="success-mark"><Check size={26} /></span><p className="eyebrow">{t.orderNumber} #{orderId}</p><h2>{t.verified}</h2><p className="success-copy">{t.deliveryResult}</p><Link className="button button-primary button-large" to="/deliveries">{t.myDeliveries}</Link></section>;
  }

  return (
    <div className="page-stack">
      <PageHeading eyebrow={phrase("DELIVERY WORKSPACE")} title={t.confirmOrder} action={<Link className="button button-secondary" to="/deliveries">{t.myDeliveries}</Link>} description={t.deliveryHint} />
      <div className="content-narrow">
        <form className="panel agent-form" onSubmit={handleConfirm}>
          <div className="panel-heading"><div><p className="eyebrow">{phrase("VERIFY DELIVERY")}</p><h3>{t.confirmOrder}</h3></div></div>
          <label className="field-label"><span>{t.orderNumber}</span><input type="text" inputMode="numeric" value={orderId} onChange={(event) => setOrderId(digitsOnly(event.target.value))} required placeholder={t.orderNumber} className="form-control" /></label>
          <label className="field-label"><span>{t.buyerCode}</span><input type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{4}" maxLength={4} value={otp} onChange={(event) => setOtp(digitsOnly(event.target.value).slice(0, 4))} placeholder="• • • •" className="form-control otp-input" /></label>
          <label className="field-label"><span>{phrase("Delivery photo preview")} <small className="optional-label">{phrase("Optional")}</small></span><span className="upload-field"><ImagePlus size={19} /><span><strong>{photoUrl ? phrase("Change preview photo") : phrase("Preview a photo")}</strong><small>{phrase("The photo stays on this device. KisanPool does not upload it or save it with the order.")}</small><input type="file" accept="image/*" onChange={handlePhoto} /></span></span></label>
          {photoUrl && <img className="delivery-photo-preview" src={photoUrl} alt={phrase("Delivery photo preview")} />}
          {error && <p className="inline-error" role="alert">{errorText(error)}</p>}
          <button type="submit" className="button button-primary button-large form-submit" disabled={confirming}>{confirming ? t.confirming : t.confirmOtp} {!confirming && <Check size={17} />}</button>
          <p className="form-footnote">{phrase("Do not ask for or enter the OTP until the buyer has received the produce.")}</p>
        </form>
      </div>
    </div>
  );
}
