import React, { useState, useMemo } from "react";
import { 
  TrendingUp, 
  DollarSign, 
  AlertTriangle, 
  FileCheck, 
  Users, 
  ClipboardList, 
  Search, 
  Printer, 
  Download, 
  ChevronRight, 
  Calendar, 
  CheckCircle2, 
  ArrowUpRight, 
  Coins, 
  TrendingDown,
  Percent,
  Eye,
  ListOrdered,
  X
} from "lucide-react";
import { 
  Invoice, 
  Customer, 
  RawMaterial, 
  Expense, 
  Income, 
  AppLanguage,
  DesignStatus,
  DeliveryStatus,
  ExtraHandling,
  StockMovement,
  MaterialWastage
} from "../types";
import { translations } from "../translations";
import { formatLKR, exportOutstandingToCSV } from "../utils";

// Charts
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  Cell, 
  PieChart, 
  Pie 
} from "recharts";

interface DashboardOverviewProps {
  language: AppLanguage;
  invoices: Invoice[];
  customers: Customer[];
  materials: RawMaterial[];
  stockMovements: StockMovement[];
  wastages: MaterialWastage[];
  expenses: Expense[];
  incomes: Income[];
  onRecordPayment: (customerId: string, invoiceId: string, amount: number, method: string, extraHandling?: ExtraHandling) => void;
  onOpenTab: (tabId: string, customerId?: string) => void;
  lowStockThreshold: number;
  openingBalance: number;
  openingBalanceDate?: string;
  onSetOpeningBalance: (amount: number, date: string) => void;
  onUpdateInvoiceStatus: (invoiceId: string, designStatus: DesignStatus, deliveryStatus?: DeliveryStatus) => void;
  onViewInvoice: (invoice: Invoice) => void;
}

