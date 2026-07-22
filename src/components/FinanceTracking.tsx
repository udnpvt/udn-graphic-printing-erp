import React, { useMemo, useState } from "react";
import { ArrowDownRight, Coins, Download, Paperclip, Plus, Search, TrendingDown, TrendingUp, UploadCloud, X } from "lucide-react";
import { AppLanguage, Customer, Expense, ExpenseCategory, Income, Invoice, OtherIncomeCategory, PaymentMethod } from "../types";
import { exportToCSV } from "../utils";

interface FinanceProps {
  language: AppLanguage;
  expenses: Expense[];
  incomes: Income[];
  invoices: Invoice[];
  customers: Customer[];
  onAddExpense: (expense: Expense) => void;
  onAddIncome: (income: Income) => void;
  onLogAction: (action: string, details: string) => void;
  openingBalance: number;
  openingBalanceDate?: string;
  onSetOpeningBalance: (amount: number, date: string) => void;
}

const expenseCategories: ExpenseCategory[] = [
  "Business Expense", "Internet / Communication", "Personal Withdrawal", "Material Wastage",
  "Stock Purchase", "Rent", "Utilities", "Salaries", "Transport", "Other",
];
const otherIncomeCategories: OtherIncomeCategory[] = [
  "Scrap Sale", "Delivery Charge", "Design Charge", "Supplier Refund", "Bank Interest", "Other",
];
const paymentMethods: PaymentMethod[] = ["Cash", "Bank", "Card", "Online Transfer"];
const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);

