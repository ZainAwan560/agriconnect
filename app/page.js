// Public homepage — login ke baghair khulti hai.
// ORIGINAL preview UI restore (live deploy se pehle wali): light hero
// (right side masked farmer photo, gold badge, gradient "Agriculture."
// underline, Urdu line, floating Secure Payments card), overlapping
// 4-role strip, Featured Crops (centered heading + green lines, live
// listings original featured-card style mein; data na ho to original
// 5 featured crops), Trusted Across Pakistan numbers, How It Works —
// POORI section ke peeche agriculture photo (login-hero) halki wash ke
// saath, 5 steps + "Together for a Greener Tomorrow" badge, live Mandi
// board, AI Assistant banner, One Crop One Complete Journey, About,
// farmer testimonial, aur original 4-column footer.
//
// SERVER-SAFETY NOTE (fmt crash fix barqarar): ye SERVER component hai —
// ye kabhi kisi "use client" file se koi function import NAHI karta.
// Price formatting lib/format.js (server-safe) mein hai; CropCard
// (client) aur MandiBoard (server) dono wahin se import karte hain.
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import Reveal from "@/components/Reveal";
import MandiBoard from "@/components/MandiBoard";
import LeafLogo from "@/components/LeafLogo";
import AiAssistant from "@/components/AiAssistant";
import { fmt } from "@/lib/format";

async function getFeatured() {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return fetch(`${base}/api/listings`, { cache: "no-store" }).then((r) => r.json()).then((d) => (d.listings || []).slice(0, 5)).catch(() => []);
}

const FEATURED_FALLBACK = [
  { name: "Wheat", price: "Rs. 10,000 / Ton", city: "Karachi", img: "/images/wheat.jpg", badge: "Best Seller" },
  { name: "Rice", price: "Rs. 8,500 / Ton", city: "Lahore", img: "/images/rice.jpg", badge: "Fresh" },
  { name: "Corn", price: "Rs. 7,000 / Ton", city: "Multan", img: "/images/corn.webp", badge: "Best Seller" },
  { name: "Potatoes", price: "Rs. 6,000 / Ton", city: "Faisalabad", img: "/images/potatoes.png", badge: "Fresh" },
  { name: "Tomatoes", price: "Rs. 5,000 / Ton", city: "Islamabad", img: "/images/tomatoes.jpg", badge: "Fresh" },
];

const IMG_BY_CATEGORY = { Wheat: "/images/wheat.jpg", Rice: "/images/rice.jpg", Corn: "/images/corn.webp", Potatoes: "/images/potatoes.png", Tomatoes: "/images/tomatoes.jpg", Onions: "/images/onions.jpg" };

function IconSprout({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 21v-7" />
      <path d="M12 14c0-3.2-2.6-5-6.5-5 0 3.8 2.3 5.5 6.5 5Z" />
      <path d="M12 11c0-3.2 2.6-5 6.5-5 0 3.8-2.3 5.5-6.5 5Z" />
    </svg>
  );
}
function IconCart({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
    </svg>
  );
}
function IconTruck({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    </svg>
  );
}
function IconWarehouse({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2.25 12 10.204 3.045c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
    </svg>
  );
}
function IconBadgeCheck({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
  );
}
function IconShieldCheck({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
    </svg>
  );
}
function IconPin({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
    </svg>
  );
}

const ROLES = [
  { icon: <IconSprout />, title: "Farmers", sub: "List Crops" },
  { icon: <IconCart />, title: "Buyers", sub: "Purchase or Bid" },
  { icon: <IconTruck />, title: "Loaders", sub: "Deliver Crops" },
  { icon: <IconWarehouse />, title: "Warehouses", sub: "Store Crops" },
];

const STEPS = [
  { icon: <IconSprout className="h-8 w-8" />, label: "1. List Your Crops" },
  { icon: <IconCart className="h-8 w-8" />, label: "2. Buyers Bid or Buy" },
  { icon: <IconBadgeCheck className="h-8 w-8" />, label: "3. Accept the Best Offer" },
  { icon: <IconTruck className="h-8 w-8" />, label: "4. Get Delivery" },
  { icon: <IconShieldCheck className="h-8 w-8" />, label: "5. Receive Payment" },
];

