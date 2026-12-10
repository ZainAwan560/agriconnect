import "./globals.css";

// Root layout — har page isi ke andar render hota hai.
// Public pages apna SiteHeader/SiteFooter khud lagate hain
// (components/SiteHeader.js, components/SiteFooter.js); portals
// components/PortalShell.js istemal karte hain.
export const metadata = {
  title: "AgriConnect — Connecting Farmers. Empowering Agriculture.",
  description: "Farmers, buyers, loaders and warehouses — one connected agriculture marketplace with secure held payments and a live AI Assistant.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#f4f8ec] font-sans text-[#1a2e1a]">{children}</body>
    </html>
  );
}
