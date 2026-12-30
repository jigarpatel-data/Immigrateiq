import { z } from "zod";

/** Same field names as Airtable + Supabase mappers so the tracker UI stays unchanged. */
export const DrawFieldsSchema = z.object({
  "Draw Date": z.string(),
  Province: z.string(),
  Category: z.string(),
  Score: z.string().optional(),
  "Total Draw Invitations": z.string().optional(),
  "NOC/Other": z.string(),
  URL: z.string().url(),
  Details: z.string().optional(),
  Notes: z.string().optional(),
  matchedNocs: z.array(z.string()).optional(),
});

export type Draw = z.infer<typeof DrawFieldsSchema> & { id: string };