const JOURNEY = [
  { icon: <IconSprout className="h-7 w-7" />, title: "1. Farmer Lists the Crop", text: "The farmer adds the crop with quantity, price and his own saved pickup address — buyers see it on the Marketplace instantly." },
  { icon: <IconWarehouse className="h-7 w-7" />, title: "2. Warehouse Storage (When Needed)", text: "Leftover crop is stored safely in a warehouse. It can be sold straight from the warehouse — the loader then picks it up from the warehouse address." },
  { icon: <IconShieldCheck className="h-7 w-7" />, title: "3. Buyer Buys & Pays Securely", text: "The buyer pays by JazzCash, Easypaisa, Bank Transfer, Card or Cash on Delivery and gives a full delivery address. The payment is held safely by AgriConnect — tied to that order only." },
  { icon: <IconCart className="h-7 w-7" />, title: "4. Buyer Chooses the Loader", text: "Every loader has set his own rate per kg, vehicle and capacity. The buyer compares them and selects one; the loader accepts the job with both addresses in front of him." },
  { icon: <IconTruck className="h-7 w-7" />, title: "5. Pickup & Door Delivery", text: "The loader picks the crop up from the farmer — or from the warehouse — and delivers it to the buyer's address, updating Picked Up → On The Way → Delivered at every step." },
  { icon: <IconBadgeCheck className="h-7 w-7" />, title: "6. Payment Released", text: "Only after delivery is confirmed does the held payment release to the farmer. Every payment is held securely on the platform — no fraud, no middleman, full privacy for both sides." },
];

