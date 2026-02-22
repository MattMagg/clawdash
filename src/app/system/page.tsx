"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfigViewer } from "@/components/system/config-viewer";
import { SkillsList } from "@/components/system/skills-list";
import { ModelsList } from "@/components/system/models-list";
import { ChannelsStatus } from "@/components/system/channels-status";
import { ExecApprovals } from "@/components/system/exec-approvals";
import { GatewayDiagnostics } from "@/components/system/gateway-diagnostics";

const tabs = [
  { value: "config", label: "Config" },
  { value: "skills", label: "Skills" },
  { value: "models", label: "Models" },
  { value: "channels", label: "Channels" },
  { value: "approvals", label: "Approvals" },
  { value: "diagnostics", label: "Diagnostics" },
] as const;

export default function SystemPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h1 className="text-lg font-semibold text-zinc-50">System</h1>
        <p className="text-sm text-zinc-500">
          Settings, diagnostics, and system configuration
        </p>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both">
        <Tabs defaultValue="config">
          <TabsList className="bg-zinc-900 border border-zinc-800">
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="data-[state=active]:bg-zinc-800 data-[state=active]:text-zinc-50 data-[state=inactive]:text-zinc-500"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="config">
            <ConfigViewer />
          </TabsContent>

          <TabsContent value="skills">
            <SkillsList />
          </TabsContent>

          <TabsContent value="models">
            <ModelsList />
          </TabsContent>

          <TabsContent value="channels">
            <ChannelsStatus />
          </TabsContent>

          <TabsContent value="approvals">
            <ExecApprovals />
          </TabsContent>

          <TabsContent value="diagnostics">
            <GatewayDiagnostics />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