export default function FinanceTracking({ language, expenses, incomes, invoices, customers, onAddExpense, onAddIncome, onLogAction, openingBalance, openingBalanceDate, onSetOpeningBalance }: FinanceProps) {
  const si = language === "si";
  const [tab, setTab] = useState<"all" | "incomes" | "expenses">("all");
  const [query, setQuery] = useState("");
  const [expenseModal, setExpenseModal] = useState(false);
  const [incomeModal, setIncomeModal] = useState(false);
  const [openingModal, setOpeningModal] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Business Expense");
  const [notes, setNotes] = useState("");

  const [incomeDate, setIncomeDate] = useState(today());
  const [incomeDescription, setIncomeDescription] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeCategory, setIncomeCategory] = useState<OtherIncomeCategory>("Other");
  const [incomePaymentMethod, setIncomePaymentMethod] = useState<PaymentMethod>("Cash");
  const [incomeNotes, setIncomeNotes] = useState("");
  const [incomeAttachmentName, setIncomeAttachmentName] = useState("");
  const [incomeAttachmentData, setIncomeAttachmentData] = useState("");

  const [openingValue, setOpeningValue] = useState(String(openingBalance || 0));
  const [openingDate, setOpeningDate] = useState(openingBalanceDate || today());

  const totalIncome = useMemo(() => incomes.reduce((sum, item) => sum + Number(item.amount || 0), 0), [incomes]);
  const otherIncomeTotal = useMemo(() => incomes.filter((item) => item.sourceType === "other" || otherIncomeCategories.includes(item.category as OtherIncomeCategory)).reduce((sum, item) => sum + Number(item.amount || 0), 0), [incomes]);
  const totalCashOut = useMemo(() => expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0), [expenses]);
  const operatingExpenses = useMemo(() => expenses.filter((item) => item.affectsProfit !== false && item.category !== "Personal Withdrawal").reduce((sum, item) => sum + Number(item.amount || 0), 0), [expenses]);
  const personalWithdrawals = useMemo(() => expenses.filter((item) => item.category === "Personal Withdrawal" || item.affectsProfit === false).reduce((sum, item) => sum + Number(item.amount || 0), 0), [expenses]);
  const internetExpenses = useMemo(() => expenses.filter((item) => item.category === "Internet / Communication").reduce((sum, item) => sum + Number(item.amount || 0), 0), [expenses]);
  const wastageLoss = useMemo(() => expenses.filter((item) => item.category === "Material Wastage").reduce((sum, item) => sum + Number(item.amount || 0), 0), [expenses]);
  const currentBalance = openingBalance + totalIncome - totalCashOut;
  const operatingProfit = totalIncome - operatingExpenses;

  const history = useMemo(() => {
    const rows = [
      ...incomes.map((item) => ({ type: "income" as const, id: item.id, date: item.date, category: item.category || item.source, description: item.description, amount: item.amount, method: item.paymentMethod || "Auto" })),
      ...expenses.map((item) => ({ type: "expense" as const, id: item.id, date: item.date, category: item.category, description: item.description, amount: item.amount, method: "-" })),
    ];
    return rows.filter((item) => tab === "all" || (tab === "incomes" && item.type === "income") || (tab === "expenses" && item.type === "expense"))
      .filter((item) => !query.trim() || `${item.id} ${item.category} ${item.description} ${item.date} ${item.method}`.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => `${b.date}-${b.id}`.localeCompare(`${a.date}-${a.id}`));
  }, [expenses, incomes, query, tab]);

  const saveExpense = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Math.round(Number(amount) * 100) / 100;
    if (!description.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    const expense: Expense = { id: `EXP-${Date.now()}`, date: today(), category, description: description.trim(), amount: numeric, notes: notes.trim() || undefined, affectsProfit: category !== "Personal Withdrawal", sourceType: "manual" };
    onAddExpense(expense);
    onLogAction("Expense Recorded", `${category}: ${description.trim()} (${money(numeric)})`);
    setDescription(""); setAmount(""); setNotes(""); setCategory("Business Expense"); setExpenseModal(false);
  };

  const handleIncomeAttachment = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      window.alert("Attachment is too large. Maximum size is 8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setIncomeAttachmentName(file.name);
        setIncomeAttachmentData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveOtherIncome = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Math.round(Number(incomeAmount) * 100) / 100;
    if (!incomeDescription.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    const income: Income = {
      id: `INC-${Date.now()}`,
      date: incomeDate || today(),
      source: "Other Income",
      category: incomeCategory,
      description: incomeDescription.trim(),
      amount: numeric,
      paymentMethod: incomePaymentMethod,
      notes: incomeNotes.trim() || undefined,
      attachmentName: incomeAttachmentName || undefined,
      attachmentData: incomeAttachmentData || undefined,
      sourceType: "other",
    };
    onAddIncome(income);
    onLogAction("Other Income Recorded", `${incomeCategory}: ${income.description} (${money(numeric)}) via ${incomePaymentMethod}`);
    setIncomeDate(today()); setIncomeDescription(""); setIncomeAmount(""); setIncomeCategory("Other"); setIncomePaymentMethod("Cash"); setIncomeNotes(""); setIncomeAttachmentName(""); setIncomeAttachmentData(""); setIncomeModal(false);
  };

  const exportFinance = () => exportToCSV(`UDN_Finance_${today()}.csv`, ["Date", "Type", "Category", "Description", "Payment Method", "Amount"], history.map((item) => [item.date, item.type, item.category, item.description, item.method, item.amount.toFixed(2)]));

  return <div className="space-y-6 animate-fade-in">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="text-3xl font-semibold text-white">{si ? "මූල්‍ය පාලනය" : "Finance Management"}</h2><p className="mt-1 text-xs text-zinc-500">Invoice income is recorded automatically. Use Other Income only for extra business income.</p></div><div className="flex flex-wrap gap-2"><button onClick={exportFinance} className="rounded-xl bg-zinc-800 px-4 py-2 text-xs text-white flex items-center gap-2"><Download className="h-4 w-4"/>CSV</button><button onClick={() => setOpeningModal(true)} className="rounded-xl bg-zinc-800 px-4 py-2 text-xs text-white">Opening Balance</button><button onClick={() => setIncomeModal(true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs text-white flex items-center gap-2"><Plus className="h-4 w-4"/>{si ? "අමතර ආදායම" : "Other Income"}</button><button onClick={() => setExpenseModal(true)} className="rounded-xl bg-red-600 px-4 py-2 text-xs text-white flex items-center gap-2"><Plus className="h-4 w-4"/>Expense</button></div></div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5"><Card title="Current Cash Balance" value={money(currentBalance)} icon={<Coins/>}/><Card title="Operating Profit" value={money(operatingProfit)} icon={<TrendingUp/>}/><Card title="Other Income" value={money(otherIncomeTotal)} icon={<Plus/>}/><Card title="Total Cash Out" value={money(totalCashOut)} icon={<TrendingDown/>}/><Card title="Personal Withdrawals" value={money(personalWithdrawals)} icon={<ArrowDownRight/>}/></div>
    <div className="grid gap-3 md:grid-cols-3"><Mini title="Internet / Communication" value={money(internetExpenses)}/><Mini title="Material Wastage Loss" value={money(wastageLoss)}/><Mini title="Operating Expenses" value={money(operatingExpenses)}/></div>
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5"><div className="mb-4 flex flex-col gap-3 md:flex-row"><div className="flex rounded-xl bg-zinc-950 p-1">{(["all","incomes","expenses"] as const).map((value)=><button key={value} onClick={()=>setTab(value)} className={`rounded-lg px-4 py-2 text-xs ${tab===value?"bg-blue-600 text-white":"text-zinc-400"}`}>{value}</button>)}</div><div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600"/><input className="field pl-10" value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search finance history"/></div></div><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="border-b border-zinc-800 text-zinc-500"><tr><th className="pb-3">Date</th><th>Category</th><th>Description</th><th>Method</th><th className="text-right">Amount</th></tr></thead><tbody className="divide-y divide-zinc-800/50">{history.map((item)=><tr key={`${item.type}-${item.id}`}><td className="py-3 text-zinc-400">{item.date}</td><td><span className="rounded-full bg-zinc-800 px-2 py-1 text-[10px]">{item.category}</span></td><td className="text-white">{item.description}</td><td className="text-zinc-400">{item.method}</td><td className={`text-right font-mono ${item.type==="income"?"text-emerald-400":"text-red-400"}`}>{item.type==="income"?"+":"-"}{money(item.amount)}</td></tr>)}</tbody></table></div></div>
    {expenseModal && <Modal title="Record Expense" close={()=>setExpenseModal(false)}><form onSubmit={saveExpense} className="space-y-3"><select className="field" value={category} onChange={(e)=>setCategory(e.target.value as ExpenseCategory)}>{expenseCategories.map((item)=><option key={item}>{item}</option>)}</select><input className="field" value={description} onChange={(e)=>setDescription(e.target.value)} placeholder="Description" required/><input className="field" type="number" min="0.01" step="0.01" value={amount} onChange={(e)=>setAmount(e.target.value)} placeholder="Amount (Rs.)" required/><textarea className="field" value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Notes (optional)"/><p className="text-[10px] text-zinc-500">{category === "Personal Withdrawal" ? "Reduces cash balance but is excluded from business operating profit." : "Included in operating expenses and profit/loss reports."}</p><button className="w-full rounded-xl bg-red-600 py-3 text-xs font-semibold text-white">Save Expense</button></form></Modal>}
    {incomeModal && <Modal title={si ? "අමතර ආදායම" : "Record Other Income"} close={()=>setIncomeModal(false)}><form onSubmit={saveOtherIncome} className="space-y-3"><div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-3 text-[10px] leading-relaxed text-emerald-300">Job and customer-payment income is added automatically. Do not enter invoice income here.</div><div className="grid gap-3 sm:grid-cols-2"><input className="field" type="date" value={incomeDate} onChange={(e)=>setIncomeDate(e.target.value)} required/><select className="field" value={incomeCategory} onChange={(e)=>setIncomeCategory(e.target.value as OtherIncomeCategory)}>{otherIncomeCategories.map((item)=><option key={item}>{item}</option>)}</select></div><input className="field" value={incomeDescription} onChange={(e)=>setIncomeDescription(e.target.value)} placeholder="Income description / received from" required/><div className="grid gap-3 sm:grid-cols-2"><input className="field" type="number" min="0.01" step="0.01" value={incomeAmount} onChange={(e)=>setIncomeAmount(e.target.value)} placeholder="Amount (Rs.)" required/><select className="field" value={incomePaymentMethod} onChange={(e)=>setIncomePaymentMethod(e.target.value as PaymentMethod)}>{paymentMethods.map((item)=><option key={item}>{item}</option>)}</select></div><textarea className="field" value={incomeNotes} onChange={(e)=>setIncomeNotes(e.target.value)} placeholder="Notes (optional)"/><label className="relative flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900 px-3 py-3 text-xs text-zinc-300"><UploadCloud className="h-4 w-4"/>{incomeAttachmentName || "Attach receipt/photo (optional)"}<input type="file" accept="image/*,.pdf" onChange={handleIncomeAttachment} className="absolute inset-0 cursor-pointer opacity-0"/></label>{incomeAttachmentName && <button type="button" onClick={()=>{setIncomeAttachmentName("");setIncomeAttachmentData("")}} className="flex items-center gap-2 text-[10px] text-red-400"><Paperclip className="h-3.5 w-3.5"/>Remove {incomeAttachmentName}</button>}<button className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-semibold text-white">Save Other Income</button></form></Modal>}
    {openingModal && <Modal title="Opening Balance" close={()=>setOpeningModal(false)}><form onSubmit={(e)=>{e.preventDefault();onSetOpeningBalance(Math.max(0,Math.round(Number(openingValue)*100)/100),openingDate);setOpeningModal(false)}} className="space-y-3"><input className="field" type="number" step="0.01" min="0" value={openingValue} onChange={(e)=>setOpeningValue(e.target.value)}/><input className="field" type="date" value={openingDate} onChange={(e)=>setOpeningDate(e.target.value)}/><button className="w-full rounded-xl bg-blue-600 py-3 text-xs font-semibold text-white">Save Opening Balance</button></form></Modal>}
  </div>;
}
function Card({title,value,icon}:{title:string;value:string;icon:React.ReactNode}){return <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5"><div className="flex items-center justify-between text-zinc-500"><span className="text-xs">{title}</span><span className="h-5 w-5">{icon}</span></div><strong className="mt-3 block text-xl text-white">{value}</strong></div>}
function Mini({title,value}:{title:string;value:string}){return <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4"><span className="text-[10px] uppercase text-zinc-500">{title}</span><strong className="mt-1 block text-sm text-white">{value}</strong></div>}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold text-white">{title}</h3><button onClick={close} type="button"><X className="h-5 w-5 text-zinc-400"/></button></div>{children}</div></div>}
