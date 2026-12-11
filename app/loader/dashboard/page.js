// Loader portal — ORIGINAL preview wala: stat cards, Delivery Jobs
// (Accept → Picked Up → On The Way → Delivered, live location),
// My Deliveries, Earnings, Rates & Vehicle card.
// Upar se: Transport Requests (Buyer/Farmer ne khaas is loader ko
// request bheji ho to yahan Accept/Reject) aur My Rates & Vehicle
// mein apni price/vehicle/city/areas/phone set karne ka form —
// save hote hi rate Buyer aur Farmer ki loader list mein live
// dikhta hai.
// Fully English.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import ChatPanel from "@/components/ChatPanel";
import StartChatButton from "@/components/StartChatButton";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/loader/dashboard", label: "Available Jobs", icon: "clipboard" },
  { href: "/loader/dashboard#requests", label: "Transport Requests", icon: "inbox" },
  { href: "/loader/dashboard#mine", label: "My Deliveries", icon: "truck" },
  { href: "/loader/dashboard#earnings", label: "Earnings", icon: "wallet" },
  { href: "/loader/dashboard#messages", label: "Messages", icon: "chat" },
  { href: "/loader/dashboard#rates", label: "My Rates & Vehicle", icon: "gauge" },
];
const NEXT = { accepted: "picked_up", picked_up: "on_the_way", on_the_way: "delivered" };
const LABEL = { picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };
const STATUS = { available: "Available Job", accepted: "Accepted", picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };

function JobRow({ d, onAdvance }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
      <div className="text-sm">
        <p className="font-bold">{d.crop} · {d.quantityKg.toLocaleString()} kg</p>
        <p className="text-[#5f7161]">Pickup: {d.pickupAddress || d.fromCity} → Deliver: {d.deliveryAddress || d.toCity}</p>
        <p className="text-xs font-semibold text-[#14532d]">Status: {STATUS[d.status] || d.status}{d.currentLocation ? ` · 📍 ${d.currentLocation}` : ""}{d.fee ? ` · Fee ${fmt(d.fee)}` : ""}</p>
      </div>
      {(d.status === "available" || NEXT[d.status]) && (
        <button type="button" onClick={() => onAdvance(d)} className="btn-premium rounded-full bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
          {d.status === "available" ? "Accept Job" : LABEL[NEXT[d.status]]}
        </button>
      )}
    </div>
  );
}

