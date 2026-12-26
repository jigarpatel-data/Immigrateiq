# Next Stop

A Next.js web app that helps users explore Canadian immigration pathways. It combines real-time draw data, AI-powered guidance, CRS scoring, NOC lookup, Program Finder, and subscription billing.

**Tagline:** Simplifying Immigration for Canada.

---

## What This App Does

- **Eligibility & scoring** — CRS and Ontario EOI calculators; dashboard shows your saved scores and recent draws.
- **Draw tracker** — Browse immigration draws with filters (Province, Category, search). Data comes from Supabase.
- **Program Finder** — Search PR programs by occupation/NOC or browse by program/stream.
- **AI tools** — Premium chatbot and NOC Finder (Genkit + Anthropic/OpenAI + Supabase embeddings).
- **Account & billing** — Firebase Auth (email, Google, email link), Stripe subscriptions via the Firebase Stripe extension.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Auth & user data:** Firebase Auth + Firestore (+ Firebase Admin for session cookies / webhooks)
- **Payments:** Stripe (Firebase Stripe extension + signed webhooks)
- **Data:** Supabase (draws, program finder, NOC embeddings)
- **AI:** Genkit (Google AI), Anthropic, OpenAI

---

## Pages & Routes

| Route | Description | Auth |
|-------|-------------|------|
| `/` | Landing — features, pricing, FAQ, CTA | Public |
| `/signin/auth`, `/signup/auth` | Sign in / sign up | Public |
| `/dashboard` | Saved scores, CRS trend, recent draws | Session required |
| `/draw-tracker` | Live Supabase draws | Session required |
| `/program-finder` | Occupation / program eligibility search | Session required |
| `/score-calculator` | Hub for CRS + Ontario calculators | Session required |
| `/chatbot` | AI Chat + NOC Finder (premium) | Session + subscription |
| `/faq`, `/profile` | FAQ, profile/billing | Session required |

---

## Security notes (ops)

1. Set `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON) and `STRIPE_WEBHOOK_SECRET` — required for session cookies and webhooks.
2. Deploy Firestore rules: `npm run deploy:rules`.
3. Seed Stripe shipping countries once: `npx tsx scripts/seed-shipping-countries.ts`.
4. Program Finder SQL views: run scripts under `scripts/supabase-program-finder-*.sql` in Supabase.

---

## Getting Started

1. **Env** — `.env.local` (never commit secrets):
   - Firebase: `NEXT_PUBLIC_FIREBASE_*`
   - Firebase Admin: `FIREBASE_SERVICE_ACCOUNT_KEY`
   - Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_ANON_KEY`, optional `SUPABASE_DRAWS_TABLE` / program-finder view names
   - Stripe: `NEXT_PUBLIC_STRIPE_PRICE_ID`, optional `NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
   - AI: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, optional `GEMINI_API_KEY`
2. **Install & run**
   - `npm install`
   - `npm run dev`
3. **Entry** — Landing `src/app/page.tsx`; app shell `src/app/(app)/layout.tsx`.
