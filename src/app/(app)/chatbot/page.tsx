
"use client";

import { useSearchParams } from "next/navigation";
import { ChatInterface } from "@/components/chat-interface";
import NocChat from "@/components/noc/NocChat";
import { PremiumContent } from "@/components/premium-content";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { withAuth, useAuth } from "@/hooks/use-auth";
import { Bot, Search } from "lucide-react";

function ChatbotPage() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? undefined;
  const userId = user?.uid ?? "";

  return (
    <PremiumContent>
      <div className="flex flex-col h-full">
        <Tabs defaultValue="chatbot" className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2 max-w-lg">
            <TabsTrigger value="chatbot">
              <Bot className="mr-2 h-4 w-4" />
              AI Chatbot
            </TabsTrigger>
            <TabsTrigger value="noc-finder">
              <Search className="mr-2 h-4 w-4" />
              NOC Finder
            </TabsTrigger>
          </TabsList>
          <TabsContent forceMount value="chatbot" className="flex-1 mt-4 data-[state=inactive]:hidden">
            <ChatInterface userId={userId} initialMessage={initialQuery} />
          </TabsContent>
          <TabsContent forceMount value="noc-finder" className="mt-4 flex w-full min-w-0 flex-1 flex-col data-[state=inactive]:hidden">
            <NocChat userId={userId} authLoading={authLoading} />
          </TabsContent>
        </Tabs>
      </div>
    </PremiumContent>
  );
}

export default withAuth(ChatbotPage);
