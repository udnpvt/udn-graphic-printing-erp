import React, { useEffect, useMemo, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

(pdfjsLib as any).GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileText,
  Layers3,
  Loader2,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  UploadCloud,
} from "lucide-react";
import {
  AppLanguage,
  Customer,
  JobItem,
  PdfJobAttachment,
  RawMaterial,
  Service,
} from "../types";
import { formatLKR } from "../utils";
import SmartPrintBuilderCalculator from "./SmartPrintBuilderCalculator";

export interface SmartPrintDraft {
  items: JobItem[];
  customerFiles: PdfJobAttachment[];
  subTotal: number;
  source: "smartPdfWorkspace";
}

interface SmartPdfPrintCalculatorProps {
  language: AppLanguage;
  customers: Customer[];
  services: Service[];
  materials: RawMaterial[];
  onSendToJobEntry: (draft: SmartPrintDraft) => void;
}

type PrintMode = "single" | "double";
type WorkspaceMode = "pdf" | "merge" | "builder" | null;
type WorkspaceTab = "details" | "jobs" | "pricing" | "stock";

type CalculatorJob = PdfJobAttachment & {
  blackWhitePages?: number[];
  colourPages?: number[];
  id: string;
  serviceId: string;
  copies: number;
  printMode: PrintMode;
  singleSidePrice: number;
  doubleSidePrice: number;
  excludePages: string;
  blankPages: string;
  isReading?: boolean;
  error?: string;
  expanded: boolean;
};

