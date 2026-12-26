# ImmigrateIQ / Next Stop — Master File Reference

Complete catalog of every file in the repository (tracked and non-ignored untracked files), grouped by module, showing each file path and what it is responsible for.

- **Current files on disk:** 179 (including this file)
- **Deleted in working tree (still tracked in Git):** 14
- **Total entries documented:** 193

## Quick Section Index

1. [App Pages & Routes (`src/app/`)](#1-app-pages--routes-srcapp)
2. [AI Flows & Genkit (`src/ai/`)](#2-ai-flows--genkit-srcai)
3. [Feature Components (`src/components/` & `src/components/noc/`)](#3-feature-components-srccomponents--srccomponentsnoc)
4. [UI Primitives (`src/components/ui/`)](#4-ui-primitives-srccomponentsui)
5. [Custom Hooks (`src/hooks/`)](#5-custom-hooks-srchooks)
6. [Libraries, Calculators, Storage, Data & Middleware (`src/lib/` & `src/middleware.ts`)](#6-libraries-calculators-storage-data--middleware-srclib--srcmiddlewarets)
7. [Scripts & Database SQL (`scripts/`)](#7-scripts--database-sql-scripts)
8. [Public Assets (`public/`)](#8-public-assets-public)
9. [Documentation (`docs/`, `README.md`, `SITEMAP.md`)](#9-documentation-docs-readmemd-sitemapmd)
10. [Configuration, Firebase, Editor Rules & Workspace Files](#10-configuration-firebase-editor-rules--workspace-files)
11. [Deleted in Working Tree (Still Tracked in Git)](#11-deleted-in-working-tree-still-tracked-in-git)

---

## 1. App Pages & Routes (`src/app/`)

### Root, Layouts, Styling & Error/Loading Boundaries

- `src/app/layout.tsx` : Root Next.js layout loading `Inter` and `Outfit` fonts, validating client env vars (`@/lib/env`), and wrapping the app in `AuthProvider`, `Toaster`, and `FirestoreListenerErrorToast`.
- `src/app/globals.css` : Global Tailwind directives, light/dark semantic CSS variables, and custom styling tokens.
- `src/app/page.tsx` : Public marketing landing page with hero, feature overview, pricing section, FAQ accordion, mobile navigation sheet, and footer.
- `src/app/error.tsx` : Root client error boundary displaying a fallback card with a retry button.
- `src/app/loading.tsx` : Root loading spinner shown while top-level routes suspend.
- `src/app/favicon.ico` : Browser tab favicon icon for the application.
- `src/app/(app)/layout.tsx` : Authenticated app shell providing the collapsible sidebar navigation, header, user avatar/menu, and main content area.
- `src/app/(app)/error.tsx` : Error boundary scoped to authenticated `(app)` routes with a retry action.
- `src/app/(app)/loading.tsx` : Skeleton loading layout displayed while authenticated `(app)` routes load.
- `src/app/(app)/draw-tracker/loading.tsx` : Route-level loading state rendering `DrawTrackerSkeleton` for the Draw Tracker page.

### Auth Pages

- `src/app/auth/page.tsx` : Server redirect helper routing `/auth` to `/signup/auth` (when `redirect_to=checkout`) or `/signin/auth`, preserving query parameters.
- `src/app/signin/auth/page.tsx` : Sign-in page rendering `BrandMark` and `AuthForm` in default sign-in mode.
- `src/app/signup/auth/page.tsx` : Sign-up page rendering `BrandMark`, `AuthForm`, and a link back to sign-in.
- `src/app/auth/email-link/page.tsx` : Suspense wrapper page for completing passwordless email-link sign-in via `EmailLinkClient`.
- `src/app/auth/email-link/email-link-client.tsx` : Client flow that completes Firebase email-link sign-in, collects any missing profile info, exchanges the ID token for a session cookie, and optionally launches Stripe checkout.

### App Feature Pages

- `src/app/(app)/dashboard/page.tsx` : Main authenticated dashboard showing saved CRS and Ontario Workforce Priority scores, eligibility charts, card visibility toggles, and recent Express Entry draws.
- `src/app/(app)/draw-tracker/page.tsx` : Draw Tracker route rendering `DrawTrackerBootstrap` to load and filter Canadian immigration draw history from Supabase.
- `src/app/(app)/program-tracker/page.tsx` : Program Tracker route rendering the static PR program reference guide (`ProgramTracker`).
- `src/app/(app)/program-finder/page.tsx` : Program Finder route wrapped in Suspense that renders `ProgramFinderBootstrap` for occupation/NOC and browse-mode PR eligibility search.
- `src/app/(app)/score-calculator/page.tsx` : Score Calculator hub page linking to the classic and AI-assisted CRS and Ontario Workforce Priority Stream calculators.
- `src/app/(app)/crs-calculator/page.tsx` : Classic multi-step Express Entry CRS score calculator form with draft persistence, Firestore saving, hypothetical simulator, and floating AI score assistant.
- `src/app/(app)/crs-ai-calculator/page.tsx` : Premium CRS AI calculator page offering a tab switcher between the master calculator router and the conversational CRS AI interview (`CrsAiInterviewChat`).
- `src/app/(app)/ontario-workforce-priority-calculator/page.tsx` : Classic Ontario Workforce Priority Stream (OWPS) EOI points calculator form with NOC lookup, language score conversion, Firestore saving, and AI score assistant.
- `src/app/(app)/ontario-workforce-priority-ai-calculator/page.tsx` : Premium conversational Ontario Workforce Priority AI Interview page wrapping `OwpsAiInterviewChat` inside `PremiumContent`.
- `src/app/(app)/chatbot/page.tsx` : Premium AI tools page with tabs switching between the general immigration `ChatInterface` and the `NocChat` occupation finder.
- `src/app/(app)/faq/page.tsx` : Authenticated searchable FAQ page presenting Canadian immigration Q&A in an accordion.
- `src/app/(app)/profile/page.tsx` : User profile and subscription billing page for updating account details and managing Stripe plans/portal access.

### API Routes

- `src/app/api/noc/route.ts` : Premium-gated (`requirePremium`) Node.js POST endpoint for NOC Finder combining intent classification, 24h-cached OpenAI/Supabase title and description embedding searches, keyword search, and comparison/alternate results.
- `src/app/api/owps-noc-search/route.ts` : Node.js GET endpoint (`/api/owps-noc-search?q=...`) providing lightweight NOC 2021 lookup matches for the OWPS TEER/category picker.
- `src/app/api/stripe-webhooks/route.ts` : Force-dynamic POST webhook handler verifying Stripe signatures and syncing customer subscription status and plan tier into Firestore via Firebase Admin.

---

## 2. AI Flows & Genkit (`src/ai/`)

- `src/ai/genkit.ts` : Configures and exports the shared Genkit `ai` instance using `@genkit-ai/googleai` and `googleai/gemini-2.0-flash`.
- `src/ai/dev.ts` : Genkit dev CLI entrypoint loading `.env` and registering all four AI flow modules for local inspection.
- `src/ai/flows/immigration-chatbot.ts` : Genkit server flow powering the general Canadian immigration Q&A chatbot (`immigrationChatbot`).
- `src/ai/flows/crs-interview-agent.ts` : Anthropic-backed server agent driving the conversational CRS interview (`runCrsInterviewAgent`) and post-score Q&A assistant (`runCrsPostScoreAgent`) without inventing points.
- `src/ai/flows/owps-interview-agent.ts` : Anthropic-backed server agent driving the conversational OWPS EOI interview (`runOwpsInterviewAgent`) and post-score assistant (`runOwpsPostScoreAgent`).
- `src/ai/flows/score-calculator-master-router.ts` : Anthropic-backed routing agent (`runMasterRouter`) that recommends which score calculator (`crs`, `ontario_workforce_priority`, etc.) fits the user's goal.

---

## 3. Feature Components (`src/components/` & `src/components/noc/`)

- `src/components/auth-form.tsx` : Reusable sign-in/sign-up form supporting email/password, Google OAuth, password reset, email-link sign-in, and session cookie creation.
- `src/components/brand-mark.tsx` : Renders the styled "Next Stop" wordmark component (`BrandMark`) and exports `BRAND_NAME`.
- `src/components/chat-interface.tsx` : Immigration chatbot UI with message history persistence (per-user with legacy migration), composer, clear button, and `handleChat` server action calls.
- `src/components/crs-ai-interview-chat.tsx` : Conversational AI-based Express Entry CRS score calculator UI with selectable choice pills, NOC high-wage lookup, progress tracking, breakdown display, and dashboard save.
- `src/components/crs-hypothetical-simulator.tsx` : Collapsible "what-if" CRS simulator embedded in the classic CRS calculator allowing users to adjust scores/languages and save hypothetical results to Firestore.
- `src/components/crs-score-assistant-chat.tsx` : Non-modal slide-in premium AI assistant panel for asking follow-up questions about a calculated CRS score while keeping the form interactive.
- `src/components/owps-ai-interview-chat.tsx` : Conversational AI-based Ontario Workforce Priority Stream EOI calculator UI with option buttons, NOC picker integration, live breakdown, and save-to-dashboard action.
- `src/components/owps-language-score-fields.tsx` : Reusable language score entry component toggling between direct CLB levels and raw test scores (CELPIP, IELTS, PTE Core, TEF, TCF) for OWPS.
- `src/components/owps-noc-picker.tsx` : Debounced NOC 2021 autocomplete/picker querying `/api/owps-noc-search` and surfacing TEER, category, and high-wage tier badges.
- `src/components/owps-score-assistant-chat.tsx` : Non-modal slide-in premium AI assistant panel for asking follow-up questions about a calculated OWPS EOI score.
- `src/components/score-calculator-master-router.tsx` : Chat UI connecting to `sendMasterRouterMessage` to guide users to the right score calculator.
- `src/components/draw-row-card.tsx` : Card representation of a single immigration draw row used in Draw Tracker card view and selection states.
- `src/components/draw-tracker-2-client.tsx` : Full interactive Draw Tracker client UI with program/category/NOC filters, card/table view switcher, pagination, markdown details drawer, and session stashing.
- `src/components/draw-tracker-bootstrap.tsx` : Client bootstrapper loading cached/session-stashed and Supabase draw rows plus distinct filter lists before rendering `DrawTracker2Client`.
- `src/components/draw-tracker-skeleton.tsx` : Loading skeleton matching the Draw Tracker toolbar, table, and pagination layout.
- `src/components/program-finder-bootstrap.tsx` : Client bootstrapper fetching Program Finder filter options from Supabase before mounting `ProgramFinderClient`.
- `src/components/program-finder-client.tsx` : Interactive Program Finder UI supporting occupation/NOC eligibility lookup and program/stream browsing with primary-occupation integration.
- `src/components/program-tracker.tsx` : Searchable, filterable static PR program guide backed by `TRACKED_PROGRAMS` with category badges, occupation lists, and official links.
- `src/components/premium-content.tsx` : Subscription gate component rendering protected children for active/trialing subscribers or an upgrade card launching Stripe checkout.
- `src/components/firestore-listener-error-toast.tsx` : Global listener mounted in the root layout that catches `firestore-listener-error` events and shows one debounced toast with a refresh action.
- `src/components/footer.tsx` : Site footer displaying copyright (`BRAND_NAME`) and navigation links.
- `src/components/icons.tsx` : Custom inline SVG icon exports (`CustomGoogleIcon` for Google sign-in buttons).
- `src/components/typed-text.tsx` : Animated typewriter text component cycling through an array of strings with configurable type/delete speeds.
- `src/components/noc/NocChat.tsx` : Main NOC Finder chat interface integrating `/api/noc`, per-user chat storage, and specialized result/comparison/alternate/redirect cards.
- `src/components/noc/NocResultCard.tsx` : Displays a matched NOC 2021 occupation card with TEER badge, confidence, job details, and animated progressive reveal.
- `src/components/noc/NocComparisonCard.tsx` : Side-by-side comparison card rendering two or more NOC codes with TEER and PR eligibility badges.
- `src/components/noc/NocAlternatesCard.tsx` : Displays ranked alternate NOC candidates and comparison notes when a query is ambiguous, letting users click one to refine.
- `src/components/noc/NocRedirectCard.tsx` : Helpful prompt card shown when a NOC Finder query is off-topic or needs more detail, including clickable suggestions.
- `src/components/noc/types.ts` : TypeScript interfaces shared across NOC Finder components and `/api/noc` (`NocDbRow`, `NocResult`, `NocComparisonResult`, `NocAlternatesResult`, `NocRedirectResult`, `ChatMessage`, etc.).

---

## 4. UI Primitives (`src/components/ui/`)

shadcn/ui Radix-based reusable interface primitives configured via `components.json`:

- `src/components/ui/accordion.tsx` : Collapsible accordion primitive (`Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`) used on FAQ and landing pages.
- `src/components/ui/alert-dialog.tsx` : Modal confirmation dialog primitive built on `@radix-ui/react-alert-dialog`.
- `src/components/ui/avatar.tsx` : User/bot avatar primitive (`Avatar`, `AvatarImage`, `AvatarFallback`).
- `src/components/ui/badge.tsx` : Styled inline badge component with CVA variants.
- `src/components/ui/button.tsx` : Button primitive with CVA size/variant styles and Radix `Slot` (`asChild`) support.
- `src/components/ui/card.tsx` : Card container layout primitives (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`).
- `src/components/ui/chart.tsx` : Recharts wrapper and config utilities (`ChartContainer`, `ChartTooltip`, `ChartConfig`) used on the dashboard.
- `src/components/ui/collapsible.tsx` : Expand/collapse disclosure wrapper built on `@radix-ui/react-collapsible`.
- `src/components/ui/form.tsx` : React Hook Form integration primitives (`Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage`).
- `src/components/ui/input.tsx` : Styled HTML text input primitive.
- `src/components/ui/label.tsx` : Accessible form label primitive built on `@radix-ui/react-label`.
- `src/components/ui/popover.tsx` : Floating popover primitive built on `@radix-ui/react-popover`.
- `src/components/ui/radio-group.tsx` : Radio button group primitive built on `@radix-ui/react-radio-group`.
- `src/components/ui/scroll-area.tsx` : Custom scrollable area primitive (`ScrollArea`, `ScrollBar`).
- `src/components/ui/select.tsx` : Styled dropdown select primitive built on `@radix-ui/react-select`.
- `src/components/ui/separator.tsx` : Horizontal/vertical divider primitive built on `@radix-ui/react-separator`.
- `src/components/ui/sheet.tsx` : Slide-over drawer/sheet primitive built on `@radix-ui/react-dialog` (used for mobile nav and detail panels).
- `src/components/ui/sidebar.tsx` : Collapsible app sidebar layout provider and menu primitives powering `src/app/(app)/layout.tsx`.
- `src/components/ui/skeleton.tsx` : Animated shimmer placeholder block for loading states.
- `src/components/ui/switch.tsx` : Toggle switch control built on `@radix-ui/react-switch`.
- `src/components/ui/table.tsx` : Styled semantic HTML table primitives (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`).
- `src/components/ui/tabs.tsx` : Tabbed navigation primitive (`Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`).
- `src/components/ui/textarea.tsx` : Styled multi-line textarea primitive.
- `src/components/ui/toast.tsx` : Toast notification primitives built on `@radix-ui/react-toast`.
- `src/components/ui/toaster.tsx` : Global toast viewport component rendering active toasts from `useToast`.
- `src/components/ui/tooltip.tsx` : Hover tooltip primitive built on `@radix-ui/react-tooltip`.

---

## 5. Custom Hooks (`src/hooks/`)

- `src/hooks/use-auth.tsx` : React context (`AuthProvider`), `useAuth` hook, and `withAuth` HOC managing Firebase Auth user state, Firestore subscription status, and route protection redirects.
- `src/hooks/use-mobile.tsx` : Responsive viewport hook (`useIsMobile`) detecting widths below `1024px` via `matchMedia`.
- `src/hooks/use-primary-occupation.ts` : Hook subscribing to and mutating the user's saved primary NOC occupation across session cache and Firestore.
- `src/hooks/use-toast.ts` : State reducer and `useToast` hook managing transient toast notifications across the app.

---

## 6. Libraries, Calculators, Storage, Data & Middleware (`src/lib/` & `src/middleware.ts`)

### Middleware, Utilities & Environment

- `src/middleware.ts` : Next.js Edge middleware checking for the `__auth_session` cookie on protected app routes and redirecting unauthenticated visitors to sign-in.
- `src/lib/env.ts` : Zod validation schemas for required client (`env`) and lazy runtime server (`getServerEnv`) environment variables.
- `src/lib/utils.ts` : Tailwind class merging helper (`cn` combining `clsx` and `tailwind-merge`).

### Auth, Sessions, Firebase & Billing

- `src/lib/firebase.ts` : Initializes the client-side Firebase app, Auth, and Firestore instances when public config env vars are present.
- `src/lib/firebase-admin.ts` : Initializes the server-only Firebase Admin SDK (`getFirebaseAdminApp`, `getAdminAuth`, `getAdminFirestore`) from `FIREBASE_SERVICE_ACCOUNT_KEY`.
- `src/lib/auth.ts` : Client-side Firebase Auth helpers for email/password sign-up/sign-in, Google popup auth, password reset, email-link sign-in, and pending email-link persistence.
- `src/lib/auth-server.ts` : Server-side auth helpers verifying session cookies (`getSessionUser`, `requireAuth`), checking active subscriptions (`userHasActiveSubscription`, `requirePremium`), and returning HTTP error responses.
- `src/lib/session.ts` : Server actions exchanging a Firebase ID token for a 14-day signed HTTP-only session cookie (`setSessionCookie`, `clearSessionCookie`).
- `src/lib/session-constants.ts` : Shared Edge/Node-safe `SESSION_COOKIE_NAME` constant (`__auth_session`).
- `src/lib/stripe.ts` : Client-side Stripe helpers (`getCheckoutUrl`, `getPortalUrl`) integrating with the Firebase Stripe Payments extension via Firestore and Cloud Functions.
- `src/lib/firestore-listener-errors.ts` : Centralized `onSnapshot` error dispatcher emitting `firestore-listener-error` browser events while suppressing benign teardown errors.

### AI Clients, Chatbot Actions & Shared Language Conversion

- `src/lib/actions.ts` : Server action (`handleChat`) enforcing `requirePremium()` before invoking the Genkit `immigrationChatbot` flow.
- `src/lib/anthropic-client.ts` : Shared Anthropic Messages API helper (`resolveAnthropicModel`, `callAnthropic`, `parseJsonObject`) used by the CRS, OWPS, and master router AI agents.
- `src/lib/clb-conversion.ts` : Shared IRCC language-test to CLB/NCLC conversion functions (`celpipToClb`, `ieltsToClb`, `pteToClb`, `tefToNclc`, `tcfToNclc`, `scoreToClb`, `convertModuleScoresToClb`) synced with `docs/clb-conversion-tables.md`.
- `src/lib/score-agent-launch.ts` : Maps `ScoreAgentId` values to launch status (`ai_ready` vs `coming_soon`), destination href, and CTA label for the master router.

### CRS Calculator & CRS AI Interview

- `src/lib/crs.ts` : Core Express Entry CRS points calculation engine (`calculateCrs`, `resolveFrenchAndEnglishScores`) aligned with official IRCC criteria including Nov 2026 high-wage tiers.
- `src/lib/crs-form-draft.ts` : Serializes, validates, and restores in-progress classic CRS wizard drafts (`buildCrsFormDraft`, `applyCrsFormDraft`, `isCrsFormDraft`).
- `src/lib/crs-storage.ts` : Firestore persistence and real-time subscriptions for `current`, `hypothetical`, and `ai` CRS score documents under `customers/{userId}/crsScore`.
- `src/lib/crs-interview-schema.ts` : Question catalog, option lists, branching logic, stale-session checks, and `CrsInput` mapping for the CRS AI interview.
- `src/lib/crs-interview-actions.ts` : Premium server actions persisting CRS AI interview sessions, handling option selection/NOC lookup/chat turns, saving to dashboard, and exposing master router & CRS score assistant actions.
- `src/lib/crs-cic-knowledge.ts` : Official IRCC/CIC CRS criteria knowledge base text and improvement-hint builder grounding the CRS post-score AI assistant.
- `src/lib/ircc-high-wage-nocs.ts` : Official IRCC Express Entry high-wage 5-digit NOC 2021 lookup table (`tier_1_3x`, `tier_1_5x`, `tier_2x`) with normalization and points/label helpers.

### Ontario Workforce Priority Stream (OWPS) Calculator & AI Interview

- `src/lib/ontario-workforce-priority.ts` : Core Ontario Workforce Priority Stream EOI points calculation engine supporting both job-offer and self-employed physician pathways.
- `src/lib/ontario-workforce-priority-storage.ts` : Firestore read/write/subscribe helpers for `current` and `ai` OWPS score documents under `customers/{userId}/owpsScore`.
- `src/lib/owps-interview-schema.ts` : Question catalog, option lists, branching rules, raw language-score mapping, and `toOwpsInput` conversion for the OWPS AI interview.
- `src/lib/owps-interview-actions.ts` : Premium server actions persisting OWPS AI interview sessions, applying NOC lookups, saving scores to the dashboard, and running the OWPS score assistant.
- `src/lib/owps-knowledge.ts` : Official Ontario/OINP OWPS EOI knowledge base text and improvement-hint builder grounding the OWPS post-score AI assistant.
- `src/lib/owps-noc-lookup.ts` : Maps Supabase `noc_data` rows to OWPS TEER/category buckets and performs hybrid keyword + title-embedding search (`searchOwpsNocMatches`).

### Dashboard & Primary Occupation Storage

- `src/lib/dashboard-preferences.ts` : Firestore read/subscribe/update helpers for dashboard score card visibility toggles under `customers/{userId}/dashboardPreferences/cards`.
- `src/lib/dashboard-stash.ts` : Session-storage/in-memory cache for dashboard latest draw, scores, preferences, and accordion state to speed up return navigation.
- `src/lib/primary-occupation-storage.ts` : Firestore + session cache persistence for the user's primary NOC occupation under `customers/{userId}/dashboardPreferences/primaryOccupation`.

### NOC Finder, Data & Static Assets

- `src/lib/noc.ts` : Supabase + OpenAI helper implementing intent classification, keyword extraction/escaping, title and description pgvector searches, and result merging for `/api/noc`.
- `src/lib/noc-chat-storage.ts` : Per-user sessionStorage and in-memory cache (capped at 50 messages) preserving NOC Finder chat history across route changes.
- `src/lib/data/noc-job-titles.json` : Static JSON dataset of 516 NOC 2021 occupation codes, titles, and TEER levels.
- `src/lib/placeholder-images.json` : Metadata JSON referencing the Toronto skyline hero illustration stored in Firebase Storage.

### Supabase, Draw Tracker, Program Finder & Program Tracker

- `src/lib/supabase.ts` : Creates the Supabase client (`createNocSupabaseClient`) with URL normalization for NOC vector/keyword queries.
- `src/lib/supabase/server-client.ts` : Server-only Supabase client factory (`getSupabaseServerClient`) and config error helper used by Server Components, actions, and route handlers.
- `src/lib/supabase-draws.ts` : Server actions querying cached Express Entry/PNP draws, distinct program/category filter lists, and draw details from Supabase.
- `src/lib/draw-types.ts` : Zod schema (`DrawFieldsSchema`) and TypeScript `Draw` type shared across Draw Tracker components and server actions.
- `src/lib/draw-details-display.ts` : Parses markdown draw details and sanitizes HTML via `isomorphic-dompurify` for safe rendering in the Draw Tracker detail panel.
- `src/lib/draw-tracker-ui-stash.ts` : Persists applied Draw Tracker filters and view mode (`card`/`table`) in session storage.
- `src/lib/draw-tracker-filtered-stash.ts` : Short-TTL cache storing filtered Draw Tracker result snapshots keyed by active filters.
- `src/lib/draw-tracker-initial-state.ts` : Client helper resolving initial Draw Tracker list state so unfiltered bootstrap rows do not flash when saved filters are active.
- `src/lib/supabase-program-finder.ts` : Authenticated server actions loading Program Finder filter options, occupation/NOC eligibility rows, and browse-mode rows from Supabase.
- `src/lib/program-finder-types.ts` : TypeScript types for Program Finder rows, modes, filters, and search results.
- `src/lib/program-finder-noc-group.ts` : Groups flat NOC eligibility rows by program/pathway, builds matrix keys, formats category labels, and checks eligibility.
- `src/lib/program-finder-browse-group.ts` : Sorts Program Finder browse-mode stream rows by program name and stream name.
- `src/lib/program-tracker-data.ts` : Structured static catalog (`TRACKED_PROGRAMS`) plus category filter and occupation display helpers powering `/program-tracker`.

---

## 7. Scripts & Database SQL (`scripts/`)

- `scripts/generate-noc-embeddings.ts` : Batch CLI script generating OpenAI `text-embedding-3-small` vectors for `noc_data` job titles and descriptions and writing them to Supabase.
- `scripts/seed-shipping-countries.ts` : One-time Firebase Admin script seeding `products/shipping_countries` with `["CA", "US"]` for the Stripe extension.
- `scripts/noc-embedding-columns-and-rpc.sql` : Supabase SQL setup enabling `pgvector`, adding 1536-dim `embedding_title`/`embedding_desc` columns on `public.noc_data`, and defining similarity RPCs.
- `scripts/supabase-draw-distinct-rpc.sql` : Supabase SQL functions (`get_draw_distinct_program_names`, `get_draw_distinct_categories`) returning distinct draw filter values in one query.
- `scripts/supabase-draw-tracker-flat.example.sql` : Example Supabase SQL view (`draw_tracker_flat`) showing how to flatten normalized draw tables for `getSupabaseDraws`.
- `scripts/supabase-program-finder-view.sql` : Supabase SQL view (`program_eligibility_v`) joining `category_occupations`, `stream`, and `Programs` for occupation-based Program Finder queries.
- `scripts/supabase-program-finder-browse-view.sql` : Supabase SQL view (`program_browse_v`) joining `stream` and `Programs` for browse-mode Program Finder queries.

---

## 8. Public Assets (`public/`)

- `public/logo.png` : Public logo image file (currently 0 bytes / empty placeholder).
- `public/sw.js` : Minimal service worker listening for `push` events and displaying web push notifications.

---

## 9. Documentation (`docs/`, `README.md`, `SITEMAP.md`)

- `README.md` : Top-level project overview summarizing features, tech stack, and setup details for Next Stop.
- `SITEMAP.md` : Concise route, component, library, API, and design-system sitemap documentation.
- `docs/blueprint.md` : Early product blueprint (under original name "TheCanIndian") outlining core features and initial style guidelines.
- `docs/clb-conversion-tables.md` : Master human-readable IRCC language-test to CLB/NCLC equivalency tables kept in sync with `src/lib/clb-conversion.ts`.
- `docs/master-file-reference.md` : This master reference file listing every file in the repository and describing its role.

---

## 10. Configuration, Firebase, Editor Rules & Workspace Files

### Project & Build Configuration

- `package.json` : NPM manifest defining project metadata, Node 20 engine, scripts (`dev`, `build`, `lint`, `typecheck`, `genkit:dev`, `deploy:rules`), and dependencies.
- `package-lock.json` : Locked dependency tree generated by npm.
- `tsconfig.json` : TypeScript compiler configuration (strict mode, ES2017 target, bundler resolution, Next.js plugin, path aliases).
- `tsconfig.tsbuildinfo` : Tracked TypeScript incremental build cache file (generated artifact).
- `next.config.ts` : Next.js configuration defining `/draw-tracker-2` → `/draw-tracker` permanent redirect, remote image hosts, and build flags.
- `next-env.d.ts` : Auto-generated Next.js TypeScript ambient type references.
- `tailwind.config.ts` : Tailwind CSS configuration with dark mode class strategy, content globs, custom font variables, colors, and animations.
- `postcss.config.mjs` : PostCSS configuration enabling the Tailwind CSS plugin.
- `components.json` : shadcn/ui CLI configuration pointing to `tailwind.config.ts`, `src/app/globals.css`, and `@/` aliases.
- `.gitignore` : Git ignore rules excluding `node_modules`, `.next`, build outputs, and local secret files.

### Firebase & Deployment

- `firebase.json` : Firebase CLI config mapping Firestore security rules and the `firestore-stripe-payments` extension version.
- `.firebaserc` : Firebase project alias configuration (`thecanindian` default) and extension instance etags.
- `firestore.rules` : Firestore security rules enforcing owner-only access on user subcollections (`crsScore`, `owpsScore`, `dashboardPreferences`, billing, read-only `scoreInterviews`) and public read on `products`.
- `apphosting.yaml` : Firebase App Hosting build settings and required Secret Manager environment variable mappings.
- `extensions/firestore-stripe-payments.env` : Configuration parameters for the Invertase Firebase Stripe Payments extension.

### Cursor Rules, IDX Workspace & Miscellaneous Root Files

- `.cursor/rules/project-conventions.mdc` : Always-applied Cursor rule summarizing Next Stop stack, architecture, and directory layout.
- `.cursor/rules/react-patterns.mdc` : Cursor rule covering React/Next.js component, `"use client"`, hook, and state conventions.
- `.cursor/rules/styling.mdc` : Cursor rule documenting Tailwind utility, animation, and semantic color conventions.
- `.idx/dev.nix` : Firebase Studio / Project IDX Nix environment config installing Node.js 20 and Zulu Java with emulator detection disabled.
- `.idx/icon.png` : Workspace icon asset used by Project IDX / Firebase Studio.
- `.modified` : Empty 0-byte marker file present at the repository root.
- `lucide-react` : Stray 15-byte root file containing the text `RefreshCw, Send` (likely created accidentally during editing/shell output).

---

## 11. Deleted in Working Tree (Still Tracked in Git)

These 14 files appear in `git ls-files` as tracked in the current commit, but have been deleted locally in the working tree (replaced by the unified Ontario Workforce Priority Stream calculator, new knowledge modules, and Supabase pgvector search):

- `src/app/(app)/ontario-foreign-worker-calculator/page.tsx` : (Deleted from working tree; still tracked in Git) Legacy Ontario Employer Job Offer: Foreign Worker stream calculator page.
- `src/app/(app)/ontario-indemand-calculator/page.tsx` : (Deleted from working tree; still tracked in Git) Legacy Ontario In-Demand Skills stream calculator page.
- `src/app/(app)/ontario-international-student-calculator/page.tsx` : (Deleted from working tree; still tracked in Git) Legacy Ontario International Student stream calculator page.
- `src/app/api/crs/route.ts` : (Deleted from working tree; still tracked in Git) Legacy CRS API route handler.
- `src/app/api/noc/test-extract/route.ts` : (Deleted from working tree; still tracked in Git) Legacy NOC extraction test API route.
- `src/components/particle-background.tsx` : (Deleted from working tree; still tracked in Git) Legacy decorative particle background component.
- `src/lib/data/crs-instructions.ts` : (Deleted from working tree; still tracked in Git) Legacy CRS instruction data module (superseded by `src/lib/crs-cic-knowledge.ts`).
- `src/lib/ontario-foreign-worker.ts` : (Deleted from working tree; still tracked in Git) Legacy Ontario Foreign Worker EOI scoring logic.
- `src/lib/ontario-foreign-worker-storage.ts` : (Deleted from working tree; still tracked in Git) Legacy Firestore storage for Ontario Foreign Worker scores.
- `src/lib/ontario-indemand.ts` : (Deleted from working tree; still tracked in Git) Legacy Ontario In-Demand Skills EOI scoring logic.
- `src/lib/ontario-indemand-storage.ts` : (Deleted from working tree; still tracked in Git) Legacy Firestore storage for Ontario In-Demand Skills scores.
- `src/lib/ontario-international-student.ts` : (Deleted from working tree; still tracked in Git) Legacy Ontario International Student EOI scoring logic.
- `src/lib/ontario-international-student-storage.ts` : (Deleted from working tree; still tracked in Git) Legacy Firestore storage for Ontario International Student scores.
- `src/lib/pinecone.ts` : (Deleted from working tree; still tracked in Git) Legacy Pinecone vector database client (replaced by Supabase pgvector in `src/lib/noc.ts`).
