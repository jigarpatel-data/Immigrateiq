import { Suspense } from "react";
import { EmailLinkClient } from "./email-link-client";

export default function EmailLinkPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Completing sign-in...</div>}>
      <EmailLinkClient />
    </Suspense>
  );
}
