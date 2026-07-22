import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator as CalculatorIcon,
  CheckCircle2,
  Layers3,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import { AppLanguage, RawMaterial, Service } from "../types";

interface CalculatorProps {
  language: AppLanguage;
  services: Service[];
  materials: RawMaterial[];
}

type PrintSide = "single" | "double";

type CalculatorRow = {
  id: number;
  serviceId: string;
  quantity: number;
  printSide: PrintSide;
  discount: number;
};

type CalculatedMaterialRow = {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  requiredStock: number;
  remainingStock: number;
  enough: boolean;
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.max(0, value));

const createDefaultRows = (): CalculatorRow[] => [
  { id: 1, serviceId: "", quantity: 1, printSide: "single", discount: 0 },
  { id: 2, serviceId: "", quantity: 1, printSide: "single", discount: 0 },
  { id: 3, serviceId: "", quantity: 1, printSide: "single", discount: 0 },
];

export default function Calculator({
  language,
  services,
  materials,
}: CalculatorProps) {
  const [rows, setRows] = useState<CalculatorRow[]>(createDefaultRows);

  const activeServices = useMemo(
    () => services.filter((service) => service.status !== "inactive"),
    [services],
  );

  const calculatedRows = useMemo(
    () =>
      rows.map((row) => {
        const selectedService =
          activeServices.find((service) => service.id === row.serviceId) || null;
        const safeQuantity = Math.max(1, Math.floor(toNumber(row.quantity, 1)));
        const doubleSideAvailable = Boolean(
          selectedService?.supportsDoubleSide ||
            toNumber(selectedService?.doubleSidePrice) > 0,
        );

        const unitPrice = selectedService
          ? row.printSide === "double" && doubleSideAvailable
            ? toNumber(
                selectedService.doubleSidePrice,
                toNumber(
                  selectedService.singleSidePrice,
                  selectedService.defaultPrice,
                ),
              )
            : toNumber(
                selectedService.singleSidePrice,
                selectedService.defaultPrice,
              )
          : 0;

        const subTotal = unitPrice * safeQuantity;
        const safeDiscount = Math.min(
          Math.max(0, toNumber(row.discount)),
          subTotal,
        );
        const finalTotal = Math.max(0, subTotal - safeDiscount);

        return {
          ...row,
          selectedService,
          safeQuantity,
          doubleSideAvailable,
          unitPrice,
          subTotal,
          safeDiscount,
          finalTotal,
        };
      }),
    [rows, activeServices],
  );

  const combinedMaterialRows = useMemo<CalculatedMaterialRow[]>(() => {
    const totals = new Map<
      string,
      {
        id: string;
        name: string;
        unit: string;
        currentStock: number;
        requiredStock: number;
      }
    >();

    calculatedRows.forEach((row) => {
      const service = row.selectedService;
      if (!service || service.usesInventory === false) return;

      const recipe = service.materialAllocations?.length
        ? service.materialAllocations
        : service.linkedMaterialId
          ? [
              {
                materialId: service.linkedMaterialId,
                materialName: "",
                usagePerUnit: toNumber(service.stockUsagePerUnit, 1),
              },
            ]
          : [];

      recipe.forEach((allocation) => {
        const material = materials.find(
          (item) => item.id === allocation.materialId,
        );
        const usagePerUnit = Math.max(0, toNumber(allocation.usagePerUnit, 1));
        const requiredStock = usagePerUnit * row.safeQuantity;
        const existing = totals.get(allocation.materialId);

        if (existing) {
          existing.requiredStock += requiredStock;
          return;
        }

        totals.set(allocation.materialId, {
          id: allocation.materialId,
          name:
            material?.name ||
            material?.materialName ||
            allocation.materialName ||
            "Unknown Material",
          unit: material?.unit || "unit",
          currentStock: toNumber(material?.quantity),
          requiredStock,
        });
      });
    });

    return Array.from(totals.values()).map((row) => {
      const remainingStock = row.currentStock - row.requiredStock;
      return {
        ...row,
        remainingStock,
        enough: remainingStock >= 0,
      };
    });
  }, [calculatedRows, materials]);

  const stockIsEnough = combinedMaterialRows.every((row) => row.enough);
  const totalSubTotal = calculatedRows.reduce(
    (sum, row) => sum + row.subTotal,
    0,
  );
  const totalDiscount = calculatedRows.reduce(
    (sum, row) => sum + row.safeDiscount,
    0,
  );
  const grandTotal = calculatedRows.reduce(
    (sum, row) => sum + row.finalTotal,
    0,
  );

  const updateRow = (
    rowId: number,
    changes: Partial<Omit<CalculatorRow, "id">>,
  ) => {
    setRows((currentRows) =>
      currentRows.map((row) =>
        row.id === rowId ? { ...row, ...changes } : row,
      ),
    );
  };

  const handleServiceChange = (rowId: number, nextId: string) => {
    updateRow(rowId, {
      serviceId: nextId,
      printSide: "single",
      discount: 0,
    });
  };

  const resetCalculator = () => {
    setRows(createDefaultRows());
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="flex flex-col gap-4 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-5 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 text-blue-400">
            <CalculatorIcon className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">Calculator</h1>
            <p className="mt-1 text-xs text-zinc-500">
              {language === "si"
                ? "Service තුනක් එකවර ගණනය කර මුළු මිල සහ තොගය බලන්න."
                : "Calculate up to three services with combined price and stock."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetCalculator}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" /> Reset
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
        <section className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-950/60 p-5 shadow-xl">
          {calculatedRows.map((row, index) => (
            <div
              key={row.id}
              className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Service {index + 1}
                </h2>
                <span className="font-mono text-xs font-semibold text-blue-300">
                  Rs. {money(row.finalTotal)}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 md:col-span-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Service
                  </span>
                  <select
                    value={row.serviceId}
                    onChange={(event) =>
                      handleServiceChange(row.id, event.target.value)
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500"
                  >
                    <option value="">Select Service</option>
                    {activeServices.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.name}
                        {service.sizeSpec ? ` — ${service.sizeSpec}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Quantity
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={row.quantity}
                    onChange={(event) =>
                      updateRow(row.id, {
                        quantity: Math.max(
                          1,
                          Math.floor(toNumber(event.target.value, 1)),
                        ),
                      })
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500"
                  />
                </label>

                <div className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Print Side
                  </span>
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5">
                    <button
                      type="button"
                      onClick={() => updateRow(row.id, { printSide: "single" })}
                      className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                        row.printSide === "single"
                          ? "bg-blue-600 text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      Single Side
                    </button>
                    <button
                      type="button"
                      disabled={!row.doubleSideAvailable}
                      onClick={() => updateRow(row.id, { printSide: "double" })}
                      className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                        row.printSide === "double"
                          ? "bg-blue-600 text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      } disabled:cursor-not-allowed disabled:opacity-30`}
                    >
                      Double Side
                    </button>
                  </div>
                </div>

                <label className="space-y-2 md:col-span-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Discount (Rs.)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={row.subTotal}
                    step="0.01"
                    value={row.discount}
                    onChange={(event) =>
                      updateRow(row.id, {
                        discount: Math.max(0, toNumber(event.target.value)),
                      })
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500"
                  />
                </label>
              </div>

              {row.selectedService && (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-white">
                        {row.selectedService.name}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {row.selectedService.description ||
                          "No service description"}
                      </p>
                    </div>
                    <div className="text-right">
                      {row.selectedService.sizeSpec && (
                        <span className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-[10px] font-semibold text-zinc-300">
                          {row.selectedService.sizeSpec}
                        </span>
                      )}
                      <p className="mt-2 text-[10px] text-zinc-500">
                        Unit: Rs. {money(row.unitPrice)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="overflow-hidden rounded-2xl border border-zinc-800">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Layers3 className="h-4 w-4 text-blue-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Combined Stock Check
                </h2>
              </div>
              {combinedMaterialRows.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    stockIsEnough
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-red-500/10 text-red-400"
                  }`}
                >
                  {stockIsEnough ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  )}
                  {stockIsEnough ? "Stock Available" : "Insufficient Stock"}
                </span>
              )}
            </div>

            {combinedMaterialRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-600">
                Select one or more services to check combined stock.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-600">
                    <tr>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3 text-right">Current</th>
                      <th className="px-4 py-3 text-right">Combined Required</th>
                      <th className="px-4 py-3 text-right">Remaining</th>
                      <th className="px-4 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800 bg-zinc-900/30">
                    {combinedMaterialRows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3 font-medium text-zinc-200">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-zinc-400">
                          {row.currentStock} {row.unit}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-white">
                          {row.requiredStock} {row.unit}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold ${
                            row.enough ? "text-emerald-400" : "text-red-400"
                          }`}
                        >
                          {row.remainingStock} {row.unit}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                              row.enough
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-red-500/10 text-red-400"
                            }`}
                          >
                            {row.enough ? "Available" : "Insufficient"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <aside className="h-fit space-y-5 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-5 shadow-xl xl:sticky xl:top-0">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-emerald-400">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Price Summary</h2>
              <p className="text-[10px] text-zinc-600">Live calculation</p>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs">
            {calculatedRows.map((row, index) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-4 text-zinc-500"
              >
                <span>Service {index + 1}</span>
                <span className="font-mono text-zinc-200">
                  Rs. {money(row.finalTotal)}
                </span>
              </div>
            ))}
            <div className="border-t border-zinc-800 pt-3">
              <div className="flex items-center justify-between gap-4 text-zinc-500">
                <span>Subtotal</span>
                <span className="font-mono text-zinc-200">
                  Rs. {money(totalSubTotal)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 text-zinc-500">
                <span>Discount</span>
                <span className="font-mono text-amber-400">
                  - Rs. {money(totalDiscount)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/15 to-indigo-500/5 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300/70">
              Grand Total
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-white">
              Rs. {money(grandTotal)}
            </p>
          </div>

          {!stockIsEnough && combinedMaterialRows.length > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>Combined material stock is not available for these quantities.</p>
            </div>
          )}

          <p className="text-center text-[10px] leading-relaxed text-zinc-600">
            Calculation only. No customer, job, invoice or stock record is saved.
          </p>
        </aside>
      </div>
    </div>
  );
}
