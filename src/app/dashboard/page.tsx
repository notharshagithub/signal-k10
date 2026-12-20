"use client";

import { DOCUMENT_LIST_COLUMNS } from "@/lib/utils/constants";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Dropzone } from "@/components/documents/dropzone";
import { DocumentList } from "@/components/documents/document-list";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { UploadMetadata } from "@/components/documents/dropzone";
import type { DocumentWithCompanyJoin } from "@/lib/utils/types";

import {
  FileText,
  TrendingUp,
  AlertTriangle,
  BarChart3,
} from "lucide-react";

interface DashboardStats {
  totalDocuments: number;
  completedDocuments: number;
  processingDocuments: number;
  totalCompanies: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentDocs, setRecentDocs] = useState<DocumentWithCompanyJoin[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    async function fetchData() {
      const [docsResult, companiesResult, recentDocsResult] = await Promise.all([
        supabase.from("documents").select("status", { count: "exact" }),
        supabase.from("companies").select("id", { count: "exact" }),
        supabase.from("documents").select(`${DOCUMENT_LIST_COLUMNS}, companies(name, ticker)`).order("created_at", { ascending: false }).limit(5),
      ]);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const docs = (docsResult.data as any[]) || [];
      const totalDocuments = docsResult.count || 0;
      const completedDocuments = docs.filter(
        (d) => d.status === "completed"
      ).length;
      const processingDocuments = docs.filter(
        (d) =>
          d.status !== "completed" &&
          d.status !== "failed" &&
          d.status !== "uploaded"
      ).length;

      setStats({
        totalDocuments,
        completedDocuments,
        processingDocuments,
        totalCompanies: companiesResult.count || 0,
      });

      if (recentDocsResult.data) {
        const mapped: DocumentWithCompanyJoin[] = recentDocsResult.data.map((d: unknown) => {
          const row = d as DocumentWithCompanyJoin;
          return {
            ...row,
            company_name: row.companies?.name,
            company_ticker: row.companies?.ticker,
          };
        });
        setRecentDocs(mapped);
      }

      setLoading(false);
    }
    fetchData();

    const channel = supabase
      .channel("dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "documents" },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleUpload = async (file: File, metadata: UploadMetadata) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("companyName", metadata.companyName);
    formData.append("ticker", metadata.ticker);
    formData.append("filingType", metadata.filingType);
    formData.append("fiscalYear", metadata.fiscalYear.toString());
    if (metadata.fiscalQuarter) {
      formData.append("fiscalQuarter", metadata.fiscalQuarter.toString());
    }

    const response = await fetch("/api/parse", {
      method: "POST",
      body: formData,
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Upload failed (${response.status})`);
    if (result.documentId) {
      router.push(`/documents/${result.documentId}`);
    }
  };

  const statCards = [
    {
      label: "Total Documents",
      value: stats?.totalDocuments ?? 0,
      icon: FileText,
      color: "text-accent-secondary",
    },
    {
      label: "Analyzed",
      value: stats?.completedDocuments ?? 0,
      icon: TrendingUp,
      color: "text-accent-emerald",
    },
    {
      label: "Processing",
      value: stats?.processingDocuments ?? 0,
      icon: AlertTriangle,
      color: "text-accent-amber",
    },
    {
      label: "Companies",
      value: stats?.totalCompanies ?? 0,
      icon: BarChart3,
      color: "text-accent-primary",
    },
  ];

  return (
    <AppShell title="Dashboard">
      <div className="p-4 space-y-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : statCards.map((stat) => {
                const Icon = stat.icon;
                return (
                  <Card key={stat.label} padding="sm">
                    <div className="flex items-center gap-3">
                      <Icon className={`h-4 w-4 shrink-0 ${stat.color}`} />
                      <span className="text-[13px] text-text-secondary">{stat.label}</span>
                      <span className="ml-auto text-lg font-semibold text-text-primary tabular-nums">
                        {stat.value}
                      </span>
                    </div>
                  </Card>
                );
              })}
        </div>

        <Dropzone onUpload={handleUpload} />

        <div>
          <h2 className="text-sm font-semibold text-text-primary mb-2">Recent documents</h2>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 rounded-md bg-surface-secondary animate-shimmer border border-border-default"
                />
              ))}
            </div>
          ) : recentDocs.length > 0 ? (
            <DocumentList 
              documents={recentDocs} 
              onDelete={async (id) => {
                const response = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
                if (response.ok) {
                  setRecentDocs((prev) => prev.filter((d) => d.id !== id));
                  // Update stats
                  setStats((prev) => prev ? { ...prev, totalDocuments: prev.totalDocuments - 1 } : prev);
                } else {
                  const result = await response.json();
                  alert("Failed to delete document: " + result.error);
                }
              }} 
            />
          ) : (
            <div className="flex items-center justify-center h-24 border border-dashed border-border-default rounded-lg bg-surface-secondary">
              <p className="text-text-secondary text-sm">No recent documents found.</p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
