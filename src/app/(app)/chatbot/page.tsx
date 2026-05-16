
"use client";

import { ChatInterface } from "@/components/chat-interface";
import NocChat from "@/components/noc/NocChat";
import { PremiumContent } from "@/components/premium-content";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { withAuth } from "@/hooks/use-auth";
import { Bot, Search } from "lucide-react";

function ChatbotPage() {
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
          <TabsContent value="chatbot" className="flex-1 mt-4">
            <ChatInterface />
          </TabsContent>
          <TabsContent value="noc-finder" className="mt-4 flex w-full min-w-0 flex-1 flex-col">
            <NocChat />
          </TabsContent>
        </Tabs>
      </div>
    </PremiumContent>
  );
}

export default withAuth(ChatbotPage);
