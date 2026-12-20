import type { Metadata } from "next";
import { ModelCard } from "@/components/dashboard/model-card";
import { PageHeader } from "@/components/hud/hud";

export const metadata: Metadata = { title: "Model" };

export default function ModelPage() {
  return (
    <>
      <PageHeader
        title="Model"
        lede="What the model learns from, how it was chosen, and how well it does on years it never saw. Read live from the backend's model card."
      />
      <ModelCard />
    </>
  );
}
