"use client";
// Loaders ki LIVE list — Buyer ke Transport & Loaders aur Farmer
// ke Loaders page, dono yahi component use karte hain. Saare
// registered loaders database se aate hain (naam, rate/price,
// vehicle, capacity, city, service areas, phone): jo banda Loader
// account bana kar apni price set kare, wo yahan foran dikhta hai.
// Yahi se loader ko seedhi request bhi bheji jati hai, aur apni
// requests ka status (Waiting / Accepted / Rejected) bhi yahi
// dikhta hai. Call button loader ke phone par tel: link hai.
import { useEffect, useState } from "react";
import { fmt } from "@/lib/format";
import StartChatButton from "./StartChatButton";

const REQ_STATUS = {
  pending: { label: "Waiting for Loader", cls: "bg-[#fef3c7] text-[#92400e]" },
  accepted: { label: "Accepted by Loader", cls: "bg-[#dcfce7] text-[#166534]" },
  rejected: { label: "Rejected — job open to other loaders", cls: "bg-[#fee2e2] text-[#991b1b]" },
};

export default function LoaderDirectory({ me }) {
  const [loaders, setLoaders] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({
    loaderId: "",
    crop: "",
    quantityKg: "",
    fromCity: "",
    pickupAddress: "",
    toCity: me?.city || "",
    deliveryAddress: me?.address || "",
  });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadLoaders = () =>
    fetch("/api/loaders")
      .then((r) => r.json())
      .then((d) => setLoaders(d.loaders || []))
      .catch(() => {})
      .finally(() => setLoaded(true));
  const loadRequests = () =>
    fetch("/api/transport-requests")
      .then((r) => r.json())
      .then((d) => setRequests(d.requests || []))
      .catch(() => {});

  useEffect(() => {
    loadLoaders();
    loadRequests();
    // Naya loader / naya rate / request ka jawab bina page reload
    // ke dikhe — halka sa live refresh.
    const t = setInterval(() => {
      loadLoaders();
      loadRequests();
    }, 15000);
    return () => clearInterval(t);
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const chosen = loaders.find((l) => l._id === form.loaderId);
  const estFee = chosen?.ratePerKg && Number(form.quantityKg) > 0 ? chosen.ratePerKg * Number(form.quantityKg) : 0;

  function pickLoader(loader) {
    setForm((f) => ({ ...f, loaderId: loader._id }));
    setMsg(`${loader.name} choose ho gaya — neeche crop aur address likh kar Request bhejein.`);
    document.getElementById("loader-request-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submitRequest(e) {
    e.preventDefault();
    if (!form.loaderId) {
      setMsg("Pehle upar se ek loader choose karein.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/transport-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, quantityKg: Number(form.quantityKg) }),
      });
      const d = await res.json().catch(() => ({}));
      setMsg(res.ok ? d.message || "Request loader ko bhej di gayi hai." : d.error || "Request nahi gayi, dobara try karein.");
      if (res.ok) loadRequests();
    } catch {
      setMsg("Request nahi gayi — server se rabta nahi hua, dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal";

  return (
    <div>
      <p className="mt-1 text-sm text-[#5f7161]">
        Saare registered loaders — har loader ka apna rate hai. Loader choose karke request bhejein ya seedha call karein.
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {loaders.map((l) => (
          <div key={l._id} className="rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 text-sm">
                <p className="font-bold text-[#1a2e1a]">
                  {l.name}
                  {l.verified ? <span className="ml-1.5 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11px] font-bold text-[#166534]">Verified</span> : null}
                </p>
                <p className="text-[#5f7161]">
                  {l.vehicleType || "Vehicle not set"}
                  {l.vehicleCapacityKg ? ` · Capacity ${Number(l.vehicleCapacityKg).toLocaleString()} kg` : ""}
                </p>
                <p className="text-[#5f7161]">
                  {l.city || "City not set"}
                  {l.serviceAreas ? ` · Areas: ${l.serviceAreas}` : ""}
                </p>
                {l.phone ? <p className="text-[#5f7161]">Phone: {l.phone}</p> : null}
                {l.rating > 0 ? <p className="text-xs font-semibold text-[#d97706]">★ {Number(l.rating).toFixed(1)}{l.ratingCount ? ` (${l.ratingCount} reviews)` : ""}</p> : null}
              </div>
              <p className="rounded-full bg-[#f0fdf4] px-3 py-1 text-sm font-extrabold text-[#14532d]">
                {l.ratePerKg ? `Rs. ${l.ratePerKg}/kg` : "Rate not set"}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => pickLoader(l)}
                className="btn-premium rounded-full bg-[#14532d] px-4 py-2 text-sm font-bold text-white"
              >
                Request this Loader
              </button>
              <StartChatButton contact={{ _id: l._id, name: l.name, role: "loader", city: l.city || "" }} myRole={me?.role} label="Message Loader" />
              {l.phone ? (
                <a
                  href={`tel:${String(l.phone).replace(/[^+\d]/g, "")}`}
                  className="btn-premium rounded-full border-2 border-[#14532d] px-4 py-2 text-sm font-bold text-[#14532d]"
                  aria-label={`Call ${l.name}`}
                >
                  Call Loader
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      {!loaded && <p className="mt-3 text-sm text-[#5f7161]">Loaders load ho rahe hain…</p>}
      {loaded && !loaders.length && (
        <p className="mt-3 text-sm text-[#5f7161]">Abhi koi loader registered nahi hai — Loader account bante hi yahan dikhega.</p>
      )}

      <form id="loader-request-form" onSubmit={submitRequest} className="mt-5 space-y-3 rounded-3xl border border-[#e8ece5] p-5" aria-label="Loader request form">
        <h3 className="font-extrabold">Request a Loader</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Loader
            <select required value={form.loaderId} onChange={set("loaderId")} aria-label="Choose loader" className={inputCls}>
              <option value="">Loader choose karein</option>
              {loaders.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name} · {l.city || "—"} · {l.ratePerKg ? `Rs. ${l.ratePerKg}/kg` : "rate not set"}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Crop
            <input required value={form.crop} onChange={set("crop")} placeholder="e.g. Wheat" aria-label="Crop name" className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            Quantity (kg)
            <input required type="number" min="1" value={form.quantityKg} onChange={set("quantityKg")} placeholder="Quantity (kg)" aria-label="Quantity in kg" className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            Pickup City
            <input required value={form.fromCity} onChange={set("fromCity")} placeholder="Crop kahan se uthana hai" aria-label="Pickup city" className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            Pickup Address
            <input value={form.pickupAddress} onChange={set("pickupAddress")} placeholder="Farm / warehouse address" aria-label="Pickup address" className={inputCls} />
          </label>
          <label className="block text-sm font-semibold">
            Delivery City
            <input required value={form.toCity} onChange={set("toCity")} placeholder="Crop kahan pohanchana hai" aria-label="Delivery city" className={inputCls} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Delivery Address
            <input value={form.deliveryAddress} onChange={set("deliveryAddress")} placeholder="Poora delivery address" aria-label="Delivery address" className={inputCls} />
          </label>
        </div>
        {estFee > 0 && (
          <p className="text-sm font-semibold text-[#14532d]">
            Estimated loader fee: {fmt(estFee)} ({fmt(chosen.ratePerKg)}/kg × {Number(form.quantityKg).toLocaleString()} kg)
          </p>
        )}
        {msg && <p role="status" className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{msg}</p>}
        <button type="submit" disabled={busy} className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white disabled:opacity-60">
          {busy ? "Request bhej rahe hain…" : "Send Loader Request"}
        </button>
      </form>

      <h3 className="mt-6 font-extrabold">My Loader Requests</h3>
      <div className="mt-2 space-y-2">
        {requests.map((r) => {
          const st = REQ_STATUS[r.status] || REQ_STATUS.pending;
          return (
            <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4 text-sm">
              <div>
                <p className="font-bold">
                  {r.crop || r.delivery?.crop || "Crop"} · {Number(r.quantityKg || r.delivery?.quantityKg || 0).toLocaleString()} kg → {r.loader?.name || "Loader"}
                </p>
                <p className="text-[#5f7161]">
                  {r.pickupAddress || r.delivery?.pickupAddress || r.delivery?.fromCity || ""} → {r.deliveryAddress || r.delivery?.deliveryAddress || r.delivery?.toCity || ""}
                  {r.fee ? ` · Fee ${fmt(r.fee)}` : ""}
                  {r.delivery?.status ? ` · Delivery: ${String(r.delivery.status).replaceAll("_", " ")}` : ""}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
            </div>
          );
        })}
        {!requests.length && <p className="text-sm text-[#5f7161]">Abhi koi loader request nahi bheji.</p>}
      </div>
    </div>
  );
}
