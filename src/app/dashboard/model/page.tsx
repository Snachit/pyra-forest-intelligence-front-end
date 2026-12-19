import type { Metadata } from "next";
import { ModelCard } from "@/components/dashboard/model-card";
import { PageHeader } from "@/components/hud/hud";

export const metadata: Metadata = { title: "Model" };

export default function ModelPage() {
  return (
    <>
      <PageHeader
        title="Model"
        lede="What the model learns from, how it is validated, and how well it does. Results appear here once the backend has trained and saved it."
      />
      <ModelCard />
    </>
  );
}
