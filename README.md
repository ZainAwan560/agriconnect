# AgriConnect — Next.js (JavaScript) + MongoDB Atlas + Vercel

Ye wahi poora AgriConnect project hai jo pehle bana tha — **poora ka poora
Next.js + sirf JavaScript mein convert kiya gaya hai. TypeScript bilkul
nahi hai** (ek bhi `.ts`/`.tsx` file ya `typescript` package nahi).
Backend bhi JavaScript mein hai: Next.js **API Routes** + **Mongoose**
models, database **MongoDB Atlas**, aur deploy **Vercel** par — frontend
aur backend **dono Vercel** par (Render nahi).

---

## 1. Folder structure (proper, component-based)

```
agriconnect-nextjs/
├── app/                        ← pages (App Router)
│   ├── page.js                 ← Public homepage (bina login khulti hai)
│   ├── layout.js               ← Root layout
│   ├── globals.css             ← Poori theme + scroll animations
│   ├── login/page.js           ← THE single login page (saare roles)
│   ├── register/page.js        ← Wahi page, register mode
│   ├── marketplace/page.js     ← Public marketplace (Ndugu style)
│   ├── marketplace/[id]/page.js← Crop detail + bid history
│   ├── orders/[id]/page.js     ← Order details + journey
│   ├── farmer/dashboard/       ← Farmer portal + AI Assistant
│   ├── buyer/dashboard/        ← Buyer portal + AI Assistant
│   ├── loader/dashboard/       ← Loader portal
│   ├── warehouse/dashboard/    ← Warehouse Manager portal
│   ├── admin/login/page.js     ← HIDDEN admin login (kahin link nahi)
│   ├── admin/dashboard/        ← Admin portal
│   └── api/                    ← BACKEND (JavaScript API routes)
│       ├── auth/ (login, register, me)
│       ├── listings/ + listings/[id]/
│       ├── bids/               ← Urgent Sale auto-accept yahin hota hai
│       ├── orders/             ← Buy Now — payment HELD (escrow)
│       ├── deliveries/         ← Delivered par payment RELEASE
│       ├── warehouses/  mandi/  weather/
│       ├── ai/assistant/       ← AI Assistant (live Atlas data)
│       └── seed/
├── components/                 ← Saara UI components ke andar
│   ├── SiteHeader.js  SiteFooter.js  LeafLogo.js
│   ├── Reveal.js               ← Smooth scroll animations
│   ├── CategoryCircles.js      ← Ndugu circular category icons
│   ├── CropCard.js  OrderCard.js  StatCard.js
│   ├── PortalShell.js          ← Clean white portal shell (saare portals)
│   ├── LoginForm.js            ← Single login/register form
│   ├── MandiBoard.js
│   └── AiAssistant.js          ← Chat + voice mic
├── lib/
│   ├── mongodb.js              ← Atlas connection (Vercel ke liye cached)
│   ├── auth.js                 ← JWT session cookie + bcrypt passwords
│   └── cloudinary.js           ← Crop photo upload
├── models/                     ← Mongoose models (16)
│   User, Listing, Bid, Order, Delivery, Warehouse, Stock, Review,
│   TransportRequest, WarehouseBooking, LoaderOffer, DeliveryProof,
│   MandiRate, WeatherAlert, Notification, Message, Complaint
├── middleware.js               ← Dashboard protection (role check)
├── public/images/              ← Project ki SAARI images (14)
├── scripts/seed.js             ← Demo data Atlas mein daalne ke liye
├── .env.example                ← Environment variables ki list
├── vercel.json                 ← Vercel config (frontend + API ek hi jagah)
└── package.json                ← next, react, mongoose, bcryptjs,
                                  jsonwebtoken, cloudinary, recharts
```

