// Public homepage — login ke baghair khulti hai.
// Hero, 4-role strip, Featured Crops (live /api/listings se), How It
// Works, live Mandi board, AI Assistant banner, One Crop One Journey,
// About. Har section components/Reveal.js se scroll par smooth
// animate hota hai.
//
// SERVER-SAFETY NOTE (fmt crash fix): ye ek SERVER component hai —
// ye kabhi kisi "use client" file se koi function import NAHI karta.
// Price formatting (fmt / listingSku) lib/format.js mein hai, jo ek
// plain server-safe module hai; CropCard (client) aur MandiBoard
// (server) dono wahin se import karte hain. Pehle fmt CropCard.js
// ("use client") se export hota tha aur MandiBoard use server par
// call karta tha — wahi "Attempted to call fmt() from the server"
// wala crash tha jo seeded crops ke saath homepage par aata tha.
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Reveal from "@/components/Reveal";
import CropCard from "@/components/CropCard";
import MandiBoard from "@/components/MandiBoard";

async function getFeatured() {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return fetch(`${base}/api/listings`, { cache: "no-store" }).then((r) => r.json()).then((d) => (d.listings || []).slice(0, 8)).catch(() => []);
}

export default async function HomePage() {
  const featured = await getFeatured();
  return (
    <div className="anim-page min-h-screen bg-white">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div className="relative h-[420px]">
            <Image src="/images/hero-farmer.webp" alt="A smiling farmer holding fresh vegetables in a green field" fill priority className="anim-hero-img object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b3d20]/85 via-[#14532d]/55 to-transparent" />
            <div className="absolute inset-0 mx-auto flex w-full max-w-7xl flex-col justify-center px-4">
              <Reveal>
                <h1 className="max-w-2xl text-4xl font-extrabold leading-tight text-white sm:text-5xl">
                  Connecting Farmers.<br />Empowering <span className="font-display italic text-[#fbbf24]">Agriculture.</span>
                </h1>
                <p className="mt-3 max-w-xl text-white/90">Farm se mandi tak — crop list karein, live boli lein, warehouse book karein, loader chunein, aur payment delivery tak safe held rakhein.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link href="/marketplace" className="btn-premium rounded-full bg-[#16a34a] px-6 py-3 font-bold text-white">Open Marketplace</Link>
                  <Link href="/register" className="btn-premium rounded-full bg-white px-6 py-3 font-bold text-[#14532d]">Join as Farmer</Link>
                </div>
                <span className="anim-float mt-5 inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur">🔒 Secure Payments — Held till Delivery</span>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-7xl px-4 py-10">
          <Reveal><h2 className="text-2xl font-extrabold text-[#14532d]">Featured Crops</h2></Reveal>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((l, i) => (<Reveal key={l._id} variant="zoom" delay={i * 90}><CropCard listing={l} /></Reveal>))}
          </div>
          {!featured.length && <p className="mt-3 text-sm text-[#5f7161]">Abhi koi crop listed nahi hai — pehle farmer banein aur list karein!</p>}
        </section>

        <section id="how" className="mx-auto w-full max-w-7xl px-4 py-6">
          <Reveal><h2 className="text-2xl font-extrabold text-[#14532d]">How It Works</h2></Reveal>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {["Farmer crop list karta hai", "Buyer boli lagata ya Buy Now karta hai", "Payment HELD — safe rukti hai", "Loader farm/warehouse se utha kar deliver karta hai", "Delivery par payment farmer ko RELEASE"].map((s, i) => (
              <Reveal key={s} delay={i * 100}><div className="h-full rounded-2xl border border-[#dce8d2] bg-[#f4f8ec] p-4"><p className="text-2xl font-extrabold text-[#16a34a]">{i + 1}</p><p className="mt-1 text-sm font-semibold">{s}</p></div></Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-7xl px-4 py-6"><Reveal variant="zoom"><MandiBoard /></Reveal></section>

        <section className="mx-auto w-full max-w-7xl px-4 py-6">
          <Reveal variant="zoom">
            <div className="rounded-3xl bg-[#14532d] p-6 text-white sm:p-8">
              <h2 className="text-2xl font-extrabold">AI Assistant — Live Stock, Live Jawab</h2>
              <p className="mt-2 max-w-2xl text-white/85">Jo sawal poochein ge, AI sirf usi ka jawab dega — live database dekh kar: crop hai ya nahi, kitni hai, price kya hai, fresh kitni hai.</p>
              <Link href="/buyer/dashboard" className="btn-premium mt-4 inline-block rounded-full bg-white px-6 py-3 font-bold text-[#14532d]">AI Assistant Kholein</Link>
            </div>
          </Reveal>
        </section>

        <section id="about" className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-10 lg:grid-cols-2">
          <Reveal variant="left">
            <h2 className="text-2xl font-extrabold text-[#14532d]">About AgriConnect</h2>
            <p className="mt-3 text-[#334155]">AgriConnect Pakistan ke farmers, buyers, loaders aur warehouses ko ek hi system mein jodta hai — koi middleman nahi, har cheez live aur connected: listing buyer ko dikhti hai, boli farmer tak jati hai, order, payment, loader, delivery aur warehouse — sab ek flow mein.</p>
          </Reveal>
          <Reveal variant="right">
            <div className="img-zoom relative h-64 overflow-hidden rounded-3xl">
              <Image src="/images/warehouse.webp" alt="AgriConnect warehouse" fill className="object-cover" />
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
