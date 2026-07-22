import React, { useState, useMemo, useRef } from "react";
import { 
  Search, 
  UserPlus, 
  FileText, 
  History, 
  Coins, 
  Plus, 
  Trash2, 
  Edit3, 
  ArrowRightLeft, 
  Scale, 
  Clock, 
  TrendingUp, 
  FolderPlus,
  Unlock,
  AlertCircle,
  Users,
  Eye,
  Printer,
  Download,
  MessageCircle,
  X,
  Share2
} from "lucide-react";
import { Customer, Invoice, CreditLedgerEntry, AppLanguage, CompanyProfile } from "../types";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";
import { translations } from "../translations";
import { formatLKR } from "../utils";

interface CustomerManagementProps {
  language: AppLanguage;
  customers: Customer[];
  invoices: Invoice[];
  creditLedgers: CreditLedgerEntry[];
  companyProfile: CompanyProfile;
  onAddCustomer: (customer: Customer) => void;
  onUpdateCustomer: (customer: Customer) => void;
  onUpdateCreditLedger: (ledger: CreditLedgerEntry[], updatedCustomer: Customer) => void;
  onDeleteCreditLedgerEntry: (entryId: string, customerId: string) => void;
  onLogAction: (action: string, details: string) => void;
  // Deep navigation support from dashboard clicking card
  initialSelectedCustId?: string;
  onViewInvoice: (invoice: Invoice) => void;
}

