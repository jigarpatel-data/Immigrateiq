
"use client";

import { useSearchParams } from "next/navigation";
import { ChatInterface } from "@/components/chat-interface";
import { PremiumContent } from "@/components/premium-content";
import { withAuth, useAuth } from "@/hooks/use-auth";

function ChatbotPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? undefined;
  const userId = user?.uid ?? "";

  return (
    <PremiumContent>
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <ChatInterface userId={userId} initialMessage={initialQuery} />
      </div>
    </PremiumContent>
  );
}

export default withAuth(ChatbotPage);
