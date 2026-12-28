import { redirect } from "next/navigation";

export default function ManitobaSwoRedirectPage() {
  redirect("/manitoba-eoi-calculator?pathway=swo");
}
