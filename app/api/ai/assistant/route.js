import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Listing from "@/models/Listing";
import Stock from "@/models/Stock";
import MandiRate from "@/models/MandiRate";
import User from "@/models/User";

// POST /api/ai/assistant — AI Assistant har sawal par LIVE Atlas data
// padhta hai: jo crop kal koi real farmer list karega, wo bhi isi
// snapshot mein aayega. Sawal jis cheez ka ho, jawab sirf usi ka.
// NOTE: open-ended sawalon ke liye apni pasand ka LLM yahan plug karein
// (server-side key .env mein); stock/mandi/loader sawal neeche live
// data se deterministic jawab dete hain.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  const { message } = await req.json();
  const text = (message || "").toLowerCase();

  const listings = await Listing.find({ status: "active" }).populate("seller", "name city").lean();
  const stock = await Stock.find({}).lean();
  const mandi = await MandiRate.find({}).lean();

  // "main kaun hoon?" — logged-in user ki apni pehchan.
  if (/main kaun|mera naam|who am i/.test(text) && session) {
    const me = await User.findById(session.sub).lean();
    return NextResponse.json({ reply: `Aap ${me.name} hain — AgriConnect par ${me.role}, ${me.city || ""}. Email: ${me.email}.` });
  }
  // "aap kaun hain?" — assistant ki pehchan.
  if (/aap kaun|tum kaun|who are you/.test(text)) {
    return NextResponse.json({ reply: "Main AgriConnect ka AI Assistant hoon. Main live stock, mandi rates, loaders aur aapke orders dekh kar aapki madad karta hoon." });
  }
  // Mandi rate sawal.
  if (text.includes("mandi")) {
    const lines = mandi.map((r) => `${r.crop} — ${r.city}: Rs. ${r.ratePerKg}/kg`);
    return NextResponse.json({ reply: lines.length ? `Live mandi rates:\n${lines.join("\n")}` : "Abhi mandi rates available nahi hain." });
  }
  // Kisi ek crop ka sawal — sirf usi crop ka live jawab.
  const crops = [...new Set(listings.map((l) => l.crop))];
  const asked = crops.find((c) => text.includes(c.toLowerCase().split(" ")[0]));
  if (asked) {
    const rows = listings.filter((l) => l.crop === asked);
    const totalKg = rows.reduce((s, l) => s + l.quantityKg, 0);
    const prices = rows.map((l) => l.pricePerKg);
    return NextResponse.json({ reply: `${asked} available hai: ${totalKg} kg, Rs. ${Math.min(...prices)}–${Math.max(...prices)}/kg. ${rows.map((l) => `${l.city} — ${l.seller?.name || "Farmer"}, freshness ${l.freshness}%`).join("; ")}` });
  }
  if (/salaam|hello|hi|aoa/.test(text)) {
    return NextResponse.json({ reply: "Walaikum Salam! Main aapki kya madad karoon? Koi crop, mandi rate ya loader pooch lein." });
  }
  return NextResponse.json({ reply: `Abhi live stock mein ${listings.length} crops available hain (${stock.length} warehouse stock rows). Aap jis crop ka poochein ge, main usi ka live rate, quantity aur freshness bataoon ga.` });
}
