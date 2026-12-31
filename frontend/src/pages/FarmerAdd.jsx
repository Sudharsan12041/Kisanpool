import catalog from "../crops.json";
import { matchCrop } from "../cropMatcher";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Mic, Sprout } from "lucide-react";
import { useLang } from "../useLang";
import { createListing } from "../api";

const VILLAGES = [
  "Coimbatore", "Peelamedu", "Singanallur", "Vadavalli",
  "Saravanampatti", "Mettupalayam", "Pollachi", "Tiruppur",
];
const inputClass = "form-control";

export default function FarmerAdd() {
  const { t, lang, phrase, errorText } = useLang();
  const [form, setForm] = useState({
    crop: "Tomato",
    quantityKg: "",
    location: "Coimbatore",
    harvestDate: "",
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [cropQuery, setCropQuery] = useState("");
  const suggestion = cropQuery.trim() && matchCrop(cropQuery);

  function chooseCrop(crop) {
    setForm(previous => ({ ...previous, crop }));
    setCropQuery("");
  }

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  function startListening() {
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = `${lang}-IN`;
    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript;
      const village = VILLAGES.find((name) => spoken.toLowerCase().includes(name.toLowerCase()) || spoken.includes(phrase(name)));
      if (village) {
        setForm((previous) => ({ ...previous, location: village }));
        setError("");
      } else {
        setError("Village not recognized. Choose a location from the list.");
      }
    };
    recognition.onerror = () => setError("Could not hear you. Please try again.");
    recognition.start();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      setResult(await createListing(form));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <section className="success-panel">
        <span className="success-mark"><Check size={26} /></span>
        <p className="eyebrow">{phrase("LISTING ADDED")}</p>
        <h2>{phrase("Your harvest is in the pool.")}</h2>
        <p className="success-copy">{form.quantityKg} {phrase("kg")} · {phrase(form.crop)} · {phrase("Lot")} <strong>#{result.lotId}</strong> · {result.totalKg.toLocaleString()} {phrase("kg")} · {phrase(result.status === "READY" ? "Ready" : "Pooling")}</p>
        <Link className="button button-primary button-large" to="/farmer/listings">{t.myListings} <ArrowRight size={17} /></Link>
        <button className="text-button" onClick={() => setResult(null)}>{phrase("Add another listing")}</button>
      </section>
    );
  }

  return (
    <div className="content-narrow">
      <Link to="/farmer/lots" className="back-link"><ArrowLeft size={16} /> {phrase("Back to overview")}</Link>
      <div className="form-page-intro">
        <span className="section-icon"><Sprout size={21} /></span>
        <p className="eyebrow">{phrase("FARMER WORKSPACE")}</p>
        <h2>{phrase("Bring your harvest to market.")}</h2>
        <Link className="back-link" to="/farmer/listings">{t.myListings} <ArrowRight size={15} /></Link>
        <p>{phrase("Share your produce details and we’ll match it with nearby farmers growing the same crop.")}</p>
      </div>
      <form className="form-panel" onSubmit={handleSubmit}>
        <div className="form-section-title"><span>01</span><div><strong>{phrase("Produce details")}</strong><small>{phrase("Tell us what you’re ready to harvest")}</small></div></div>
        <label className="field-label"><span>{phrase("Find a crop by name")}</span>
          <input className={inputClass} value={cropQuery} maxLength={48} placeholder="Tomato · टमाटर · தக்காளி"
            onChange={event => { setCropQuery(event.target.value); setForm(previous => ({ ...previous, crop: "" })); }} />
        </label>
        <div aria-live="polite">{cropQuery.trim() && (suggestion
          ? <button type="button" className="button button-secondary" onClick={() => chooseCrop(suggestion)}>
              {phrase("Select suggested crop")} · {phrase(suggestion)}
            </button>
          : <small>{phrase("No clear match. Choose a crop below.")}</small>)}</div>
        <label className="field-label"><span>{t.crop}</span>
          <select name="crop" value={form.crop} required onChange={event => chooseCrop(event.target.value)} className={inputClass}>
            <option value="" disabled>{phrase("Choose a crop")}</option>
            {Object.keys(catalog).map((name) => <option key={name} value={name}>{phrase(name)}</option>)}
          </select>
        </label>
        <label className="field-label"><span>{t.quantityKg}</span>
          <div className="input-suffix"><input type="number" name="quantityKg" value={form.quantityKg} onChange={handleChange} required min="1" max="100000" placeholder={phrase("e.g. 250")} className={inputClass} /><span>{phrase("kg")}</span></div>
        </label>
        <div className="form-section-title form-section-spaced"><span>02</span><div><strong>{phrase("Harvest & location")}</strong><small>{phrase("Help us find the right nearby pool")}</small></div></div>
        <label className="field-label"><span>{t.location}</span>
          <div className="location-field">
            <select name="location" value={form.location} onChange={handleChange} required className={inputClass}>
              {VILLAGES.map((village) => <option key={village} value={village}>{phrase(village)}</option>)}
            </select>
            {SpeechRecognition && <button type="button" className="icon-button mic-button" onClick={startListening} aria-label={phrase("Select village using voice")}><Mic size={18} /></button>}
          </div>
          <small className="field-note">{phrase("Choose one of the mapped locations so your produce can join a nearby lot.")}</small>
        </label>
        <label className="field-label"><span>{t.harvestDate}</span>
          <input type="date" name="harvestDate" value={form.harvestDate} onChange={handleChange} required className={inputClass} />
        </label>
        {error && <p className="inline-error" role="alert">{errorText(error)}</p>}
        <button type="submit" disabled={loading} className="button button-primary button-large form-submit">
          {loading ? phrase("Adding your produce…") : phrase("Add produce to pool")} {!loading && <ArrowRight size={17} />}
        </button>
        <p className="form-footnote">{phrase("By submitting, your listing will be grouped with nearby produce of the same crop and harvest date.")}</p>
      </form>
    </div>
  );
}