**Purana feature → naya ghar:** Homepage → `app/page.js` · Single login →
`app/login` + `components/LoginForm.js` · Hidden Admin → `app/admin/login`
(public UI mein kahin link nahi) · Marketplace + Ndugu circles →
`app/marketplace` + `components/CategoryCircles.js` · Portals (clean
white, light sidebar, top search) → `components/PortalShell.js` ·
Bidding / Urgent Sale auto-accept → `app/api/bids` · Buy Now + payment
held → `app/api/orders` · Delivery par payment release →
`app/api/deliveries` · AI Assistant (jo poochho wahi jawab, live data) →
`components/AiAssistant.js` + `app/api/ai/assistant` · Scroll animations
(scroll par smooth, rukne par koi jhatka nahi) → `components/Reveal.js`
+ `globals.css` · Urdu sirf Farmer dashboard mein (halki) — baaki
portals fully English, Admin fully English.

---

## 2. Apne computer par chalana (VS Code)

```bash
npm install
cp .env.example .env.local     # phir MONGODB_URI daalo (neeche dekho)
npm run seed                   # demo data Atlas mein (ek dafa)
npm run dev                    # http://localhost:3000
```

Seed ke starter accounts: `farmer@gmail.com` / `buyer@gmail.com` /
`loader@gmail.com` / `warehouse@gmail.com` — normal seed par in ka
password ek one-time random password hota hai jo sirf seed
response/console par ek baar milta hai. Har demo account sirf apne
hi portal mein login hota hai (role-locked).

**Purane live demo users (@agriconnect.pk) ko gmail par lana:**
deploy ke baad ek baar `POST /api/seed/reset-demo-passwords` par
JSON `{ "renameOnly": true }` bhejo (ya `POST /api/seed` par
`{ "renameDemoEmails": true }`) — guard wahi hai:
`SEED_ENABLED=true` + admin session ya `x-seed-secret` header.
Sirf email badalta hai, **password wahi purana rehta hai**, aur ye
idempotent hai (dobara bhejne par `already` aata hai). Waise gmail
se sahi password par login karne par bhi purana account khud gmail
par rename ho jata hai.
(Admin in mein NAHI hai — admin sirf `ADMIN_EMAIL` / `ADMIN_PASSWORD`
env se banta hai, neeche dekho.)

**Starter password kho jaye to recovery:** Vercel mein
`SEED_ENABLED=true` rakho, phir `POST /api/seed` par JSON
`{ "force": true }` bhejo — ya `POST /api/seed/reset-demo-passwords`
bhejo. Dono sirf upar wale 4 demo users ka password ek NAYE
random recovery password par reset kar ke use response mein ek
baar wapas karte hain (koi fixed password code mein nahi hota;
agar tum apna chosen password rakhna chaho to Vercel mein
server-only env `DEMO_RESET_PASSWORD` set kar do — reset wahi
use karega). Listings, warehouses aur mandi data bilkul nahi
badalta, aur Admin account nahi chhoota jata. Kaam ho jane ke
baad `SEED_ENABLED` hata do / false kar do.

### Authentication (proper, role-locked — koi demo/empty login nahi)

- **Pehle Register, phir Login.** Register: name, Gmail, password,
  role (Farmer, Buyer/Customer, Loader, Warehouse Manager). Password
  **bcrypt** hash ho kar save hota hai. Register par session nahi
  banta — login alag se karna padta hai.
- **Login** sirf usi Gmail + password se hota hai jis se register kiya
  tha, aur session **JWT** (httpOnly cookie) se banta hai. `JWT_SECRET`
  env lazmi hai — code mein koi fallback secret nahi.
- **Role-locked:** Farmer account sirf Farmer portal, Buyer sirf
  Buyer, Loader sirf Loader, Warehouse Manager sirf Warehouse portal
  kholta hai. Login API role match check karta hai aur `middleware.js`
  har dashboard par JWT signature verify kar ke role dobara check
  karta hai — ek role ka account dusre portal mein nahi ja sakta.