export default function CustomerManagement({
  language,
  customers,
  invoices,
  creditLedgers,
  companyProfile,
  onAddCustomer,
  onUpdateCustomer,
  onUpdateCreditLedger,
  onDeleteCreditLedgerEntry,
  onLogAction,
  initialSelectedCustId,
  onViewInvoice,
}: CustomerManagementProps) {
  const t = translations[language];

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(initialSelectedCustId || "");
  const [showAddModal, setShowAddModal] = useState(false);
  const [settlementPreviewInvoice, setSettlementPreviewInvoice] = useState<Invoice | null>(null);
  const [isSettlementExporting, setIsSettlementExporting] = useState(false);
  const settlementPreviewRef = useRef<HTMLDivElement>(null);

  // New Customer Form States
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newWhatsApp, setNewWhatsApp] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [newNotes, setNewNotes] = useState("");

  // Universal customer search: name, phone, WhatsApp, customer ID or invoice/job number.
  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return customers;

    const matchingCustomerIdsFromInvoices = new Set(
      invoices
        .filter((invoice) =>
          [invoice.id, invoice.customerName, invoice.customerPhone, invoice.date, invoice.time]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query)),
        )
        .map((invoice) => invoice.customerId),
    );

    return customers.filter((customer) =>
      [customer.id, customer.name, customer.phone, customer.whatsapp]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)) ||
      matchingCustomerIdsFromInvoices.has(customer.id),
    );
  }, [customers, invoices, searchQuery]);

  // Selected Customer Details
  const selectedCustomer = useMemo(() => {
    return customers.find(c => c.id === selectedCustomerId) || null;
  }, [customers, selectedCustomerId]);

  // Selected Customer Invoices
  const customerInvoices = useMemo(() => {
    if (!selectedCustomerId) return [];
    return invoices.filter(inv => inv.customerId === selectedCustomerId);
  }, [invoices, selectedCustomerId]);

  // Selected Customer Outstanding Balance
  const customerOutstanding = useMemo(() => {
    return customerInvoices.reduce((sum, inv) => sum + inv.balance, 0);
  }, [customerInvoices]);

  // Selected Customer Credit Ledger
  const customerCreditLedger = useMemo(() => {
    if (!selectedCustomerId) return [];
    return creditLedgers.filter(entry => entry.customerId === selectedCustomerId);
  }, [creditLedgers, selectedCustomerId]);

  // Save new customer
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newCustomer: Customer = {
      id: `C-${Date.now()}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      whatsapp: (sameAsPhone ? newPhone : newWhatsApp).trim(),
      address: newAddress,
      email: "",
      notes: newNotes,
      creditBalance: 0,
      pendingCredit: 0,
    };

    onAddCustomer(newCustomer);
    onLogAction("Customer Created", `New customer registered: ${newCustomer.name}${newCustomer.phone ? ` (${newCustomer.phone})` : ""}`);
    
    // reset form
    setNewName("");
    setNewPhone("");
    setNewAddress("");
    setNewWhatsApp("");
    setSameAsPhone(true);
    setNewNotes("");
    setShowAddModal(false);
    setSelectedCustomerId(newCustomer.id);
  };

  // ADMIN OVERRIDE CONTROLS (Convert pending credit, edit credit balance manually)
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminManualCreditValue, setAdminManualCreditValue] = useState("");
  const [adminManualPendingValue, setAdminManualPendingValue] = useState("");

  const handleConvertPendingToBonus = () => {
    if (!selectedCustomer || selectedCustomer.pendingCredit <= 0) return;
    const amount = selectedCustomer.pendingCredit;
    
    const updatedCustomer: Customer = {
      ...selectedCustomer,
      pendingCredit: 0, // Cleared
    };

    // Add logging and push state
    onUpdateCustomer(updatedCustomer);
    onLogAction("Pending Credit Converted to Bonus", `Converted Rs. ${amount} pending credit tovoluntary gift/bonus for customer ${selectedCustomer.name}`);
    alert(`Success: Rs. ${amount} successfully converted to Voluntary Bonus Income.`);
  };

  const handleConvertPendingToCredit = () => {
    if (!selectedCustomer || selectedCustomer.pendingCredit <= 0) return;
    const amount = selectedCustomer.pendingCredit;

    const updatedCustomer: Customer = {
      ...selectedCustomer,
      pendingCredit: 0,
      creditBalance: selectedCustomer.creditBalance + amount, // Transferred
    };

    // Create a new Credit ledger entry for this transaction
    const newLedgerEntry: CreditLedgerEntry = {
      id: `CL-${Date.now()}`,
      customerId: selectedCustomer.id,
      date: new Date().toISOString().split("T")[0],
      invoiceNo: "PENDING_CONV",
      creditAdded: amount,
      creditUsed: 0,
      balance: updatedCustomer.creditBalance,
      notes: "Transferred from held/pending overpayment status.",
    };

    onUpdateCreditLedger([newLedgerEntry, ...creditLedgers], updatedCustomer);
    onLogAction("Pending Credit Converted to Active Credit", `Transferred Rs. ${amount} pending credit to active customer balance for ${selectedCustomer.name}`);
    alert(`Success: Rs. ${amount} moved to customer active credit balance.`);
  };

  const handleAdminManualBalanceAdjust = () => {
    if (!selectedCustomer) return;
    const credNum = parseFloat(adminManualCreditValue);
    const pendNum = parseFloat(adminManualPendingValue);

    const updatedCustomer: Customer = {
      ...selectedCustomer,
      creditBalance: isNaN(credNum) ? selectedCustomer.creditBalance : credNum,
      pendingCredit: isNaN(pendNum) ? selectedCustomer.pendingCredit : pendNum,
    };

    // Also inject custom ledger entry if credit was changed
    let nextLedger = [...creditLedgers];
    if (!isNaN(credNum) && credNum !== selectedCustomer.creditBalance) {
      const added = credNum > selectedCustomer.creditBalance ? credNum - selectedCustomer.creditBalance : 0;
      const used = credNum < selectedCustomer.creditBalance ? selectedCustomer.creditBalance - credNum : 0;
      const newEntry: CreditLedgerEntry = {
        id: `CL-${Date.now()}`,
        customerId: selectedCustomer.id,
        date: new Date().toISOString().split("T")[0],
        invoiceNo: "MANUAL_ADJUST",
        creditAdded: added,
        creditUsed: used,
        balance: credNum,
        notes: "Administrator manual balance override adjustment.",
      };
      nextLedger = [newEntry, ...nextLedger];
    }

    onUpdateCreditLedger(nextLedger, updatedCustomer);
    onLogAction("Admin Balance Override", `Manual balance adjust done for ${selectedCustomer.name}. Credit Balance set to Rs. ${updatedCustomer.creditBalance}, Pending Balance set to Rs. ${updatedCustomer.pendingCredit}`);
    setAdminManualCreditValue("");
    setAdminManualPendingValue("");
    setShowAdminPanel(false);
  };

  const handleManualDeleteLedgerEntry = (entryId: string) => {
    if (!selectedCustomer) return;
    if (confirm("Are you sure you want to delete this credit ledger transaction? This will reverse the credit record.")) {
      onDeleteCreditLedgerEntry(entryId, selectedCustomer.id);
      onLogAction("Admin Deleted Credit Transaction", `Removed credit ledger transaction ID ${entryId} for customer ${selectedCustomer.name}`);
    }
  };

  const customerSettlementInvoices = useMemo(() => {
    if (!selectedCustomerId) return [];
    return invoices
      .filter((invoice) =>
        invoice.customerId === selectedCustomerId &&
        ((invoice.extraAppliedToOutstanding || 0) > 0 ||
          (invoice.extraCreditedAmount || 0) > 0 ||
          (invoice.extraSettlementAllocations || []).length > 0),
      )
      .sort((a, b) => `${b.date}T${b.time || "00:00"}`.localeCompare(`${a.date}T${a.time || "00:00"}`));
  }, [invoices, selectedCustomerId]);

  const settlementMoney = (value: number) =>
    `Rs. ${Number(value || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const createSettlementPdf = async (sourceInvoice: Invoice) => {
    const element = settlementPreviewRef.current;
    if (!element || !selectedCustomer) return null;

    setIsSettlementExporting(true);
    try {
      const canvas = await html2canvas(element, {
        scale: 2.4,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
      const pageWidth = 148;
      const pageHeight = 210;
      const imageHeight = (canvas.height * pageWidth) / canvas.width;
      const imageData = canvas.toDataURL("image/jpeg", 0.96);

      let heightLeft = imageHeight;
      let position = 0;
      pdf.addImage(imageData, "JPEG", 0, position, pageWidth, imageHeight, undefined, "FAST");
      heightLeft -= pageHeight;

      while (heightLeft > 0.5) {
        position = heightLeft - imageHeight;
        pdf.addPage("a5", "portrait");
        pdf.addImage(imageData, "JPEG", 0, position, pageWidth, imageHeight, undefined, "FAST");
        heightLeft -= pageHeight;
      }
      return pdf;
    } finally {
      setIsSettlementExporting(false);
    }
  };

  const downloadSettlementPdf = async (sourceInvoice: Invoice) => {
    const doc = await createSettlementPdf(sourceInvoice);
    if (!doc || !selectedCustomer) return;
    doc.save(`SETTLEMENT_${selectedCustomer.name.replace(/[^A-Za-z0-9]+/g, "_")}_${sourceInvoice.id}.pdf`);
    onLogAction("Settlement Statement Downloaded", `${sourceInvoice.id} A5 bilingual settlement statement downloaded for ${selectedCustomer.name}.`);
  };

  const printSettlementStatement = () => {
    const element = settlementPreviewRef.current;
    if (!element) return;
    const printWindow = window.open("", "_blank", "width=900,height=900");
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html><html><head><title>Settlement Statement</title><style>
      @page { size: A5 portrait; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: white; font-family: Arial, 'Noto Sans Sinhala', sans-serif; }
      body { width: 148mm; }
    </style></head><body>${element.outerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => { printWindow.print(); }, 500);
  };

  const shareSettlementPdf = async (sourceInvoice: Invoice) => {
    const doc = await createSettlementPdf(sourceInvoice);
    if (!doc || !selectedCustomer) return;
    const blob = doc.output("blob");
    const file = new File([blob], `SETTLEMENT_${sourceInvoice.id}.pdf`, { type: "application/pdf" });
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: `Payment Settlement ${sourceInvoice.id}`,
          text: `Bilingual payment settlement statement for ${selectedCustomer.name}`,
          files: [file],
        });
      } else {
        doc.save(file.name);
        const number = (selectedCustomer.whatsapp || selectedCustomer.phone || "")
          .replace(/\D/g, "")
          .replace(/^0/, "94");
        window.open(
          `https://wa.me/${number}?text=${encodeURIComponent(`Settlement statement ${sourceInvoice.id} has been downloaded. Please attach the PDF in this chat.`)}`,
          "_blank",
        );
      }
    } catch (error) {
      console.error("Settlement share failed", error);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in">
      
      {/* LEFT PANEL: Customer List and Search (1 Col span) */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-6 flex flex-col h-[calc(100vh-140px)]">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-md font-display font-semibold text-white">
            {t.customers}
          </h3>
          <button
            onClick={() => setShowAddModal(true)}
            className="p-2 bg-blue-600 hover:bg-blue-500 rounded-xl text-white transition-all cursor-pointer"
            title="Register Customer"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-4 shrink-0">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500 w-4 h-4" />
          <input
            type="text"
            placeholder="Search name, phone, WhatsApp, customer ID or invoice number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none"
          />
        </div>

        {/* List scroll */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {filteredCustomers.length > 0 ? (
            filteredCustomers.map((c) => {
              const outstanding = invoices
                .filter(inv => inv.customerId === c.id)
                .reduce((sum, inv) => sum + inv.balance, 0);

              const isActive = selectedCustomerId === c.id;

              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedCustomerId(c.id)}
                  className={`w-full p-4 rounded-xl text-left border transition-all flex justify-between items-center ${
                    isActive
                      ? "bg-zinc-900 border-zinc-700 text-white shadow-md shadow-zinc-950"
                      : "bg-zinc-950/40 border-zinc-800/40 text-zinc-400 hover:bg-zinc-900/20"
                  }`}
                >
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-white block">{c.name}</span>
                    {c.phone && <span className="text-[10px] font-mono text-zinc-500 block">{c.phone}</span>}
                  </div>

                  <div className="text-right">
                    {outstanding > 0 ? (
                      <span className="text-[10px] font-mono text-red-400 font-bold bg-red-950/20 px-2 py-0.5 rounded border border-red-900/10">
                        Pending: Rs. {outstanding}
                      </span>
                    ) : (
                      <span className="text-[10px] font-sans text-green-400 font-medium">Paid</span>
                    )}

                    {c.creditBalance > 0 && (
                      <span className="text-[9px] font-mono text-blue-400 font-bold block mt-1.5">
                        Credit: Rs. {c.creditBalance}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <p className="text-center text-zinc-600 py-10 text-xs font-sans">
              {t.noResults}
            </p>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: Details, Credit Ledgers & Invoices (2 Cols span) */}
      <div className="lg:col-span-2 h-[calc(100vh-140px)] overflow-y-auto space-y-6">
        
        {selectedCustomer ? (
          <div className="space-y-6">
            
            {/* Customer Overview Block */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-800/60 pb-6 mb-6">
                <div>
                  <h3 className="text-xl font-display font-semibold text-white">
                    {selectedCustomer.name}
                  </h3>
                  <span className="text-xs font-mono text-zinc-500">{selectedCustomer.id}</span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {/* Status pills */}
                  <div className="bg-red-950/30 border border-red-900/40 rounded-xl px-4 py-2 text-right">
                    <span className="text-[10px] text-zinc-500 uppercase block">Outstanding Balance</span>
                    <span className="text-sm font-mono font-bold text-red-400">{formatLKR(customerOutstanding)}</span>
                  </div>

                  <div className="bg-blue-950/30 border border-blue-900/40 rounded-xl px-4 py-2 text-right">
                    <span className="text-[10px] text-zinc-500 uppercase block">{t.creditBalance}</span>
                    <span className="text-sm font-mono font-bold text-blue-400">{formatLKR(selectedCustomer.creditBalance)}</span>
                  </div>

                  {selectedCustomer.pendingCredit > 0 && (
                    <div className="bg-amber-950/30 border border-amber-900/40 rounded-xl px-4 py-2 text-right">
                      <span className="text-[10px] text-zinc-500 uppercase block">{t.pendingCredit}</span>
                      <span className="text-sm font-mono font-bold text-amber-500">{formatLKR(selectedCustomer.pendingCredit)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Metadata Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-zinc-950/50 p-4 rounded-xl border border-zinc-850 space-y-2">
                  <p className="text-zinc-500 font-sans">Contact Details</p>
                  {selectedCustomer.phone && <p className="text-white"><strong className="text-zinc-500 mr-2">Phone:</strong> {selectedCustomer.phone}</p>}
                  {(selectedCustomer.whatsapp || selectedCustomer.phone) && <p className="text-white"><strong className="text-zinc-500 mr-2">WhatsApp:</strong> {selectedCustomer.whatsapp || selectedCustomer.phone}</p>}
                  <p className="text-white"><strong className="text-zinc-500 mr-2">Address:</strong> {selectedCustomer.address || "N/A"}</p>
                </div>

                <div className="bg-zinc-950/50 p-4 rounded-xl border border-zinc-850 space-y-2 relative">
                  <p className="text-zinc-500 font-sans">General Notes</p>
                  <p className="text-zinc-300 italic leading-relaxed">
                    "{selectedCustomer.notes || "No additional customer documentation uploaded yet."}"
                  </p>

                  {/* Admin controls trigger */}
                  <button
                    onClick={() => {
                      setAdminManualCreditValue(String(selectedCustomer.creditBalance));
                      setAdminManualPendingValue(String(selectedCustomer.pendingCredit));
                      setShowAdminPanel(!showAdminPanel);
                    }}
                    className="absolute bottom-4 right-4 flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-850 text-[10px] text-zinc-400 hover:text-white transition-all border border-zinc-800 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{t.adminOverride}</span>
                  </button>
                </div>
              </div>

              {/* ADMIN CONTROL MODIFIER BOARD */}
              {showAdminPanel && (
                <div className="mt-6 bg-red-950/10 border border-red-900/30 rounded-2xl p-5 space-y-5 animate-scale-in">
                  <div className="flex items-center space-x-2 text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    <h4 className="text-xs uppercase tracking-wider font-semibold font-display">
                      {t.adminOverride} - Elevated Privileges
                    </h4>
                  </div>

                  {/* Pending Decision Conversions */}
                  {selectedCustomer.pendingCredit > 0 && (
                    <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850 space-y-3.5">
                      <p className="text-xs text-zinc-400">
                        Manage held overpayment balance of <strong className="font-mono text-amber-500">{formatLKR(selectedCustomer.pendingCredit)}</strong>:
                      </p>
                      <div className="flex space-x-2">
                        <button
                          onClick={handleConvertPendingToCredit}
                          className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs py-2 px-3 rounded-lg transition-all cursor-pointer"
                        >
                          Move to Active Credit
                        </button>
                        <button
                          onClick={handleConvertPendingToBonus}
                          className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-medium text-xs py-2 px-3 rounded-lg transition-all cursor-pointer"
                        >
                          Treat as Bonus Income (Tip)
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Manual Credit adjustments */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-2">Overwrite Credit Balance (Rs.)</label>
                      <input
                        type="number"
                        value={adminManualCreditValue}
                        onChange={(e) => setAdminManualCreditValue(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-2">Overwrite Pending Balance (Rs.)</label>
                      <input
                        type="number"
                        value={adminManualPendingValue}
                        onChange={(e) => setAdminManualPendingValue(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2 pt-2">
                    <button
                      onClick={() => setShowAdminPanel(false)}
                      className="px-4 py-2 rounded-lg bg-zinc-900 text-zinc-400 text-xs hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAdminManualBalanceAdjust}
                      className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                    >
                      Apply Overwrite Modifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Customer Credit Ledger */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
              <h4 className="text-xs uppercase font-display tracking-wider font-semibold text-zinc-400 mb-4 flex items-center">
                <ArrowRightLeft className="w-4 h-4 text-blue-400 mr-2" />
                {t.creditLedger}
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-zinc-400 text-[11px] border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500 pb-2">
                      <th className="pb-2">{t.date}</th>
                      <th className="pb-2">{t.invoiceNo}</th>
                      <th className="pb-2 text-right">{t.creditAdded}</th>
                      <th className="pb-2 text-right">{t.creditUsed}</th>
                      <th className="pb-2 text-right">{t.creditBalanceCol}</th>
                      <th className="pb-2 pl-4">{t.notes}</th>
                      <th className="pb-2 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/40">
                    {customerCreditLedger.length > 0 ? (
                      customerCreditLedger.map((entry) => {
                        const linkedInvoice = invoices.find(inv => inv.id === entry.invoiceNo);
                        return (
                          <tr key={entry.id} className="hover:bg-zinc-900/10">
                            <td className="py-3 font-mono">{entry.date}</td>
                            <td className="py-3 font-mono">
                              {linkedInvoice ? (
                                <button
                                  onClick={() => onViewInvoice(linkedInvoice)}
                                  className="text-blue-400 hover:text-blue-300 hover:underline inline-flex items-center space-x-1 font-semibold cursor-pointer text-left"
                                  title={language === "si" ? "බිල්පත බලන්න / PDF" : "View Invoice / PDF"}
                                >
                                  <span>{entry.invoiceNo}</span>
                                  <Eye className="w-3 h-3 text-zinc-500" />
                                </button>
                              ) : (
                                <span className="text-zinc-500 font-medium">{entry.invoiceNo}</span>
                              )}
                            </td>
                            <td className="py-3 text-right font-mono text-green-400">+{formatLKR(entry.creditAdded)}</td>
                            <td className="py-3 text-right font-mono text-red-400">-{formatLKR(entry.creditUsed)}</td>
                            <td className="py-3 text-right font-mono font-bold text-zinc-100">{formatLKR(entry.balance)}</td>
                            <td className="py-3 pl-4 text-zinc-400 max-w-xs truncate">{entry.notes}</td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => handleManualDeleteLedgerEntry(entry.id)}
                                className="p-1 text-zinc-600 hover:text-red-400 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-zinc-600 italic">
                          No transactions recorded in customer credit ledger yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Customer Payment Settlement Statements */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="flex items-center text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <ArrowRightLeft className="mr-2 h-4 w-4 text-green-400" />
                    Payment Settlement Statements
                  </h4>
                  <p className="mt-1 text-[10px] text-zinc-600">Shows exactly how extra payments were used for old debt and customer credit.</p>
                </div>
              </div>

              {customerSettlementInvoices.length ? (
                <div className="space-y-3">
                  {customerSettlementInvoices.map((invoice) => (
                    <div key={invoice.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-xs text-white">{invoice.id}</strong>
                            <span className="text-[10px] text-zinc-500">{invoice.date} • {invoice.time || "--:--"}</span>
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-2 text-[10px] sm:grid-cols-3">
                            <span className="rounded-lg bg-green-950/20 px-3 py-2 text-green-300">Extra paid: {formatLKR(invoice.extraAmount || 0)}</span>
                            <span className="rounded-lg bg-amber-950/20 px-3 py-2 text-amber-300">Old debt paid: {formatLKR(invoice.extraAppliedToOutstanding || 0)}</span>
                            <span className="rounded-lg bg-blue-950/20 px-3 py-2 text-blue-300">Credit saved: {formatLKR(invoice.extraCreditedAmount || 0)}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setSettlementPreviewInvoice(invoice)} className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white">
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                          <button type="button" onClick={() => shareSettlementPdf(invoice)} className="flex items-center gap-1.5 rounded-lg bg-green-950/40 px-3 py-2 text-[10px] font-semibold text-green-300">
                            <MessageCircle className="h-3.5 w-3.5" /> Share
                          </button>
                        </div>
                      </div>
                      {(invoice.extraSettlementAllocations || []).length > 0 && (
                        <div className="mt-3 border-t border-zinc-800 pt-3">
                          {(invoice.extraSettlementAllocations || []).map((allocation) => (
                            <div key={allocation.invoiceId} className="flex justify-between py-1 text-[10px]">
                              <span className="text-zinc-500">Paid old invoice {allocation.invoiceId}</span>
                              <strong className="text-amber-300">{formatLKR(allocation.amount)}</strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-4 text-center text-xs italic text-zinc-600">No extra-payment settlement statements for this customer yet.</p>
              )}
            </div>

            {/* Previous Jobs and Invoices */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
              <h4 className="text-xs uppercase font-display tracking-wider font-semibold text-zinc-400 mb-4 flex items-center">
                <FileText className="w-4 h-4 text-blue-400 mr-2" />
                Previous Jobs & Invoices History
              </h4>

              <div className="space-y-3">
                {customerInvoices.length > 0 ? (
                  customerInvoices.map((inv) => (
                    <div 
                      key={inv.id} 
                      className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-850 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-bold text-white text-xs">{inv.id}</span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500 font-mono">
                            <Clock className="h-3 w-3" />
                            {inv.date}{inv.time ? ` • ${inv.time}` : ""}
                          </span>
                          <span className={`text-[9px] uppercase px-2 py-0.5 rounded font-semibold ${
                            inv.designStatus === "delivered" ? "bg-green-950/40 text-green-400 border border-green-900/40" :
                            inv.designStatus === "ready" ? "bg-blue-950/40 text-blue-400 border border-blue-900/40" :
                            "bg-yellow-950/40 text-yellow-500 border border-yellow-900/40"
                          }`}>
                            {inv.designStatus}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 font-sans truncate max-w-md">
                          {inv.items.map(item => `${item.name} (x${item.quantity})`).join(", ")}
                        </p>
                      </div>

                      <div className="flex flex-col md:flex-row items-start md:items-center gap-4 shrink-0 w-full md:w-auto justify-between md:justify-end">
                        <div className="text-left md:text-right">
                          <span className="text-xs font-mono font-bold text-white block">
                            Total: {formatLKR(inv.grandTotal)}
                          </span>
                          <span className="text-[10px] font-mono block text-green-400 mt-1">
                            Paid: {formatLKR(inv.paidAmount)}
                          </span>
                          {inv.balance > 0 && (
                            <span className="text-[10px] font-mono block text-red-400 font-semibold mt-0.5">
                              Outstanding: {formatLKR(inv.balance)}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => onViewInvoice(inv)}
                          className="px-3 py-1.5 bg-blue-600/15 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/25 hover:border-blue-500 rounded-lg text-[10px] font-semibold flex items-center space-x-1.5 transition-all duration-200 cursor-pointer shadow-sm w-full md:w-auto justify-center"
                          title={language === "si" ? "බිල්පත බලන්න සහ PDF බාගත කරන්න" : "View Invoice and Download PDF"}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{language === "si" ? "බිල්පත බලන්න / PDF" : "View Invoice / PDF"}</span>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-zinc-500 italic py-4 text-center">
                    No billing history recorded for this customer.
                  </p>
                )}
              </div>
            </div>

          </div>
        ) : (
          <div className="bg-zinc-900/20 border border-dashed border-zinc-800 p-12 text-center rounded-2xl flex flex-col items-center justify-center h-full text-zinc-500">
            <Users className="w-12 h-12 text-zinc-700 mb-4" />
            <p className="text-sm font-sans font-medium">Select a customer from the console to view full statistics</p>
            <p className="text-xs text-zinc-600 mt-1">Manage profiles, credits, and review previous ledger statements.</p>
          </div>
        )}

      </div>

      {/* NEW CUSTOMER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl animate-scale-in">
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-md font-display font-semibold text-white">
                Register Customer Profile
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-zinc-500 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-2">Customer Name *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-2">Phone Number <span className="text-zinc-600">(Optional)</span></label>
                <input
                  type="text"
                  placeholder="+94 77 123 4567"
                  value={newPhone}
                  onChange={(e) => { setNewPhone(e.target.value); if (sameAsPhone) setNewWhatsApp(e.target.value); }}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="block text-[11px] text-zinc-500">WhatsApp Number</label>
                  <label className="flex items-center gap-2 text-[10px] text-zinc-500">
                    <input type="checkbox" checked={sameAsPhone} onChange={(e) => { setSameAsPhone(e.target.checked); if (e.target.checked) setNewWhatsApp(newPhone); }} className="accent-blue-500" />
                    Same as Phone
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="077 123 4567"
                  value={sameAsPhone ? newPhone : newWhatsApp}
                  onChange={(e) => setNewWhatsApp(e.target.value)}
                  disabled={sameAsPhone}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none disabled:opacity-60 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-2">Physical Address</label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-2">Business Description Notes</label>
                <textarea
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none h-20"
                ></textarea>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Customer Profile
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {settlementPreviewInvoice && selectedCustomer && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-sm">
          <div className="my-4 w-full max-w-5xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="sticky top-0 z-20 flex flex-col gap-3 border-b border-zinc-800 bg-zinc-950/95 p-4 backdrop-blur md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">A5 Settlement Statement Preview</h3>
                <p className="text-[10px] text-zinc-500">Preview first. Download only when required.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={isSettlementExporting} onClick={() => downloadSettlementPdf(settlementPreviewInvoice)} className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white disabled:opacity-50"><Download className="h-3.5 w-3.5" /> {isSettlementExporting ? "Preparing..." : "Download PDF"}</button>
                <button type="button" onClick={printSettlementStatement} className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-[10px] font-semibold text-zinc-200"><Printer className="h-3.5 w-3.5" /> Print</button>
                <button type="button" disabled={isSettlementExporting} onClick={() => shareSettlementPdf(settlementPreviewInvoice)} className="flex items-center gap-1.5 rounded-lg bg-green-950/50 px-3 py-2 text-[10px] font-semibold text-green-300 disabled:opacity-50"><Share2 className="h-3.5 w-3.5" /> WhatsApp / Share</button>
                <button type="button" onClick={() => setSettlementPreviewInvoice(null)} className="flex items-center gap-1.5 rounded-lg bg-red-950/30 px-3 py-2 text-[10px] font-semibold text-red-300"><X className="h-3.5 w-3.5" /> Close</button>
              </div>
            </div>

            <div className="overflow-auto bg-zinc-900 p-4 md:p-8">
              <div
                ref={settlementPreviewRef}
                style={{ width: "148mm", minHeight: "210mm", margin: "0 auto", background: "#fff", color: "#172033", fontFamily: "Arial, 'Noto Sans Sinhala', sans-serif", padding: "9mm", position: "relative" }}
              >
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", opacity: 0.035, transform: "rotate(-28deg)", fontWeight: 800, fontSize: "21mm", whiteSpace: "nowrap" }}>UDN VERIFIED</div>

                <header style={{ display: "grid", gridTemplateColumns: "25mm 1fr", gap: "5mm", alignItems: "center", paddingBottom: "4mm", borderBottom: "0.8mm solid #1d4ed8" }}>
                  <div style={{ width: "25mm", height: "20mm", display: "flex", alignItems: "center", justifyContent: "center", border: "0.3mm solid #dbe5f3", borderRadius: "3mm", overflow: "hidden" }}>
                    {companyProfile.logoUrl ? <img src={companyProfile.logoUrl} alt="UDN Logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <strong style={{ color: "#1d4ed8", fontSize: "5mm" }}>UDN</strong>}
                  </div>
                  <div>
                    <div style={{ fontSize: "5.3mm", fontWeight: 800, color: "#111827" }}>{companyProfile.companyName || "UDN Graphic & Printing"}</div>
                    <div style={{ marginTop: "1mm", fontSize: "2.6mm", color: "#64748b" }}>{companyProfile.address || ""}</div>
                    <div style={{ marginTop: "0.6mm", fontSize: "2.6mm", color: "#64748b" }}>{companyProfile.phone || ""}{companyProfile.whatsapp ? `  •  WhatsApp ${companyProfile.whatsapp}` : ""}</div>
                  </div>
                </header>

                <div style={{ display: "flex", justifyContent: "space-between", gap: "4mm", marginTop: "4mm" }}>
                  <div>
                    <div style={{ color: "#1d4ed8", fontSize: "3.6mm", fontWeight: 800 }}>CUSTOMER PAYMENT SETTLEMENT</div>
                    <div style={{ color: "#334155", fontSize: "3.2mm", fontWeight: 700, marginTop: "0.8mm" }}>පාරිභෝගික ගෙවීම් බේරුම් ප්‍රකාශය</div>
                  </div>
                  <div style={{ textAlign: "right", fontSize: "2.5mm", lineHeight: 1.5, color: "#475569" }}>
                    <div><strong>Statement:</strong> SET-{settlementPreviewInvoice.id.replace(/[^A-Za-z0-9]/g, "")}</div>
                    <div><strong>Generated:</strong> {new Date().toLocaleString()}</div>
                  </div>
                </div>

                <section style={{ marginTop: "4mm", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3mm", padding: "3mm", background: "#f8fafc", border: "0.3mm solid #e2e8f0", borderRadius: "2.5mm", fontSize: "2.7mm", lineHeight: 1.55 }}>
                  <div><strong>Customer / පාරිභෝගිකයා:</strong><br />{selectedCustomer.name}{(selectedCustomer.phone || selectedCustomer.whatsapp) && <><br />{selectedCustomer.phone}{selectedCustomer.phone && selectedCustomer.whatsapp ? " • " : ""}{selectedCustomer.whatsapp}</>}</div>
                  <div><strong>Payment Source / ගෙවීම් මූලාශ්‍රය:</strong><br />{settlementPreviewInvoice.id}<br />{settlementPreviewInvoice.date} • {settlementPreviewInvoice.time || "--:--"}</div>
                </section>

                <section style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "2.5mm", marginTop: "3.5mm" }}>
                  {[
                    ["Extra Paid / වැඩිපුර ගෙවූ මුදල", settlementPreviewInvoice.extraAmount || 0, "#ecfdf5", "#047857"],
                    ["Old Bills Paid / පරණ බිල් ගෙවූ මුදල", settlementPreviewInvoice.extraAppliedToOutstanding || 0, "#fffbeb", "#b45309"],
                    ["New Credit / නව ක්‍රෙඩිට්", settlementPreviewInvoice.extraCreditedAmount || 0, "#eff6ff", "#1d4ed8"],
                    ["Current Credit / වත්මන් ක්‍රෙඩිට්", selectedCustomer.creditBalance || 0, "#f5f3ff", "#6d28d9"],
                  ].map(([label, value, bg, fg]) => (
                    <div key={String(label)} style={{ background: String(bg), borderRadius: "2.5mm", padding: "3mm", border: `0.3mm solid ${String(fg)}22` }}>
                      <div style={{ fontSize: "2.45mm", fontWeight: 700, color: String(fg) }}>{String(label)}</div>
                      <div style={{ marginTop: "1mm", fontSize: "4.3mm", fontWeight: 800, color: String(fg) }}>{settlementMoney(Number(value))}</div>
                    </div>
                  ))}
                </section>

                <section style={{ marginTop: "3.5mm", padding: "3.2mm", background: "#f8fafc", borderRadius: "2.5mm", borderLeft: "1.2mm solid #2563eb", fontSize: "2.65mm", lineHeight: 1.65 }}>
                  <strong>සරල පැහැදිලි කිරීම / Simple explanation</strong><br />
                  ඔබ ගෙවූ වැඩිපුර මුදලෙන් <strong>{settlementMoney(settlementPreviewInvoice.extraAppliedToOutstanding || 0)}</strong> ඔබගේ කලින් නොගෙවූ බිල් අඩු කිරීමට භාවිතා කර ඇත. ඉතිරි <strong>{settlementMoney(settlementPreviewInvoice.extraCreditedAmount || 0)}</strong> අනාගත වැඩ සඳහා Customer Credit ලෙස සුරක්ෂිත කර ඇත.<br />
                  <span style={{ color: "#475569" }}>From your extra payment, <strong>{settlementMoney(settlementPreviewInvoice.extraAppliedToOutstanding || 0)}</strong> was used to settle previous unpaid invoices. The remaining <strong>{settlementMoney(settlementPreviewInvoice.extraCreditedAmount || 0)}</strong> was safely stored as customer credit. No payment has been lost.</span>
                </section>

                <section style={{ marginTop: "3.5mm" }}>
                  <div style={{ fontSize: "3mm", fontWeight: 800, marginBottom: "2mm" }}>Debt Settlement Details / ණය ගෙවීම් විස්තර</div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "2.35mm" }}>
                    <thead><tr style={{ background: "#172033", color: "white" }}><th style={{ padding: "2mm", textAlign: "left" }}>Invoice</th><th style={{ padding: "2mm", textAlign: "left" }}>Date</th><th style={{ padding: "2mm", textAlign: "right" }}>Before</th><th style={{ padding: "2mm", textAlign: "right" }}>Paid</th><th style={{ padding: "2mm", textAlign: "right" }}>After</th></tr></thead>
                    <tbody>
                      {(settlementPreviewInvoice.extraSettlementAllocations || []).length ? (settlementPreviewInvoice.extraSettlementAllocations || []).map((allocation, index) => {
                        const oldInvoice = invoices.find((entry) => entry.id === allocation.invoiceId);
                        const afterBalance = Number(oldInvoice?.balance || 0);
                        return <tr key={allocation.invoiceId} style={{ background: index % 2 ? "#fff" : "#f8fafc" }}><td style={{ padding: "2mm", borderBottom: "0.2mm solid #e2e8f0", fontWeight: 700 }}>{allocation.invoiceId}</td><td style={{ padding: "2mm", borderBottom: "0.2mm solid #e2e8f0" }}>{oldInvoice?.date || "-"}</td><td style={{ padding: "2mm", borderBottom: "0.2mm solid #e2e8f0", textAlign: "right" }}>{settlementMoney(afterBalance + allocation.amount)}</td><td style={{ padding: "2mm", borderBottom: "0.2mm solid #e2e8f0", textAlign: "right", color: "#047857", fontWeight: 700 }}>{settlementMoney(allocation.amount)}</td><td style={{ padding: "2mm", borderBottom: "0.2mm solid #e2e8f0", textAlign: "right" }}>{settlementMoney(afterBalance)}</td></tr>;
                      }) : <tr><td colSpan={5} style={{ padding: "4mm", textAlign: "center", color: "#64748b" }}>No old invoice allocation / පරණ බිල් සඳහා වෙන් කිරීමක් නැත</td></tr>}
                    </tbody>
                  </table>
                </section>

                <section style={{ marginTop: "3.5mm", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3mm" }}>
                  <div style={{ border: "0.3mm solid #dbe5f3", borderRadius: "2.5mm", padding: "3mm", fontSize: "2.45mm", lineHeight: 1.65 }}>
                    <strong>Payment Flow / මුදල් ගමන් මාර්ගය</strong><br />
                    <div style={{ marginTop: "1.5mm" }}>Extra payment: {settlementMoney(settlementPreviewInvoice.extraAmount || 0)}</div>
                    {(settlementPreviewInvoice.extraSettlementAllocations || []).map((allocation) => <div key={allocation.invoiceId} style={{ marginTop: "1mm" }}>↓ {allocation.invoiceId}: {settlementMoney(allocation.amount)}</div>)}
                    <div style={{ marginTop: "1mm", color: "#1d4ed8", fontWeight: 700 }}>↓ Credit saved: {settlementMoney(settlementPreviewInvoice.extraCreditedAmount || 0)}</div>
                  </div>
                  <div style={{ border: "0.3mm solid #dbe5f3", borderRadius: "2.5mm", padding: "3mm", fontSize: "2.45mm", lineHeight: 1.65 }}>
                    <strong>Customer Account Summary</strong><br />
                    <div>Total Jobs: {customerInvoices.length}</div>
                    <div>Total Invoiced: {settlementMoney(customerInvoices.reduce((sum, item) => sum + item.grandTotal, 0))}</div>
                    <div>Total Paid: {settlementMoney(customerInvoices.reduce((sum, item) => sum + item.paidAmount, 0))}</div>
                    <div>Outstanding: {settlementMoney(customerOutstanding)}</div>
                    <div>Current Credit: {settlementMoney(selectedCustomer.creditBalance)}</div>
                  </div>
                </section>

                <footer style={{ marginTop: "5mm", paddingTop: "3mm", borderTop: "0.3mm solid #cbd5e1", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10mm", fontSize: "2.4mm", color: "#64748b" }}>
                  <div>Customer Signature / පාරිභෝගික අත්සන<br /><div style={{ marginTop: "7mm", borderTop: "0.3mm solid #94a3b8" }} /></div>
                  <div>Company Representative / ආයතන නියෝජිත<br /><div style={{ marginTop: "7mm", borderTop: "0.3mm solid #94a3b8" }} /></div>
                  <div style={{ gridColumn: "1 / -1", textAlign: "center", marginTop: "2mm" }}>System generated by UDN ERP • මෙම ලේඛනය පද්ධතිය මගින් ස්වයංක්‍රීයව නිර්මාණය කර ඇත.</div>
                </footer>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
