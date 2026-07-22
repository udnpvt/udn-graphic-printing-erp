import React, { useMemo, useRef, useState } from "react";
import { Archive, Download, Edit3, FileDown, FileUp, Plus, Printer, RotateCcw, Search, Trash2, X } from "lucide-react";
import {
  AppLanguage,
  DesignFileFormat,
  Product,
  RawMaterial,
  Service,
  ServiceCategory,
  ServiceMaterialAllocation,
  ServiceMaterialType,
  ServiceMode,
  ServiceType,
  SmartBookSize,
  SmartPrintType,
  SmartPrintSideSupport,
} from "../types";
import { formatLKR } from "../utils";

interface ProductsServicesProps {
  language: AppLanguage;
  services: Service[];
  products: Product[];
  materials: RawMaterial[];
  onAddService: (service: Service) => void;
  onAddProduct: (product: Product) => void;
  onUpdateService: (service: Service) => void;
  onDeleteService: (serviceId: string) => void;
  onImportServices?: (services: Service[], mode: "merge" | "replace") => void;
  onUpdateProduct: (product: Product) => void;
  onLogAction: (action: string, details: string) => void;
  initialTab?: "services" | "products";
}

const categories: Array<{ value: ServiceCategory; label: string }> = [
  { value: "photoPrint", label: "Photo Print" },
  { value: "frame", label: "Photo Frame" },
  { value: "documentPrint", label: "Document Print" },
  { value: "sticker", label: "Sticker" },
  { value: "banner", label: "Banner" },
  { value: "flexPrint", label: "Flex Print" },
  { value: "visitingCard", label: "Visiting Card" },
  { value: "lamination", label: "Lamination" },
  { value: "binding", label: "Binding" },
  { value: "designOnly", label: "Design Only" },
  { value: "typeSetting", label: "Type Setting" },
  { value: "other", label: "Other" },
];

const emptyForm = {
  name: "",
  description: "",
  sizeSpec: "",
  category: "other" as ServiceCategory,
  materialType: "other" as ServiceMaterialType,
  serviceMode: "printing" as ServiceMode,
  serviceType: "standard" as ServiceType,
  smartBookSupportedSizes: ["A6", "A5", "A4"] as SmartBookSize[],
  smartBookSupportedPrintTypes: ["bw", "color"] as SmartPrintType[],
  smartBookPrintSideSupport: "singleOnly" as SmartPrintSideSupport,
  smartBookPaperMaterialId: "",
  smartBookBwServiceId: "",
  smartBookColorServiceId: "",
  smartBookBwDoubleServiceId: "",
  smartBookColorDoubleServiceId: "",
  outputFormats: ["PDF"] as DesignFileFormat[],
  typeSettingLanguages: ["Sinhala", "English"],
  singleSidePrice: "",
  doubleSidePrice: "",
  supportsDoubleSide: false,
  materialAllocations: [] as ServiceMaterialAllocation[],
};

const materialName = (material: RawMaterial) => material.name || material.materialName || "Material";