export default async function HomePage() {
  const featured = await getFeatured();
  const liveCards = featured.map((l) => ({
    key: l._id,
    name: l.crop,
    price: `${fmt(l.pricePerKg)} /kg`,
    city: l.city,
    img: l.imageUrl || IMG_BY_CATEGORY[l.category] || "/images/warehouse.webp",
    badge: l.urgent ? "Urgent" : l.freshness >= 90 ? "Fresh" : "Best Seller",
    href: `/marketplace/${l._id}`,
  }));
  const cards = liveCards.length ? liveCards : FEATURED_FALLBACK.map((f) => ({ ...f, key: f.name, href: `/marketplace?category=${f.name}` }));
  return (
    <div className="anim-page min-h-screen bg-white">
      <SiteHeader />
      <main>
        {/* ---------- hero ---------- */}
        <div className="relative">
          <section className="relative overflow-hidden bg-[#f8fbf1]">
            <div className="absolute inset-y-0 right-0 hidden h-full w-[54%] md:block">
              <Image
                src="/images/hero-farmer.webp"
                alt="A smiling farmer in a straw hat holding a basket of fresh vegetables in a lush green field"
                fill
                priority
                className="anim-hero-img object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_16%)]"
              />
            </div>
            <div className="anim-float absolute right-8 top-8 z-10 hidden items-center gap-2.5 rounded-2xl border border-[#e3edd8] bg-white/95 px-4 py-3 shadow-[0_16px_36px_rgba(20,83,45,0.22)] backdrop-blur lg:flex" aria-hidden="true">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-[#f59e0b] to-[#d97706] text-white shadow"><IconShieldCheck className="h-6 w-6" /></span>
              <span className="leading-tight">
                <span className="block text-sm font-extrabold text-[#14532d]">Secure Payments</span>
                <span className="block text-xs font-medium text-[#5f7161]">Held safely until delivery</span>
              </span>
            </div>
            <div className="relative mx-auto w-full max-w-7xl px-4 pb-14 pt-10 md:pb-32 md:pt-16">
              <Reveal className="max-w-2xl">
                <p className="mb-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#f59e0b]/50 bg-[#fffbeb]/90 px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-[#92400e] shadow-sm sm:gap-2 sm:px-4 sm:text-[11px] sm:tracking-[0.18em]">
                  <span className="text-[#d97706]" aria-hidden="true">★</span>
                  Pakistan&apos;s Trusted Agri Marketplace
                  <span className="text-[#d97706]" aria-hidden="true">★</span>
                </p>
                <h1 className="text-[38px] font-extrabold leading-[1.08] tracking-tight text-[#101f10] sm:text-5xl lg:text-[56px]">
                  Connecting Farmers.
                  <br />
                  Empowering{" "}
                  <span className="relative inline-block bg-gradient-to-r from-[#b45309] via-[#f59e0b] to-[#d97706] bg-clip-text text-transparent">
                    Agriculture.
                    <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 220 12" fill="none" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M3 9C60 3 160 3 217 8" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <p className="mt-5 max-w-md text-base font-medium leading-relaxed text-[#2c3e2a] md:text-lg">
                  Buy, sell, store, and deliver agricultural crops through one trusted platform.
                </p>
                <p className="font-urdu mt-3 max-w-md text-left text-[17px] font-semibold text-[#166534]">
                  کسان، خریدار، لوڈر اور گودام — سب ایک ہی قابلِ اعتماد پلیٹ فارم پر
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/marketplace" className="btn-premium flex items-center gap-2 rounded-full bg-[#14532d] px-7 py-3.5 text-base font-bold text-white shadow-lg transition-colors hover:bg-[#16a34a]">
                    Explore Marketplace
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/register" className="btn-premium flex items-center gap-2 rounded-full border-2 border-[#16a34a] bg-white/90 px-7 py-3.5 text-base font-bold text-[#14532d] shadow-sm transition-colors hover:bg-[#f0fdf4]">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#16a34a]" fill="currentColor" aria-hidden="true"><path d="M9 11a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM2 20c0-3.3 3-5.5 7-5.5s7 2.2 7 5.5V21H2v-1Zm16.5-9.5v3h3v2h-3v3h-2v-3h-3v-2h3v-3h2Z" /></svg>
                    Join as Farmer
                  </Link>
                </div>
              </Reveal>
            </div>
            <div className="relative h-60 w-full md:hidden">
              <Image src="/images/hero-farmer.webp" alt="A smiling farmer in a straw hat holding a basket of fresh vegetables in a lush green field" fill className="object-cover object-[center_25%]" />
            </div>
          </section>

          {/* ---------- role strip ---------- */}
          <div className="relative z-10 mx-auto -mt-8 w-full max-w-6xl px-4 md:-mt-16">
            <div className="anim-stagger grid grid-cols-2 overflow-hidden rounded-3xl border border-[#e3edd8] bg-white shadow-[0_18px_40px_rgba(20,83,45,0.14)] lg:grid-cols-4">
              {ROLES.map((r, i) => (
                <div
                  key={r.title}
                  className={`flex items-center gap-3 px-5 py-5 ${i > 0 ? "border-[#e3edd8] max-lg:odd:border-l lg:border-l" : ""} ${i >= 2 ? "max-lg:border-t" : ""}`}
                >
                  <span className="text-[#16a34a]">{r.icon}</span>
                  <span>
                    <span className="block text-base font-bold text-[#101f10]">{r.title}</span>
                    <span className="block text-sm text-[#5f7161]">{r.sub}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ---------- featured crops ---------- */}
        <section id="featured" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pb-4 pt-12">
          <Reveal>
            <div className="relative">
              <div className="flex items-center justify-center gap-4">
                <span className="hidden h-0.5 w-16 rounded bg-[#16a34a] sm:block" aria-hidden="true" />
                <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#101f10]">Featured Crops</h2>
                <span className="hidden h-0.5 w-16 rounded bg-[#16a34a] sm:block" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-center text-sm font-medium text-[#5f7161]">Quality Crops from Verified Farmers</p>
              <div className="mt-3 flex justify-center sm:absolute sm:right-0 sm:top-1 sm:mt-0">
                <Link href="/marketplace" className="flex items-center gap-2 rounded-full bg-[#14532d] px-5 py-2.5 text-sm font-bold text-white shadow transition-colors hover:bg-[#16a34a]">
                  View All Crops <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </Reveal>
          <div className="mt-7 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {cards.map((f, i) => (
              <Reveal key={f.key} delay={i * 90} className="h-full">
                <article className="anim-card flex h-full flex-col overflow-hidden rounded-2xl border border-[#e3edd8] bg-white shadow-[0_8px_24px_rgba(20,83,45,0.08)]">
                  <div className="img-zoom relative h-36">
                    <Image src={f.img} alt={`${f.name} crop`} fill className="object-cover" sizes="(max-width:768px) 50vw, 20vw" />
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide shadow ${
                        f.badge === "Best Seller"
                          ? "bg-gradient-to-r from-[#d97706] to-[#f59e0b] text-white"
                          : f.badge === "Urgent"
                            ? "bg-[#b91c1c] text-white"
                            : "bg-[#16a34a] text-white"
                      }`}
                    >
                      {f.badge === "Best Seller" ? "★ Best Seller" : f.badge === "Urgent" ? "Urgent Sale" : "● Fresh"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3.5">
                    <h3 className="text-base font-bold text-[#101f10]">{f.name}</h3>
                    <p className="mt-0.5 text-[15px] font-extrabold text-[#d97706]">{f.price}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#5f7161]">
                      <IconPin /> {f.city}
                    </p>
                    <Link
                      href={f.href}
                      aria-label={`View details of ${f.name}`}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#16a34a] py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#14532d]"
                    >
                      View Details <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ---------- trust numbers ---------- */}
        <section id="trust" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pt-12">
          <Reveal variant="zoom">
            <div className="relative overflow-hidden rounded-3xl bg-[#0b3d20] px-6 py-8 shadow-[0_18px_40px_rgba(11,61,32,0.35)] sm:px-10">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#14532d] via-[#f59e0b] to-[#14532d]" aria-hidden="true" />
              <h2 className="text-center text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Trusted Across <span className="bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] bg-clip-text text-transparent">Pakistan</span>
              </h2>
              <p className="mt-1.5 text-center text-sm font-medium text-[#a7c9b2]">Farmers, buyers and warehouses growing together on one platform</p>
              <dl className="anim-stagger mx-auto mt-7 grid max-w-3xl grid-cols-3 gap-3 text-center sm:gap-6">
                {[
                  { v: "500+", l: "Farmers" },
                  { v: "1000+", l: "Buyers" },
                  { v: "50+", l: "Warehouses" },
                ].map((s) => (
                  <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 px-1.5 py-4 sm:px-2">
                    <dd className="bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] bg-clip-text text-[23px] font-extrabold leading-tight text-transparent min-[420px]:text-3xl sm:text-4xl">{s.v}</dd>
                    <dt className="mt-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#dcfce7] sm:text-sm sm:tracking-[0.14em]">{s.l}</dt>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>
        </section>

        {/* ---------- how it works ---------- */}
        <section id="how" className="relative mt-10 scroll-mt-28 overflow-hidden bg-[#e7f3da]">
          {/* Full-section agriculture photo: poori How It Works section
              ek bari farm photo par baithi hai, upar halki wash taake
              har step saaf parha jaye — ORIGINAL preview design. */}
          <Image
            src="/images/login-hero.jpg"
            alt=""
            aria-hidden="true"
            fill
            className="pointer-events-none object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f7faf0]/95 via-[#f1f7e6]/90 to-[#e9f4db]/95" aria-hidden="true" />
          <div className="relative mx-auto w-full max-w-7xl px-4 py-12">
            <Reveal>
              <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#101f10]">How It Works?</h2>
              <p className="mt-1.5 text-center text-sm font-medium text-[#41543f]">A Simple Process for a Smarter Agriculture</p>
              <p className="font-urdu mt-1 text-center text-[#166534]">یہ نظام کیسے کام کرتا ہے؟ — پانچ آسان مراحل</p>
            </Reveal>
            <div className="mt-9 grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 xl:grid-cols-5">
              {STEPS.map((s, i) => (
                <Reveal key={s.label} delay={i * 100}>
                  <div className="relative flex flex-col items-center text-center">
                    <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[#dff0cd] text-[#16a34a] shadow-[inset_0_2px_6px_rgba(20,83,45,0.12),0_10px_24px_rgba(20,83,45,0.18)] ring-1 ring-white/70">
                      {s.icon}
                    </span>
                    <p className="mt-3 max-w-[170px] rounded-xl bg-white/75 px-2.5 py-1.5 text-sm font-bold leading-snug text-[#101f10] shadow-sm backdrop-blur-[2px]">{s.label}</p>
                    {i < STEPS.length - 1 && (
                      <span className="absolute left-[calc(50%+48px)] top-8 hidden text-2xl font-light text-[#14532d] xl:block" aria-hidden="true">→</span>
                    )}
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal variant="right" className="mt-10 flex justify-center lg:justify-end">
              <p className="rounded-l-full rounded-r-2xl bg-[#14532d] py-3 pl-8 pr-5 text-right shadow-lg">
                <span className="font-display block text-lg italic leading-tight text-white">Together for a Greener</span>
                <span className="font-display block text-lg italic leading-tight text-[#bbf7d0]">Tomorrow</span>
              </p>
            </Reveal>
          </div>
        </section>

        {/* ---------- live mandi rates + AI banner ---------- */}
        <section id="mandi" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pt-12">
          <Reveal>
            <MandiBoard />
          </Reveal>
          <Reveal variant="zoom">
            <div className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-r from-[#14532d] to-[#16a34a] p-6 text-white shadow-lg sm:p-8">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/15">
                  <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" /><path d="M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-extrabold tracking-tight">Ask the AI Assistant</h2>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#dcfce7]">
                    New buyers don&apos;t need to search page by page. Ask in Urdu or English — “Wheat kitna para hai?”,
                    “Urgent sale mein kya hai?” — and the AI checks the <strong>real current stock</strong> and answers with
                    quantities, prices, cities and warehouses. Try it right here below — or login as a Buyer for your own orders.
                  </p>
                  <p className="font-urdu mt-1 text-[#dcfce7]">اے آئی سے پوچھیں — وہ موجودہ لائیو اسٹاک دیکھ کر مقدار، قیمت اور شہر کے ساتھ جواب دے گا۔</p>
                </div>
                <Link href="/login" className="btn-premium shrink-0 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#14532d]">
                  Login as Buyer →
                </Link>
              </div>
            </div>
          </Reveal>
          <Reveal>
            <div className="mt-5">
              <AiAssistant audience="general" />
            </div>
          </Reveal>
        </section>

        {/* ---------- one crop, one complete journey ---------- */}
        <section id="journey" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 py-12">
          <Reveal>
            <div className="flex items-center justify-center gap-4">
              <span className="hidden h-0.5 w-16 rounded bg-[#16a34a] sm:block" aria-hidden="true" />
              <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#101f10]">One Crop, One Complete Journey</h2>
              <span className="hidden h-0.5 w-16 rounded bg-[#16a34a] sm:block" aria-hidden="true" />
            </div>
            <p className="mx-auto mt-1.5 max-w-2xl text-center text-sm font-medium leading-relaxed text-[#5f7161]">
              Every step is managed in one place — with real addresses, a secured payment and live tracking,
              from the farmer&apos;s field to the buyer&apos;s door.
            </p>
            <p className="font-urdu mt-1 text-center text-[#166534]">کھیت سے خریدار کے دروازے تک — ایک فصل کا مکمل سفر</p>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {JOURNEY.map((s, i) => (
              <Reveal key={s.title} delay={i * 90} className="h-full">
                <article className="anim-card h-full rounded-3xl border border-[#e3edd8] bg-white p-5 shadow-[0_8px_24px_rgba(20,83,45,0.07)]">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#22c55e] to-[#14532d] text-white shadow">{s.icon}</span>
                  <h3 className="mt-3 text-base font-extrabold text-[#101f10]">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#41543f]">{s.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ---------- about ---------- */}
        <section id="about" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 py-12">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <Reveal variant="left">
              <h2 className="text-3xl font-extrabold tracking-tight text-[#101f10]">
                About <span className="text-[#16a34a]">AgriConnect</span>
              </h2>
              <p className="mt-3 leading-relaxed text-[#41543f]">
                AgriConnect brings farmers, buyers, loaders and warehouses onto one trusted platform.
                Farmers list their crops and choose the best bid, buyers purchase directly with no
                middleman, loaders deliver with step-by-step tracking, and warehouses keep crops safe
                until the price is right. Payments stay held safely until delivery is complete.
              </p>
              <ul className="mt-5 grid grid-cols-2 gap-2.5 text-sm font-semibold text-[#14532d] sm:grid-cols-3">
                {["Direct Trade", "Transparent Bidding", "Secure Payments", "Efficient Delivery", "Safe Storage", "Better Farming"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#16a34a] text-[11px] font-bold text-white" aria-hidden="true">✓</span>
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal variant="right">
              <div className="relative h-64 overflow-hidden rounded-3xl shadow-lg">
                <Image src="/images/warehouse.webp" alt="A large crop storage warehouse" fill className="object-cover" />
                <p className="absolute bottom-3 left-3 rounded-xl bg-[#14532d]/90 px-4 py-2 text-sm font-semibold text-white">
                  Smart Agriculture. Stronger Farmers.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- farmer testimonial ---------- */}
        <section id="stories" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pb-14">
          <Reveal>
            <div className="flex items-center justify-center gap-4">
              <span className="hidden h-0.5 w-16 rounded bg-[#f59e0b] sm:block" aria-hidden="true" />
              <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#101f10]">Words From Our Farmers</h2>
              <span className="hidden h-0.5 w-16 rounded bg-[#f59e0b] sm:block" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-center text-sm font-medium text-[#5f7161]">Real people, real harvests, real earnings</p>
          </Reveal>
          <Reveal variant="zoom" className="mx-auto mt-8 max-w-3xl">
            <figure className="anim-card overflow-hidden rounded-3xl border border-[#e3edd8] bg-white shadow-[0_18px_40px_rgba(20,83,45,0.12)] sm:flex">
              <span className="relative block h-52 w-full sm:h-auto sm:w-64 sm:shrink-0">
                <Image src="/images/hero-farmer.webp" alt="Muhammad Ali, a wheat farmer, smiling in his green field" fill className="object-cover object-[center_25%]" />
              </span>
              <figcaption className="flex flex-1 flex-col justify-center p-6 sm:p-8">
                <span className="text-2xl leading-none text-[#f59e0b]" aria-hidden="true">★★★★★</span>
                <blockquote className="mt-3 text-[15px] font-medium leading-relaxed text-[#2c3e2a] sm:text-base">
                  “Pehle meri fasal mandi mein sasti bik jati thi. AgriConnect par main seedha buyer ko bechta
                  hoon — sahi daam milta hai, aur payment delivery ke baad mehfooz tareeqe se mil jati hai.”
                </blockquote>
                <p className="mt-2 text-sm leading-relaxed text-[#5f7161]">
                  “Earlier my crop sold cheap in the mandi. On AgriConnect I sell directly to the buyer — I get
                  the right price, and the payment reaches me safely after delivery.”
                </p>
                <p className="mt-4 border-t border-[#eef3e6] pt-3">
                  <span className="block text-sm font-extrabold text-[#14532d]">Muhammad Ali</span>
                  <span className="block text-xs font-semibold text-[#d97706]">Wheat Farmer · Multan</span>
                </p>
              </figcaption>
            </figure>
          </Reveal>
        </section>
      </main>

      {/* ---------- footer (homepage wala original 4-column) ---------- */}
      <footer id="contact" className="bg-[#0b3d20] text-white">
        <div className="h-1 bg-gradient-to-r from-[#14532d] via-[#22c55e] to-[#f59e0b]" aria-hidden="true" />
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <LeafLogo light />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#a7c9b2]">
              Smart Agriculture. Stronger Farmers. Buy, sell, store and deliver crops on one trusted platform.
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              {[
                { label: "AgriConnect on Facebook", path: "M13.5 22v-8h2.7l.4-3.2h-3.1V8.7c0-.9.3-1.6 1.7-1.6h1.5V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.7H7.8V14h2.7v8h3Z" },
                { label: "AgriConnect on YouTube", path: "M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8c.2.9.9 1.6 1.8 1.8 1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8ZM10 15.3V8.7L15.5 12 10 15.3Z" },
                { label: "AgriConnect on X", path: "M17.8 4h2.7l-6 6.8L21.5 20h-5.6l-4.3-5.6L6.6 20H3.9l6.4-7.3L3.6 4h5.7l3.9 5.1L17.8 4Zm-1 14.3h1.5L8.5 5.6H6.9l9.9 12.7Z" },
                { label: "AgriConnect on LinkedIn", path: "M6.9 8.6H3.6V21h3.3V8.6ZM5.2 3.5a1.9 1.9 0 1 0 0 3.9 1.9 1.9 0 0 0 0-3.9Zm6.3 7.2c0-.8 0-1.5-.1-2.1h-3.1V21h3.3v-6.6c0-1.6.7-2.6 2.1-2.6 1.3 0 1.9.9 1.9 2.6V21h3.3v-7.1c0-3.4-1.8-5-4.4-5-1.9 0-2.9 1-3 1.8Z" },
              ].map((s) => (
                <span key={s.label} role="img" aria-label={s.label} className="grid h-9 w-9 place-items-center rounded-full bg-white/10">
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="#fff" aria-hidden="true"><path d={s.path} /></svg>
                </span>
              ))}
            </div>
          </div>
          <nav aria-label="Footer quick links">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Quick Links</h3>
            <ul className="mt-3 grid gap-1 text-sm font-medium">
              <li><Link href="/" className="block py-1 text-[#dcfce7] hover:text-white">Home</Link></li>
              <li><Link href="/marketplace" className="block py-1 text-[#dcfce7] hover:text-white">Marketplace</Link></li>
              <li><Link href="/#featured" className="block py-1 text-[#dcfce7] hover:text-white">Featured Crops</Link></li>
              <li><Link href="/#how" className="block py-1 text-[#dcfce7] hover:text-white">How It Works</Link></li>
              <li><Link href="/#about" className="block py-1 text-[#dcfce7] hover:text-white">About</Link></li>
            </ul>
          </nav>
          <nav aria-label="Footer account links">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Account</h3>
            <ul className="mt-3 grid gap-1 text-sm font-medium">
              <li><Link href="/login" className="block py-1 text-[#dcfce7] hover:text-white">Login</Link></li>
              <li><Link href="/register" className="block py-1 text-[#dcfce7] hover:text-white">Sign Up</Link></li>
              <li><Link href="/register" className="block py-1 text-[#dcfce7] hover:text-white">Join as Farmer</Link></li>
              <li><Link href="/#trust" className="block py-1 text-[#dcfce7] hover:text-white">Why AgriConnect</Link></li>
              <li><Link href="/#stories" className="block py-1 text-[#dcfce7] hover:text-white">Farmer Stories</Link></li>
            </ul>
          </nav>
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Contact Us</h3>
            <ul className="mt-3 grid gap-2.5 text-sm font-medium">
              <li>
                <a href="https://wa.me/923001234567" target="_blank" rel="noreferrer" className="flex items-center gap-2.5 py-0.5 text-[#dcfce7] hover:text-white">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#25d366] text-white">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1 .5 2 .8 3 .8.4 0 .7.3.7.7V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.4 0 .7.3.7.7 0 1.2.3 2.2.8 3.2.1.3.1.7-.2 1l-2.2 2.2Z" /></svg>
                  </span>
                  WhatsApp: +92 300 1234567
                </a>
              </li>
              <li>
                <a href="tel:+923001234567" className="flex items-center gap-2.5 py-0.5 text-[#dcfce7] hover:text-white">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[#fbbf24]">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1 .5 2 .8 3 .8.4 0 .7.3.7.7V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.4 0 .7.3.7.7 0 1.2.3 2.2.8 3.2.1.3.1.7-.2 1l-2.2 2.2Z" /></svg>
                  </span>
                  Phone: +92 300 1234567
                </a>
              </li>
              <li className="flex items-start gap-2.5 py-0.5 text-[#dcfce7]">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[#fbbf24]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" /></svg>
                </span>
                <span>AgriConnect Office,<br />Karachi, Sindh, Pakistan</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto w-full max-w-7xl px-4 py-4 text-center text-xs text-[#a7c9b2] lg:text-right">© 2025 AgriConnect. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
