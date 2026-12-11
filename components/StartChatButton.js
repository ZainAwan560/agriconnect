"use client";
// "Message" button — jahan bhi koi banda dikhe (loader list,
// warehouse list, order, bid, booking, transport request) wahan
// se seedha usi bande ki chat khulti hai. Click par banda
// sessionStorage + custom event se ChatPanel ko milta hai (portal
// ke sections mounted rehte hain, is liye sirf hash badalna kaafi
// nahi), phir Messages page (#messages) khul jata hai aur wahi
// purana thread — agar pehle chat hui ho — saamne aata hai.
import Link from "next/link";

export const OPEN_CHAT_EVENT = "agc:open-chat";
export const OPEN_CHAT_KEY = "agc-open-chat";

export function openChatWith(contact) {
  if (!contact?._id) return;
  try {
    window.sessionStorage.setItem(OPEN_CHAT_KEY, JSON.stringify(contact));
  } catch {
    /* private mode — event phir bhi chalega */
  }
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: contact }));
}

const ROLE_HOME = {
  farmer: "/farmer/dashboard#messages",
  buyer: "/buyer/dashboard#messages",
  loader: "/loader/dashboard#messages",
  warehouse: "/warehouse/dashboard#messages",
};

export default function StartChatButton({ contact, myRole, label = "Message", className }) {
  if (!contact?._id) return null;
  const href = ROLE_HOME[myRole] || "#messages";
  return (
    <Link
      href={href}
      onClick={() => openChatWith(contact)}
      aria-label={`Message ${contact.name || "this user"}`}
      className={
        className ||
        "btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-4 py-2 text-sm font-bold text-[#166534]"
      }
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.38 8.38 0 0 1 8.5 8.5Z" />
      </svg>
      {label}
    </Link>
  );
}
