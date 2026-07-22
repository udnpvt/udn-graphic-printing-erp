import React, { useMemo, useState } from "react";
import { Boxes, Plus, RotateCcw } from "lucide-react";
import { JobItem, RawMaterial, Service, SmartBookSize, SmartPrintType } from "../types";
import { formatLKR } from "../utils";
import type { SmartPrintDraft } from "./SmartPdfPrintCalculator";

interface Props {
  services: Service[];
  materials: RawMaterial[];
  onSendToJobEntry: (draft: SmartPrintDraft) => void;
}

const materialName = (material?: RawMaterial) => material?.name || material?.materialName || "A4 Paper";

export default function SmartPrintBuilderCalculator({ services, materials, onSendToJobEntry }: Props) {
  const builderServices = useMemo(
    () => services.filter((service) => service.status === "active" && service.serviceType === "smartBook" && service.smartBookConfig),
    [services],
  );
  const [serviceId, setServiceId] = useState(builderServices[0]?.id || "");
  const service = builderServices.find((entry) => entry.id === serviceId) || builderServices[0];
  const config = service?.smartBookConfig;
  const [size, setSize] = useState<SmartBookSize>(config?.supportedSizes?.[0] || "A6");
  const [printType, setPrintType] = useState<SmartPrintType>(config?.supportedPrintTypes?.[0] || "bw");
  const [printSide, setPrintSide] = useState<"single" | "double">(config?.printSideSupport === "doubleOnly" ? "double" : "single");
  const [pages, setPages] = useState(100);
  const [quantity, setQuantity] = useState(1);
  const [designCharge, setDesignCharge] = useState(0);

  const resetForService = (nextId: string) => {
    setServiceId(nextId);
    const next = builderServices.find((entry) => entry.id === nextId);
    const nextConfig = next?.smartBookConfig;
    setSize(nextConfig?.supportedSizes?.[0] || "A6");
    setPrintType(nextConfig?.supportedPrintTypes?.[0] || "bw");
    setPrintSide(nextConfig?.printSideSupport === "doubleOnly" ? "double" : "single");
    setPages(100);
    setQuantity(1);
    setDesignCharge(0);
  };

  const result = useMemo(() => {
    if (!service || !config) return null;
    const pagesPerA4Side = size === "A6" ? 4 : size === "A5" ? 2 : 1;
    const sidesPerSheet = printSide === "double" ? 2 : 1;
    const sheetsPerItem = Math.ceil(Math.max(1, pages) / (pagesPerA4Side * sidesPerSheet));
    const totalSheets = sheetsPerItem * Math.max(1, quantity);
    const mappedId = printType === "bw"
      ? (printSide === "double" ? config.bwDoubleServiceId : config.bwSingleServiceId)
      : (printSide === "double" ? config.colorDoubleServiceId : config.colorSingleServiceId);
    const mappedService = services.find((entry) => entry.id === mappedId);
    const rate = Number(printSide === "double"
      ? (mappedService?.doubleSidePrice ?? mappedService?.defaultPrice ?? 0)
      : (mappedService?.singleSidePrice ?? mappedService?.defaultPrice ?? 0));
    const printCharge = totalSheets * rate;
    const total = printCharge + Math.max(0, designCharge);
    const paper = materials.find((entry) => entry.id === config.paperMaterialId);
    return { totalSheets, mappedService, rate, printCharge, total, paper };
  }, [service, config, size, printSide, printType, pages, quantity, designCharge, services, materials]);

  const addToDraft = () => {
    if (!service || !config || !result) return;
    if (!result.mappedService) {
      alert(`Map the A4 ${printType === "bw" ? "B/W" : "Colour"} ${printSide === "double" ? "Double Side" : "One Side"} service first.`);
      return;
    }
    if (!result.paper) {
      alert("Select the A4 paper stock material in this Smart Print Builder service.");
      return;
    }
    if (result.totalSheets > Number(result.paper.quantity || 0)) {
      alert(`${materialName(result.paper)} stock is not enough. Available: ${result.paper.quantity}. Required: ${result.totalSheets}.`);
      return;
    }
    const item: JobItem = {
      serviceId: service.id,
      stockMaterialId: result.paper.id,
      stockMaterialName: materialName(result.paper),
      stockUsagePerUnit: result.totalSheets,
      materialAllocations: [{ materialId: result.paper.id, materialName: materialName(result.paper), usagePerUnit: result.totalSheets }],
      name: `${service.name} – ${size}`,
      description: [
        printType === "bw" ? "B/W" : "Color",
        printSide === "double" ? "Double Side" : "Single Side",
        `${pages} Pages × ${quantity} ${quantity === 1 ? "Book" : "Books"}`,
        `${result.totalSheets} A4 Sheets`,
        designCharge > 0 ? "Design Included" : "",
      ].filter(Boolean).join(" | "),
      unitPrice: result.total,
      quantity: 1,
      amount: result.total,
      serviceCategory: service.category || "other",
      specifications: { bookSize: size, pagesPerBook: pages, bookQuantity: quantity, bookPrintType: printType, designCharge, calculatedA4Sheets: result.totalSheets, printSide },
    };
    onSendToJobEntry({ items: [item], customerFiles: [], subTotal: result.total, source: "smartPdfWorkspace" });
    alert("Smart Print Builder job added to the Job Entry draft list.");
  };

  if (!builderServices.length) {
    return <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/50 p-8 text-center"><Boxes className="mx-auto h-8 w-8 text-zinc-600"/><h4 className="mt-3 text-sm font-bold text-white">No Smart Print Builder services</h4><p className="mt-1 text-xs text-zinc-500">Create one from Inventory & Services first.</p></div>;
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/45 p-5">
        <div className="flex items-center justify-between"><div><h4 className="text-sm font-black text-white">Smart Print Builder Calculator</h4><p className="mt-1 text-[10px] text-zinc-500">Calculate here, then send the completed job to the existing Job Entry draft list.</p></div><button type="button" onClick={() => resetForService(service?.id || "")} className="inline-flex items-center gap-1 text-[10px] text-zinc-500 hover:text-white"><RotateCcw className="h-3 w-3"/> Reset</button></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-xs text-zinc-400 sm:col-span-2">Builder Service<select value={service?.id || ""} onChange={(e) => resetForService(e.target.value)} className="input mt-1">{builderServices.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
          <label className="text-xs text-zinc-400">Print Size<select value={size} onChange={(e) => setSize(e.target.value as SmartBookSize)} className="input mt-1">{(config?.supportedSizes || ["A6","A5","A4"]).map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select></label>
          <label className="text-xs text-zinc-400">Print Type<select value={printType} onChange={(e) => setPrintType(e.target.value as SmartPrintType)} className="input mt-1">{(config?.supportedPrintTypes || ["bw","color"]).map((entry) => <option key={entry} value={entry}>{entry === "bw" ? "Black & White" : "Colour"}</option>)}</select></label>
          <label className="text-xs text-zinc-400">Print Side<select value={printSide} onChange={(e) => setPrintSide(e.target.value as "single" | "double")} disabled={config?.printSideSupport !== "singleAndDouble"} className="input mt-1">{config?.printSideSupport !== "doubleOnly" && <option value="single">One Side</option>}{config?.printSideSupport !== "singleOnly" && <option value="double">Double Side</option>}</select></label>
          <label className="text-xs text-zinc-400">Pages / Printed Sides per Item<input type="number" min="1" value={pages} onChange={(e) => setPages(Math.max(1, Number(e.target.value)))} className="input mt-1"/></label>
          <label className="text-xs text-zinc-400">Quantity<input type="number" min="1" value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} className="input mt-1"/></label>
          <label className="text-xs text-zinc-400">Design Charge<input type="number" min="0" value={designCharge} onChange={(e) => setDesignCharge(Math.max(0, Number(e.target.value)))} className="input mt-1"/></label>
        </div>
      </div>
      <div className="rounded-2xl border border-violet-900/50 bg-violet-950/15 p-5">
        <h4 className="text-xs font-black uppercase tracking-wider text-violet-300">Live Price & Stock</h4>
        <div className="mt-4 space-y-3 text-xs text-zinc-400">
          <div className="flex justify-between"><span>Required A4 Sheets</span><strong className="text-white">{result?.totalSheets || 0}</strong></div>
          <div className="flex justify-between"><span>Available Stock</span><strong className="text-white">{Number(result?.paper?.quantity || 0)}</strong></div>
          <div className="flex justify-between"><span>Current A4 Rate</span><strong className="text-white">{formatLKR(result?.rate || 0)}</strong></div>
          <div className="flex justify-between"><span>Printing Cost</span><strong className="text-white">{formatLKR(result?.printCharge || 0)}</strong></div>
          <div className="flex justify-between"><span>Design Charge</span><strong className="text-white">{formatLKR(designCharge)}</strong></div>
          <div className="flex justify-between border-t border-violet-900/40 pt-3 text-sm"><span className="text-zinc-300">Grand Total</span><strong className="text-violet-300">{formatLKR(result?.total || 0)}</strong></div>
        </div>
        <button type="button" onClick={addToDraft} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-xs font-bold text-white hover:bg-violet-500"><Plus className="h-4 w-4"/> Add to Job Entry Draft List</button>
        <p className="mt-3 text-[10px] leading-5 text-zinc-500">No invoice or stock deduction happens here. Open Job Entry, select the draft, enter payment, then Confirm & Save Job.</p>
      </div>
    </div>
  );
}
