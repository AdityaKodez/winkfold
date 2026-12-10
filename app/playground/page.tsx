import type { Metadata } from "next";
import Playground from "@/components/playground";
import { settingsFromParams } from "@/lib/playground";
import "@winkfold/avatars/styles.css";
import "./playground.css";

export const metadata: Metadata = {
  title: "Playground · Winkfold",
  description: "Create, customize and export expressive Winkfold avatars.",
};

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(query)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value === "string") params.set(key, value);
  }
  return <Playground key={params.toString()} initialSettings={settingsFromParams(params)} />;
}
