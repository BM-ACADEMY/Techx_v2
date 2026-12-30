# BM TechX — High-Performance Digital Growth Platform (v2.0)

> Fixed-price digital growth for Tamil Nadu & Puducherry businesses.
> 100% custom-coded React + Vite + Tailwind CSS + shadcn/ui. Zero WordPress bloat.

---

## ⚡ Tech Stack & Architecture

- **Core Framework**: React 19 + TypeScript
- **Bundler & Tooling**: Vite 8 with HMR & ESM build
- **Styling**: Tailwind CSS + CSS Custom Properties Design Tokens
- **UI Architecture**: shadcn/ui component primitives + Radix UI + Lucide Icons
- **Typography**: Bricolage Grotesque (display headings) & Public Sans (body)
- **Performance**: 99+ Google Core Web Vitals score, sub-second LCP, zero heavy dependencies

---

## 🚀 Key Features

1. **Published Fixed Pricing Engine**:
   - Single-Page Launchpad: ₹2,999 (48h Turnaround)
   - Multi-Page Business Hub: ₹4,999 (5–7 days)
   - Full eCommerce Engine: ₹9,999 (7–10 days)
   - Monthly Retainers: SEO Sprint (₹4,999/mo), Meta Ads Funnel (₹7,499/mo), WhatsApp Autopilot (₹3,999/mo)
2. **Interactive Instant Cost & Timeline Calculator**:
   - Dynamic real-time scope selector for custom combinations
   - Instant quote summary and one-click WhatsApp pre-filled booking
3. **Verified Proof & Case Studies**:
   - Anbu Nature Products (eCommerce, 3.4x sales growth)
   - Academywhytap / BM Academy (10k+ learners handled)
   - CT Job Portal (0.2s search latency)
   - Namma Pondy Properties (#1 Google Local Rank)
4. **Head-to-Head Engineering Comparison**:
   - Custom code vs typical bloated WordPress agency benchmark
5. **Direct Lead Automation**:
   - Source-tagged WhatsApp CTA links (`wa.me/919944940051`)
   - Interactive modal lead capture with instant team routing
6. **Compliant Entity & Trust NAP**:
   - Registered under **Afra Ventures Private Limited** (CIN: `U62011PY2026PTC009819`)
   - Registered Office: 78 Lenin Street, Kosapalayam, Puducherry 605013

---

## 🛠️ Getting Started Locally

### Prerequisites
- Node.js >= 18 (Tested on v24.15.0)
- npm >= 9

### Installation

```bash
# Clone the repository
git clone https://github.com/BM-ACADEMY/Techx_v2.git
cd Techx_v2

# Install dependencies
npm install

# Start local development server
npm run dev
```

### Production Build

```bash
# Build optimized production bundle
npm run build

# Preview production build locally
npm run preview
```

The build writes every page's full HTML (text, prices, FAQs, structured data) to `dist/<page>/index.html`,
plus `404.html`, `sitemap.xml` and `llms.txt`, so search engines and AI assistants can read the site without JavaScript.
Upload the whole `dist/` folder, including the hidden `.htaccess`.

- Page titles, descriptions and sitemap dates: `src/data/seo-routes.json`. Change `lastmod` only when that page's content changes.
- Structured data: use `<JsonLd>` (`src/components/JsonLd.tsx`) and `src/lib/schema.ts`, which reads prices from `pricing.json`. Never add it in an effect.
- `npm run test:pages` checks every built page as a crawler sees it.


---

## 🌿 Git Branches & Deployment

- **`sharmi`**: Feature development branch.
- **`main`**: Production deployment branch.

---

## 📞 Contact & Support

- **WhatsApp Hotline**: [+91 99449 40051](https://wa.me/919944940051)
- **Direct Calls**: +91 99449 40051
- **Email**: admin@bmtechx.in
- **Operating Hours**: Monday – Saturday: 10:00 AM – 7:00 PM IST
