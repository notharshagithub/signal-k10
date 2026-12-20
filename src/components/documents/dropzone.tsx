"use client";

import React, { useCallback, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FilingType } from "@/lib/utils/types";

interface DropzoneProps {
  onUpload: (file: File, metadata: UploadMetadata) => Promise<void>;
}

export interface UploadMetadata {
  companyName: string;
  ticker: string;
  filingType: FilingType;
  fiscalYear: number;
  fiscalQuarter: number | null;
}

export function Dropzone({ onUpload }: DropzoneProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // False during server rendering, true in the browser (needed for the portal)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [metadata, setMetadata] = useState<UploadMetadata>({
    companyName: "",
    ticker: "",
    filingType: "10-K",
    fiscalYear: new Date().getFullYear(),
    fiscalQuarter: null,
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 
      "application/pdf": [".pdf"],
      "text/html": [".html", ".htm"],
      "text/plain": [".txt", ".text"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"]
    },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024, // 50MB
  });

  const handleSubmit = async () => {
    if (!selectedFile || !metadata.companyName || !metadata.ticker) return;
    setUploading(true);
    setUploadError(null);
    try {
      await onUpload(selectedFile, metadata);
      setSelectedFile(null);
      setMetadata({
        companyName: "",
        ticker: "",
        filingType: "10-K",
        fiscalYear: new Date().getFullYear(),
        fiscalQuarter: null,
      });
    } catch (error) {
      // Keep the form filled in so it can be sent again
      setUploadError(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Drop Area */}
      <div
        {...getRootProps()}
        className={`
          relative flex items-center justify-center gap-3
          rounded-sm border-2 border-dashed px-4 py-3 cursor-pointer
          transition-colors
          ${
            isDragActive
              ? "border-accent-primary bg-accent-primary/5"
              : selectedFile
              ? "border-accent-emerald border-opacity-40 bg-accent-emerald-muted"
              : "border-border-default bg-surface-secondary hover:border-border-strong hover:bg-surface-tertiary"
          }
        `}
      >
        <input {...getInputProps()} />
        <Upload
          className={`h-5 w-5 shrink-0 ${isDragActive ? "text-accent-primary" : "text-stone-300"}`}
        />
        <div>
          <p className="text-sm font-medium text-text-secondary">
            {isDragActive ? "Drop the file here" : "Drop your filing document here"}
          </p>
          <p className="text-xs text-text-tertiary mt-0.5">
            PDF, HTML, DOCX, TXT — up to 50MB
          </p>
        </div>
      </div>

      {/* Metadata Modal Overlay */}
      {selectedFile && mounted && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-surface-secondary/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-2xl bg-surface-primary rounded-2xl shadow-2xl border border-border-default overflow-hidden animate-slide-up">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-border-default">
              <h3 className="text-lg font-bold text-text-primary tracking-tight">
                Document Analysis Setup
              </h3>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                }}
                className="p-2 rounded-full text-text-tertiary hover:text-text-primary hover:bg-surface-tertiary transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-8">
              {/* Selected File Card */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-secondary border border-border-default">
                <div className="h-12 w-12 rounded-xl bg-accent-emerald/10 border border-accent-emerald/20 flex items-center justify-center shrink-0">
                  <FileText className="h-6 w-6 text-accent-emerald" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-text-primary truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-text-secondary mt-0.5">
                    {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                  </p>
                </div>
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                    Company Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Apple Inc."
                    value={metadata.companyName}
                    onChange={(e) =>
                      setMetadata({ ...metadata, companyName: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-border-default bg-surface-secondary text-sm text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none transition-all shadow-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                    Ticker Symbol
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AAPL"
                    value={metadata.ticker}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        ticker: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-border-default bg-surface-secondary text-sm text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none transition-all shadow-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                    Filing Type
                  </label>
                  <select
                    value={metadata.filingType}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        filingType: e.target.value as FilingType,
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-border-default bg-surface-secondary text-sm text-text-primary focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none transition-all shadow-sm"
                  >
                    <option value="10-K">10-K (Annual)</option>
                    <option value="10-Q">10-Q (Quarterly)</option>
                    <option value="earnings_transcript">Earnings Transcript</option>
                    <option value="annual_report">Annual Report</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                    Fiscal Year
                  </label>
                  <input
                    type="number"
                    value={metadata.fiscalYear}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        fiscalYear: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-border-default bg-surface-secondary text-sm text-text-primary focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none transition-all shadow-sm"
                  />
                </div>
                {(metadata.filingType === "10-Q" ||
                  metadata.filingType === "earnings_transcript") && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                      Fiscal Quarter
                    </label>
                    <select
                      value={metadata.fiscalQuarter ?? ""}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          fiscalQuarter: e.target.value
                            ? parseInt(e.target.value, 10)
                            : null,
                        })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-border-default bg-surface-secondary text-sm text-text-primary focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none transition-all shadow-sm"
                    >
                      <option value="">Select Quarter</option>
                      <option value="1">Q1</option>
                      <option value="2">Q2</option>
                      <option value="3">Q3</option>
                      <option value="4">Q4</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            {uploadError && <p className="mt-3 text-[13px] text-accent-red">{uploadError}</p>}
            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-surface-secondary border-t border-border-default">
              <Button
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSubmit}
                loading={uploading}
                disabled={!metadata.companyName || !metadata.ticker}
                icon={uploading ? undefined : <Upload className="h-4 w-4" />}
                className="px-6 rounded-lg"
              >
                {uploading ? "Processing..." : "Start Analysis"}
              </Button>
            </div>
          </div>
        </div>, document.body
      )}
    </div>
  );
}