export default function ProductsServices({
  language,
  services,
  materials,
  onAddService,
  onUpdateService,
  onDeleteService,
  onImportServices,
  onLogAction,
}: ProductsServicesProps) {
  const si = language === "si";
  const [query, setQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState(emptyForm);
  const importRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) =>
      !q || [service.name, service.description, service.category, service.sizeSpec]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [services, query]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (service: Service) => {
    const allocations = service.materialAllocations?.length
      ? service.materialAllocations
      : service.linkedMaterialId
        ? [{
            materialId: service.linkedMaterialId,
            materialName: materials.find((m) => m.id === service.linkedMaterialId) ? materialName(materials.find((m) => m.id === service.linkedMaterialId)!) : undefined,
            usagePerUnit: Number(service.stockUsagePerUnit || 1),
          }]
        : [];
    setEditing(service);
    setForm({
      name: service.name,
      description: service.description || "",
      sizeSpec: service.sizeSpec || "",
      category: service.category || "other",
      materialType: service.materialType || "other",
      serviceMode: service.serviceMode || (service.category === "designOnly" ? "designOnly" : "printing"),
      serviceType: service.serviceType || ((allocations.length > 1) ? "multiMaterial" : "standard"),
      smartBookSupportedSizes: service.smartBookConfig?.supportedSizes || ["A6", "A5", "A4"],
      smartBookSupportedPrintTypes: service.smartBookConfig?.supportedPrintTypes || ["bw", "color"],
      smartBookPrintSideSupport: service.smartBookConfig?.printSideSupport || "singleOnly",
      smartBookPaperMaterialId: service.smartBookConfig?.paperMaterialId || "",
      smartBookBwServiceId: service.smartBookConfig?.bwSingleServiceId || "",
      smartBookColorServiceId: service.smartBookConfig?.colorSingleServiceId || "",
      smartBookBwDoubleServiceId: service.smartBookConfig?.bwDoubleServiceId || "",
      smartBookColorDoubleServiceId: service.smartBookConfig?.colorDoubleServiceId || "",
      outputFormats: service.outputFormats || ["PDF"],
      typeSettingLanguages: service.typeSettingLanguages || ["Sinhala", "English"],
      singleSidePrice: String(service.singleSidePrice ?? service.defaultPrice ?? 0),
      doubleSidePrice: String(service.doubleSidePrice ?? ""),
      supportsDoubleSide: Boolean(service.supportsDoubleSide),
      materialAllocations: allocations.map((entry) => ({ ...entry, usagePerUnit: Number(entry.usagePerUnit || 1) })),
    });
    setShowModal(true);
  };

  const addMaterialRow = () => {
    const firstUnused = materials.find((material) => !form.materialAllocations.some((entry) => entry.materialId === material.id));
    setForm((current) => ({
      ...current,
      materialAllocations: [
        ...current.materialAllocations,
        { materialId: firstUnused?.id || "", materialName: firstUnused ? materialName(firstUnused) : "", usagePerUnit: 1 },
      ],
    }));
  };

  const updateMaterialRow = (index: number, patch: Partial<ServiceMaterialAllocation>) => {
    setForm((current) => ({
      ...current,
      materialAllocations: current.materialAllocations.map((entry, entryIndex) => {
        if (entryIndex !== index) return entry;
        const next = { ...entry, ...patch };
        const material = materials.find((item) => item.id === next.materialId);
        return { ...next, materialName: material ? materialName(material) : next.materialName };
      }),
    }));
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) return;

    const isSmartBook = form.serviceType === "smartBook";
    const isInventoryService = !isSmartBook && (form.serviceMode === "printing" || form.serviceMode === "designAndPrinting");
    const allocations = isInventoryService
      ? form.materialAllocations
          .filter((entry) => entry.materialId && Number(entry.usagePerUnit) > 0)
          .map((entry) => ({ ...entry, usagePerUnit: Math.max(0.0001, Number(entry.usagePerUnit)) }))
      : [];

    if (isInventoryService && allocations.length === 0) {
      alert("Please add at least one stock material, or change the service mode to Design Only / Type Setting.");
      return;
    }

    const supportsDouble = allocations.some((entry) =>
      materials.find((material) => material.id === entry.materialId)?.printSideSupport === "singleAndDouble",
    );
    const singlePrice = Math.max(0, Number(form.singleSidePrice || 0));
    const doublePrice = Math.max(0, Number(form.doubleSidePrice || 0));
    if (supportsDouble && form.supportsDoubleSide && doublePrice <= 0) {
      alert("Please enter the Double Side price.");
      return;
    }

    const first = allocations[0];
    const payload: Service = {
      id: editing?.id || `SRV-${Date.now()}`,
      name,
      description: form.description.trim(),
      sizeSpec: form.sizeSpec.trim(),
      defaultPrice: singlePrice,
      singleSidePrice: singlePrice,
      doubleSidePrice: supportsDouble && form.supportsDoubleSide ? doublePrice : undefined,
      supportsDoubleSide: supportsDouble && form.supportsDoubleSide,
      status: editing?.status || "active",
      category: form.category,
      serviceMode: form.serviceMode,
      serviceType: form.serviceType,
      smartBookConfig: isSmartBook ? {
        supportedSizes: form.smartBookSupportedSizes,
        supportedPrintTypes: form.smartBookSupportedPrintTypes,
        printSideSupport: form.smartBookPrintSideSupport,
        paperMaterialId: form.smartBookPaperMaterialId,
        bwSingleServiceId: form.smartBookBwServiceId,
        colorSingleServiceId: form.smartBookColorServiceId,
        bwDoubleServiceId: form.smartBookBwDoubleServiceId || undefined,
        colorDoubleServiceId: form.smartBookColorDoubleServiceId || undefined,
      } : undefined,
      materialType: form.materialType,
      outputFormats: form.serviceMode === "designOnly" || form.serviceMode === "typeSetting" ? form.outputFormats : undefined,
      typeSettingLanguages: form.serviceMode === "typeSetting" ? form.typeSettingLanguages : undefined,
      usesInventory: allocations.length > 0,
      materialAllocations: allocations,
      linkedMaterialId: first?.materialId,
      stockUsagePerUnit: first?.usagePerUnit,
    };

    if (editing) onUpdateService(payload);
    else onAddService(payload);
    onLogAction(editing ? "Service Updated" : "Service Registered", `${payload.name} • ${allocations.length} material(s)`);
    setShowModal(false);
  };


  const csvEscape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const parseCsvLine = (line: string) => {
    const cells: string[] = []; let current = ""; let quoted = false;
    for (let index = 0; index < line.length; index++) { const char = line[index]; if (char === '"' && line[index + 1] === '"') { current += '"'; index++; } else if (char === '"') quoted = !quoted; else if (char === "," && !quoted) { cells.push(current); current = ""; } else current += char; }
    cells.push(current); return cells.map((cell) => cell.trim());
  };
  const downloadCsv = (filename: string, rows: unknown[][]) => { const content = rows.map((row) => row.map(csvEscape).join(",")).join("\n"); const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url); };
  const serviceHeaders = ["Service ID","Service Name","Category","Mode","Size","Description","Single Side Price","Double Side Price","Status","Material 1 ID","Material 1 Usage","Material 2 ID","Material 2 Usage","Material 3 ID","Material 3 Usage","Material 4 ID","Material 4 Usage","Material 5 ID","Material 5 Usage"];
  const exportServicesCsv = () => downloadCsv(`UDN_Services_${new Date().toISOString().slice(0,10)}.csv`, [serviceHeaders, ...services.map((service) => { const allocations = service.materialAllocations?.length ? service.materialAllocations : service.linkedMaterialId ? [{ materialId: service.linkedMaterialId, usagePerUnit: Number(service.stockUsagePerUnit || 1) }] : []; const row: unknown[] = [service.id, service.name, service.category || "other", service.serviceMode || "printing", service.sizeSpec || "", service.description || "", service.singleSidePrice ?? service.defaultPrice ?? 0, service.doubleSidePrice ?? "", service.status]; for (let i=0;i<5;i++) row.push(allocations[i]?.materialId || "", allocations[i]?.usagePerUnit || ""); return row; })]);
  const downloadServicesTemplate = () => downloadCsv("UDN_Services_Template.csv", [serviceHeaders, ["SRV-001","A4 Photo Frame + Print","frame","printing","A4","Glossy print with frame","1500","","active","MAT-PAPER","1","MAT-FRAME","1","","","","","",""]]);
  const importServicesCsv = async (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file || !onImportServices) return; try { const lines = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean); if (lines.length < 2) throw new Error("CSV has no service rows."); const headers = parseCsvLine(lines[0]).map((value) => value.toLowerCase()); const idx = (name: string) => headers.indexOf(name.toLowerCase()); const imported = lines.slice(1).map((line, rowIndex) => { const cells = parseCsvLine(line); const name = cells[idx("Service Name")]?.trim(); if (!name) throw new Error(`Row ${rowIndex + 2}: Service Name is required.`); const allocations: ServiceMaterialAllocation[] = []; for (let i=1;i<=5;i++) { const materialId = cells[idx(`Material ${i} ID`)]?.trim(); const usage = Number(cells[idx(`Material ${i} Usage`)] || 0); if (materialId && usage > 0) allocations.push({ materialId, materialName: materials.find((m) => m.id === materialId) ? materialName(materials.find((m) => m.id === materialId)!) : undefined, usagePerUnit: usage }); } const single = Math.max(0, Number(cells[idx("Single Side Price")] || 0)); const doubleRaw = cells[idx("Double Side Price")]; return { id: cells[idx("Service ID")]?.trim() || `SRV-IMP-${Date.now()}-${rowIndex}`, name, category: (cells[idx("Category")] || "other") as ServiceCategory, serviceMode: (cells[idx("Mode")] || "printing") as ServiceMode, sizeSpec: cells[idx("Size")] || "", description: cells[idx("Description")] || "", defaultPrice: single, singleSidePrice: single, doubleSidePrice: doubleRaw ? Math.max(0, Number(doubleRaw)) : undefined, supportsDoubleSide: Boolean(doubleRaw), status: cells[idx("Status")] === "inactive" ? "inactive" as const : "active" as const, usesInventory: allocations.length > 0, materialAllocations: allocations, linkedMaterialId: allocations[0]?.materialId, stockUsagePerUnit: allocations[0]?.usagePerUnit } as Service; }); const mode = window.confirm("OK = Replace all services. Cancel = Merge with existing services.") ? "replace" : "merge"; onImportServices(imported, mode); } catch (error) { alert(error instanceof Error ? error.message : "Could not import services CSV."); } };

  const toggleStatus = (service: Service) => {
    const status = service.status === "active" ? "inactive" : "active";
    onUpdateService({ ...service, status });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 border-b border-zinc-800/50 pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">{si ? "සේවා කළමනාකරණය" : "Service Management"}</h2>
          <p className="mt-1 text-xs text-zinc-500">One service can now consume multiple stock materials.</p>
        </div>
        <div className="flex flex-wrap gap-2"><input ref={importRef} type="file" accept=".csv,text/csv" onChange={importServicesCsv} className="hidden"/><button onClick={downloadServicesTemplate} className="btn-muted"><FileDown className="h-4 w-4"/>CSV Template</button><button onClick={exportServicesCsv} className="btn-muted"><Download className="h-4 w-4"/>Export CSV</button><button onClick={() => importRef.current?.click()} className="btn-muted"><FileUp className="h-4 w-4"/>Import CSV</button><button onClick={openNew} className="btn-blue"><Plus className="h-4 w-4" /> Add Service</button></div>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
        <div className="relative mb-5">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search services..." className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-3 pl-10 pr-4 text-xs text-white" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((service) => {
            const allocations = service.materialAllocations?.length
              ? service.materialAllocations
              : service.linkedMaterialId
                ? [{ materialId: service.linkedMaterialId, usagePerUnit: Number(service.stockUsagePerUnit || 1) }]
                : [];
            return (
              <article key={service.id} className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-white">{service.name}</h3>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-blue-400">{service.serviceType === "smartBook" ? "🧩 Smart Print Builder" : (service.materialAllocations?.length || 0) > 1 ? "📦 Multi-Material" : "● Standard"} • {service.category || "other"} • {service.sizeSpec || "Custom size"}</p>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[9px] ${service.status === "active" ? "bg-green-950 text-green-400" : "bg-zinc-900 text-zinc-500"}`}>{service.status}</span>
                </div>
                <p className="mt-3 min-h-10 text-[11px] leading-relaxed text-zinc-500">{service.description || "No description"}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
                  <div><span className="block text-[9px] text-zinc-600">Single Side</span><strong className="text-white">{formatLKR(service.singleSidePrice ?? service.defaultPrice)}</strong></div>
                  <div><span className="block text-[9px] text-zinc-600">Double Side</span><strong className={service.supportsDoubleSide ? "text-amber-300" : "text-zinc-700"}>{service.supportsDoubleSide ? formatLKR(service.doubleSidePrice || 0) : "Not used"}</strong></div>
                </div>
                <div className="mt-3 space-y-1 rounded-xl bg-zinc-900/60 p-3">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">Material Recipe</p>
                  {allocations.length ? allocations.map((entry, index) => {
                    const material = materials.find((item) => item.id === entry.materialId);
                    return <div key={`${entry.materialId}-${index}`} className="flex justify-between gap-2 text-[10px] text-zinc-400"><span className="truncate">{material ? materialName(material) : entry.materialId}</span><span>{entry.usagePerUnit} / job unit</span></div>;
                  }) : <p className="text-[10px] text-zinc-600">No stock deduction</p>}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-zinc-800 pt-3">
                  <button onClick={() => openEdit(service)} className="flex items-center justify-center gap-1 rounded-lg bg-blue-950/30 px-2 py-2 text-[10px] text-blue-300"><Edit3 className="h-3.5 w-3.5" /> Edit</button>
                  <button onClick={() => toggleStatus(service)} className="flex items-center justify-center gap-1 rounded-lg bg-zinc-900 px-2 py-2 text-[10px] text-zinc-300">{service.status === "active" ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}{service.status === "active" ? "Archive" : "Restore"}</button>
                  <button onClick={() => onDeleteService(service.id)} className="flex items-center justify-center gap-1 rounded-lg bg-red-950/20 px-2 py-2 text-[10px] text-red-400"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form onSubmit={save} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div><h3 className="text-lg font-semibold text-white">{editing ? "Edit Service" : "Add Service"}</h3><p className="text-[11px] text-zinc-500">Build the service price and stock recipe together.</p></div>
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-900 hover:text-white"><X className="h-5 w-5" /></button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Service Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></Field>
              <Field label="Category"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ServiceCategory })} className="input">{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
              <Field label="Service Type"><select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value as ServiceType })} className="input"><option value="standard">Standard Service</option><option value="multiMaterial">Multi-Material Service</option><option value="smartBook">Smart Print Builder</option></select></Field>
              <Field label="Service Mode"><select value={form.serviceMode} onChange={(e) => setForm({ ...form, serviceMode: e.target.value as ServiceMode })} className="input"><option value="printing">Printing</option><option value="designAndPrinting">Design + Printing</option><option value="designOnly">Design Only</option><option value="typeSetting">Type Setting</option></select></Field>
              <Field label="Default Size / Specification"><input value={form.sizeSpec} onChange={(e) => setForm({ ...form, sizeSpec: e.target.value })} className="input" placeholder="A4 / 8×10 / Custom" /></Field>
              <Field label="Single Side / Base Price"><input type="number" min="0" value={form.singleSidePrice} onChange={(e) => setForm({ ...form, singleSidePrice: e.target.value })} className="input" /></Field>
              <Field label="Double Side Price"><input type="number" min="0" value={form.doubleSidePrice} onChange={(e) => setForm({ ...form, doubleSidePrice: e.target.value })} className="input" disabled={!form.supportsDoubleSide} /></Field>
            </div>
            <Field label="Description"><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input min-h-20" /></Field>


            {form.serviceType === "smartBook" && (
              <div className="mt-5 rounded-2xl border border-violet-900/50 bg-violet-950/10 p-4">
                <h4 className="text-sm font-semibold text-white">Smart Print Builder Settings</h4>
                <p className="mt-1 text-[10px] text-zinc-500">Bill Book / Receipt Book calculation uses current saved A4 print service prices.</p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <Field label="A4 Paper Stock Material"><select value={form.smartBookPaperMaterialId} onChange={(e) => setForm({ ...form, smartBookPaperMaterialId: e.target.value })} className="input"><option value="">Select A4 paper</option>{materials.map((m) => <option key={m.id} value={m.id}>{materialName(m)}</option>)}</select></Field>
                  <Field label="Print Side Support"><select value={form.smartBookPrintSideSupport} onChange={(e) => setForm({ ...form, smartBookPrintSideSupport: e.target.value as SmartPrintSideSupport })} className="input"><option value="singleOnly">One Side Only</option><option value="doubleOnly">Double Side Only</option><option value="singleAndDouble">One Side + Double Side</option></select></Field>
                  <Field label="A4 B/W One Side Service"><select value={form.smartBookBwServiceId} onChange={(e) => setForm({ ...form, smartBookBwServiceId: e.target.value })} className="input"><option value="">Select saved service</option>{services.filter((s) => s.id !== editing?.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
                  <Field label="A4 Colour One Side Service"><select value={form.smartBookColorServiceId} onChange={(e) => setForm({ ...form, smartBookColorServiceId: e.target.value })} className="input"><option value="">Select saved service</option>{services.filter((s) => s.id !== editing?.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
                  {form.smartBookPrintSideSupport !== "singleOnly" && <><Field label="A4 B/W Double Side Service"><select value={form.smartBookBwDoubleServiceId} onChange={(e) => setForm({ ...form, smartBookBwDoubleServiceId: e.target.value })} className="input"><option value="">Select saved service</option>{services.filter((s) => s.id !== editing?.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field><Field label="A4 Colour Double Side Service"><select value={form.smartBookColorDoubleServiceId} onChange={(e) => setForm({ ...form, smartBookColorDoubleServiceId: e.target.value })} className="input"><option value="">Select saved service</option>{services.filter((s) => s.id !== editing?.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></>}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">{(["A6","A5","A4"] as SmartBookSize[]).map((size) => <label key={size} className="flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-300"><input type="checkbox" checked={form.smartBookSupportedSizes.includes(size)} onChange={(e) => setForm({...form, smartBookSupportedSizes: e.target.checked ? [...form.smartBookSupportedSizes, size] : form.smartBookSupportedSizes.filter((x) => x !== size)})}/>{size}</label>)}</div><div className="mt-3 flex flex-wrap gap-3">{(["bw","color"] as SmartPrintType[]).map((type) => <label key={type} className="flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-300"><input type="checkbox" checked={form.smartBookSupportedPrintTypes.includes(type)} onChange={(e) => setForm({...form, smartBookSupportedPrintTypes: e.target.checked ? [...form.smartBookSupportedPrintTypes, type] : form.smartBookSupportedPrintTypes.filter((x) => x !== type)})}/>{type === "bw" ? "Black & White" : "Colour"}</label>)}</div><p className="mt-3 text-[10px] text-zinc-500">No fixed product price is saved. The builder reads the current mapped A4 print-service price at calculation time.</p>
              </div>
            )}

            {form.serviceType !== "smartBook" && (form.serviceMode === "printing" || form.serviceMode === "designAndPrinting") && (
              <div className="mt-5 rounded-2xl border border-blue-900/40 bg-blue-950/10 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><h4 className="text-sm font-semibold text-white">Materials Used by this Service</h4><p className="text-[10px] text-zinc-500">Example: Photo paper 1 + Frame 1 per job quantity.</p></div>
                  <button type="button" onClick={addMaterialRow} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Material</button>
                </div>
                <div className="mt-4 space-y-3">
                  {form.materialAllocations.map((entry, index) => (
                    <div key={index} className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3 sm:grid-cols-[1fr_150px_auto]">
                      <select value={entry.materialId} onChange={(e) => updateMaterialRow(index, { materialId: e.target.value })} className="input"><option value="">Select material</option>{materials.map((material) => <option key={material.id} value={material.id}>{materialName(material)} • {material.quantity} {material.unit || "units"}</option>)}</select>
                      <input type="number" min="0.0001" step="0.0001" value={entry.usagePerUnit} onChange={(e) => updateMaterialRow(index, { usagePerUnit: Number(e.target.value) })} className="input" title="Usage per one job quantity" />
                      <button type="button" onClick={() => setForm((current) => ({ ...current, materialAllocations: current.materialAllocations.filter((_, i) => i !== index) }))} className="rounded-lg border border-red-900/40 px-3 py-2 text-red-400"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                  {!form.materialAllocations.length && <div className="rounded-xl border border-dashed border-zinc-800 p-5 text-center text-xs text-zinc-600">No materials added yet.</div>}
                </div>
                <label className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs text-zinc-300">Allow Double Side price<input type="checkbox" checked={form.supportsDoubleSide} onChange={(e) => setForm({ ...form, supportsDoubleSide: e.target.checked })} className="h-4 w-4 accent-blue-500" /></label>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-zinc-800 px-4 py-2.5 text-xs text-zinc-300">Cancel</button><button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white">Save Service</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="mb-4 block text-xs text-zinc-400"><span className="mb-2 block">{label}</span>{children}</label>;
}