- **Admin:** koi public login/registration nahi. Admin sirf hidden
  `/admin/login` se login karta hai, aur admin account sirf
  `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables se seed hota
  hai (seed script mein, aur pehli admin login par `ensureAdminUser`
  se) — code mein koi admin credential hardcoded nahi hai.
- **Database:** saara data **MongoDB Atlas** se aata hai —
  `MONGODB_URI` env se, koi connection string code mein hardcoded
  nahi hai.

---

## 3. Database (MongoDB Atlas) ke liye KYA-KYA chahiye hoga ⭐

Abhi ye project Muse ke computer par chal raha hai. Isko **Zain ke
MongoDB Atlas account** par chadhane ke liye ye cheezein chahiye hongi:

| # | Cheez | Kahan se milegi | Kis ko chahiye |
|---|-------|-----------------|----------------|
| 1 | **MongoDB Atlas account** | mongodb.com par free signup — **Zain ka apna email** lagega, aur email par aane wala **verification code** | Zain dega |
| 2 | **Free Cluster** (M0) | Atlas → Create Cluster (free wala) — account ke andar Muse bana dega | Muse karega |
| 3 | **Database User** — username + password | Atlas → Database Access — ye password connection string mein lagta hai, **kahin likh kar safe rakhna** | Muse banayega, Zain ko bhi milega |
| 4 | **Network Access** — `0.0.0.0/0` Allow | Atlas → Network Access — Vercel ka koi fixed IP nahi hota, is liye har jagah se allow karna padta hai (security Database User ke password se hoti hai) | Muse karega |
| 5 | **Connection String** → `MONGODB_URI` | Atlas → Cluster → Connect → Drivers — `mongodb+srv://...` wali lambi string; `.env.local` aur Vercel dono mein yahi lagti hai | Muse daalega |
| 6 | **`JWT_SECRET`** | Koi lambi random string (login session ke liye) | Muse bana dega |
| 7 | **Cloudinary account** (crop photos ke liye) | cloudinary.com free signup → Cloud Name + API Key + API Secret (`.env` mein `CLOUDINARY_*`) | Zain account banayega, keys Muse daalega |
| 8 | **Vercel account** | vercel.com — GitHub se signup sab se asaan | Zain ka hoga |
| 9 | **GitHub account** (baad mein) | Repo banane ke liye — **Zain jab apna GitHub account dega**, Muse usi mein repo bana kar ye poora folder daal dega, aur Vercel us repo se connect ho jayega (har push par auto-deploy) | Zain dega |

**Zain ko sirf ye karna hai:** Atlas account ke liye apna email +
verification code dena, Cloudinary account banana, aur baad mein
GitHub account ka access dena. Baaki — cluster, database user, network
access, connection string, ENV, seed data, deploy — **sab Muse karega.**

---

## 4. Vercel par live karna (frontend + backend DONO Vercel)

1. GitHub par repo banao (Zain ka account mile to Muse bana dega) aur
   ye folder push karo.
2. vercel.com → **Add New Project** → repo select karo. Framework
   **Next.js** auto-detect hoga — kuch change nahi karna.
3. **Environment Variables** mein daalo: `MONGODB_URI`, `JWT_SECRET`,
   `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`,
   `NEXT_PUBLIC_APP_URL` (apna Vercel URL).
4. **Deploy** dabao. Live link ban jayega — frontend bhi wahi, backend
   API routes (`/api/...`) bhi wahi. **Saara kaam live backend se
   hoga:** har listing, bid, order, payment — sab MongoDB Atlas se
   aayega aur wahi save hoga.
5. Uske baad `npm run seed` ek dafa (ya `/api/seed` with
   `SEED_ENABLED=true`) — demo data Atlas mein aa jayega.

## 5. Payment flow (escrow — samajh lo)

Buyer payment karta hai → paisa **HELD** (Admin/escrow ke paas rukta
hai, farmer ko nahi milta) → Loader deliver karta hai → Buyer confirm
karta hai → **Admin payment RELEASE** karta hai → paisa farmer ko.
Delivery na ho to paisa buyer ko wapas. JazzCash/Easypaisa farmer aur
buyer apas mein cash/transfer karte hain; system sirf held/released
ka record rakhta hai — asal gateway ke liye merchant account lagega.
