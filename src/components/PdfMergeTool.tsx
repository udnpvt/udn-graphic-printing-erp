import React, { useMemo, useState } from "react";
import { FilePlus2, GripVertical, Merge, Trash2, Upload } from "lucide-react";
import { PDFDocument } from "pdf-lib";

interface PdfFileItem {
  id: string;
  file: File;
}

export default function PdfMergeTool() {
  const [files, setFiles] = useState<PdfFileItem[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const totalSize = useMemo(() => files.reduce((sum, item) => sum + item.file.size, 0), [files]);

  const addFiles = (selected: FileList | null) => {
    if (!selected) return;
    const pdfs = Array.from(selected).filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    if (!pdfs.length) {
      alert("Please select PDF files only.");
      return;
    }
    setFiles((current) => [
      ...current,
      ...pdfs.map((file) => ({ id: `${Date.now()}-${Math.random()}`, file })),
    ]);
  };

  const moveFile = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setFiles((current) => {
      const next = [...current];
      const sourceIndex = next.findIndex((item) => item.id === sourceId);
      const targetIndex = next.findIndex((item) => item.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const [item] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  };

  const mergePdfs = async () => {
    if (files.length < 2) {
      alert("Add at least two PDF files to merge.");
      return;
    }

    setIsMerging(true);
    try {
      const merged = await PDFDocument.create();
      for (const item of files) {
        const source = await PDFDocument.load(await item.file.arrayBuffer());
        const pages = await merged.copyPages(source, source.getPageIndices());
        pages.forEach((page) => merged.addPage(page));
      }

      const bytes = await merged.save();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `merged-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert("Could not merge one or more PDF files. Please check that the files are valid PDFs.");
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/45 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-white">PDF Merge</h3>
            <p className="mt-1 text-[10px] text-zinc-500">Add PDF files, arrange their order, and download one merged PDF.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-800/60 bg-blue-950/30 px-4 py-2 text-xs font-bold text-blue-300 hover:bg-blue-950/50">
            <Upload className="h-4 w-4" /> Add PDFs
            <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
          </label>
        </div>

        {files.length === 0 ? (
          <label className="mt-5 flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/60 p-8 text-center hover:border-blue-700">
            <FilePlus2 className="h-9 w-9 text-zinc-600" />
            <span className="mt-3 text-sm font-bold text-white">Select PDF files</span>
            <span className="mt-1 text-xs text-zinc-500">Choose two or more files. Their listed order will be used in the merged PDF.</span>
            <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
          </label>
        ) : (
          <div className="mt-5 space-y-2">
            {files.map((item, index) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDraggedId(item.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => { if (draggedId) moveFile(draggedId, item.id); setDraggedId(null); }}
                onDragEnd={() => setDraggedId(null)}
                className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
              >
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-600" />
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-[10px] font-black text-zinc-300">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{item.file.name}</p>
                  <p className="text-[10px] text-zinc-500">{(item.file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                <button type="button" onClick={() => setFiles((current) => current.filter((entry) => entry.id !== item.id))} className="rounded-lg p-2 text-zinc-500 hover:bg-red-950/40 hover:text-red-400" aria-label="Remove PDF">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-emerald-900/50 bg-emerald-950/15 p-5">
        <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">Merge Summary</h4>
        <div className="mt-4 space-y-3 text-xs text-zinc-400">
          <div className="flex justify-between"><span>PDF Files</span><strong className="text-white">{files.length}</strong></div>
          <div className="flex justify-between"><span>Total Size</span><strong className="text-white">{(totalSize / 1024 / 1024).toFixed(2)} MB</strong></div>
        </div>
        <button type="button" disabled={files.length < 2 || isMerging} onClick={mergePdfs} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">
          <Merge className="h-4 w-4" /> {isMerging ? "Merging..." : "Merge & Download PDF"}
        </button>
        {files.length > 0 && <button type="button" onClick={() => setFiles([])} className="mt-2 w-full rounded-xl border border-zinc-800 px-4 py-2 text-xs text-zinc-400 hover:text-white">Clear All</button>}
      </div>
    </div>
  );
}
