import type { Metadata } from "next";
import { ApiDocsViewer } from "@/components/docs/api-docs-viewer";

export const metadata: Metadata = {
  title: "API Docs — OpenAPI 3.1",
  description: "OpenAPI 3.1 specification for the multi-tenant digital banking platform.",
};

export default function ApiDocsPage() {
  return (
    <main className="min-h-screen bg-canvas">
      <ApiDocsViewer />
    </main>
  );
}