export default function LoaderDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestMsg, setRequestMsg] = useState("");
  const [profile, setProfile] = useState(null);
  const [profileMsg, setProfileMsg] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const load = () => fetch("/api/deliveries").then((r) => r.json()).then((d) => setDeliveries(d.deliveries || [])).catch(() => {});
  const loadRequests = () => fetch("/api/transport-requests").then((r) => r.json()).then((d) => setRequests(d.requests || [])).catch(() => {});
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      setMe(d.user);
      if (d.user) {
        setProfile({
          name: d.user.name || "",
          ratePerKg: d.user.ratePerKg || "",
          vehicleType: d.user.vehicleType || "",
          vehicleCapacityKg: d.user.vehicleCapacityKg || "",
          city: d.user.city || "",
          serviceAreas: d.user.serviceAreas || "",
          phone: d.user.phone || "",
          address: d.user.address || "",
        });
      }
    });
    load();
    loadRequests();
    const t = setInterval(() => { load(); loadRequests(); }, 15000);
    return () => clearInterval(t);
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const mine = deliveries.filter((d) => d.loader === me._id);
  // Open Jobs: jo job kisi loader ko assign nahi, ya khaas mujhe
  // bheji gayi hai aur abhi available hai. Doosre loader ki job
  // yahan nahi dikhti.
  const openJobs = deliveries.filter((d) => d.status === "available" && (!d.loader || d.loader === me._id));
  const pendingRequests = requests.filter((r) => r.status === "pending");
  const done = mine.filter((d) => d.status === "delivered");
  const earned = done.reduce((s, d) => s + (d.fee || 0), 0);
  async function advance(d) {
    const status = d.status === "available" ? "accepted" : NEXT[d.status];
    if (!status) return;
    await fetch("/api/deliveries", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deliveryId: d._id, status }) });
    load();
    loadRequests();
  }
  async function answerRequest(requestId, action) {
    const res = await fetch("/api/transport-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, action }),
    });
    const d = await res.json().catch(() => ({}));
    setRequestMsg(res.ok ? d.message || "Jawab bhej diya gaya." : d.error || "Jawab nahi gaya, dobara try karein.");
    loadRequests();
    load();
  }
  const setP = (k) => (e) => setProfile((f) => ({ ...f, [k]: e.target.value }));
  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/loaders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          ratePerKg: Number(profile.ratePerKg) || 0,
          vehicleCapacityKg: Number(profile.vehicleCapacityKg) || 0,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.user) {
        setMe(d.user);
        setProfileMsg(d.message || "Profile save ho gayi.");
      } else {
        setProfileMsg(d.error || "Profile save nahi hui, dobara try karein.");
      }
    } catch {
      setProfileMsg("Profile save nahi hui — server se rabta nahi hua.");
    } finally {
      setSavingProfile(false);
    }
  }
  const inputCls = "mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal";
  return (
    <PortalShell user={me} nav={NAV} title="Available Jobs" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open Jobs" value={openJobs.length} hint="Waiting for a loader" />
        <StatCard label="New Requests" value={pendingRequests.length} hint="Buyer/Farmer ne aapko choose kiya" />
        <StatCard label="My Deliveries" value={mine.length} hint="Jobs you accepted" />
        <StatCard label="My Rate" value={me.ratePerKg ? `Rs. ${me.ratePerKg}/kg` : "Not set"} hint={me.vehicleType || "Set your vehicle in My Rates & Vehicle"} />
      </div>

      {!me.ratePerKg && (
        <p className="mt-4 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[13px] font-semibold text-[#92400e]" role="note">
          Apni price abhi set nahi hai — <a href="#rates" className="font-bold underline">My Rates &amp; Vehicle</a> mein rate, vehicle aur city set karein, phir Buyer aur Farmer aapko price ke saath dekhenge aur request bhej sakenge.
        </p>
      )}

      <h3 className="mt-6 font-extrabold">Open Jobs — Delivery Jobs</h3>
      <p className="mt-1 text-sm text-[#5f7161]">Buyer order hote hi job yahan aati hai. Accept karein, phir Picked Up → On The Way → Delivered.</p>
      <div className="mt-2 space-y-2">
        {openJobs.map((d) => <JobRow key={d._id} d={d} onAdvance={advance} />)}
        {!openJobs.length && <p className="text-sm text-[#5f7161]">No open jobs right now.</p>}
      </div>

      <section id="requests" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Transport Requests</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Buyer ya Farmer ne khaas aapko choose karke ye requests bheji hain. Accept karne par job aapki My Deliveries mein aa jati hai.</p>
        {requestMsg && <p role="status" className="mt-2 rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{requestMsg}</p>}
        <div className="mt-3 space-y-2">
          {requests.map((r) => (
            <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
              <div className="text-sm">
                <p className="font-bold">{r.crop || r.delivery?.crop || "Crop"} · {Number(r.quantityKg || r.delivery?.quantityKg || 0).toLocaleString()} kg</p>
                <p className="text-[#5f7161]">
                  {r.buyer?.name || "Customer"}{r.requesterRole ? ` (${r.requesterRole === "farmer" ? "Farmer" : "Buyer"})` : ""}{r.buyer?.phone ? ` · ${r.buyer.phone}` : ""}
                </p>
                <p className="text-[#5f7161]">Pickup: {r.pickupAddress || r.delivery?.pickupAddress || r.delivery?.fromCity} → Deliver: {r.warehouse?.name ? `Warehouse: ${r.warehouse.name}, ` : ""}{r.deliveryAddress || r.delivery?.deliveryAddress || r.delivery?.toCity}</p>
                <p className="text-xs font-semibold text-[#14532d]">{r.fee ? `Fee ${fmt(r.fee)} · ` : ""}{r.ratePerKg ? `Rs. ${r.ratePerKg}/kg` : ""}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {r.buyer?._id && (
                  <StartChatButton
                    contact={{ _id: r.buyer._id, name: r.buyer.name || "Customer", role: r.requesterRole === "farmer" ? "farmer" : "buyer", city: r.buyer.city || "" }}
                    myRole="loader"
                    label={r.requesterRole === "farmer" ? "Message Farmer" : "Message Buyer"}
                    className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]"
                  />
                )}
                {(r.warehouse?.manager?._id || r.warehouse?.manager) && (
                  <StartChatButton
                    contact={{ _id: r.warehouse.manager._id || r.warehouse.manager, name: r.warehouse.manager.name || "Warehouse Manager", role: "warehouse", city: r.warehouse.city || "" }}
                    myRole="loader"
                    label="Message Warehouse"
                    className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#7c3aed] px-3.5 py-1.5 text-[13px] font-bold text-[#6d28d9]"
                  />
                )}
              {r.status === "pending" ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => answerRequest(r._id, "accept")} className="btn-premium rounded-full bg-[#16a34a] px-4 py-2 text-sm font-bold text-white">Accept</button>
                  <button type="button" onClick={() => answerRequest(r._id, "reject")} className="btn-premium rounded-full border-2 border-[#dc2626] px-4 py-2 text-sm font-bold text-[#dc2626]">Reject</button>
                </div>
              ) : (
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${r.status === "accepted" ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fee2e2] text-[#991b1b]"}`}>
                  {r.status === "accepted" ? "Accepted" : "Rejected"}
                </span>
              )}
              </div>
            </div>
          ))}
          {!requests.length && <p className="text-sm text-[#5f7161]">No transport requests yet — Buyer/Farmer aapko choose kare to request yahan aayegi.</p>}
        </div>
      </section>

      <section id="mine" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Deliveries</h2>
        <div className="mt-2 space-y-2">
          {mine.map((d) => <JobRow key={d._id} d={d} onAdvance={advance} />)}
          {!mine.length && <p className="text-sm text-[#5f7161]">You have not accepted any job yet.</p>}
        </div>
      </section>

      <section id="earnings" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Earnings</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <StatCard label="Total Earned" value={fmt(earned)} hint="From completed deliveries" />
          <StatCard label="Deliveries Completed" value={done.length} hint={`${mine.length} jobs accepted in total`} />
        </div>
      </section>

      <section id="messages" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Messages</h2>
        <div className="mt-3"><ChatPanel me={me} /></div>
      </section>

      <section id="rates" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Rates &amp; Vehicle</h2>
        <p className="mt-2 rounded-2xl bg-[#f4f8ec] p-4 text-sm">Vehicle: <b>{me.vehicleType || "Not set"}</b> · Capacity: <b>{me.vehicleCapacityKg || 0} kg</b> · Rate: <b>Rs. {me.ratePerKg || 0}/kg</b>{me.city ? <> · City: <b>{me.city}</b></> : null}{me.serviceAreas ? <> · Areas: <b>{me.serviceAreas}</b></> : null} — buyers aur farmers loader rates compare karke choose karte hain; aapka rate har jagah dikhta hai.</p>
        {profile && (
          <form onSubmit={saveProfile} className="mt-4 space-y-3 rounded-3xl border border-[#e8ece5] p-5" aria-label="Loader profile form">
            <h3 className="font-extrabold">Set Your Price &amp; Vehicle</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Your Rate / Price (Rs. per kg)
                <input required type="number" min="0" step="any" value={profile.ratePerKg} onChange={setP("ratePerKg")} placeholder="e.g. 5" aria-label="Rate per kg in rupees" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Vehicle
                <input value={profile.vehicleType} onChange={setP("vehicleType")} placeholder="e.g. Mazda Truck" aria-label="Vehicle type" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Vehicle Capacity (kg)
                <input type="number" min="0" value={profile.vehicleCapacityKg} onChange={setP("vehicleCapacityKg")} placeholder="e.g. 6000" aria-label="Vehicle capacity in kg" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                City
                <input value={profile.city} onChange={setP("city")} placeholder="Your city" aria-label="City" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Service Areas
                <input value={profile.serviceAreas} onChange={setP("serviceAreas")} placeholder="e.g. Lahore, Multan, Karachi" aria-label="Service areas" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Phone
                <input value={profile.phone} onChange={setP("phone")} placeholder="03xx xxxxxxx" aria-label="Phone" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold sm:col-span-2">
                Address
                <input value={profile.address} onChange={setP("address")} placeholder="Truck adda / street, area, city" aria-label="Address" className={inputCls} />
              </label>
            </div>
            {profileMsg && <p role="status" className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{profileMsg}</p>}
            <button type="submit" disabled={savingProfile} className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white disabled:opacity-60">
              {savingProfile ? "Save ho raha hai…" : "Save My Rate & Vehicle"}
            </button>
          </form>
        )}
      </section>

    </PortalShell>
  );
}
