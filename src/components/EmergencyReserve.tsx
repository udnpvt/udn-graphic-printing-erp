import React, { useMemo, useState } from "react";
import {
  CalendarDays,
  History,
  PiggyBank,
  ShieldCheck,
  WalletCards,
  Settings2,
  ArrowDownCircle,
} from "lucide-react";
import {
  AppLanguage,
  EmergencyReserveEntry,
  EmergencyReserveSettings,
  Income,
} from "../types";

interface EmergencyReserveProps {
  language: AppLanguage;
  incomes: Income[];
  settings?: EmergencyReserveSettings;
  entries?: EmergencyReserveEntry[];
  onUpdateSettings: (settings: EmergencyReserveSettings) => void;
  onManualRelease: (amount: number, reason: string) => void;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));

export default function EmergencyReserve({
  language,
  incomes,
  settings,
  entries = [],
  onUpdateSettings,
  onManualRelease,
}: EmergencyReserveProps) {
  const isSinhala = language === "si";
  const activeSettings: EmergencyReserveSettings = settings || {
    enabled: true,
    reserveRatePercent: 25,
  };
  const [releaseAmount, setReleaseAmount] = useState("");
  const [releaseReason, setReleaseReason] = useState("");

  const today = new Date().toISOString().split("T")[0];
  const monthKey = today.slice(0, 7);

  const summary = useMemo(() => {
    const reserveBalance = entries.reduce(
      (sum, entry) => sum + Number(entry.reserveAmount || 0),
      0,
    );
    const todayReserve = entries
      .filter((entry) => entry.date === today)
      .reduce((sum, entry) => sum + Number(entry.reserveAmount || 0), 0);
    const monthReserve = entries
      .filter((entry) => entry.date.startsWith(monthKey))
      .reduce((sum, entry) => sum + Number(entry.reserveAmount || 0), 0);
    const todayCash = incomes
      .filter(
        (income) =>
          income.date === today &&
          (income.sourceType === "invoice" || income.sourceType === "payment"),
      )
      .reduce((sum, income) => sum + Number(income.amount || 0), 0);

    return { reserveBalance, todayReserve, monthReserve, todayCash };
  }, [entries, incomes, monthKey, today]);

  const submitRelease = () => {
    const amount = Number(releaseAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (amount > summary.reserveBalance) {
      window.alert(isSinhala ? "Reserve ශේෂයට වඩා වැඩි මුදලක් release කරන්න බැහැ." : "Release amount exceeds reserve balance.");
      return;
    }
    if (!releaseReason.trim()) {
      window.alert(isSinhala ? "Release reason එක ඇතුළත් කරන්න." : "Enter a release reason.");
      return;
    }
    onManualRelease(amount, releaseReason.trim());
    setReleaseAmount("");
    setReleaseReason("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>{isSinhala ? "ස්වයංක්‍රීය ආරක්ෂිත මුදල් වෙන්කිරීම" : "Automatic protected cash allocation"}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Emergency Reserve</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {isSinhala ? "ලැබුණු invoice ගෙවීම් වලින් reserve මුදල ස්වයංක්‍රීයව වෙන් කරයි." : "Automatically allocates a reserve from received invoice payments."}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          <span>Auto Reserve</span>
          <strong>{activeSettings.reserveRatePercent}%</strong>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title={isSinhala ? "මුළු Reserve ශේෂය" : "Current Reserve"} value={formatCurrency(summary.reserveBalance)} icon={PiggyBank} />
        <SummaryCard title={isSinhala ? "අද ලැබුණු මුදල්" : "Cash Received Today"} value={formatCurrency(summary.todayCash)} icon={WalletCards} />
        <SummaryCard title={isSinhala ? "අද Reserve" : "Today's Reserve"} value={formatCurrency(summary.todayReserve)} icon={CalendarDays} />
        <SummaryCard title={isSinhala ? "මේ මාසයේ Reserve" : "This Month"} value={formatCurrency(summary.monthReserve)} icon={History} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800/70 bg-zinc-900/50 p-5">
          <div className="mb-4 flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-blue-400" />
            <h2 className="font-semibold text-white">Reserve Settings</h2>
          </div>
          <label className="mb-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
            <span className="text-sm text-zinc-300">{isSinhala ? "Auto Reserve සක්‍රීය කරන්න" : "Enable Auto Reserve"}</span>
            <input
              type="checkbox"
              checked={activeSettings.enabled}
              onChange={(event) => onUpdateSettings({ ...activeSettings, enabled: event.target.checked })}
              className="h-4 w-4"
            />
          </label>
          <label className="block text-sm text-zinc-400">
            {isSinhala ? "Reserve ප්‍රතිශතය" : "Reserve Percentage"}
            <div className="mt-2 flex items-center gap-3">
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={activeSettings.reserveRatePercent}
                onChange={(event) => {
                  const value = Math.min(100, Math.max(0, Number(event.target.value || 0)));
                  onUpdateSettings({ ...activeSettings, reserveRatePercent: value });
                }}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />
              <span className="text-zinc-400">%</span>
            </div>
          </label>
        </section>

        <section className="rounded-2xl border border-zinc-800/70 bg-zinc-900/50 p-5">
          <div className="mb-4 flex items-center gap-2">
            <ArrowDownCircle className="h-5 w-5 text-amber-400" />
            <h2 className="font-semibold text-white">Manual Release</h2>
          </div>
          <div className="space-y-3">
            <input
              type="number"
              min="0"
              value={releaseAmount}
              onChange={(event) => setReleaseAmount(event.target.value)}
              placeholder={isSinhala ? "Release මුදල" : "Release amount"}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-amber-500"
            />
            <input
              value={releaseReason}
              onChange={(event) => setReleaseReason(event.target.value)}
              placeholder={isSinhala ? "Release reason" : "Reason for release"}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-amber-500"
            />
            <button onClick={submitRelease} className="w-full rounded-xl bg-amber-500 px-4 py-3 font-semibold text-zinc-950 hover:bg-amber-400">
              {isSinhala ? "Reserve මුදල Release කරන්න" : "Release Reserve Funds"}
            </button>
          </div>
        </section>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-800/70 bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-zinc-800/70 px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Reserve History</h2>
            <p className="mt-1 text-xs text-zinc-500">{isSinhala ? "Auto reserve සහ manual release ගනුදෙනු." : "Automatic reserve and manual release transactions."}</p>
          </div>
          <History className="h-5 w-5 text-zinc-500" />
        </div>
        {entries.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center px-6 py-10 text-center">
            <PiggyBank className="mb-3 h-7 w-7 text-zinc-600" />
            <p className="font-medium text-zinc-300">No Reserve Transactions Yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-zinc-950/60 text-xs uppercase text-zinc-500">
                <tr><th className="px-5 py-3">Date / Time</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Cash Received</th><th className="px-5 py-3">Reserve</th><th className="px-5 py-3">Balance</th><th className="px-5 py-3">Note</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {entries.map((entry) => (
                  <tr key={entry.id} className="text-zinc-300">
                    <td className="px-5 py-3">{entry.date} {entry.time}</td>
                    <td className="px-5 py-3">{entry.type === "manualRelease" ? "Manual Release" : "Daily Reserve"}</td>
                    <td className="px-5 py-3">{formatCurrency(entry.cashReceived)}</td>
                    <td className={`px-5 py-3 font-semibold ${entry.reserveAmount < 0 ? "text-amber-400" : "text-emerald-400"}`}>{formatCurrency(entry.reserveAmount)}</td>
                    <td className="px-5 py-3">{formatCurrency(entry.balanceAfter)}</td>
                    <td className="px-5 py-3 text-zinc-500">{entry.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon }: { title: string; value: string; icon: React.ComponentType<{ className?: string }> }) {
  return <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/50 p-5"><div className="mb-4 flex items-center justify-between"><p className="text-sm text-zinc-500">{title}</p><div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-2.5"><Icon className="h-5 w-5 text-blue-400" /></div></div><p className="text-2xl font-bold tracking-tight text-white">{value}</p></div>;
}
