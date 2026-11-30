import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI IT Helpdesk Automation — Enterprise Portal",
  description: "Autonomous Tier-1 IT Support Desk powered by Grok, LangGraph, Pinecone RAG, and MCP.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