export default function DashboardOverview({
  language,
  invoices,
  customers,
  materials,
  stockMovements,
  wastages,
  expenses,
  incomes,
  onRecordPayment,
  onOpenTab,
  lowStockThreshold,
  openingBalance,
  openingBalanceDate,
  onSetOpeningBalance,
  onUpdateInvoiceStatus,
  onViewInvoice,
}: DashboardOverviewProps) {
  const t = translations[language];
  const [showOutstandingModal, setShowOutstandingModal] = useState(false);
  const [showActiveJobsModal, setShowActiveJobsModal] = useState(false);
  const [showAllJobsModal, setShowAllJobsModal] = useState(false);
  const [searchAllJobs, setSearchAllJobs] = useState("");
  const [searchOutstanding, setSearchOutstanding] = useState("");
  const [searchActiveJobs, setSearchActiveJobs] = useState("");
  const [filterActiveStatus, setFilterActiveStatus] = useState<string>("all");
  const [filterMinOutstanding, setFilterMinOutstanding] = useState<number>(0);
  const [selectedOutstandingDate, setSelectedOutstandingDate] = useState("");
  const [showOpeningBalanceModal, setShowOpeningBalanceModal] = useState(false);
  const [openingAmountInput, setOpeningAmountInput] = useState("");
  const [openingDateInput, setOpeningDateInput] = useState(new Date().toISOString().split("T")[0]);

  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  // ACTIVE JOBS FILTERING
  const activeInvoices = useMemo(() => {
    return invoices.filter((inv) => !inv.isDeleted && inv.designStatus !== "delivered");
  }, [invoices]);

  const filteredActiveJobs = useMemo(() => {
    return activeInvoices.filter((inv) => {
      const matchSearch =
        String(inv.id || "").toLowerCase().includes(searchActiveJobs.toLowerCase()) ||
        String(inv.customerName || "").toLowerCase().includes(searchActiveJobs.toLowerCase()) ||
        (Array.isArray(inv.items) ? inv.items : []).some((item) => String(item?.name || "").toLowerCase().includes(searchActiveJobs.toLowerCase()));

      const matchStatus =
        filterActiveStatus === "all" ? true : inv.designStatus === filterActiveStatus;

      return matchSearch && matchStatus;
    });
  }, [activeInvoices, searchActiveJobs, filterActiveStatus]);

  // COMPLETE JOB HISTORY: newest to oldest, without customer grouping.
  const allJobsChronological = useMemo(() => {
    const query = searchAllJobs.trim().toLowerCase();
    return [...invoices]
      .filter((invoice) => {
        if (!query) return true;
        return [
          invoice.id,
          invoice.customerName,
          invoice.customerPhone,
          invoice.date,
          invoice.time,
          invoice.designStatus,
          ...(Array.isArray(invoice.items) ? invoice.items : []).flatMap((item) => [item?.name, item?.description]),
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((left, right) =>
        `${right.date}T${right.time || "00:00"}`.localeCompare(
          `${left.date}T${left.time || "00:00"}`,
        ),
      );
  }, [invoices, searchAllJobs]);

  // TODAY STATS
  const todaySales = useMemo(() => {
    return invoices
      .filter(inv => !inv.isDeleted && inv.date === todayStr)
      .reduce((sum, inv) => sum + inv.grandTotal, 0);
  }, [invoices, todayStr]);

  const todayIncome = useMemo(() => {
    return incomes
      .filter(inc => inc.date === todayStr)
      .reduce((sum, inc) => sum + inc.amount, 0);
  }, [incomes, todayStr]);

  const todayExpenses = useMemo(() => {
    return expenses
      .filter(exp => exp.date === todayStr)
      .reduce((sum, exp) => sum + exp.amount, 0);
  }, [expenses, todayStr]);

  // ALL TIME STATS
  const totalIncome = useMemo(() => incomes.reduce((sum, inc) => sum + inc.amount, 0), [incomes]);
  const totalExpenses = useMemo(() => expenses.reduce((sum, exp) => sum + exp.amount, 0), [expenses]);
  const operatingExpenses = useMemo(
    () => expenses.filter((exp) => exp.affectsProfit !== false && exp.category !== "Personal Withdrawal").reduce((sum, exp) => sum + exp.amount, 0),
    [expenses],
  );
  const personalWithdrawals = useMemo(
    () => expenses.filter((exp) => exp.category === "Personal Withdrawal" || exp.affectsProfit === false).reduce((sum, exp) => sum + exp.amount, 0),
    [expenses],
  );
  
  const currentBalance = openingBalance + totalIncome - totalExpenses;

  // JOBS STATS
  const totalJobs = invoices.filter((inv) => !inv.isDeleted).length;
  const pendingJobs = useMemo(() => {
    return invoices.filter(inv => !inv.isDeleted && inv.designStatus !== "delivered").length;
  }, [invoices]);

  // LOW STOCK
  const lowStockCount = useMemo(() => {
    return materials.filter(mat => mat.quantity <= (mat.threshold ?? lowStockThreshold)).length;
  }, [materials, lowStockThreshold]);

  const stockAnalytics = useMemo(() => {
    const inventoryValue = materials.reduce(
      (sum, material) => sum + Number(material.quantity || 0) * Number(material.unitCost || material.unitPrice || 0),
      0,
    );
    const outOfStock = materials.filter((material) => Number(material.quantity || 0) <= 0).length;
    const usageMovements = stockMovements.filter((movement) => movement.type === "jobUsage" || movement.type === "jobRededuct");
    const usedUnits = usageMovements.reduce((sum, movement) => sum + Number(movement.quantityOut || 0), 0);
    const usageCost = usageMovements.reduce((sum, movement) => sum + Number(movement.quantityOut || 0) * Number(movement.unitCost || 0), 0);
    const wastageLoss = wastages.reduce((sum, entry) => sum + Number(entry.totalLoss || 0), 0);
    return { inventoryValue, outOfStock, usedUnits, usageCost, wastageLoss };
  }, [materials, stockMovements, wastages]);

  // MONTHLY SALES & PROFIT
  const thisMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const monthlySales = useMemo(() => {
    return invoices
      .filter(inv => !inv.isDeleted && inv.date.startsWith(thisMonthStr))
      .reduce((sum, inv) => sum + inv.grandTotal, 0);
  }, [invoices, thisMonthStr]);

  const monthlyExpenses = useMemo(() => {
    return expenses
      .filter(exp => exp.date.startsWith(thisMonthStr) && exp.affectsProfit !== false && exp.category !== "Personal Withdrawal")
      .reduce((sum, exp) => sum + exp.amount, 0);
  }, [expenses, thisMonthStr]);

  const monthlyProfit = monthlySales - monthlyExpenses;

  // UPDATE 05.05 - Production cost and profit analytics.
  // Uses the frozen invoice cost snapshot when available and safely falls back
  // to stock movement history for invoices created before this update.
  const profitAnalytics = useMemo(() => {
    const activeInvoices = invoices.filter((invoice) => !invoice.isDeleted);

    const invoiceMaterialCost = (invoice: Invoice) => {
      if (Number.isFinite(Number(invoice.materialCost))) {
        return Number(invoice.materialCost || 0);
      }

      const allocationCost = (invoice.stockUsageAllocations || []).reduce((sum, allocation) => {
        const quantity = Number(allocation.quantity || 0);
        const unitCost = Number(allocation.unitCost || 0);
        return sum + Number(allocation.totalCost ?? quantity * unitCost);
      }, 0);
      if (allocationCost > 0) return allocationCost;

      return stockMovements
        .filter((movement) =>
          movement.referenceId === invoice.id &&
          (movement.type === "jobUsage" || movement.type === "jobRededuct")
        )
        .reduce((sum, movement) =>
          sum + Number(movement.quantityOut || 0) * Number(movement.unitCost || 0),
        0);
    };

    const calculatePeriod = (predicate: (invoice: Invoice) => boolean, expensePredicate: (expense: Expense) => boolean) => {
      const periodInvoices = activeInvoices.filter(predicate);
      const revenue = periodInvoices.reduce((sum, invoice) => sum + Number(invoice.grandTotal || 0), 0);
      const materialCost = periodInvoices.reduce((sum, invoice) => sum + invoiceMaterialCost(invoice), 0);
      const grossProfit = revenue - materialCost;
      const operatingExpense = expenses
        .filter(expensePredicate)
        .filter((expense) =>
          expense.affectsProfit !== false &&
          expense.category !== "Personal Withdrawal" &&
          expense.category !== "Stock Purchase"
        )
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
      const netProfit = grossProfit - operatingExpense;
      const margin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
      return { revenue, materialCost, grossProfit, operatingExpense, netProfit, margin };
    };

    const today = calculatePeriod(
      (invoice) => invoice.date === todayStr,
      (expense) => expense.date === todayStr,
    );
    const month = calculatePeriod(
      (invoice) => invoice.date.startsWith(thisMonthStr),
      (expense) => expense.date.startsWith(thisMonthStr),
    );
    const allTime = calculatePeriod(() => true, () => true);

    return { today, month, allTime };
  }, [invoices, expenses, stockMovements, todayStr, thisMonthStr]);

  // OUTSTANDING BALANCE (THE MOST IMPORTANT CALCULATOR)
  const totalOutstanding = useMemo(() => {
    return invoices.filter((inv) => !inv.isDeleted).reduce((sum, inv) => sum + Math.max(0, inv.balance), 0);
  }, [invoices]);

  // Detailed outstanding statistics grouped by Customer
  const outstandingCustomers = useMemo(() => {
    const customerMap: { [key: string]: {
      id: string;
      name: string;
      phone: string;
      invoiceCount: number;
      latestInvoiceNo: string;
      latestInvoiceDate: string;
      totalAmount: number;
      totalPaid: number;
      balance: number;
    }} = {};

    invoices.forEach(inv => {
      if (!inv.isDeleted && inv.balance > 0) {
        if (!customerMap[inv.customerId]) {
          customerMap[inv.customerId] = {
            id: inv.customerId,
            name: inv.customerName,
            phone: inv.customerPhone,
            invoiceCount: 0,
            latestInvoiceNo: "",
            latestInvoiceDate: "",
            totalAmount: 0,
            totalPaid: 0,
            balance: 0
          };
        }
        const record = customerMap[inv.customerId];
        record.invoiceCount += 1;
        record.totalAmount += inv.grandTotal;
        record.totalPaid += inv.paidAmount;
        record.balance += inv.balance;
        
        // check if this invoice is newer
        if (!record.latestInvoiceDate || inv.date > record.latestInvoiceDate) {
          record.latestInvoiceDate = inv.date;
          record.latestInvoiceNo = inv.id;
        }
      }
    });

    return Object.values(customerMap).sort((a, b) => b.balance - a.balance);
  }, [invoices]);

  // Filtered outstanding customers for the list modal
  const filteredOutstanding = useMemo(() => {
    return outstandingCustomers.filter(c => {
      const matchSearch = c.name.toLowerCase().includes(searchOutstanding.toLowerCase()) || 
                          c.phone.includes(searchOutstanding);
      const matchAmount = c.balance >= filterMinOutstanding;
      const matchDate = selectedOutstandingDate ? c.latestInvoiceDate === selectedOutstandingDate : true;
      return matchSearch && matchAmount && matchDate;
    });
  }, [outstandingCustomers, searchOutstanding, filterMinOutstanding, selectedOutstandingDate]);

  // Simple quick payment state inside the modal
  const [quickPayCustId, setQuickPayCustId] = useState<string | null>(null);
  const [quickPayAmount, setQuickPayAmount] = useState("");
  const [quickPayExtraHandling, setQuickPayExtraHandling] = useState<ExtraHandling>("credit");
  
  // Find customer's pending invoices for recording payment
  const pendingInvoicesOfSelectedCustomer = useMemo(() => {
    if (!quickPayCustId) return [];
    return invoices.filter(inv => !inv.isDeleted && inv.customerId === quickPayCustId && inv.balance > 0);
  }, [invoices, quickPayCustId]);

  const [selectedInvoiceForPay, setSelectedInvoiceForPay] = useState("");

  const handleSaveQuickPayment = () => {
    if (!quickPayCustId || !selectedInvoiceForPay || !quickPayAmount) return;
    const amountNum = parseFloat(quickPayAmount);
    if (isNaN(amountNum) || amountNum <= 0) return;

    // Determine if overpaid
    const targetInvoice = invoices.find(inv => inv.id === selectedInvoiceForPay);
    const invoiceBalance = targetInvoice ? targetInvoice.balance : 0;
    const isOverpaid = amountNum > invoiceBalance;

    onRecordPayment(
      quickPayCustId, 
      selectedInvoiceForPay, 
      amountNum, 
      "Cash", 
      isOverpaid ? quickPayExtraHandling : null
    );
    setQuickPayAmount("");
    setQuickPayExtraHandling("credit");
    setQuickPayCustId(null);
  };

  // PREPARE CHART DATA
  const weeklyTrends = useMemo(() => {
    // group incomes and expenses by day for last 7 days
    const days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split("T")[0];
    }).reverse();

    return days.map(d => {
      const dayIncome = incomes.filter(inc => inc.date === d).reduce((s, inc) => s + inc.amount, 0);
      const dayExpense = expenses.filter(exp => exp.date === d).reduce((s, exp) => s + exp.amount, 0);
      return {
        date: d.slice(5), // MM-DD
        Income: dayIncome,
        Expense: dayExpense,
      };
    });
  }, [incomes, expenses]);

  const servicesBreakdown = useMemo(() => {
    const counts: { [key: string]: number } = {};
    invoices.filter((inv) => !inv.isDeleted).forEach(inv => {
      inv.items.forEach(item => {
        counts[item.name] = (counts[item.name] || 0) + item.quantity;
      });
    });
    return Object.entries(counts).map(([name, count]) => ({ name: name.split(" ")[0], value: count })).slice(0, 5);
  }, [invoices]);

  const PIE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-3xl font-display font-semibold tracking-tight text-white">
            {t.dashboard}
          </h2>
          <p className="text-zinc-400 text-xs mt-1">
            Real-time enterprise statistics for UDN Graphic & Printing
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAllJobsModal(true)}
          className="flex items-center justify-center gap-2 rounded-xl border border-blue-800/60 bg-blue-950/30 px-4 py-2.5 text-xs font-semibold text-blue-300 transition hover:border-blue-500 hover:bg-blue-950/50"
        >
          <ListOrdered className="h-4 w-4" />
          {language === "si" ? "සියලුම රැකියා ලැයිස්තුව" : "All Jobs History"}
        </button>
      </div>


      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Outstanding balance card - CLICKABLE */}
        <button
          onClick={() => setShowOutstandingModal(true)}
          className="col-span-1 lg:col-span-2 bg-gradient-to-br from-red-950/40 to-zinc-900/80 hover:from-red-950/60 hover:to-zinc-900 border border-red-900/40 hover:border-red-500/50 rounded-2xl p-6 text-left transition-all duration-300 relative overflow-hidden group cursor-pointer shadow-lg"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-red-600/10 rounded-full filter blur-[40px] pointer-events-none group-hover:bg-red-500/20 transition-all"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-display uppercase tracking-wider font-medium text-red-400">
              {t.outstandingBalance}
            </span>
            <div className="w-9 h-9 bg-red-950/60 rounded-xl flex items-center justify-center border border-red-900/40 text-red-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-3xl font-mono font-bold text-white tracking-tight">
            {formatLKR(totalOutstanding)}
          </h3>
          <p className="text-[11px] text-zinc-500 font-sans mt-3 flex items-center group-hover:text-red-300 transition-colors">
            <span>{t.outstandingDescription}</span>
            <ChevronRight className="w-3.5 h-3.5 ml-1 transform group-hover:translate-x-1 transition-transform" />
          </p>
        </button>

        {/* Current balance card - calculated automatically */}
        <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-6 relative overflow-hidden shadow-md">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-display uppercase tracking-wider font-medium text-blue-400">
              {t.currentBalance}
            </span>
            <div className="w-9 h-9 bg-blue-950/60 rounded-xl flex items-center justify-center border border-blue-900/40 text-blue-400">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl font-mono font-bold text-white tracking-tight">
            {formatLKR(currentBalance)}
          </h3>
          <p className="text-[11px] text-zinc-500 font-sans mt-3">
            {openingBalanceDate
              ? `${language === "si" ? "ආරම්භක දිනය" : "Started"}: ${openingBalanceDate}`
              : language === "si" ? "මුලින් ආරම්භක මුදල සහ දිනය සකසන්න." : "Set the starting cash amount and date first."}
          </p>
          {!openingBalanceDate && (
            <button
              type="button"
              onClick={() => setShowOpeningBalanceModal(true)}
              className="mt-3 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-blue-500"
            >
              {language === "si" ? "ආරම්භක මුදල සකසන්න" : "Set Starting Balance"}
            </button>
          )}
        </div>

        {/* Monthly profit card */}
        <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-6 relative overflow-hidden shadow-md">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-display uppercase tracking-wider font-medium text-green-400">
              {t.monthlyProfit}
            </span>
            <div className="w-9 h-9 bg-green-950/60 rounded-xl flex items-center justify-center border border-green-900/40 text-green-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl font-mono font-bold text-white tracking-tight">
            {formatLKR(monthlyProfit)}
          </h3>
          <p className="text-[11px] text-zinc-500 font-sans mt-3">
            Sales minus expenses this month
          </p>
        </div>

        {/* Pending jobs card - CLICKABLE */}
        <button
          onClick={() => setShowActiveJobsModal(true)}
          className="bg-gradient-to-br from-yellow-950/30 to-zinc-900/80 hover:from-yellow-950/50 hover:to-zinc-900 border border-yellow-900/40 hover:border-yellow-500/50 rounded-2xl p-6 text-left transition-all duration-300 relative overflow-hidden group cursor-pointer shadow-md"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-600/10 rounded-full filter blur-[40px] pointer-events-none group-hover:bg-yellow-500/20 transition-all"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-display uppercase tracking-wider font-medium text-yellow-500">
              {t.pendingJobs}
            </span>
            <div className="w-9 h-9 bg-yellow-950/60 rounded-xl flex items-center justify-center border border-yellow-900/40 text-yellow-500">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl font-mono font-bold text-white tracking-tight">
            {pendingJobs}
          </h3>
          <p className="text-[11px] text-zinc-500 font-sans mt-3 flex items-center group-hover:text-yellow-300 transition-colors">
            <span>{language === "si" ? "ක්‍රියාකාරී රැකියා කළමනාකරණය කරන්න" : "Manage active print jobs"}</span>
            <ChevronRight className="w-3.5 h-3.5 ml-1 transform group-hover:translate-x-1 transition-transform" />
          </p>
        </button>
      </div>

      {/* Daily Performance Mini Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Sales today */}
        <div className="bg-zinc-900/20 border border-zinc-800/40 rounded-2xl p-4 flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-blue-950/40 flex items-center justify-center text-blue-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 uppercase tracking-wider font-medium">{t.todaySales}</p>
            <h4 className="text-md font-mono font-bold text-white">{formatLKR(todaySales)}</h4>
          </div>
        </div>

        {/* Income today */}
        <div className="bg-zinc-900/20 border border-zinc-800/40 rounded-2xl p-4 flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-green-950/40 flex items-center justify-center text-green-400">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 uppercase tracking-wider font-medium">{t.todayIncome}</p>
            <h4 className="text-md font-mono font-bold text-white">{formatLKR(todayIncome)}</h4>
          </div>
        </div>

        {/* Expenses today */}
        <div className="bg-zinc-900/20 border border-zinc-800/40 rounded-2xl p-4 flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-red-950/40 flex items-center justify-center text-red-400">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 uppercase tracking-wider font-medium">{t.todayExpenses}</p>
            <h4 className="text-md font-mono font-bold text-white">{formatLKR(todayExpenses)}</h4>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-zinc-900/20 border border-zinc-800/40 rounded-2xl p-4 flex items-center space-x-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowStockCount > 0 ? "bg-amber-950/60 text-amber-500" : "bg-zinc-800/40 text-zinc-400"}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 uppercase tracking-wider font-medium">{t.lowStockMaterials}</p>
            <h4 className="text-md font-mono font-bold text-white">
              {lowStockCount} {lowStockCount > 0 && <span className="text-xs text-amber-500 animate-pulse font-sans">({t.lowStockAlert})</span>}
            </h4>
          </div>
        </div>
      </div>

      {/* Detailed Low Stock Alerts */}
      {materials.some((mat) => mat.quantity <= (mat.threshold ?? lowStockThreshold)) && (
        <div className="rounded-2xl border border-amber-900/40 bg-amber-950/10 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div><h3 className="flex items-center gap-2 text-sm font-semibold text-amber-300"><AlertTriangle className="h-4 w-4" /> Stock Almost Finished</h3><p className="mt-1 text-[10px] text-zinc-500">Materials at or below their individual minimum alert quantity.</p></div>
            <button onClick={() => onOpenTab("rawMaterials")} className="rounded-xl bg-amber-600 px-3 py-2 text-[10px] font-semibold text-white">Open Stock</button>
          </div>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {materials.filter((mat) => mat.quantity <= (mat.threshold ?? lowStockThreshold)).sort((a,b)=>a.quantity-b.quantity).map((mat) => (
              <button key={mat.id} onClick={() => onOpenTab("rawMaterials")} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left">
                <strong className="block text-xs text-white">{mat.name || mat.materialName}</strong>
                <span className={mat.quantity <= 0 ? "text-[10px] text-red-400" : "text-[10px] text-amber-400"}>{mat.quantity} {mat.unit || "units"} remaining • alert at {mat.threshold ?? lowStockThreshold}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Smart Stock Summary */}
      <div className="rounded-2xl border border-zinc-800/60 bg-zinc-900/30 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div><h3 className="text-sm font-semibold text-white">Smart Stock Summary</h3><p className="mt-1 text-[10px] text-zinc-500">Current value, material usage cost and wastage impact.</p></div>
          <button onClick={() => onOpenTab("rawMaterials")} className="rounded-xl bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-blue-500">Open Stock</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl bg-zinc-950 p-4"><p className="text-[10px] uppercase text-zinc-500">Stock Value</p><strong className="mt-1 block font-mono text-white">{formatLKR(stockAnalytics.inventoryValue)}</strong></div>
          <div className="rounded-xl bg-zinc-950 p-4"><p className="text-[10px] uppercase text-zinc-500">Low Stock</p><strong className="mt-1 block font-mono text-amber-400">{lowStockCount}</strong></div>
          <div className="rounded-xl bg-zinc-950 p-4"><p className="text-[10px] uppercase text-zinc-500">Out of Stock</p><strong className="mt-1 block font-mono text-red-400">{stockAnalytics.outOfStock}</strong></div>
          <div className="rounded-xl bg-zinc-950 p-4"><p className="text-[10px] uppercase text-zinc-500">Usage Cost</p><strong className="mt-1 block font-mono text-blue-400">{formatLKR(stockAnalytics.usageCost)}</strong><span className="text-[10px] text-zinc-600">{stockAnalytics.usedUnits} units used</span></div>
          <div className="rounded-xl bg-zinc-950 p-4"><p className="text-[10px] uppercase text-zinc-500">Wastage Loss</p><strong className="mt-1 block font-mono text-red-300">{formatLKR(stockAnalytics.wastageLoss)}</strong></div>
        </div>
      </div>

      {/* UPDATE 05.05 - Job Cost & Profit Engine */}
      <div className="rounded-2xl border border-emerald-900/40 bg-emerald-950/10 p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Job Cost & Profit Summary</h3>
            <p className="mt-1 text-[10px] text-zinc-500">Invoice revenue minus frozen material cost and operating expenses.</p>
          </div>
          <div className="rounded-lg border border-emerald-900/40 bg-zinc-950 px-3 py-2 text-[10px] text-emerald-300">
            Historical material costs stay unchanged
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Today Revenue</p>
            <strong className="mt-1 block font-mono text-white">{formatLKR(profitAnalytics.today.revenue)}</strong>
          </div>
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Today Material Cost</p>
            <strong className="mt-1 block font-mono text-blue-300">{formatLKR(profitAnalytics.today.materialCost)}</strong>
          </div>
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Today Gross Profit</p>
            <strong className={profitAnalytics.today.grossProfit >= 0 ? "mt-1 block font-mono text-emerald-400" : "mt-1 block font-mono text-red-400"}>{formatLKR(profitAnalytics.today.grossProfit)}</strong>
          </div>
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Today Net Profit</p>
            <strong className={profitAnalytics.today.netProfit >= 0 ? "mt-1 block font-mono text-emerald-300" : "mt-1 block font-mono text-red-400"}>{formatLKR(profitAnalytics.today.netProfit)}</strong>
          </div>
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Monthly Net Profit</p>
            <strong className={profitAnalytics.month.netProfit >= 0 ? "mt-1 block font-mono text-green-400" : "mt-1 block font-mono text-red-400"}>{formatLKR(profitAnalytics.month.netProfit)}</strong>
          </div>
          <div className="rounded-xl bg-zinc-950 p-4">
            <p className="text-[10px] uppercase text-zinc-500">Gross Margin</p>
            <strong className="mt-1 block font-mono text-amber-300">{profitAnalytics.month.margin.toFixed(1)}%</strong>
          </div>
        </div>
      </div>

      {/* Charts Visualization Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Income vs Expenses Trend Line */}
        <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-6">
          <h3 className="text-sm font-display text-white font-medium tracking-wide uppercase mb-6 flex items-center">
            <TrendingUp className="w-4 h-4 text-blue-400 mr-2" />
            Weekly Cashflow Trend (LKR)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" opacity={0.3} />
                <XAxis dataKey="date" stroke="#9ca3af" fontSize={11} tickLine={false} />
                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} width={45} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a" }} 
                  labelStyle={{ color: "#9ca3af" }}
                />
                <Line type="monotone" dataKey="Income" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="Expense" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Popular printing services donut */}
        <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-6">
          <h3 className="text-sm font-display text-white font-medium tracking-wide uppercase mb-6 flex items-center">
            <Percent className="w-4 h-4 text-blue-400 mr-2" />
            Top Services Requested
          </h3>
          <div className="h-48 flex items-center justify-center relative">
            {servicesBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={servicesBreakdown}
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {servicesBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-zinc-500">No print data available yet</p>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-mono font-bold text-white">{totalJobs}</span>
              <span className="text-[10px] text-zinc-500 uppercase">Jobs Done</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {servicesBreakdown.map((entry, i) => (
              <div key={entry.name} className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}></span>
                <span className="text-[11px] text-zinc-400 font-sans truncate">{entry.name} ({entry.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* OUTSTANDING CUSTOMER BALANCE DETAILED VIEW MODAL */}
      {showOutstandingModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-950 border border-zinc-800 w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl animate-scale-in max-h-[90vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-zinc-800 flex justify-between items-start">
              <div>
                <h3 className="text-xl font-display font-semibold text-white">
                  {t.outstandingTitle}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 font-sans">
                  Total Pending: <span className="font-mono text-red-400 font-bold">{formatLKR(totalOutstanding)}</span> across {outstandingCustomers.length} clients
                </p>
              </div>
              <button 
                onClick={() => setShowOutstandingModal(false)}
                className="text-zinc-500 hover:text-white bg-zinc-900 hover:bg-zinc-800 p-2 rounded-xl transition-all"
              >
                ✕
              </button>
            </div>

            {/* Filters Section */}
            <div className="p-6 bg-zinc-900/40 border-b border-zinc-800/40 grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search */}
              <div className="relative col-span-1 md:col-span-2">
                <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-zinc-500 w-4 h-4" />
                <input
                  type="text"
                  placeholder={t.searchCustomer}
                  value={searchOutstanding}
                  onChange={(e) => setSearchOutstanding(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              {/* Min Amount filter */}
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-[10px] uppercase font-mono tracking-wider text-zinc-500">
                  Min Rs.
                </span>
                <input
                  type="number"
                  placeholder="Min Outstanding"
                  value={filterMinOutstanding || ""}
                  onChange={(e) => setFilterMinOutstanding(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-16 pr-4 py-2.5 text-xs text-white placeholder-zinc-700 focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Date Filter */}
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-zinc-500 w-4 h-4 pointer-events-none" />
                <input
                  type="date"
                  value={selectedOutstandingDate}
                  onChange={(e) => setSelectedOutstandingDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Action buttons (Print, CSV) */}
            <div className="px-6 py-3 border-b border-zinc-800/20 flex items-center justify-between bg-zinc-900/10">
              <span className="text-[11px] text-zinc-500 font-sans">
                Found {filteredOutstanding.length} matching entries
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => exportOutstandingToCSV(outstandingCustomers)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[11px] text-zinc-300 border border-zinc-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportExcel}</span>
                </button>
              </div>
            </div>

            {/* Outstanding Customer Table */}
            <div className="flex-1 overflow-y-auto p-6">
              <table className="w-full text-left text-zinc-400 text-xs border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500 font-display uppercase tracking-wider text-[10px] pb-3">
                    <th className="pb-3 font-semibold">{t.customerName}</th>
                    <th className="pb-3 font-semibold">{t.phone}</th>
                    <th className="pb-3 font-semibold text-center">{t.invoiceCount}</th>
                    <th className="pb-3 font-semibold text-center">{t.latestInvoiceNo}</th>
                    <th className="pb-3 font-semibold text-right">{t.totalInvoiceAmount}</th>
                    <th className="pb-3 font-semibold text-right">{t.totalPaid}</th>
                    <th className="pb-3 font-semibold text-right text-red-400">{t.outstandingBalanceCol}</th>
                    <th className="pb-3 font-semibold text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/40">
                  {filteredOutstanding.length > 0 ? (
                    filteredOutstanding.map((cust) => (
                      <tr key={cust.id} className="hover:bg-zinc-900/20 group">
                        <td className="py-4 font-medium text-white">{cust.name}</td>
                        <td className="py-4 font-mono">{cust.phone}</td>
                        <td className="py-4 text-center font-mono">{cust.invoiceCount}</td>
                        <td className="py-4 text-center font-mono font-semibold text-blue-400">{cust.latestInvoiceNo}</td>
                        <td className="py-4 text-right font-mono">{formatLKR(cust.totalAmount)}</td>
                        <td className="py-4 text-right font-mono text-green-400">{formatLKR(cust.totalPaid)}</td>
                        <td className="py-4 text-right font-mono font-bold text-red-400">{formatLKR(cust.balance)}</td>
                        <td className="py-4 text-right">
                          <div className="flex justify-end items-center space-x-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                            {/* Record quick payment trigger */}
                            <button
                              onClick={() => {
                                setQuickPayCustId(cust.id);
                                const firstPend = invoices.find(inv => inv.customerId === cust.id && inv.balance > 0);
                                setSelectedInvoiceForPay(firstPend ? firstPend.id : "");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-[10px] text-blue-400 hover:text-white border border-blue-500/30 transition-all cursor-pointer"
                            >
                              {t.recordPayment}
                            </button>
                            <button
                              onClick={() => {
                                setShowOutstandingModal(false);
                                onOpenTab("customers", cust.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-300 border border-zinc-800 transition-all cursor-pointer"
                            >
                              {t.openLedger}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-zinc-600 font-sans">
                        {t.noResults}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Quick Payment recording sub-modal overlay */}
            {quickPayCustId && (
              <div className="absolute inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50">
                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl w-full max-w-md shadow-2xl">
                  <h4 className="text-sm font-display font-semibold text-white mb-4">
                    {t.recordPayment} - {outstandingCustomers.find(c => c.id === quickPayCustId)?.name}
                  </h4>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-2">{t.invoiceNo}</label>
                      <select
                        value={selectedInvoiceForPay}
                        onChange={(e) => setSelectedInvoiceForPay(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {pendingInvoicesOfSelectedCustomer.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            {inv.id} (Outstanding: {formatLKR(inv.balance)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-2">Payment Amount (Rs.)</label>
                      <input
                        type="number"
                        placeholder="Amount to pay"
                        value={quickPayAmount}
                        onChange={(e) => setQuickPayAmount(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    {/* OVERPAYMENT / EXTRA AMOUNT OPTION SELECTOR */}
                    {(() => {
                      const selectedInvoice = invoices.find(inv => inv.id === selectedInvoiceForPay);
                      const selectedInvoiceBalance = selectedInvoice ? selectedInvoice.balance : 0;
                      const parsedAmount = parseFloat(quickPayAmount) || 0;
                      const isQuickPayOverpaid = parsedAmount > selectedInvoiceBalance;
                      const overpaidAmt = parsedAmount - selectedInvoiceBalance;

                      if (isQuickPayOverpaid) {
                        return (
                          <div className="bg-zinc-950 border border-emerald-900/40 p-4 rounded-xl space-y-3 animate-fade-in">
                            <div className="flex justify-between items-center text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                              <span>{t.extraAmount || "Extra Amount"}:</span>
                              <span className="font-mono">Rs. {overpaidAmt.toFixed(2)}</span>
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[9px] text-zinc-400 uppercase tracking-wider font-semibold">
                                {t.extraHandling || "Extra Amount Handling"}
                              </label>
                              <select
                                value={quickPayExtraHandling || "credit"}
                                onChange={(e) => setQuickPayExtraHandling(e.target.value as ExtraHandling)}
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                              >
                                <option value="credit">
                                  {language === "si" ? "පාරිභෝගික ගිණුමට බැර කරන්න (Save as Credit)" : "Save as Customer Credit"}
                                </option>
                                <option value="handedBack">
                                  {language === "si" ? "ඉතිරි මුදල් අතට දෙන ලදී (Handed back in Cash)" : "Handed back in Cash"}
                                </option>
                                <option value="bonus">
                                  {language === "si" ? "ප්‍රසාද දීමනාවක් / Tip එකක් ලෙස සලකන්න" : "Customer Tip / Bonus"}
                                </option>
                                <option value="hold">
                                  {language === "si" ? "පසුව තීරණය කිරීමට රඳවා ගන්න" : "Hold for Later Decision"}
                                </option>
                              </select>
                            </div>

                            <p className="text-[9px] text-zinc-500 leading-normal italic">
                              {quickPayExtraHandling === "credit" && `• Rs. ${overpaidAmt.toFixed(2)} will be credited directly to customer's ledger for future bills.`}
                              {quickPayExtraHandling === "handedBack" && `• Rs. ${overpaidAmt.toFixed(2)} was returned directly to customer. Clean book balancing.`}
                              {quickPayExtraHandling === "bonus" && `• Treated as extra tip. Logged under bonus business incomes.`}
                              {quickPayExtraHandling === "hold" && `• Placed on hold status. Marked under pending review items.`}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <div className="flex space-x-2 pt-2">
                      <button
                        onClick={handleSaveQuickPayment}
                        className="flex-1 bg-green-600 hover:bg-green-500 text-white font-medium text-xs py-2 px-3 rounded-xl transition-colors cursor-pointer"
                      >
                        Confirm Receipt
                      </button>
                      <button
                        onClick={() => setQuickPayCustId(null)}
                        className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 font-medium text-xs py-2 px-3 rounded-xl transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="p-6 border-t border-zinc-800/60 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setShowOutstandingModal(false)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 px-5 py-2 rounded-xl text-xs transition-colors font-medium cursor-pointer"
              >
                Close Outstanding Console
              </button>
            </div>
          </div>
        </div>
      )}


      {/* COMPLETE JOB HISTORY MODAL - oldest to newest */}
      {showAllJobsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="flex items-start justify-between border-b border-zinc-800 p-5">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  {language === "si" ? "සියලුම රැකියා — පැරණි සිට අලුත් දක්වා" : "All Jobs — Oldest to Newest"}
                </h3>
                <p className="mt-1 text-[11px] text-zinc-500">
                  {language === "si" ? "Customer අනුව වෙන් නොකර දිනය සහ වේලාව අනුව සම්පූර්ණ ලැයිස්තුව." : "One complete list ordered by job date and time, without customer grouping."}
                </p>
              </div>
              <button onClick={() => setShowAllJobsModal(false)} className="rounded-xl bg-zinc-900 p-2 text-zinc-500 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <div className="border-b border-zinc-800 bg-zinc-900/30 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
                <input
                  value={searchAllJobs}
                  onChange={(event) => setSearchAllJobs(event.target.value)}
                  placeholder={language === "si" ? "Invoice, customer, phone, job item..." : "Invoice, customer, phone, job item..."}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-3 pl-10 pr-4 text-xs text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <div className="min-w-[900px] overflow-hidden rounded-2xl border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-zinc-900 text-[10px] uppercase tracking-wider text-zinc-500">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Date / Time</th>
                      <th className="px-4 py-3">Invoice</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Job</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Bill</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {allJobsChronological.map((job, index) => (
                      <tr key={job.id} className={job.isDeleted ? "bg-red-950/10 opacity-70" : "hover:bg-zinc-900/40"}>
                        <td className="px-4 py-3 font-mono text-zinc-600">{index + 1}</td>
                        <td className="px-4 py-3"><div className="text-zinc-200">{job.date}</div><div className="font-mono text-[10px] text-zinc-500">{job.time || "--:--"}</div></td>
                        <td className="px-4 py-3 font-mono font-bold text-blue-400">{job.id}</td>
                        <td className="px-4 py-3"><div className="font-semibold text-white">{job.customerName}</div><div className="font-mono text-[10px] text-zinc-500">{job.customerPhone}</div></td>
                        <td className="max-w-[300px] px-4 py-3"><div className="truncate text-zinc-200">{(Array.isArray(job.items) ? job.items : []).map((item) => `${item?.name || "Unnamed job"} ×${Number(item?.quantity || 0)}`).join(", ") || "No item details"}</div></td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-white">{formatLKR(job.grandTotal)}</td>
                        <td className="px-4 py-3 text-center"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${job.isDeleted ? "bg-red-950/50 text-red-400" : "bg-zinc-900 text-zinc-300"}`}>{job.isDeleted ? "Deleted" : job.designStatus}</span></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => onViewInvoice({ ...job, items: Array.isArray(job.items) ? job.items : [] })} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-blue-500">
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                        </td>
                      </tr>
                    ))}
                    {allJobsChronological.length === 0 && <tr><td colSpan={8} className="px-4 py-12 text-center text-zinc-600">No jobs found.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="border-t border-zinc-800 p-4 text-right text-[10px] text-zinc-500">
              {allJobsChronological.length} {language === "si" ? "රැකියා" : "jobs"}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE JOBS PIPELINE MODAL */}
      {showActiveJobsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl animate-scale-in max-h-[90vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-zinc-800 flex justify-between items-start">
              <div>
                <h3 className="text-xl font-display font-semibold text-white">
                  {t.activeJobsTitle}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 font-sans">
                  {t.activeJobsSubtitle} • <span className="font-mono text-yellow-400 font-bold">{activeInvoices.length}</span> {language === "si" ? "සක්‍රීය රැකියා ප්‍රමාණයක් ඇත" : "active jobs in queue"}
                </p>
              </div>
              <button 
                onClick={() => setShowActiveJobsModal(false)}
                className="text-zinc-500 hover:text-white bg-zinc-900 hover:bg-zinc-800 p-2 rounded-xl transition-all"
              >
                ✕
              </button>
            </div>

            {/* Filters Section */}
            <div className="p-6 bg-zinc-900/40 border-b border-zinc-800/40 grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div className="relative col-span-1 md:col-span-2">
                <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-zinc-500 w-4 h-4" />
                <input
                  type="text"
                  placeholder={t.searchJob}
                  value={searchActiveJobs}
                  onChange={(e) => setSearchActiveJobs(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              {/* Status filter */}
              <div className="relative">
                <select
                  value={filterActiveStatus}
                  onChange={(e) => setFilterActiveStatus(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="all">{t.allJobs}</option>
                  <option value="pending">{t.status_pending}</option>
                  <option value="designing">{t.status_designing}</option>
                  <option value="printing">{t.status_printing}</option>
                  <option value="ready">{t.status_ready}</option>
                </select>
              </div>
            </div>

            {/* Jobs Table */}
            <div className="flex-1 overflow-y-auto p-6">
              <table className="w-full text-left text-zinc-400 text-xs border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500 font-display uppercase tracking-wider text-[10px] pb-3">
                    <th className="pb-3 font-semibold w-24">ID</th>
                    <th className="pb-3 font-semibold">{t.customerName}</th>
                    <th className="pb-3 font-semibold">{language === "si" ? "නිර්මාණ / අයිතම" : "Design / Items"}</th>
                    <th className="pb-3 font-semibold w-28">{t.dueDate}</th>
                    <th className="pb-3 font-semibold w-40 text-center">{t.designStatus}</th>
                    <th className="pb-3 font-semibold w-48 text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/40">
                  {filteredActiveJobs.length > 0 ? (
                    filteredActiveJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-zinc-900/20 group">
                        <td className="py-4 font-mono font-bold text-blue-400">{job.id}</td>
                        <td className="py-4">
                          <p className="font-semibold text-white">{job.customerName}</p>
                          <p className="text-[10px] text-zinc-500 font-mono mt-0.5">{job.customerPhone}</p>
                        </td>
                        <td className="py-4">
                          <div className="space-y-1">
                            {job.items.map((item, idx) => (
                              <div key={idx} className="flex flex-col text-[11px]">
                                <span className="font-medium text-zinc-200">
                                  {item.name} <span className="text-zinc-500 font-mono">x{item.quantity}</span>
                                </span>
                                {item.description && (
                                  <span className="text-[10px] text-zinc-500 italic max-w-xs truncate">{item.description}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 font-mono text-zinc-300">
                          {job.dueDate ? (
                            <span className={new Date(job.dueDate) < new Date() ? "text-red-400 font-semibold" : ""}>
                              {job.dueDate}
                            </span>
                          ) : (
                            <span className="text-zinc-600 italic">N/A</span>
                          )}
                        </td>
                        <td className="py-4 text-center">
                          <span className={`inline-block text-[10px] px-2.5 py-1 rounded-full font-semibold uppercase tracking-wider border ${
                            job.designStatus === "pending" ? "bg-amber-950/40 text-amber-400 border-amber-900/40" :
                            job.designStatus === "designing" ? "bg-purple-950/40 text-purple-400 border-purple-900/40" :
                            job.designStatus === "printing" ? "bg-orange-950/40 text-orange-400 border-orange-900/40" :
                            job.designStatus === "ready" ? "bg-blue-950/40 text-blue-400 border-blue-900/40" :
                            "bg-green-950/40 text-green-400 border-green-900/40"
                          }`}>
                            {job.designStatus === "pending" ? t.status_pending :
                             job.designStatus === "designing" ? t.status_designing :
                             job.designStatus === "printing" ? t.status_printing :
                             job.designStatus === "ready" ? t.status_ready : t.status_delivered}
                          </span>
                        </td>
                        <td className="py-4">
                          <div className="flex items-center justify-end gap-2">
                            {/* Inline quick selector */}
                            <select
                              value={job.designStatus}
                              onChange={(e) => onUpdateInvoiceStatus(job.id, e.target.value as DesignStatus)}
                              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-[11px] text-white rounded-lg px-2 py-1.5 focus:outline-none cursor-pointer"
                            >
                              <option value="pending">{t.status_pending}</option>
                              <option value="designing">{t.status_designing}</option>
                              <option value="printing">{t.status_printing}</option>
                              <option value="ready">{t.status_ready}</option>
                              <option value="delivered">{t.status_delivered}</option>
                            </select>

                            {/* Easy-click advancement buttons */}
                            {job.designStatus !== "ready" && (
                              <button
                                onClick={() => onUpdateInvoiceStatus(job.id, "ready")}
                                className="px-2 py-1.5 bg-blue-600/20 hover:bg-blue-600 text-[10px] text-blue-400 hover:text-white border border-blue-500/30 transition-all cursor-pointer rounded-lg font-semibold"
                                title={language === "si" ? "සූදානම් ලෙස ලකුණු කරන්න" : "Mark as Ready"}
                              >
                                {language === "si" ? "සූදානම්" : "Ready"}
                              </button>
                            )}
                            {job.designStatus === "ready" && (
                              <button
                                onClick={() => onUpdateInvoiceStatus(job.id, "delivered", "delivered")}
                                className="px-2 py-1.5 bg-green-600/20 hover:bg-green-600 text-[10px] text-green-400 hover:text-white border border-green-500/30 transition-all cursor-pointer rounded-lg font-semibold"
                                title={language === "si" ? "බාරදෙන ලදී" : "Mark as Delivered"}
                              >
                                {language === "si" ? "බාරදෙන්න" : "Deliver"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-600 font-sans italic">
                        {language === "si" ? "සක්‍රීය රැකියා කිසිවක් හමු නොවීය." : "No active jobs found in queue."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-zinc-800/60 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setShowActiveJobsModal(false)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 px-5 py-2 rounded-xl text-xs transition-colors font-medium cursor-pointer"
              >
                {language === "si" ? "වසන්න" : "Close Pipeline"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showOpeningBalanceModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const amount = Number(openingAmountInput);
              if (!Number.isFinite(amount) || amount < 0 || !openingDateInput) return;
              onSetOpeningBalance(amount, openingDateInput);
              setShowOpeningBalanceModal(false);
            }}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
          >
            <h3 className="text-lg font-semibold text-white">Starting Cash Balance</h3>
            <p className="mt-1 text-xs text-zinc-500">Enter the cash available when this ERP starts. Finance calculations begin from this date.</p>
            <label className="mt-5 block text-xs text-zinc-400">Starting Date</label>
            <input type="date" required value={openingDateInput} onChange={(e) => setOpeningDateInput(e.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" />
            <label className="mt-4 block text-xs text-zinc-400">Cash in Hand (LKR)</label>
            <input type="number" min="0" step="0.01" required value={openingAmountInput} onChange={(e) => setOpeningAmountInput(e.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" placeholder="0.00" />
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setShowOpeningBalanceModal(false)} className="flex-1 rounded-xl bg-zinc-800 px-4 py-3 text-xs text-zinc-300">Cancel</button>
              <button type="submit" className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-xs font-semibold text-white">Save Starting Balance</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