type PageParseResult = {
  pages: number[];
  count: number;
  normalized: string;
  error?: string;
};

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatLocalTime = (date: Date) =>
  `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

const detectPdfDetails = async (file: File): Promise<{ pageCount: number; blankPages: number[]; blackWhitePages: number[]; colourPages: number[] }> => {
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = (pdfjsLib as any).getDocument({
    data,
    useSystemFonts: true,
    isEvalSupported: false,
  });

  let pdf: any;
  try {
    pdf = await loadingTask.promise;
    const pageCount = Number(pdf.numPages || 0);
    const blankPages: number[] = [];
    const blackWhitePages: number[] = [];
    const colourPages: number[] = [];
    const OPS = (pdfjsLib as any).OPS || {};

    const imagePaintOps = new Set<number>(
      [
        OPS.paintImageXObject,
        OPS.paintImageXObjectRepeat,
        OPS.paintInlineImageXObject,
        OPS.paintInlineImageXObjectGroup,
        OPS.paintImageMaskXObject,
        OPS.paintImageMaskXObjectGroup,
        OPS.paintSolidColorImageMask,
      ].filter((value): value is number => typeof value === "number")
    );

    const textPaintOps = new Set<number>(
      [OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText]
        .filter((value): value is number => typeof value === "number")
    );

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        /*
         * Some scanner-made PDFs contain full-page images that PDF.js can render
         * very faintly at a tiny scale. Therefore blank detection uses both:
         * 1) PDF operator inspection (to recognise scanned image pages), and
         * 2) a full RGBA pixel analysis at a safer render scale.
         */
        let hasPaintedImage = false;
        let hasPaintedText = false;

        try {
          const operatorList = await page.getOperatorList();
          for (const fn of operatorList.fnArray as number[]) {
            if (imagePaintOps.has(fn)) hasPaintedImage = true;
            if (textPaintOps.has(fn)) hasPaintedText = true;
            if (hasPaintedImage && hasPaintedText) break;
          }
        } catch {
          // Pixel analysis below remains the source of truth if operator reading fails.
        }

        const viewport = page.getViewport({ scale: 1 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", {
          alpha: false,
          willReadFrequently: true,
        });
        if (!context) continue;

        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        context.save();
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.restore();

        await page.render({
          canvasContext: context,
          viewport,
          background: "rgb(255,255,255)",
          intent: "display",
        }).promise;

        const { data: pixels } = context.getImageData(0, 0, canvas.width, canvas.height);
        const marginX = Math.max(1, Math.floor(canvas.width * 0.01));
        const marginY = Math.max(1, Math.floor(canvas.height * 0.01));
        const usableWidth = Math.max(1, canvas.width - marginX * 2);
        const usableHeight = Math.max(1, canvas.height - marginY * 2);
        const usablePixels = usableWidth * usableHeight;

        let visiblePixels = 0;
        let strongPixels = 0;
        let colouredPixels = 0;

        for (let y = marginY; y < canvas.height - marginY; y += 1) {
          let index = (y * canvas.width + marginX) * 4;
          for (let x = marginX; x < canvas.width - marginX; x += 1, index += 4) {
            const r = pixels[index];
            const g = pixels[index + 1];
            const b = pixels[index + 2];
            const maxChannel = Math.max(r, g, b);
            const minChannel = Math.min(r, g, b);
            const darkness = 255 - Math.min(r, g, b);

            if (darkness >= 8) visiblePixels += 1;
            if (darkness >= 24) strongPixels += 1;
            if (darkness >= 12 && maxChannel - minChannel >= 16 && maxChannel < 250) {
              colouredPixels += 1;
            }
          }
        }

        const visibleRatio = visiblePixels / Math.max(1, usablePixels);
        const strongRatio = strongPixels / Math.max(1, usablePixels);

        const pixelLooksBlank =
          visiblePixels < Math.max(60, Math.floor(usablePixels * 0.00012)) &&
          strongPixels < Math.max(18, Math.floor(usablePixels * 0.000035));

        // A painted full-page image is never a blank page, even when the scanner
        // produced an unusually pale image that falls below the pixel thresholds.
        const isBlank = pixelLooksBlank && !hasPaintedImage && !hasPaintedText;

        if (isBlank) {
          blankPages.push(pageNumber);
        } else {
          const colourRatioWithinContent = colouredPixels / Math.max(1, visiblePixels);
          const hasMeaningfulColour =
            colouredPixels >= Math.max(12, Math.floor(usablePixels * 0.00002)) &&
            colourRatioWithinContent >= 0.004;

          if (hasMeaningfulColour) colourPages.push(pageNumber);
          else blackWhitePages.push(pageNumber);
        }

        // Keep ratios referenced for easier browser debugging without changing UI.
        void visibleRatio;
        void strongRatio;
      } finally {
        page.cleanup?.();
      }
    }

    return { pageCount, blankPages, blackWhitePages, colourPages };
  } finally {
    await pdf?.destroy?.();
    await loadingTask?.destroy?.();
  }
};


type MergePdfItem = {
  id: string;
  file: File;
  fileName: string;
  fileSize: number;
  pageCount: number;
  isReading: boolean;
  error?: string;
};

const createObjectId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function PdfMergeTool() {
  const [files, setFiles] = useState<MergePdfItem[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [mergedUrl, setMergedUrl] = useState<string | null>(null);
  const [mergedName, setMergedName] = useState("merged-document.pdf");
  const [mergeError, setMergeError] = useState("");

  useEffect(() => () => {
    if (mergedUrl) URL.revokeObjectURL(mergedUrl);
  }, [mergedUrl]);

  const resetMergedResult = () => {
    setMergedUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setMergeError("");
  };

  const addFiles = async (selectedFiles: FileList | File[]) => {
    const pdfFiles = Array.from(selectedFiles).filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    if (!pdfFiles.length) return;
    resetMergedResult();

    const incoming: MergePdfItem[] = pdfFiles.map((file) => ({
      id: createObjectId(), file, fileName: file.name, fileSize: file.size,
      pageCount: 0, isReading: true,
    }));
    setFiles((current) => [...current, ...incoming]);

    for (const item of incoming) {
      try {
        const source = await PDFDocument.load(await item.file.arrayBuffer(), { ignoreEncryption: false });
        const pageCount = source.getPageCount();
        setFiles((current) => current.map((entry) => entry.id === item.id ? { ...entry, pageCount, isReading: false } : entry));
      } catch (error) {
        const message = error instanceof Error ? error.message : "PDF could not be read.";
        setFiles((current) => current.map((entry) => entry.id === item.id ? { ...entry, isReading: false, error: message } : entry));
      }
    }
  };

  const removeFile = (id: string) => {
    resetMergedResult();
    setFiles((current) => current.filter((item) => item.id !== id));
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    resetMergedResult();
    setFiles((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const mergeFiles = async () => {
    const validFiles = files.filter((item) => !item.error && !item.isReading);
    if (validFiles.length < 2) {
      setMergeError("Upload at least two readable PDF files.");
      return;
    }

    setIsMerging(true);
    setMergeError("");
    try {
      const merged = await PDFDocument.create();
      for (const item of validFiles) {
        const source = await PDFDocument.load(await item.file.arrayBuffer(), { ignoreEncryption: false });
        const copiedPages = await merged.copyPages(source, source.getPageIndices());
        copiedPages.forEach((page) => merged.addPage(page));
      }

      const bytes = await merged.save();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setMergedUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return url;
      });

      const firstName = validFiles[0]?.fileName.replace(/\.pdf$/i, "") || "merged-document";
      setMergedName(`${firstName}-merged.pdf`);
    } catch (error) {
      setMergeError(error instanceof Error ? error.message : "PDF merge failed.");
    } finally {
      setIsMerging(false);
    }
  };

  const downloadMerged = () => {
    if (!mergedUrl) return;
    const anchor = document.createElement("a");
    anchor.href = mergedUrl;
    anchor.download = mergedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const printMerged = () => {
    if (!mergedUrl) return;
    const printWindow = window.open(mergedUrl, "_blank", "noopener,noreferrer");
    if (!printWindow) {
      setMergeError("Popup was blocked. Allow popups and press Print Merged PDF again.");
      return;
    }
    window.setTimeout(() => {
      try { printWindow.focus(); printWindow.print(); } catch { /* PDF viewer remains open for manual print. */ }
    }, 1200);
  };

  const totalPages = files.reduce((sum, item) => sum + item.pageCount, 0);
  const hasErrors = files.some((item) => Boolean(item.error));
  const canMerge = files.length >= 2 && !files.some((item) => item.isReading) && !hasErrors;

  return <div className="space-y-4">
    <label className="flex min-h-[165px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-blue-800/60 bg-blue-950/10 px-5 text-center transition hover:bg-blue-950/20">
      <UploadCloud className="h-9 w-9 text-blue-400" />
      <h4 className="mt-4 text-base font-black text-white">Upload separate PDF files</h4>
      <p className="mx-auto mt-2 max-w-2xl text-xs leading-5 text-zinc-500">Select all customer PDFs together. The files are merged locally in the order shown below.</p>
      <span className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white">Choose PDF Files</span>
      <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(event) => { if (event.target.files) void addFiles(event.target.files); event.target.value = ""; }} />
    </label>

    <div className="grid grid-cols-3 gap-2">
      {statCard("PDF files", files.length)}
      {statCard("Total pages", totalPages)}
      {statCard("Status", mergedUrl ? "Merged" : files.length ? "Ready" : "Waiting", Boolean(mergedUrl))}
    </div>

    {!files.length ? (
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-8 text-center text-xs text-zinc-600">Upload two or more PDF files to create one printable PDF.</div>
    ) : (
      <div className="space-y-2">
        {files.map((item, index) => <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/55 p-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-xs font-black text-blue-300">{index + 1}</div>
          <FileText className="h-5 w-5 shrink-0 text-zinc-500" />
          <div className="min-w-[180px] flex-1">
            <p className="truncate text-xs font-black text-white">{item.fileName}</p>
            <p className={`mt-1 text-[9px] ${item.error ? "text-red-400" : "text-zinc-500"}`}>
              {item.isReading ? "Reading PDF…" : item.error ? item.error : `${item.pageCount} page${item.pageCount === 1 ? "" : "s"} · ${(item.fileSize / 1024 / 1024).toFixed(2)} MB`}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" disabled={index === 0} onClick={() => moveFile(index, -1)} title="Move up" className="rounded-lg border border-zinc-800 p-2 text-zinc-400 hover:text-white disabled:opacity-25"><ChevronUp className="h-4 w-4" /></button>
            <button type="button" disabled={index === files.length - 1} onClick={() => moveFile(index, 1)} title="Move down" className="rounded-lg border border-zinc-800 p-2 text-zinc-400 hover:text-white disabled:opacity-25"><ChevronDown className="h-4 w-4" /></button>
            <button type="button" onClick={() => removeFile(item.id)} title="Remove PDF" className="rounded-lg border border-zinc-800 p-2 text-zinc-500 hover:border-red-800 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>)}
      </div>
    )}

    {mergeError && <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-3 text-xs text-red-300">{mergeError}</div>}

    <div className="flex flex-wrap gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
      <button type="button" disabled={!canMerge || isMerging} onClick={() => void mergeFiles()} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40">
        {isMerging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers3 className="h-4 w-4" />} {isMerging ? "Merging…" : "Merge PDFs"}
      </button>
      <button type="button" disabled={!mergedUrl} onClick={downloadMerged} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-black text-white disabled:opacity-35"><Save className="h-4 w-4" /> Download Merged PDF</button>
      <button type="button" disabled={!mergedUrl} onClick={printMerged} className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-blue-950/30 px-4 py-2.5 text-xs font-black text-blue-200 disabled:opacity-35"><Printer className="h-4 w-4" /> Print Merged PDF</button>
      <button type="button" disabled={!files.length} onClick={() => { resetMergedResult(); setFiles([]); }} className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2.5 text-xs font-bold text-zinc-500 disabled:opacity-35"><RotateCcw className="h-4 w-4" /> Clear</button>
    </div>

    {mergedUrl && <div className="overflow-hidden rounded-2xl border border-blue-800/50 bg-zinc-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 p-3"><div><p className="text-xs font-black text-white">Merged PDF Preview</p><p className="mt-1 text-[9px] text-zinc-500">{mergedName} · {totalPages} pages</p></div><span className="rounded-full bg-emerald-950/50 px-3 py-1 text-[9px] font-black text-emerald-300">READY TO PRINT</span></div>
      <iframe title="Merged PDF preview" src={mergedUrl} className="h-[620px] w-full bg-white" />
    </div>}
  </div>;
}

const compactPageRanges = (pages: number[]) => {
  if (!pages.length) return "";
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  for (let index = 1; index <= sorted.length; index += 1) {
    const current = sorted[index];
    if (current === previous + 1) {
      previous = current;
      continue;
    }
    parts.push(start === previous ? String(start) : `${start}-${previous}`);
    start = current;
    previous = current;
  }
  return parts.join(",");
};

const countPdfPages = async (file: File): Promise<number> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    text += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  const pageObjects = text.match(/\/Type\s*\/Page(?!s)\b/g);
  if (pageObjects?.length) return pageObjects.length;

  const counts = [...text.matchAll(/\/Count\s+(\d+)/g)]
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (counts.length) return Math.max(...counts);
  throw new Error("Page count could not be detected. Enter it manually.");
};

const parsePageExpression = (input: string, totalPages: number): PageParseResult => {
  const value = input.trim();
  if (!value) return { pages: [], count: 0, normalized: "" };
  if (totalPages <= 0) return { pages: [], count: 0, normalized: "", error: "Enter original pages first." };

  const unique = new Set<number>();
  const tokens = value.split(",").map((token) => token.trim()).filter(Boolean);

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (page < 1 || page > totalPages) {
        return { pages: [], count: 0, normalized: "", error: `Page ${page} is outside 1-${totalPages}.` };
      }
      unique.add(page);
      continue;
    }

    const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!range) {
      return { pages: [], count: 0, normalized: "", error: `Invalid value “${token}”. Use 8,12 or 1-5.` };
    }

    const start = Number(range[1]);
    const end = Number(range[2]);
    if (start < 1 || start > end || end > totalPages) {
      return { pages: [], count: 0, normalized: "", error: `Invalid range “${token}” for pages 1-${totalPages}.` };
    }

    for (let page = start; page <= end; page += 1) unique.add(page);
  }

  const pages = [...unique].sort((a, b) => a - b);
  return { pages, count: pages.length, normalized: pages.join(",") };
};

const calculateJob = (job: CalculatorJob) => {
  const originalPages = Math.max(0, Math.floor(Number(job.pageCount || 0)));
  const copies = Math.max(1, Math.floor(Number(job.copies || 1)));
  const excluded = parsePageExpression(job.excludePages || "", originalPages);
  const blank = parsePageExpression(job.blankPages || "", originalPages);

  const removed = new Set<number>();
  if (!excluded.error) excluded.pages.forEach((page) => removed.add(page));
  if (!blank.error) blank.pages.forEach((page) => removed.add(page));

  const excludedPages = excluded.error ? 0 : excluded.count;
  const blankPages = blank.error ? 0 : blank.count;
  const duplicateRemovedPages = excluded.error || blank.error
    ? 0
    : excluded.pages.filter((page) => blank.pages.includes(page)).length;
  const removedPages = excluded.error || blank.error ? 0 : removed.size;
  const printablePages = Math.max(0, originalPages - removedPages);

  const doubleSheetsPerCopy = job.printMode === "double" ? Math.floor(printablePages / 2) : 0;
  const singleSheetsPerCopy = job.printMode === "double" ? printablePages % 2 : printablePages;
  const sheetsPerCopy = doubleSheetsPerCopy + singleSheetsPerCopy;
  const paperSheets = sheetsPerCopy * copies;
  const doubleSheets = doubleSheetsPerCopy * copies;
  const singleSheets = singleSheetsPerCopy * copies;

  const pricePerCopy =
    doubleSheetsPerCopy * Math.max(0, Number(job.doubleSidePrice || 0)) +
    singleSheetsPerCopy * Math.max(0, Number(job.singleSidePrice || 0));
  const lineTotal = pricePerCopy * copies;

  return {
    originalPages,
    excludedPages,
    blankPages,
    duplicateRemovedPages,
    removedPages,
    printablePages,
    copies,
    sheetsPerCopy,
    paperSheets,
    doubleSheetsPerCopy,
    singleSheetsPerCopy,
    doubleSheets,
    singleSheets,
    lineTotal,
    parseError: excluded.error ? `Excluded pages: ${excluded.error}` : blank.error ? `Blank pages: ${blank.error}` : undefined,
  };
};

const fileSizeLabel = (bytes?: number) => {
  if (!bytes) return "PDF";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const statCard = (label: string, value: React.ReactNode, accent = false) => (
  <div className={`rounded-xl border p-3 ${accent ? "border-blue-800/60 bg-blue-950/35" : "border-zinc-800 bg-zinc-950/55"}`}>
    <p className={`text-[9px] font-semibold uppercase tracking-[0.14em] ${accent ? "text-blue-400" : "text-zinc-500"}`}>{label}</p>
    <p className="mt-1.5 text-base font-black text-white">{value}</p>
  </div>
);

export default function SmartPdfPrintCalculator({
  language,
  services,
  materials,
  onSendToJobEntry,
}: SmartPdfPrintCalculatorProps) {
  const [expanded, setExpanded] = useState(true);
  const [activeMode, setActiveMode] = useState<WorkspaceMode>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("details");
  const [jobs, setJobs] = useState<CalculatorJob[]>([]);
  const [saving, setSaving] = useState(false);

  const printServices = useMemo(
    () => services.filter((service) => service.status === "active" && (service.category === "documentPrint" || service.supportsDoubleSide)),
    [services],
  );
  const defaultService = printServices[0] || services.find((service) => service.status === "active");

  const createBaseJob = (name: string): CalculatorJob => ({
    id: `PDF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sourceMode: "pdf",
    fileName: name,
    fileUrl: "",
    fileSize: undefined,
    pageCount: 0,
    excludePages: "",
    blankPages: "",
    excludedPageCount: 0,
    blankPageCount: 0,
    printablePageCount: 0,
    copies: 1,
    printMode: defaultService?.supportsDoubleSide ? "double" : "single",
    serviceId: defaultService?.id || "",
    singleSidePrice: Number(defaultService?.singleSidePrice ?? defaultService?.defaultPrice ?? 0),
    doubleSidePrice: Number(defaultService?.doubleSidePrice ?? defaultService?.defaultPrice ?? 0),
    paperSheets: 0,
    lineTotal: 0,
    expanded: true,
    blackWhitePages: [],
    colourPages: [],
  });

  const updateJob = (id: string, patch: Partial<CalculatorJob>) => {
    setJobs((current) => current.map((job) => (job.id === id ? { ...job, ...patch } : job)));
  };

  const pdfJobs = jobs;
  const totals = useMemo(
    () => pdfJobs.reduce(
      (summary, job) => {
        const result = calculateJob(job);
        summary.jobs += 1;
        summary.originalPages += result.originalPages;
        summary.excludedPages += result.excludedPages;
        summary.blankPages += result.blankPages;
        summary.printablePages += result.printablePages * result.copies;
        summary.doubleSheets += result.doubleSheets;
        summary.singleSheets += result.singleSheets;
        summary.paperSheets += result.paperSheets;
        summary.amount += result.lineTotal;
        return summary;
      },
      { jobs: 0, originalPages: 0, excludedPages: 0, blankPages: 0, printablePages: 0, doubleSheets: 0, singleSheets: 0, paperSheets: 0, amount: 0 },
    ),
    [pdfJobs],
  );

  const stockSummary = useMemo(() => {
    const grouped = new Map<string, { materialId: string; materialName: string; required: number; available: number }>();

    pdfJobs.forEach((job) => {
      const result = calculateJob(job);
      const service = services.find((entry) => entry.id === job.serviceId);
      const materialId = service?.linkedMaterialId || "";
      const material = materials.find((entry) => entry.id === materialId);
      const required = result.paperSheets * Number(service?.stockUsagePerUnit || 1);
      const key = materialId || `unlinked-${job.id}`;
      const current = grouped.get(key);

      grouped.set(key, {
        materialId,
        materialName: material?.name || material?.materialName || "No linked material",
        required: (current?.required || 0) + required,
        available: Number(material?.quantity || 0),
      });
    });

    const rows = [...grouped.values()].map((row) => ({
      ...row,
      remaining: row.available - row.required,
      sufficient: Boolean(row.materialId) && row.required <= row.available,
    }));

    return {
      rows,
      hasInsufficientStock: rows.some((row) => !row.sufficient),
    };
  }, [pdfJobs, services, materials]);

  const handlePdfFiles = async (files: FileList | File[]) => {
    const selected = Array.from(files).filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    if (!selected.length) return;

    for (const file of selected) {
      const initial = { ...createBaseJob(file.name), fileSize: file.size, isReading: true };
      setJobs((current) => [...current, initial]);
      try {
        if (file.size > 12 * 1024 * 1024) throw new Error("Maximum supported PDF size is 12 MB per file.");
        const details = await detectPdfDetails(file);
        updateJob(initial.id, {
          pageCount: details.pageCount,
          blankPages: compactPageRanges(details.blankPages),
          blankPageCount: details.blankPages.length,
          blackWhitePages: details.blackWhitePages,
          colourPages: details.colourPages,
          // Drafts intentionally keep metadata only. Avoiding a base64 copy here
          // prevents large PDFs from exhausting browser memory/localStorage.
          fileUrl: "",
          isReading: false,
          error: undefined,
        });
      } catch (error) {
        updateJob(initial.id, { isReading: false, error: error instanceof Error ? error.message : "PDF could not be read." });
      }
    }
  };

  const selectService = (id: string, serviceId: string) => {
    const service = services.find((entry) => entry.id === serviceId);
    updateJob(id, {
      serviceId,
      printMode: service?.supportsDoubleSide ? "double" : "single",
      singleSidePrice: Number(service?.singleSidePrice ?? service?.defaultPrice ?? 0),
      doubleSidePrice: Number(service?.doubleSidePrice ?? service?.defaultPrice ?? 0),
    });
  };

  const clearPdfWorkspace = () => {
    setJobs([]);
  };

  const sendToJobEntry = () => {
    if (saving) return;
    if (!pdfJobs.length) return alert("Upload at least one PDF.");

    for (const job of pdfJobs) {
      const result = calculateJob(job);
      if (job.isReading) return alert(`Please wait until ${job.fileName} finishes analysis.`);
      if (job.error) return alert(`${job.fileName}: ${job.error}`);
      if (result.originalPages <= 0) return alert(`Enter a valid original page count for ${job.fileName}.`);
      if (result.parseError) return alert(`${job.fileName}: ${result.parseError}`);
      if (result.printablePages <= 0) return alert(`${job.fileName} has no printable pages.`);
      if (!job.serviceId) return alert(`Select a print service for ${job.fileName}.`);
    }

    if (stockSummary.hasInsufficientStock) {
      const problem = stockSummary.rows.find((row) => !row.sufficient);
      return alert(problem?.materialId
        ? `${problem.materialName}: stock is insufficient. Need ${Math.abs(problem.remaining)} more.`
        : "A selected print service has no linked stock material.");
    }

    const items: JobItem[] = pdfJobs.map((job) => {
      const result = calculateJob(job);
      const service = services.find((entry) => entry.id === job.serviceId);
      const material = materials.find((entry) => entry.id === service?.linkedMaterialId);
      const printTypeLabel = String(service?.name || "").toLowerCase().includes("color") || String(service?.name || "").toLowerCase().includes("colour")
        ? "Color"
        : "B/W";
      const paperSizeLabel = service?.sizeSpec?.trim() || "A4";
      const sideLabel = job.printMode === "double" ? "Double Side" : "Single Side";
      const copyLabel = `${result.copies} ${result.copies === 1 ? "Copy" : "Copies"}`;
      const compactDescription = [
        printTypeLabel,
        paperSizeLabel,
        sideLabel,
        `${result.printablePages} Pages × ${copyLabel}`,
        `${result.paperSheets} Sheets`,
      ].filter(Boolean).join(" | ");

      return {
        serviceId: service?.id,
        stockMaterialId: service?.linkedMaterialId || "",
        stockMaterialName: material?.name || material?.materialName || "",
        stockUsagePerUnit: Number(service?.stockUsagePerUnit || 1),
        materialAllocations: service?.materialAllocations,
        // Smart PDF invoice rows stay compact. Full analysis remains in the
        // attachment/specification metadata for Job History and future review.
        name: service?.name || "PDF Document Print",
        description: compactDescription,
        unitPrice: result.sheetsPerCopy > 0 ? result.lineTotal / (result.sheetsPerCopy * result.copies) : result.lineTotal,
        quantity: result.paperSheets,
        amount: result.lineTotal,
        serviceCategory: service?.category || "documentPrint",
        specifications: {
          printSide: job.printMode,
          paperType: service?.sizeSpec || "",
          notes: `Source PDF: ${job.fileName}; excluded: ${job.excludePages || "none"}; blank: ${job.blankPages || "none"}`,
        },
      };
    });

    const attachments: PdfJobAttachment[] = pdfJobs.map((job) => {
      const result = calculateJob(job);
      return {
        fileName: job.fileName, fileUrl: job.fileUrl, fileSize: job.fileSize,
        pageCount: result.originalPages, excludePages: job.excludePages.trim(), blankPages: job.blankPages.trim(),
        excludedPageCount: result.excludedPages, blankPageCount: result.blankPages, printablePageCount: result.printablePages,
        sourceMode: "pdf", copies: result.copies, printMode: job.printMode, serviceId: job.serviceId,
        singleSidePrice: job.singleSidePrice, doubleSidePrice: job.doubleSidePrice,
        doubleSheets: result.doubleSheets, singleSheets: result.singleSheets, paperSheets: result.paperSheets, lineTotal: result.lineTotal,
      };
    });

    setSaving(true);
    try {
      onSendToJobEntry({ items, customerFiles: attachments, subTotal: totals.amount, source: "smartPdfWorkspace" });
      clearPdfWorkspace();
    } finally {
      setSaving(false);
    }
  };

  const modeCards = [
    { id: "pdf" as const, title: "PDF Upload", subtitle: "Upload multiple PDFs, remove excluded/blank pages and calculate exact sheets.", icon: UploadCloud, enabled: true },
    { id: "merge" as const, title: "PDF Merge Tool", subtitle: "Combine many separate customer PDFs into one PDF in the exact order you choose.", icon: FileText, enabled: true },
    { id: "builder" as const, title: "Smart Print Builder", subtitle: "Calculate saved print products and send them to the Job Entry draft list.", icon: Layers3, enabled: true },
  ];

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-blue-900/50 bg-zinc-950/75 shadow-xl shadow-black/25">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-zinc-900/45">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600/15 p-2.5 text-blue-300"><Layers3 className="h-5 w-5" /></div>
          <div>
            <h3 className="text-sm font-black tracking-wide text-white">🧮 SMART PRINT CALCULATOR</h3>
            <p className="mt-0.5 text-[10px] text-zinc-500">PDF calculation, job preparation and stock-aware printing</p>
          </div>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-zinc-500" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
      </button>

      {expanded && (
        <div className="border-t border-zinc-800/80 p-4 sm:p-5">
          {!activeMode ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {modeCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button key={card.id} type="button" onClick={() => { setActiveMode(card.id); setActiveTab("details"); }} className="group rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5 text-left transition hover:-translate-y-0.5 hover:border-blue-700/70 hover:bg-blue-950/15">
                    <div className="flex items-start justify-between gap-3">
                      <div className="rounded-xl bg-blue-600/15 p-3 text-blue-300"><Icon className="h-6 w-6" /></div>
                      <span className="rounded-full border border-zinc-800 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-zinc-500">Ready</span>
                    </div>
                    <h4 className="mt-5 text-base font-black text-white">{card.title}</h4>
                    <p className="mt-2 text-xs leading-5 text-zinc-500">{card.subtitle}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => setActiveMode(null)} className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Calculator Home</button>
                <span className="rounded-full border border-blue-900/60 bg-blue-950/25 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-300">{activeMode === "pdf" ? "PDF Upload" : activeMode === "merge" ? "PDF Merge Tool" : "Smart Print Builder"}</span>
              </div>

              {activeMode === "merge" && <PdfMergeTool />}


              {activeMode === "builder" && <SmartPrintBuilderCalculator services={services} materials={materials} onSendToJobEntry={onSendToJobEntry} />}

              {activeMode === "pdf" && (
                <>
                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/45 p-4">
                      <label className="flex min-h-[155px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-blue-800/60 bg-blue-950/10 px-5 text-center transition hover:bg-blue-950/20">
                        <UploadCloud className="h-8 w-8 text-blue-400" />
                        <p className="mt-3 text-sm font-black text-white">Upload PDF files</p>
                        <p className="mt-1 text-[10px] text-zinc-500">Multiple PDFs supported · Maximum 12 MB each</p>
                        <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(event) => { if (event.target.files) void handlePdfFiles(event.target.files); event.target.value = ""; }} />
                      </label>
                    </div>

                    <div className="rounded-2xl border border-blue-800/50 bg-blue-950/20 p-4">
                      <div className="flex items-center justify-between"><h4 className="text-xs font-black text-blue-200">Live Summary</h4><button type="button" onClick={clearPdfWorkspace} className="inline-flex items-center gap-1 text-[10px] text-zinc-500 hover:text-white"><RotateCcw className="h-3 w-3" /> Clear</button></div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {statCard("Printable", totals.printablePages)}
                        {statCard("Sheets", totals.paperSheets)}
                        {statCard("Amount", formatLKR(totals.amount), true)}
                      </div>
                      <div className="mt-4 space-y-2 text-[11px] text-zinc-400">
                        <div className="flex justify-between"><span>Files</span><span className="font-bold text-white">{totals.jobs}</span></div>
                        <div className="flex justify-between"><span>Double sheets</span><span className="font-bold text-white">{totals.doubleSheets}</span></div>
                        <div className="flex justify-between"><span>Single sheets</span><span className="font-bold text-white">{totals.singleSheets}</span></div>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950/40 p-1.5">
                    <div className="flex min-w-max gap-1">
                      {(["details", "jobs", "pricing", "stock"] as WorkspaceTab[]).map((tab) => (
                        <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`rounded-lg px-4 py-2 text-[11px] font-bold capitalize transition ${activeTab === tab ? "bg-blue-600 text-white" : "text-zinc-500 hover:bg-zinc-900 hover:text-white"}`}>{tab === "details" ? "PDF Details" : tab === "jobs" ? "Job List" : tab === "pricing" ? "Pricing" : "Stock"}</button>
                      ))}
                    </div>
                  </div>

                  {activeTab === "details" && (
                    <div className="space-y-3">
                      {!pdfJobs.length ? (
                        <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-8 text-center text-xs text-zinc-600">Upload a PDF to begin.</div>
                      ) : pdfJobs.map((job) => {
                        const result = calculateJob(job);
                        const service = services.find((entry) => entry.id === job.serviceId);
                        const supportsDouble = Boolean(service?.supportsDoubleSide);
                        return (
                          <article key={job.id} className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/55">
                            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                              <button type="button" onClick={() => updateJob(job.id, { expanded: !job.expanded })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                                <div className="rounded-lg bg-red-500/10 p-2 text-red-300"><FileText className="h-4 w-4" /></div>
                                <div className="min-w-0"><p className="truncate text-xs font-bold text-white">{job.fileName}</p><p className="mt-0.5 text-[9px] text-zinc-500">{fileSizeLabel(job.fileSize)} · {result.originalPages} original pages</p></div>
                              </button>
                              <div className="flex items-center gap-2">
                                {job.isReading && <Loader2 className="h-4 w-4 animate-spin text-blue-400" />}
                                <span className="rounded-lg bg-blue-950/40 px-2.5 py-1 text-[10px] font-black text-blue-300">{formatLKR(result.lineTotal)}</span>
                                <button type="button" onClick={() => setJobs((current) => current.filter((entry) => entry.id !== job.id))} className="rounded-lg p-2 text-zinc-600 hover:bg-red-950/30 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                                <button type="button" onClick={() => updateJob(job.id, { expanded: !job.expanded })} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-900 hover:text-white">{job.expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>
                              </div>
                            </div>

                            {job.expanded && (
                              <div className="border-t border-zinc-800 p-4">
                                {job.error && <div className="mb-3 rounded-lg border border-red-900/60 bg-red-950/25 p-3 text-[10px] text-red-300">{job.error}</div>}
                                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                  <label className="space-y-1.5"><span className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Service</span><select value={job.serviceId} onChange={(event) => selectService(job.id, event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white"><option value="">Select service</option>{printServices.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
                                  <label className="space-y-1.5"><span className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Original Pages</span><input type="number" min={0} value={job.pageCount} onChange={(event) => updateJob(job.id, { pageCount: Math.max(0, Math.floor(Number(event.target.value || 0))) })} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white" /></label>
                                  <label className="space-y-1.5"><span className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Print Mode</span><select value={job.printMode} onChange={(event) => updateJob(job.id, { printMode: event.target.value as PrintMode })} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white"><option value="single">Single Side</option>{supportsDouble && <option value="double">Double Side</option>}</select></label>
                                  <label className="space-y-1.5"><span className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Copies / Sets</span><input type="number" min={1} value={job.copies} onChange={(event) => updateJob(job.id, { copies: Math.max(1, Math.floor(Number(event.target.value || 1))) })} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white" /></label>
                                  <label className="space-y-1.5 md:col-span-1 xl:col-span-2"><span className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Excluded Pages</span><input value={job.excludePages} onChange={(event) => updateJob(job.id, { excludePages: event.target.value })} placeholder="Example: 1-3,8,12" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white" /></label>
                                  <label className="space-y-1.5 md:col-span-1 xl:col-span-2"><span className="text-[9px] font-bold uppercase tracking-wide text-amber-500">Blank Pages</span><input value={job.blankPages} onChange={(event) => updateJob(job.id, { blankPages: event.target.value })} placeholder="Example: 4,9-10" className="w-full rounded-lg border border-amber-900/60 bg-zinc-900 px-3 py-2.5 text-xs text-white" /></label>
                                </div>
                                {result.parseError && <p className="mt-2 text-[10px] text-red-400">{result.parseError}</p>}
                                {result.duplicateRemovedPages > 0 && <p className="mt-2 text-[10px] text-amber-400">{result.duplicateRemovedPages} page(s) appear in both lists and are deducted only once.</p>}
                                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
                                  {statCard("Original", result.originalPages)}
                                  {statCard("Excluded", result.excludedPages)}
                                  {statCard("Blank", result.blankPages)}
                                  {statCard("Printable", result.printablePages)}
                                  {statCard("Double", result.doubleSheets)}
                                  {statCard("Single", result.singleSheets)}
                                  {statCard("Sheets", result.paperSheets)}
                                  {statCard("Total", formatLKR(result.lineTotal), true)}
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === "jobs" && (
                    <div className="overflow-hidden rounded-xl border border-zinc-800">
                      <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-xs"><thead className="bg-zinc-900/80 text-[9px] uppercase tracking-wider text-zinc-500"><tr><th className="px-4 py-3">PDF</th><th className="px-4 py-3">Printable</th><th className="px-4 py-3">Double</th><th className="px-4 py-3">Single</th><th className="px-4 py-3">Copies</th><th className="px-4 py-3">Sheets</th><th className="px-4 py-3 text-right">Amount</th></tr></thead><tbody className="divide-y divide-zinc-800">{pdfJobs.map((job) => { const result = calculateJob(job); return <tr key={job.id} className="bg-zinc-950/40"><td className="px-4 py-3 font-semibold text-white">{job.fileName}</td><td className="px-4 py-3 text-zinc-300">{result.printablePages}</td><td className="px-4 py-3 text-zinc-300">{result.doubleSheets}</td><td className="px-4 py-3 text-zinc-300">{result.singleSheets}</td><td className="px-4 py-3 text-zinc-300">{result.copies}</td><td className="px-4 py-3 font-bold text-white">{result.paperSheets}</td><td className="px-4 py-3 text-right font-black text-blue-300">{formatLKR(result.lineTotal)}</td></tr>; })}</tbody></table></div>
                    </div>
                  )}

                  {activeTab === "pricing" && (
                    <div className="space-y-3">{pdfJobs.map((job) => { const service = services.find((entry) => entry.id === job.serviceId); const supportsDouble = Boolean(service?.supportsDoubleSide); return <div key={job.id} className="rounded-xl border border-zinc-800 bg-zinc-950/45 p-4"><p className="mb-3 truncate text-xs font-bold text-white">{job.fileName}</p><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5"><span className="text-[9px] uppercase tracking-wide text-zinc-500">Single-side price</span><input type="number" min={0} step="0.01" value={job.singleSidePrice} onChange={(event) => updateJob(job.id, { singleSidePrice: Math.max(0, Number(event.target.value || 0)) })} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white" /></label><label className="space-y-1.5"><span className="text-[9px] uppercase tracking-wide text-zinc-500">Double-side price</span><input type="number" min={0} step="0.01" disabled={!supportsDouble} value={job.doubleSidePrice} onChange={(event) => updateJob(job.id, { doubleSidePrice: Math.max(0, Number(event.target.value || 0)) })} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs text-white disabled:opacity-40" /></label></div></div>; })}</div>
                  )}

                  {activeTab === "stock" && (
                    <div className="space-y-3">
                      {stockSummary.rows.map((row, index) => (
                        <div key={`${row.materialId}-${index}`} className={`rounded-xl border p-4 ${row.sufficient ? "border-emerald-900/60 bg-emerald-950/15" : "border-red-900/60 bg-red-950/20"}`}>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-bold text-white">{row.materialName}</p>
                              <p className={`mt-1 text-[10px] ${row.sufficient ? "text-emerald-400" : "text-red-400"}`}>{row.sufficient ? "Stock available" : row.materialId ? `Insufficient stock · Need ${Math.abs(row.remaining)} more` : "Link a stock material to this service"}</p>
                            </div>
                            <div className="grid grid-cols-3 gap-4 text-right">
                              <div><p className="text-[8px] uppercase text-zinc-500">Current</p><p className="text-sm font-black text-white">{row.available}</p></div>
                              <div><p className="text-[8px] uppercase text-zinc-500">Required</p><p className="text-sm font-black text-white">{row.required}</p></div>
                              <div><p className="text-[8px] uppercase text-zinc-500">Remaining</p><p className={`text-sm font-black ${row.sufficient ? "text-emerald-400" : "text-red-400"}`}>{row.remaining}</p></div>
                            </div>
                          </div>
                        </div>
                      ))}
                      <p className="text-[10px] text-zinc-600">Required stock is combined by material across all uploaded PDFs. Actual stock deduction still happens only after Final Save.</p>
                    </div>
                  )}

                  {pdfJobs.length > 0 && (
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                      <div className="rounded-xl border border-zinc-800 bg-zinc-950/45 p-4">
                        <h4 className="text-xs font-black text-white">Draft Workflow</h4>
                        <p className="mt-2 text-[11px] leading-5 text-zinc-400">PDF details and calculated job items will be transferred to Job Entry as a draft. Customer, discount, payment and final invoice save happen only inside Job Entry.</p>
                      </div>
                      <div className="rounded-xl border border-blue-800/50 bg-blue-950/25 p-4">
                        <h4 className="text-xs font-black text-blue-200">Draft Total</h4>
                        <div className="mt-4 flex justify-between border-t border-blue-800/50 pt-3 text-base font-black text-white"><span>Subtotal</span><span>{formatLKR(totals.amount)}</span></div>
                        {stockSummary.hasInsufficientStock && <p className="mt-3 rounded-lg border border-red-900/60 bg-red-950/25 p-2.5 text-center text-[10px] font-bold text-red-300">Draft blocked: check the Stock tab and add the required material stock.</p>}
                        <button type="button" onClick={sendToJobEntry} disabled={saving || stockSummary.hasInsufficientStock} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Send to Job Entry</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
