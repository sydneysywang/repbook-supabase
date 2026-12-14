"use client";

import { useParams } from "next/navigation";

import { TemplateDetail } from "@/components/template-detail";

// Client page: with Cache Components the id is runtime data (AGENTS.md).
export default function TemplatePage() {
  const { id } = useParams<{ id: string }>();
  return <TemplateDetail key={id} templateId={id} />;
}
