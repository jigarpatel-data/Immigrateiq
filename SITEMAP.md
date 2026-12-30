# Next Stop — Site Map & Documentation

> Routes, components, and architecture reference.

---

## 1. Routes & Pages

| Route | File | Purpose |
|-------|------|---------|
| `/` | `src/app/page.tsx` | Homepage — hero, features, pricing, FAQ |
| `/signin/auth`, `/signup/auth` | `src/app/signin/auth`, `signup/auth` | Auth via `AuthForm` |
| `/auth/email-link` | `src/app/auth/email-link` | Email-link completion |
| `/dashboard` | `src/app/(app)/dashboard/page.tsx` | Scores, charts, recent draws |
| `/draw-tracker` | `src/app/(app)/draw-tracker/page.tsx` | Supabase draw history |
| `/program-tracker` | `src/app/(app)/program-tracker/page.tsx` | Static PR program guide |
| `/program-finder` | `src/app/(app)/program-finder/page.tsx` | Occupation / browse eligibility |
| `/score-calculator` | Hub for calculators (some coming soon) |
| `/crs-calculator`, `/ontario-*-calculator`, `/bc-skills-immigration-calculator`, `/bc-entrepreneur-base-calculator`, `/manitoba-eoi-calculator`, `/saskatchewan-sinp-calculator`, `/alberta-eoi-calculator` | CRS, Ontario EOI, BC PNP Skills Immigration, BC PNP Entrepreneur Immigration – Base, unified Manitoba Skilled Worker & EOI Ranking, Saskatchewan SINP International Skilled Worker (110-point), and Alberta AAIP Worker EOI (100-point) calculators |
| `/chatbot` | AI Chat + NOC Finder (premium) |
| `/faq`, `/profile` | FAQ, profile/billing |

### Layouts
| File | Purpose |
|------|---------|
| `src/app/layout.tsx` | Root — AuthProvider, Toaster, dark mode |
| `src/app/(app)/layout.tsx` | Sidebar shell |

---

## 2. Key components

| Component | File |
|-----------|------|
| `AuthForm` | `src/components/auth-form.tsx` |
| `ChatInterface` | `src/components/chat-interface.tsx` |
| `PremiumContent` | `src/components/premium-content.tsx` |
| `DrawTracker2Client` | `src/components/draw-tracker-2-client.tsx` |
| `ProgramFinderClient` | `src/components/program-finder-client.tsx` |
| Ontario / CRS calculators | `src/components/*-calculator*.tsx` |

UI primitives live under `src/components/ui/` (shadcn).

---

## 3. Lib & services

| File | Purpose |
|------|---------|
| `src/lib/firebase.ts` | Client Firebase |
| `src/lib/firebase-admin.ts` | Admin SDK (sessions, webhooks) |
| `src/lib/session.ts` / `auth-server.ts` | Session cookie create/verify |
| `src/lib/supabase-draws.ts` | Draw tracker server actions |
| `src/lib/supabase-program-finder.ts` | Program Finder server actions |
| `src/lib/stripe.ts` | Checkout / portal (client) |
| `src/lib/actions.ts` | Premium `handleChat` |
| `src/lib/noc.ts` | NOC search + intent classification |

---

## 4. API routes

| Route | Purpose |
|-------|---------|
| `/api/noc` | NOC Finder (auth + premium required) |
| `/api/stripe-webhooks` | Signed Stripe webhooks → Admin Firestore |

---

## 5. Design system

- Dark mode by default; Inter; semantic tokens in `globals.css`
- Page padding `px-[5%]`; content `max-w-7xl`
