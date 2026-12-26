/**
 * One-time seed for Stripe Firebase extension shipping countries.
 * Requires FIREBASE_SERVICE_ACCOUNT_KEY in .env.local (or the environment).
 *
 *   npx tsx scripts/seed-shipping-countries.ts
 */
import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

loadEnv({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) {
    throw new Error("Set FIREBASE_SERVICE_ACCOUNT_KEY before running this script.");
  }
  const app = getApps().length
    ? getApps()[0]!
    : initializeApp({ credential: cert(JSON.parse(raw)) });
  const db = getFirestore(app);
  await db.collection("products").doc("shipping_countries").set(
    { allowed_countries: ["CA", "US"] },
    { merge: true }
  );
  console.log("Seeded products/shipping_countries with CA, US.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
