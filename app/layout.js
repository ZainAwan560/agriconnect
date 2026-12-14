import "./globals.css";

// Root layout — har page isi ke andar render hota hai.
// Public pages apna SiteHeader/SiteFooter khud lagate hain
// (components/SiteHeader.js, components/SiteFooter.js); portals
// components/PortalShell.js istemal karte hain.
export const metadata = {
  title: "AgriConnect",
  description: "Farmers, buyers, loaders and warehouses — one connected agriculture marketplace with secure held payments and a live AI Assistant.",
  // Browser tab favicon: wahi asal AgriConnect logo jo navbar mein
  // hai (app/icon.svg + app/apple-icon.png, LeafLogoMark ki copy).
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

// Viewport: viewportFit "cover" se env(safe-area-inset-*) asal
// phone ki safe-area deta hai (chat input bar navigation bar ke
// upar rehta hai), aur interactiveWidget "resizes-content" se
// keyboard khulte hi layout viewport sikud jata hai — AI chat ka
// h-dvh composer keyboard ke UPAR aa jata hai, peeche nahi
// chhupta. (Jahan ye support nahi, wahan AiAssistant ka
// visualViewport inset wahi kaam karta hai.)
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#f4f8ec] font-sans text-[#1a2e1a]">{children}</body>
    </html>
  );
}
