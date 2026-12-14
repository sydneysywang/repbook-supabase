"use client";

import { useParams } from "next/navigation";

import { TemplateForm } from "@/components/template-form";

// Client page: with Cache Components the id is runtime data (AGENTS.md).
export default function EditTemplatePage() {
  const { id } = useParams<{ id: string }>();
  return <TemplateForm key={id} templateId={id} />;
}
