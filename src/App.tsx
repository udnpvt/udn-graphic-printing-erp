import React, { useState, useEffect, useMemo, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { RefreshCw, Search, X, Eye, Edit3, Trash2, RotateCcw, Moon, Sun, Monitor, Menu } from "lucide-react";

import { 
  ERPDataState, 
  Customer, 
  Invoice, 
  CreditLedgerEntry, 
  Product, 
  Service, 
  RawMaterial, 
  Expense, 
  Income, 
  AppLanguage,
  PurchaseLog,
  CompanyProfile,
  DesignStatus,
  DeliveryStatus,
  ExtraHandling,
  InvoiceDesignSettings,
  StockMovement,
  MaterialWastage,
  SystemHealthSnapshot,
  ERPDiagnosticsSnapshot
} from "./types";
import { translations } from "./translations";
import { supabase } from "./lib/supabase";
import { loadCloudState, saveCloudState, subscribeToCloudState } from "./lib/cloudData";
import initialState from "../data-store.json";

// Components
import Sidebar from "./components/Sidebar";
import AdminLogin from "./components/AdminLogin";
import DashboardOverview from "./components/DashboardOverview";
import SmartPrintWorkspace from "./components/SmartPrintWorkspace";
import type { SmartPrintDraft } from "./components/SmartPdfPrintCalculator";
import JobEntryForm from "./components/JobEntryForm";
import CustomerManagement from "./components/CustomerManagement";
import ProductsServices from "./components/ProductsServices";
import RawMaterialsList from "./components/RawMaterialsList";
import FinanceTracking from "./components/FinanceTracking";
import ActivityLogs from "./components/ActivityLogs";
import SettingsPanel from "./components/SettingsPanel";
import InvoiceA6 from "./components/InvoiceA6";
import EmergencyReserve from "./components/EmergencyReserve";
import Calculator from "./components/Calculator";

const DEFAULT_INVOICE_DESIGN_SETTINGS: InvoiceDesignSettings = {
  layoutDesign: "classicV6",
  theme: "inkSaver",
  logoWidthMm: 28,
  logoHeightMm: 16,
  logoOffsetXmm: 0,
  logoOffsetYmm: 0,
  keepLogoAspectRatio: true,
  barcodeWidthPercent: 58,
  barcodeHeightMm: 5,
  qrSizeMm: 12,
  showThankYou: true,
  invoiceLogoUrl: "",
  companyFontFamily: "Arial",
  companyFontSizePt: 8,
  companyFontWeight: 700,
  headerFontFamily: "Arial",
  headerFontSizePt: 8,
  headerFontWeight: 700,
  labelFontFamily: "Arial",
  labelFontSizePt: 7,
  labelFontWeight: 700,
  valueFontFamily: "Arial",
  valueFontSizePt: 7,
  valueFontWeight: 400,
  footerFontFamily: "Arial",
  footerFontSizePt: 6,
  footerFontWeight: 400,
  thankYouFontFamily: "Georgia",
  thankYouFontSizePt: 10,
  thankYouFontWeight: 700,
  customFonts: [],
  textStyles: {},
  favoriteFontGroups: [],
};

export default function App() {
  const [state, setState] = useState<ERPDataState | null>(null);
  const stateRef = useRef<ERPDataState | null>(null);
  const [currentTab, setCurrentTab] = useState<string>("dashboard");
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const systemHealth = useMemo<SystemHealthSnapshot>(() => {
    const now = new Date().toISOString();
    if (!state) {
      return {
        overallScore: 0, healthyCount: 0, warningCount: 0, errorCount: 1, totalCount: 1, lastScanAt: now,
        checks: [{ id: "data", name: "ERP Data Store", status: "error", message: "System data is not loaded." }],
      };
    }

    const duplicateCount = (items: Array<{ id?: string }> = []) => {
      const ids = items.map((item) => item?.id).filter(Boolean) as string[];
      return ids.length - new Set(ids).size;
    };
    const collectionCheck = (id: string, name: string, items: unknown[] | undefined) => ({
      id, name, status: Array.isArray(items) ? "healthy" as const : "error" as const,
      message: Array.isArray(items) ? `${items.length} record${items.length === 1 ? "" : "s"} available.` : "Required data collection is missing.",
    });

    const duplicateTotal =
      duplicateCount(state.customers) + duplicateCount(state.services) + duplicateCount(state.rawMaterials) +
      duplicateCount(state.invoices) + duplicateCount(state.expenses) + duplicateCount(state.incomes) +
      duplicateCount(state.activityLogs);

    const checks = [
      { id: "dashboard", name: "Dashboard", status: "healthy" as const, message: "Dashboard data sources are available." },
      collectionCheck("customers", "Customer Management", state.customers),
      collectionCheck("jobs", "Job Entry & Invoices", state.invoices),
      collectionCheck("services", "Service Catalog", state.services),
      collectionCheck("stock", "Smart Stock", state.rawMaterials),
      { id: "calculator", name: "Calculator", status: Array.isArray(state.services) && Array.isArray(state.rawMaterials) ? "healthy" as const : "error" as const, message: "Pricing and stock sources are connected." },
      { id: "smartPrint", name: "Smart Print Workspace", status: Array.isArray(state.services) ? "healthy" as const : "error" as const, message: "Smart print service data is available." },
      { id: "finance", name: "Finance", status: Array.isArray(state.expenses) && Array.isArray(state.incomes) ? "healthy" as const : "error" as const, message: "Income and expense collections are available." },
      collectionCheck("activity", "Activity Logs", state.activityLogs),
      { id: "settings", name: "Settings", status: state.settings && state.companyProfile ? "healthy" as const : "error" as const, message: state.settings && state.companyProfile ? "System and company settings are loaded." : "Required settings are missing." },
      { id: "profile", name: "Company Profile", status: state.companyProfile?.companyName?.trim() ? "healthy" as const : "warning" as const, message: state.companyProfile?.companyName?.trim() ? "Company identity is configured." : "Company name is not configured." },
      { id: "duplicates", name: "Data Integrity", status: duplicateTotal === 0 ? "healthy" as const : "warning" as const, message: duplicateTotal === 0 ? "No duplicate record IDs detected." : `${duplicateTotal} duplicate record ID${duplicateTotal === 1 ? "" : "s"} detected.` },
      { id: "browser", name: "Browser Connection", status: typeof navigator === "undefined" || navigator.onLine ? "healthy" as const : "warning" as const, message: typeof navigator === "undefined" || navigator.onLine ? "Browser reports an active connection." : "Browser is currently offline." },
    ];

    const healthyCount = checks.filter((check) => check.status === "healthy").length;
    const warningCount = checks.filter((check) => check.status === "warning").length;
    const errorCount = checks.filter((check) => check.status === "error").length;
    const overallScore = Math.max(0, Math.round(((healthyCount + warningCount * 0.5) / checks.length) * 100));
    return { overallScore, healthyCount, warningCount, errorCount, totalCount: checks.length, lastScanAt: now, checks };
  }, [state]);

  const diagnosticsSnapshot = useMemo<ERPDiagnosticsSnapshot>(() => {
    const generatedAt = new Date().toISOString();
    const startupTimeMs = typeof performance !== "undefined"
      ? Math.max(0, Math.round(performance.now()))
      : 0;

    let storageUsedKb = 0;
    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index) || "";
        const value = localStorage.getItem(key) || "";
        storageUsedKb += (key.length + value.length) * 2 / 1024;
      }
    } catch {
      storageUsedKb = 0;
    }

    const memory = typeof performance !== "undefined"
      ? (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory
      : undefined;
    const memoryUsedMb = memory ? Math.round((memory.usedJSHeapSize / 1024 / 1024) * 10) / 10 : null;
    const memoryLimitMb = memory ? Math.round(memory.jsHeapSizeLimit / 1024 / 1024) : null;

    const collections: Array<unknown[]> = state ? [
      state.customers || [], state.services || [], state.rawMaterials || [], state.invoices || [],
      state.expenses || [], state.incomes || [], state.activityLogs || [], state.creditLedgers || [],
      state.purchaseLogs || [], state.stockMovements || [], state.materialWastages || [],
    ] : [];
    const totalRecords = collections.reduce((sum, collection) => sum + collection.length, 0);

    const allRecords = collections.flat() as Array<Record<string, unknown>>;
    const ids = allRecords.map((record) => String(record?.id || "")).filter(Boolean);
    const duplicateIds = ids.length - new Set(ids).size;
    const brokenRecords = allRecords.filter((record) => !record || typeof record !== "object" || !record.id).length;
    const online = typeof navigator === "undefined" ? true : navigator.onLine;

    const issues: ERPDiagnosticsSnapshot["issues"] = [];
    if (startupTimeMs > 3000) issues.push({ id: "startup", category: "performance", severity: "warning", title: "Slow startup", message: `Current session startup measurement is ${startupTimeMs} ms.` });
    if (storageUsedKb > 4096) issues.push({ id: "storage", category: "storage", severity: "warning", title: "Large browser storage", message: `Local browser storage is using about ${Math.round(storageUsedKb)} KB.` });
    if (duplicateIds > 0) issues.push({ id: "duplicates", category: "data", severity: "error", title: "Duplicate record IDs", message: `${duplicateIds} duplicate record ID${duplicateIds === 1 ? "" : "s"} detected.` });
    if (brokenRecords > 0) issues.push({ id: "broken", category: "data", severity: "error", title: "Broken records", message: `${brokenRecords} record${brokenRecords === 1 ? " is" : "s are"} missing a valid ID.` });
    if (!online) issues.push({ id: "offline", category: "browser", severity: "warning", title: "Browser offline", message: "Cloud synchronization is unavailable until the connection returns." });
    if (memoryUsedMb !== null && memoryLimitMb && memoryUsedMb / memoryLimitMb > 0.75) issues.push({ id: "memory", category: "performance", severity: "warning", title: "High memory usage", message: `The app is using ${memoryUsedMb} MB of the browser heap limit.` });

    let performanceScore = 100;
    performanceScore -= issues.filter((issue) => issue.severity === "error").length * 20;
    performanceScore -= issues.filter((issue) => issue.severity === "warning").length * 8;
    if (startupTimeMs > 1500) performanceScore -= Math.min(12, Math.round((startupTimeMs - 1500) / 250));
    performanceScore = Math.max(0, Math.min(100, performanceScore));
    const status = performanceScore >= 90 ? "excellent" : performanceScore >= 75 ? "good" : performanceScore >= 50 ? "warning" : "critical";

    return {
      performanceScore, status, startupTimeMs, memoryUsedMb, memoryLimitMb,
      storageUsedKb: Math.round(storageUsedKb * 10) / 10, totalRecords, brokenRecords, duplicateIds,
      online, generatedAt, issues,
    };
  }, [state]);

  const [selectedCustomerIdForDeepNav, setSelectedCustomerIdForDeepNav] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [language, setLanguage] = useState<AppLanguage>("en");
  const [uiTheme, setUiTheme] = useState<"dark" | "light" | "system">(() => {
    const saved = localStorage.getItem("udn_ui_theme");
    return saved === "light" || saved === "system" ? saved : "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const resolved = uiTheme === "system"
        ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
        : uiTheme;
      root.dataset.uiTheme = resolved;
    };
    applyTheme();
    localStorage.setItem("udn_ui_theme", uiTheme);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    media.addEventListener?.("change", applyTheme);
    return () => media.removeEventListener?.("change", applyTheme);
  }, [uiTheme]);
  
  // Stable invoice viewer state. Keeping the invoice and reset intent in one
  // object prevents unrelated App/SSE renders from closing the modal.
  const [invoiceViewer, setInvoiceViewer] = useState<{
    invoice: Invoice | null;
    resetJobFormOnClose: boolean;
    sessionId: number;
  }>({ invoice: null, resetJobFormOnClose: false, sessionId: 0 });

  const openInvoiceViewer = (invoice: Invoice, resetJobFormOnClose = false) => {
    setInvoiceViewer({
      invoice,
      resetJobFormOnClose,
      sessionId: Date.now(),
    });
  };

  const closeInvoiceViewer = () => {
    setInvoiceViewer((current) => {
      if (current.resetJobFormOnClose) {
        setJobFormResetKey((key) => key + 1);
      }
      return { invoice: null, resetJobFormOnClose: false, sessionId: current.sessionId };
    });
  };
  
  // Selected invoice to edit
  const [activeInvoiceToEdit, setActiveInvoiceToEdit] = useState<Invoice | null>(null);
  const [lastSavedInvoice, setLastSavedInvoice] = useState<Invoice | null>(null);
  const [jobFormResetKey, setJobFormResetKey] = useState(0);
  const [showInvoiceSearch, setShowInvoiceSearch] = useState(false);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState("");
  const [selectedSearchInvoice, setSelectedSearchInvoice] = useState<Invoice | null>(null);

  // Supabase Cloud authentication and snapshot synchronization.
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof subscribeToCloudState> | null = null;
    let currentUserId: string | null = null;

    const connectSession = async (nextSession: Session | null) => {
      if (!active) return;

      setSession(nextSession);
      setIsAuthenticated(Boolean(nextSession));

      // Supabase can emit the same authenticated session again when the tab
      // regains focus or a token is refreshed. Keep the current ERP state and
      // realtime channel instead of showing the full Synchronizing screen.
      if (
        nextSession &&
        currentUserId === nextSession.user.id &&
        stateRef.current
      ) {
        setIsLoading(false);
        return;
      }

      if (channel) {
        await supabase.removeChannel(channel);
        channel = null;
      }

      if (!nextSession) {
        currentUserId = null;
        setState(null);
        stateRef.current = null;
        setIsLoading(false);
        return;
      }

      currentUserId = nextSession.user.id;
      setIsLoading(true);

      try {
        let cloudState = await loadCloudState(nextSession.user.id);
        if (!cloudState) {
          cloudState = initialState as ERPDataState;
          await saveCloudState(nextSession.user.id, cloudState);
        }

        if (!active) return;

        stateRef.current = cloudState;
        setState(cloudState);
        if (cloudState.settings?.language) setLanguage(cloudState.settings.language);

        channel = subscribeToCloudState(nextSession.user.id, (nextState) => {
          stateRef.current = nextState;
          setState(nextState);
          if (nextState.settings?.language) setLanguage(nextState.settings.language);
        });
      } catch (error) {
        currentUserId = null;
        console.error("UDN Supabase cloud load failed:", error);
        alert("Supabase data load failed. Check the project URL, key, migration, and internet connection.");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      connectSession(data.session).finally(() => {
        if (active) setAuthChecked(true);
      });
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Defer Supabase calls until the auth callback has returned.
      setTimeout(() => {
        connectSession(nextSession).finally(() => {
          if (active) setAuthChecked(true);
        });
      }, 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const postState = async (newState: ERPDataState) => {
    const userId = session?.user.id;
    if (!userId) throw new Error("No authenticated Supabase user.");

    stateRef.current = newState;
    setState(newState);
    try {
      await saveCloudState(userId, newState);
    } catch (error) {
      console.error("UDN Supabase cloud save failed:", error);
      alert("Cloud save failed. Your latest change may not be synchronized.");
      throw error;
    }
  };

  const handleLogAction = async (action: string, details: string) => {
    const currentState = stateRef.current ?? state;
    if (!currentState) return;
    const logEntry = {
      id: `L_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      user: session?.user.email || "Admin",
      action,
      details,
    };
    await postState({
      ...currentState,
      activityLogs: [logEntry, ...(currentState.activityLogs || [])].slice(0, 200),
    });
  };

  const handleLogin = async (email: string, password: string): Promise<boolean> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.error("Supabase login failed:", error.message);
      return false;
    }
    return true;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleSendSmartPrintDraft = (draft: SmartPrintDraft) => {
    const key = "udn_smart_print_drafts_v1";
    let existing: any[] = [];

    try {
      const saved = localStorage.getItem(key);
      const parsed = saved ? JSON.parse(saved) : [];
      existing = Array.isArray(parsed) ? parsed : [];
    } catch {
      existing = [];
    }

    // Never store PDF base64/blob URLs in localStorage. A PDF can exceed the
    // browser storage quota and prevent the draft from being created.
    const safeCustomerFiles = (draft.customerFiles || []).map((file) => ({
      ...file,
      fileUrl: "",
    }));

    const storedDraft = {
      ...draft,
      customerFiles: safeCustomerFiles,
      id: `SPD-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: safeCustomerFiles[0]?.fileName || `Smart Print Draft ${existing.length + 1}`,
    };

    try {
      // Keep a practical number of recent drafts and strip any old oversized
      // attachment data before saving.
      const safeExisting = existing.slice(0, 49).map((savedDraft) => ({
        ...savedDraft,
        customerFiles: Array.isArray(savedDraft?.customerFiles)
          ? savedDraft.customerFiles.map((file: any) => ({ ...file, fileUrl: "" }))
          : [],
      }));

      localStorage.setItem(key, JSON.stringify([storedDraft, ...safeExisting]));
    } catch (error) {
      console.error("Smart Print draft could not be saved:", error);
      alert("Draft එක save කරන්න බැරි වුණා. Browser storage එක clear කරලා නැවත උත්සාහ කරන්න.");
      return;
    }

    setActiveInvoiceToEdit(null);
    setJobFormResetKey((key) => key + 1);
    setCurrentTab("jobEntry");
    handleLogAction("Smart Print Draft Created", `${draft.items.length} Smart Print job item(s) saved to the Job Entry draft list.`);
  };

  // 5. Customer Handlers
  const handleAddCustomer = (customer: Customer) => {
    if (!state) return;
    const updatedState: ERPDataState = {
      ...state,
      customers: [customer, ...state.customers],
    };
    postState(updatedState);
  };

  const handleUpdateCustomer = (updatedCustomer: Customer) => {
    if (!state) return;
    const updatedState: ERPDataState = {
      ...state,
      customers: state.customers.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)),
    };
    postState(updatedState);
  };

  const handleUpdateCreditLedger = (ledger: CreditLedgerEntry[], updatedCustomer: Customer) => {
    if (!state) return;
    const updatedState: ERPDataState = {
      ...state,
      creditLedgers: ledger,
      customers: state.customers.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)),
    };
    postState(updatedState);
  };

  const handleDeleteCreditLedgerEntry = (entryId: string, customerId: string) => {
    if (!state) return;
    const entry = state.creditLedgers.find((e) => e.id === entryId);
    if (!entry) return;

    const updatedCustomers = state.customers.map((c) => {
      if (c.id === customerId) {
        let nextBalance = c.creditBalance;
        if (entry.creditAdded > 0) {
          nextBalance = Math.max(0, nextBalance - entry.creditAdded);
        }
        if (entry.creditUsed > 0) {
          nextBalance = nextBalance + entry.creditUsed;
        }
        return {
          ...c,
          creditBalance: nextBalance,
        };
      }
      return c;
    });

    const updatedState: ERPDataState = {
      ...state,
      creditLedgers: state.creditLedgers.filter((e) => e.id !== entryId),
      customers: updatedCustomers,
    };
    postState(updatedState);
  };

  // 6. Quick Add Customer from Job Form
  const handleAddQuickCustomer = (name: string, phone: string) => {
    const newCustomer: Customer = {
      id: `C-${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      whatsapp: phone.trim(),
      address: "",
      email: "",
      notes: "Registered quickly from Job Entry console.",
      creditBalance: 0,
      pendingCredit: 0,
    };

    if (state) {
      const updatedState: ERPDataState = {
        ...state,
        customers: [newCustomer, ...state.customers],
      };
      postState(updatedState);
      handleLogAction("Quick Customer Created", `New customer: ${name}${phone ? ` (${phone})` : ""}`);
    }
    return newCustomer;
  };

  // 7. Product & Service Catalog Handlers
  const handleAddService = (service: Service) => {
    if (!state) return;
    const updatedState = { ...state, services: [service, ...state.services] };
    postState(updatedState);
  };

  const handleUpdateService = (service: Service) => {
    if (!state) return;
    const updatedState = {
      ...state,
      services: state.services.map((s) => (s.id === service.id ? service : s)),
    };
    postState(updatedState);
  };

  const handleDeleteService = (serviceId: string) => {
    if (!state) return;
    const usedInHistory = state.invoices.some((invoice) => invoice.items.some((item) => item.serviceId === serviceId));
    const services = usedInHistory
      ? state.services.map((service) => service.id === serviceId ? { ...service, status: "inactive" as const } : service)
      : state.services.filter((service) => service.id !== serviceId);
    postState({ ...state, services });
  };

  const handleImportServices = (incoming: Service[], mode: "merge" | "replace") => {
    if (!state) return;
    const cleaned = incoming.filter((service) => service && typeof service.id === "string" && typeof service.name === "string");
    if (!cleaned.length) return;
    const services = mode === "replace"
      ? cleaned
      : Array.from(new Map([...state.services, ...cleaned].map((service) => [service.id, service])).values());
    postState({ ...state, services });
    handleLogAction("Services Imported", `${cleaned.length} service records imported (${mode}).`);
  };

  const handleImportMaterials = (incoming: RawMaterial[], mode: "merge" | "replace") => {
    if (!state) return;
    const cleaned = incoming.filter((material) => material && typeof material.id === "string" && Number.isFinite(Number(material.quantity)));
    if (!cleaned.length) return;
    const rawMaterials = mode === "replace"
      ? cleaned
      : Array.from(new Map([...state.rawMaterials, ...cleaned].map((material) => [material.id, material])).values());
    postState({ ...state, rawMaterials });
    handleLogAction("Materials Imported", `${cleaned.length} material records imported (${mode}).`);
  };

  const handleAddProduct = (product: Product) => {
    if (!state) return;
    const updatedState = { ...state, products: [product, ...state.products] };
    postState(updatedState);
  };

  const handleUpdateProduct = (product: Product) => {
    if (!state) return;
    const updatedState = {
      ...state,
      products: state.products.map((p) => (p.id === product.id ? product : p)),
    };
    postState(updatedState);
  };

  // 8. Raw Materials & Procurement Restocking
  const createStockMovement = (params: Omit<StockMovement, "id" | "date" | "time"> & { date?: string; time?: string }): StockMovement => ({
    ...params,
    id: `STK-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: params.date || new Date().toISOString().split("T")[0],
    time: params.time || new Date().toTimeString().slice(0, 5),
  });

  const handleAddRawMaterial = (material: RawMaterial) => {
    if (!state) return;
    const openingMovement = createStockMovement({ materialId: material.id, materialName: material.name || material.materialName || "Material", type: "opening", quantityIn: material.quantity, quantityOut: 0, balanceAfter: material.quantity, unitCost: material.unitCost, notes: "Opening stock registered" });
    const updatedState: ERPDataState = { ...state, rawMaterials: [material, ...state.rawMaterials], stockMovements: [openingMovement, ...(state.stockMovements || [])] };
    postState(updatedState);
  };

  const handleUpdateRawMaterial = (material: RawMaterial) => {
    if (!state) return;
    const updatedState = {
      ...state,
      rawMaterials: state.rawMaterials.map((m) => (m.id === material.id ? material : m)),
    };
    postState(updatedState);
  };

  const handleAdjustStock = (materialId: string, quantityChange: number, notes: string) => {
    if (!state || !quantityChange) return;
    const material = state.rawMaterials.find((m) => m.id === materialId);
    if (!material) return;
    const nextQuantity = Math.max(0, material.quantity + quantityChange);
    const actualChange = nextQuantity - material.quantity;
    const movement = createStockMovement({ materialId, materialName: material.name || material.materialName || "Material", type: actualChange >= 0 ? "manualAdd" : "manualRemove", quantityIn: Math.max(0, actualChange), quantityOut: Math.max(0, -actualChange), balanceAfter: nextQuantity, unitCost: material.unitCost, notes });
    postState({ ...state, rawMaterials: state.rawMaterials.map((m) => m.id === materialId ? { ...m, quantity: nextQuantity, updatedAt: new Date().toISOString() } : m), stockMovements: [movement, ...(state.stockMovements || [])] });
    handleLogAction("Stock Adjusted", `${material.name}: ${actualChange >= 0 ? "+" : ""}${actualChange}. ${notes}`);
  };

  const handleRecordPurchase = (purchase: PurchaseLog) => {
    if (!state) return;

    // Create a corresponding business Expense
    const newExpense: Expense = {
      id: `EXP-${Date.now()}`,
      date: purchase.date,
      category: "Stock Purchase",
      affectsProfit: true,
      sourceType: "purchase",
      description: `Stock Purchase: ${purchase.quantity} of ${purchase.materialName}`,
      amount: Math.round(purchase.totalCost * 100) / 100,
      notes: purchase.invoiceFileName ? `Invoice Receipt: ${purchase.invoiceFileName}` : "Restocked raw material inventory",
    };

    // Incremental material balance update
    const updatedMaterials = state.rawMaterials.map((mat) => {
      if (mat.id === purchase.materialId) {
        return {
          ...mat,
          quantity: mat.quantity + purchase.quantity,
          unitCost: purchase.unitCost, // keep unitCost updated
          unitPrice: purchase.unitCost, // maintain both fields
        };
      }
      return mat;
    });

    // Append purchase logs
    const updatedPurchases = [purchase, ...(state.purchaseLogs || [])];

    const purchasedMaterial = updatedMaterials.find((m) => m.id === purchase.materialId);
    const purchaseMovement = createStockMovement({ materialId: purchase.materialId, materialName: purchase.materialName, type: "purchase", date: purchase.date, quantityIn: purchase.quantity, quantityOut: 0, balanceAfter: purchasedMaterial?.quantity || purchase.quantity, unitCost: purchase.unitCost, referenceId: purchase.id, notes: purchase.invoiceFileName ? `Bill: ${purchase.invoiceFileName}` : "Stock purchase" });
    const updatedState: ERPDataState = {
      ...state,
      rawMaterials: updatedMaterials,
      purchaseLogs: updatedPurchases,
      stockMovements: [purchaseMovement, ...(state.stockMovements || [])],
      expenses: [newExpense, ...state.expenses],
    };

    postState(updatedState);
    handleLogAction(
      "Procurement Logged",
      `Purchased ${purchase.quantity} units of ${purchase.materialName} for Rs. ${purchase.totalCost}`
    );
  };

  const handleRecordWastage = (wastage: MaterialWastage) => {
    if (!state) return;
    const material = state.rawMaterials.find((item) => item.id === wastage.materialId);
    if (!material || wastage.quantity <= 0 || wastage.quantity > material.quantity) return;
    const nextQuantity = material.quantity - wastage.quantity;
    const movement = createStockMovement({
      materialId: material.id,
      materialName: material.name || material.materialName || "Material",
      type: "wastage",
      date: wastage.date,
      time: wastage.time,
      quantityIn: 0,
      quantityOut: wastage.quantity,
      balanceAfter: nextQuantity,
      unitCost: wastage.unitCost,
      referenceId: wastage.referenceId || wastage.id,
      notes: `${wastage.reason}${wastage.notes ? ` • ${wastage.notes}` : ""}`,
    });
    const expense: Expense = {
      id: `EXP-WST-${Date.now()}`,
      date: wastage.date,
      category: "Material Wastage",
      affectsProfit: true,
      sourceType: "wastage",
      description: `Material wastage: ${wastage.materialName} (${wastage.quantity})`,
      amount: Math.round(wastage.totalLoss * 100) / 100,
      notes: `${wastage.reason}${wastage.referenceId ? ` • ${wastage.referenceId}` : ""}`,
    };
    postState({
      ...state,
      rawMaterials: state.rawMaterials.map((item) => item.id === material.id ? { ...item, quantity: nextQuantity, updatedAt: new Date().toISOString() } : item),
      stockMovements: [movement, ...(state.stockMovements || [])],
      materialWastages: [wastage, ...(state.materialWastages || [])],
      expenses: [expense, ...state.expenses],
    });
    handleLogAction("Material Wastage Recorded", `${wastage.materialName}: -${wastage.quantity}, loss Rs. ${wastage.totalLoss}. ${wastage.reason}`);
  };

  // 9. Finance Ledger Handlers
  const handleAddExpense = (expense: Expense) => {
    if (!state) return;
    const updatedState = { ...state, expenses: [expense, ...state.expenses] };
    postState(updatedState);
  };

  const handleAddIncome = (income: Income) => {
    if (!state) return;
    const updatedState = { ...state, incomes: [income, ...state.incomes] };
    postState(updatedState);
  };

  // 10. Clear Audit logs
  const handleClearLogs = () => {
    if (!state) return;
    const updatedState: ERPDataState = {
      ...state,
      activityLogs: [
        {
          id: `L_${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: "Admin",
          action: "Audit Ledger Purged",
          details: "System administrator cleared previous activity history traces.",
        },
      ],
    };
    postState(updatedState);
  };

  // 11. Settings Profile Updates & DB Operations
  const handleUpdateProfile = (profile: CompanyProfile) => {
    if (!state) return;
    const updatedState = { ...state, companyProfile: profile };
    postState(updatedState);
  };

  const handleUpdateInvoiceDesign = (invoiceDesign: InvoiceDesignSettings) => {
    if (!state) return;
    const updatedState: ERPDataState = {
      ...state,
      settings: {
        ...state.settings,
        invoiceDesign,
      },
    };
    postState(updatedState);
    handleLogAction("Invoice Design Updated", `Invoice theme changed to ${invoiceDesign.theme}.`);
  };

  const handleSetOpeningBalance = (amount: number, date: string) => {
    if (!state) return;
    const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
    const safeDate = date || new Date().toISOString().split("T")[0];
    const updatedState: ERPDataState = {
      ...state,
      openingBalance: safeAmount,
      openingBalanceDate: safeDate,
    };
    postState(updatedState);
    handleLogAction(
      "Opening Balance Set",
      `Finance opening balance set to Rs. ${safeAmount} from ${safeDate}.`,
    );
  };

  const handleUpdatePassword = async (_currentPass: string, newPass: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPass });
    if (error) console.error("Supabase password update failed:", error.message);
    return !error;
  };

  const handleBackupDatabase = () => {
    if (!state) return;
    const jsonStr = JSON.stringify(state, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `udn_erp_database_backup_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    handleLogAction("Database Exported", "Full ERP database state successfully exported as backup file.");
  };

  const handleResetDatabase = async (type: "empty" | "demo" = "empty") => {
    if (!state) return;
    if (type === "demo") {
      alert(language === "si" ? "Cloud mode එකේ Demo reload එක අක්‍රීය කර ඇත." : "Demo reload is disabled in cloud mode.");
      return;
    }
    const newState: ERPDataState = {
      ...state,
      products: [], services: [], customers: [], creditLedgers: [], rawMaterials: [],
      purchaseLogs: [], invoices: [], expenses: [], incomes: [], stockMovements: [], materialWastages: [],
      activityLogs: [{ id: `L_${Date.now()}`, timestamp: new Date().toISOString(), user: session?.user.email || "Admin", action: "Data Reset", details: "All ERP business records were cleared from the cloud snapshot." }],
    };
    await postState(newState);
    alert(language === "si" ? "පද්ධතියේ දත්ත සාර්ථකව හිස් කරන ලදී!" : "ERP cloud database cleared successfully!");
  };

  // 12. Quick payment recording handler (from Dashboard Outstanding modals)
  const handleRecordPayment = (
    customerId: string,
    invoiceId: string,
    amount: number,
    method: string,
    extraHandling: ExtraHandling = "credit"
  ) => {
    if (!state) return;

    const targetInvoice = state.invoices.find((inv) => inv.id === invoiceId);
    if (!targetInvoice) return;

    const currentBalance = targetInvoice.balance;
    const extraAmount = amount > currentBalance ? amount - currentBalance : 0;
    const actualPaymentToInvoice = amount > currentBalance ? currentBalance : amount;

    // Update invoices
    const updatedInvoices = state.invoices.map((inv) => {
      if (inv.id === invoiceId) {
        return {
          ...inv,
          paidAmount: inv.paidAmount + amount,
          balance: Math.max(0, inv.balance - amount),
          extraAmount: inv.extraAmount + extraAmount,
          extraAmountHandling: extraHandling,
        };
      }
      return inv;
    });

    // Update customers credit balances and pending credits
    let updatedLedger = [...state.creditLedgers];
    let updatedMaterials = [...state.rawMaterials];
    let updatedStockMovements = [...(state.stockMovements || [])];
    const updatedCustomers = state.customers.map((c) => {
      if (c.id === customerId) {
        let nextBalance = c.creditBalance;
        let nextPending = c.pendingCredit;

        if (extraAmount > 0) {
          if (extraHandling === "credit") {
            nextBalance += extraAmount;

            const ledgerEntry: CreditLedgerEntry = {
              id: `CL-${Date.now()}-added`,
              customerId: c.id,
              date: new Date().toISOString().split("T")[0],
              invoiceNo: invoiceId,
              creditAdded: extraAmount,
              creditUsed: 0,
              balance: nextBalance,
              notes: `Overpayment saved as customer credit from quick payment on ${invoiceId}`,
            };
            updatedLedger = [ledgerEntry, ...updatedLedger];
          } else if (extraHandling === "hold") {
            nextPending += extraAmount;
          }
        }

        return {
          ...c,
          creditBalance: nextBalance,
          pendingCredit: nextPending,
        };
      }
      return c;
    });

    // Record invoice income transaction
    const loggedAmount = extraHandling === "handedBack" ? actualPaymentToInvoice : amount;

    const updatedIncomes = [
      {
        id: `INC-${Date.now()}`,
        date: new Date().toISOString().split("T")[0],
        source: "Invoice Payment",
        sourceType: "invoice",
        referenceId: invoiceId,
        description: `Payment on ${invoiceId} by ${targetInvoice.customerName}${extraAmount > 0 ? ` (Overpayment: Rs. ${extraAmount}, Handling: ${extraHandling})` : ""}`,
        amount: loggedAmount,
      },
      ...state.incomes,
    ];

    const updatedState: ERPDataState = {
      ...state,
      invoices: updatedInvoices,
      incomes: updatedIncomes,
      customers: updatedCustomers,
      creditLedgers: updatedLedger,
      rawMaterials: updatedMaterials,
      stockMovements: updatedStockMovements,
    };

    postState(updatedState);
    handleLogAction(
      "Payment Recorded",
      `Recorded payment of Rs. ${amount} for invoice ${invoiceId} via ${method} (Overpayment: Rs. ${extraAmount}, Handling: ${extraHandling || "none"})`
    );
  };

  // 12b. Update invoice design and delivery status from dashboard
  const handleUpdateInvoiceStatus = (invoiceId: string, designStatus: DesignStatus, deliveryStatus?: DeliveryStatus) => {
    if (!state) return;
    const updatedInvoices = state.invoices.map((inv) => {
      if (inv.id === invoiceId) {
        return {
          ...inv,
          designStatus,
          deliveryStatus: deliveryStatus ?? inv.deliveryStatus,
        };
      }
      return inv;
    });

    const targetInvoice = state.invoices.find((inv) => inv.id === invoiceId);
    const updatedState: ERPDataState = {
      ...state,
      invoices: updatedInvoices,
    };

    postState(updatedState);
    handleLogAction(
      "Job Status Updated",
      `Updated status of invoice ${invoiceId} for ${targetInvoice?.customerName || "Customer"} to Design: ${designStatus}${deliveryStatus ? `, Delivery: ${deliveryStatus}` : ""}`
    );
  };

  // 13. Complex Invoice Saver
  // Hot Fix 04.1.1:
  // - Keeps the invoice modal open until the user closes it.
  // - Applies customer-credit overpayments to older outstanding invoices first.
  // - Stores only the remaining amount as usable customer credit.
  const handleSaveInvoice = (invoice: Invoice) => {
    if (!state) return;

    const isEditing = state.invoices.some((inv) => inv.id === invoice.id);
    const previousInvoice = isEditing
      ? state.invoices.find((inv) => inv.id === invoice.id) || null
      : null;

    let updatedInvoices = [...state.invoices];
    let updatedIncomes = [...state.incomes];
    let updatedCustomers = [...state.customers];
    let updatedLedger = [...state.creditLedgers];
    // Stock state must be initialized inside this save transaction.
    // Without these declarations, invoice saving crashes before the invoice is created.
    let updatedMaterials = [...state.rawMaterials];
    let updatedStockMovements = [...(state.stockMovements || [])];

    // Revert only the financial/customer effects of the previous invoice version.
    // Stock is intentionally NOT restored and deducted again here. The stock block below
    // compares the previous saved allocation snapshot with the edited invoice and applies
    // only the difference (delta). This prevents an unchanged job from consuming stock twice.
    if (previousInvoice) {
      updatedIncomes = updatedIncomes.filter(
        (income) =>
          !(
            income.source === "Invoice Payment" &&
            income.description.includes(previousInvoice.id)
          ),
      );

      // Restore older invoices that were settled by the previous overpayment.
      for (const allocation of previousInvoice.extraSettlementAllocations || []) {
        updatedInvoices = updatedInvoices.map((existingInvoice) =>
          existingInvoice.id === allocation.invoiceId
            ? {
                ...existingInvoice,
                paidAmount: Math.max(
                  0,
                  existingInvoice.paidAmount - allocation.amount,
                ),
                balance: existingInvoice.balance + allocation.amount,
              }
            : existingInvoice,
        );
      }

      updatedCustomers = updatedCustomers.map((customer) => {
        if (customer.id !== previousInvoice.customerId) return customer;

        let nextCreditBalance = customer.creditBalance;
        let nextPendingCredit = customer.pendingCredit;

        const previousAmountPayable =
          previousInvoice.paidAmount +
          previousInvoice.balance -
          previousInvoice.extraAmount;
        const previousCreditUsed = Math.max(
          0,
          previousInvoice.grandTotal - previousAmountPayable,
        );

        if (previousCreditUsed > 0) {
          nextCreditBalance += previousCreditUsed;
        }

        if (
          previousInvoice.extraAmount > 0 &&
          previousInvoice.extraAmountHandling === "credit"
        ) {
          const previouslyCredited =
            previousInvoice.extraCreditedAmount ??
            previousInvoice.extraAmount;
          nextCreditBalance = Math.max(
            0,
            nextCreditBalance - previouslyCredited,
          );
        } else if (
          previousInvoice.extraAmount > 0 &&
          previousInvoice.extraAmountHandling === "hold"
        ) {
          nextPendingCredit = Math.max(
            0,
            nextPendingCredit - previousInvoice.extraAmount,
          );
        }

        return {
          ...customer,
          creditBalance: nextCreditBalance,
          pendingCredit: nextPendingCredit,
        };
      });

      updatedLedger = updatedLedger.filter(
        (entry) => entry.invoiceNo !== previousInvoice.id,
      );
      updatedInvoices = updatedInvoices.filter(
        (existingInvoice) => existingInvoice.id !== previousInvoice.id,
      );
    }

    let processedInvoice: Invoice = {
      ...invoice,
      extraAppliedToOutstanding: 0,
      extraCreditedAmount: 0,
      extraSettlementAllocations: [],
    };

    updatedCustomers = updatedCustomers.map((customer) => {
      if (customer.id !== invoice.customerId) return customer;

      let nextCreditBalance = customer.creditBalance;
      let nextPendingCredit = customer.pendingCredit;

      // Existing customer credit used on this invoice.
      const amountPayable =
        invoice.paidAmount + invoice.balance - invoice.extraAmount;
      const creditUsed = Math.max(0, invoice.grandTotal - amountPayable);

      if (creditUsed > 0) {
        nextCreditBalance = Math.max(0, nextCreditBalance - creditUsed);
        updatedLedger = [
          {
            id: `CL-${Date.now()}-used`,
            customerId: customer.id,
            date: invoice.date,
            invoiceNo: invoice.id,
            creditAdded: 0,
            creditUsed,
            balance: nextCreditBalance,
            notes: `Credit applied on invoice ${invoice.id}`,
          },
          ...updatedLedger,
        ];
      }

      if (invoice.extraAmount > 0) {
        if (invoice.extraAmountHandling === "credit") {
          let remainingExtra = invoice.extraAmount;
          const allocations: Array<{ invoiceId: string; amount: number }> = [];

          // Oldest outstanding invoice is settled first.
          const outstandingInvoices = updatedInvoices
            .filter(
              (existingInvoice) =>
                existingInvoice.customerId === invoice.customerId &&
                existingInvoice.id !== invoice.id &&
                existingInvoice.balance > 0,
            )
            .sort((left, right) =>
              `${left.date}T${left.time || "00:00"}`.localeCompare(
                `${right.date}T${right.time || "00:00"}`,
              ),
            );

          for (const outstandingInvoice of outstandingInvoices) {
            if (remainingExtra <= 0) break;

            const amountToSettle = Math.min(
              remainingExtra,
              outstandingInvoice.balance,
            );

            if (amountToSettle <= 0) continue;

            updatedInvoices = updatedInvoices.map((existingInvoice) =>
              existingInvoice.id === outstandingInvoice.id
                ? {
                    ...existingInvoice,
                    paidAmount:
                      existingInvoice.paidAmount + amountToSettle,
                    balance: Math.max(
                      0,
                      existingInvoice.balance - amountToSettle,
                    ),
                  }
                : existingInvoice,
            );

            allocations.push({
              invoiceId: outstandingInvoice.id,
              amount: amountToSettle,
            });
            remainingExtra -= amountToSettle;
          }

          const appliedToOutstanding = allocations.reduce(
            (sum, allocation) => sum + allocation.amount,
            0,
          );

          processedInvoice = {
            ...processedInvoice,
            extraAppliedToOutstanding: appliedToOutstanding,
            extraCreditedAmount: remainingExtra,
            extraSettlementAllocations: allocations,
          };

          // Only the remainder becomes usable customer credit.
          if (remainingExtra > 0) {
            nextCreditBalance += remainingExtra;
            updatedLedger = [
              {
                id: `CL-${Date.now()}-added`,
                customerId: customer.id,
                date: invoice.date,
                invoiceNo: invoice.id,
                creditAdded: remainingExtra,
                creditUsed: 0,
                balance: nextCreditBalance,
                notes:
                  appliedToOutstanding > 0
                    ? `Rs. ${appliedToOutstanding} settled older outstanding invoices; remaining overpayment saved as customer credit from ${invoice.id}`
                    : `Overpayment saved as customer credit from ${invoice.id}`,
              },
              ...updatedLedger,
            ];
          }
        } else if (invoice.extraAmountHandling === "hold") {
          nextPendingCredit += invoice.extraAmount;
        }
      }

      return {
        ...customer,
        creditBalance: nextCreditBalance,
        pendingCredit: nextPendingCredit,
      };
    });

    if (!processedInvoice.id.startsWith("QT-")) {
      const allocations: NonNullable<Invoice["stockUsageAllocations"]> = [];

      // Build the edited invoice's required stock snapshot without touching stock first.
      for (const item of processedInvoice.items) {
        const service = state.services.find((entry) => entry.id === item.serviceId);

        const recipe = item.materialAllocations?.length
          ? item.materialAllocations
          : service?.materialAllocations?.length
            ? service.materialAllocations.map((entry) => ({
                materialId: entry.materialId,
                materialName: entry.materialName || entry.materialId,
                usagePerUnit: Number(entry.usagePerUnit || 0),
              }))
            : (item.stockMaterialId || service?.linkedMaterialId)
              ? [{
                  materialId: item.stockMaterialId || service?.linkedMaterialId || "",
                  materialName: item.stockMaterialName || "Material",
                  usagePerUnit: Number(item.stockUsagePerUnit ?? service?.stockUsagePerUnit ?? 1),
                }]
              : [];

        for (const recipeEntry of recipe) {
          const selectedMaterialRef = recipeEntry.materialId;
          if (!selectedMaterialRef) continue;
          const normalizedRef = String(selectedMaterialRef).trim().toLowerCase();
          const material = updatedMaterials.find((entry) =>
            entry.id === selectedMaterialRef ||
            String(entry.name || entry.materialName || "").trim().toLowerCase() === normalizedRef
          );
          if (!material) continue;

          const usagePerUnit = Math.max(0, Number(recipeEntry.usagePerUnit || 0));
          const required = Math.max(0, Number(item.quantity || 0) * usagePerUnit);
          if (required <= 0) continue;

          const previousAllocation = previousInvoice?.stockUsageAllocations?.find((savedAllocation) =>
            savedAllocation.materialId === material.id &&
            savedAllocation.serviceId === service?.id &&
            savedAllocation.itemName === item.name
          );
          const frozenUnitCost = Number(previousAllocation?.unitCost ?? material.unitCost ?? material.unitPrice ?? 0);

          allocations.push({
            materialId: material.id,
            materialName: material.name || material.materialName || recipeEntry.materialName || "Material",
            quantity: required,
            serviceId: service?.id,
            itemName: item.name,
            unitCost: frozenUnitCost,
            totalCost: Math.round(required * frozenUnitCost * 100) / 100,
          });
        }
      }

      const oldTotals = new Map<string, number>();
      for (const allocation of previousInvoice?.stockUsageAllocations || []) {
        oldTotals.set(
          allocation.materialId,
          (oldTotals.get(allocation.materialId) || 0) + Math.max(0, Number(allocation.quantity || 0)),
        );
      }

      const newTotals = new Map<string, number>();
      for (const allocation of allocations) {
        newTotals.set(
          allocation.materialId,
          (newTotals.get(allocation.materialId) || 0) + Math.max(0, Number(allocation.quantity || 0)),
        );
      }

      const affectedMaterialIds = new Set([...oldTotals.keys(), ...newTotals.keys()]);

      // Validate all extra requirements before changing any material balance.
      for (const materialId of affectedMaterialIds) {
        const oldQuantity = oldTotals.get(materialId) || 0;
        const newQuantity = newTotals.get(materialId) || 0;
        const extraRequired = newQuantity - oldQuantity;
        if (extraRequired <= 0) continue;

        const material = updatedMaterials.find((entry) => entry.id === materialId);
        const available = Math.max(0, Number(material?.quantity || 0));
        if (!material || available < extraRequired) {
          window.alert(
            `Insufficient stock to update ${processedInvoice.id}.\n\nMaterial: ${material?.name || material?.materialName || materialId}\nAdditional required: ${extraRequired}\nAvailable: ${available}`,
          );
          return;
        }
      }

      // Apply only New Usage - Previous Usage for each material.
      for (const materialId of affectedMaterialIds) {
        const oldQuantity = oldTotals.get(materialId) || 0;
        const newQuantity = newTotals.get(materialId) || 0;
        const delta = newQuantity - oldQuantity;
        if (Math.abs(delta) < 0.000001) continue;

        const material = updatedMaterials.find((entry) => entry.id === materialId);
        if (!material) continue;

        const currentBalance = Math.max(0, Number(material.quantity || 0));
        const balanceAfter = delta > 0
          ? currentBalance - delta
          : currentBalance + Math.abs(delta);

        updatedMaterials = updatedMaterials.map((entry) =>
          entry.id === materialId
            ? { ...entry, quantity: balanceAfter, updatedAt: new Date().toISOString() }
            : entry
        );

        updatedStockMovements = [
          createStockMovement({
            materialId,
            materialName: material.name || material.materialName || "Material",
            type: delta > 0
              ? (isEditing ? "jobRededuct" : "jobUsage")
              : "jobRestore",
            date: processedInvoice.date,
            time: processedInvoice.time,
            quantityIn: delta < 0 ? Math.abs(delta) : 0,
            quantityOut: delta > 0 ? delta : 0,
            balanceAfter,
            unitCost: material.unitCost,
            referenceId: processedInvoice.id,
            notes: isEditing
              ? `Invoice edit stock delta • Previous ${oldQuantity} • New ${newQuantity}`
              : `Invoice stock usage • ${newQuantity}`,
          }),
          ...updatedStockMovements,
        ];
      }

      processedInvoice = { ...processedInvoice, stockUsageAllocations: allocations };
    }

    // UPDATE 05.05: freeze the actual job material cost on the invoice.
    // Historical profit will not change when a material buying price changes later.
    const materialCost = Math.round((processedInvoice.stockUsageAllocations || []).reduce(
      (sum, allocation) => sum + Number(
        allocation.totalCost ?? (Number(allocation.quantity || 0) * Number(allocation.unitCost || 0))
      ),
      0,
    ) * 100) / 100;
    const grossProfit = Math.round((Number(processedInvoice.grandTotal || 0) - materialCost) * 100) / 100;
    const profitMarginPercent = Number(processedInvoice.grandTotal || 0) > 0
      ? Math.round((grossProfit / Number(processedInvoice.grandTotal || 0)) * 10000) / 100
      : 0;

    processedInvoice = {
      ...processedInvoice,
      materialCost,
      grossProfit,
      profitMarginPercent,
      costCalculatedAt: new Date().toISOString(),
    };

    updatedInvoices = [processedInvoice, ...updatedInvoices];

    // Cash is recorded once. Allocation to older invoices does not create
    // another income entry, preventing double counting.
    if (invoice.paidAmount > 0) {
      const isHandedBack =
        invoice.extraAmountHandling === "handedBack";
      const newIncome: Income = {
        id: `INC-${Date.now()}`,
        date: invoice.date,
        source: "Invoice Payment",
        sourceType: "invoice",
        referenceId: invoice.id,
        description: isHandedBack
          ? `Payment of ${invoice.id} from ${invoice.customerName} (Change of Rs. ${invoice.extraAmount} handed back in cash)`
          : `Payment of ${invoice.id} from ${invoice.customerName}`,
        amount: isHandedBack
          ? invoice.paidAmount - invoice.extraAmount
          : invoice.paidAmount,
      };
      updatedIncomes = [newIncome, ...updatedIncomes];

    }

    const updatedState: ERPDataState = {
      ...state,
      invoices: updatedInvoices,
      incomes: updatedIncomes,
      customers: updatedCustomers,
      creditLedgers: updatedLedger,
      // Persist the stock transaction calculated above.
      // Previously these two fields were omitted, so the invoice was saved
      // but the deducted material quantity and movement history were discarded.
      rawMaterials: updatedMaterials,
      stockMovements: updatedStockMovements,
    };

    postState(updatedState);
    handleLogAction(
      isEditing ? "Invoice Modified" : "Invoice Created",
      `${processedInvoice.id} for ${processedInvoice.customerName} (Rs. ${processedInvoice.grandTotal}, Paid: Rs. ${processedInvoice.paidAmount}, Old outstanding settled: Rs. ${processedInvoice.extraAppliedToOutstanding || 0}, Credit added: Rs. ${processedInvoice.extraCreditedAmount || 0})`,
    );

    setActiveInvoiceToEdit(null);
    setLastSavedInvoice(processedInvoice);
    setCurrentTab("jobEntry");

    // Open the saved invoice and keep it mounted until the user explicitly
    // presses Close. The Job Entry form resets only from closeInvoiceViewer().
    openInvoiceViewer(processedInvoice, true);
  };

  const handleSoftDeleteInvoice = (invoiceId: string) => {
    if (!state) return;
    const target = state.invoices.find((invoice) => invoice.id === invoiceId);
    if (!target || target.isDeleted) return;

    const reason = window.prompt(
      "VOID reason is required (wrong customer, wrong price, duplicate invoice, cancelled job, etc.):",
      "",
    )?.trim();
    if (!reason) {
      window.alert("A reason is required to VOID this invoice.");
      return;
    }
    if (!window.confirm(`VOID ${invoiceId}?\n\nThis will reverse stock, cash income, outstanding allocations and customer credit. The invoice number will remain in history as VOID.`)) return;

    const voidedAt = new Date().toISOString();

    // 1) Return every material quantity deducted by the original job.
    const restoredMaterials = state.rawMaterials.map((material) => {
      const restored = (target.stockUsageAllocations || [])
        .filter((allocation) => allocation.materialId === material.id)
        .reduce((sum, allocation) => sum + Number(allocation.quantity || 0), 0);
      return restored > 0
        ? { ...material, quantity: Number(material.quantity || 0) + restored, updatedAt: voidedAt }
        : material;
    });
    const restoreMovements = (target.stockUsageAllocations || []).map((allocation) =>
      createStockMovement({
        materialId: allocation.materialId,
        materialName: allocation.materialName,
        type: "jobRestore",
        quantityIn: allocation.quantity,
        quantityOut: 0,
        balanceAfter: restoredMaterials.find((material) => material.id === allocation.materialId)?.quantity || allocation.quantity,
        referenceId: invoiceId,
        notes: `VOID reversal: ${reason}`,
      }),
    );

    // 2) Reverse money allocated from this overpayment to older invoices.
    let reversedInvoices = state.invoices.map((invoice) => ({ ...invoice }));
    for (const allocation of target.extraSettlementAllocations || []) {
      reversedInvoices = reversedInvoices.map((invoice) =>
        invoice.id === allocation.invoiceId
          ? {
              ...invoice,
              paidAmount: Math.max(0, Number(invoice.paidAmount || 0) - Number(allocation.amount || 0)),
              balance: Number(invoice.balance || 0) + Number(allocation.amount || 0),
            }
          : invoice,
      );
    }

    // 3) Reverse customer credit used/created/held by this invoice.
    const creditUsed = Number(target.creditUsed || 0);
    const creditAdded = Number(target.extraCreditedAmount || 0);
    const heldAdded = target.extraAmountHandling === "hold" ? Number(target.extraAmount || 0) : 0;
    const reversedCustomers = state.customers.map((customer) =>
      customer.id === target.customerId
        ? {
            ...customer,
            creditBalance: Math.max(0, Number(customer.creditBalance || 0) + creditUsed - creditAdded),
            pendingCredit: Math.max(0, Number(customer.pendingCredit || 0) - heldAdded),
          }
        : customer,
    );

    // Keep an audit ledger: remove the original invoice's generated entries and add a reversal note.
    const remainingLedger = state.creditLedgers.filter((entry) => entry.invoiceNo !== invoiceId);
    const reversalLedger: CreditLedgerEntry = {
      id: `CL-${Date.now()}-void`,
      customerId: target.customerId,
      date: new Date().toISOString().split("T")[0],
      invoiceNo: invoiceId,
      creditAdded: creditUsed,
      creditUsed: creditAdded,
      balance: reversedCustomers.find((customer) => customer.id === target.customerId)?.creditBalance || 0,
      notes: `VOID reversal. Reason: ${reason}`,
    };

    // 4) Remove only cash income created by this invoice. Existing older payments remain untouched.
    const reversedIncomes = state.incomes.filter((income) =>
      income.referenceId ? income.referenceId !== invoiceId : !String(income.description || "").includes(invoiceId),
    );

    reversedInvoices = reversedInvoices.map((invoice) =>
      invoice.id === invoiceId
        ? {
            ...invoice,
            isDeleted: true,
            deletedAt: voidedAt,
            deletedReason: reason,
            voidedAt,
            voidReason: reason,
            voidedBy: "Admin",
            balance: 0,
          }
        : invoice,
    );

    const updatedState: ERPDataState = {
      ...state,
      rawMaterials: restoredMaterials,
      stockMovements: [...restoreMovements, ...(state.stockMovements || [])],
      invoices: reversedInvoices,
      incomes: reversedIncomes,
      customers: reversedCustomers,
      creditLedgers: [reversalLedger, ...remainingLedger],
    };
    postState(updatedState);
    const voided = reversedInvoices.find((invoice) => invoice.id === invoiceId) || null;
    setSelectedSearchInvoice(voided);
    handleLogAction(
      "Invoice VOID / Reversed",
      `${invoiceId} reversed by Admin. Reason: ${reason}. Stock, invoice income, older-debt allocations and customer credit were rolled back.`,
    );
  };

  const invoiceSearchResults = (state?.invoices || []).filter((invoice) => {
    const query = invoiceSearchQuery.trim().toLowerCase();
    if (!query) return true;
    const customer = (state?.customers || []).find((entry) => entry.id === invoice.customerId);
    return [
      invoice.id,
      invoice.customerId,
      invoice.customerName,
      invoice.customerPhone,
      customer?.whatsapp,
      invoice.date,
      invoice.time,
      ...invoice.items.map((item) => item.name),
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  }).slice(0, 30);

  const settlementSourcesForSelected = selectedSearchInvoice
    ? (state?.invoices || []).filter((invoice) =>
        (invoice.extraSettlementAllocations || []).some(
          (allocation) => allocation.invoiceId === selectedSearchInvoice.id,
        ),
      )
    : [];

  const handleUpdateEmergencyReserveSettings = (settings: NonNullable<ERPDataState["emergencyReserveSettings"]>) => {
    if (!state) return;
    postState({ ...state, emergencyReserveSettings: settings });
  };

  const handleManualReserveRelease = (amount: number, reason: string) => {
    if (!state || amount <= 0) return;
    const entries = state.emergencyReserveEntries || [];
    const currentBalance = entries.reduce((sum, entry) => sum + Number(entry.reserveAmount || 0), 0);
    if (amount > currentBalance) return;
    const now = new Date();
    const releaseEntry = {
      id: `ERS-REL-${Date.now()}`,
      date: now.toISOString().split("T")[0],
      time: now.toTimeString().slice(0, 5),
      type: "manualRelease" as const,
      cashReceived: 0,
      reserveAmount: -amount,
      reserveRatePercent: 0,
      balanceAfter: currentBalance - amount,
      reason,
      processedIncomeIds: [],
    };
    postState({ ...state, emergencyReserveEntries: [releaseEntry, ...entries] });
    handleLogAction("Emergency Reserve Released", `Rs. ${amount} released. Reason: ${reason}`);
  };

  const handleSetLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    if (state) {
      const updated = {
        ...state,
        settings: {
          ...state.settings,
          language: lang,
        },
      };
      postState(updated);
    }
  };

  // Render Loader if establishing connection
  if (!authChecked || (isAuthenticated && (isLoading || !state))) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center relative">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full filter blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full filter blur-[120px] pointer-events-none"></div>
        <div className="text-center space-y-4">
          <RefreshCw className="w-10 h-10 text-blue-500 animate-spin mx-auto" />
          <p className="text-zinc-400 text-xs tracking-widest font-mono uppercase">
            Synchronizing UDN ERP Console...
          </p>
        </div>
      </div>
    );
  }

  // Render Login panel if unauthenticated
  if (!isAuthenticated) {
    return (
      <AdminLogin 
        language={language} 
        onLogin={handleLogin} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex font-sans antialiased selection:bg-blue-600/30 selection:text-blue-400">
      {/* Background visual glows */}
      <div className="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full filter blur-[150px] pointer-events-none"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-900/10 rounded-full filter blur-[150px] pointer-events-none"></div>

      {/* Main Left Sticky Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={(tab) => {
          setCurrentTab(tab);
          // clear deep nav overrides on direct tab shifts
          if (tab !== "customers") {
            setSelectedCustomerIdForDeepNav(undefined);
          }
          if (tab !== "jobEntry") {
            setActiveInvoiceToEdit(null);
          }
        }}
        language={language}
        setLanguage={handleSetLanguage}
        companyProfile={state.companyProfile}
        onLogout={handleLogout}
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-zinc-800/70 bg-zinc-950/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setIsMobileNavOpen(true)}
          className="rounded-xl border border-zinc-800 bg-zinc-900 p-2.5 text-zinc-200"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{state.companyProfile.companyName || "UDN Graphic & Printing"}</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">ERP Console</p>
        </div>
      </div>

      {/* Main scrollable body workspace */}
      <main className="erp-main relative min-w-0 flex-1 overflow-y-auto p-3 pt-20 sm:p-5 sm:pt-20 lg:max-h-screen lg:p-6 xl:p-8">
        {currentTab === "dashboard" && (
          <DashboardOverview
            language={language}
            invoices={state.invoices || []}
            customers={state.customers || []}
            materials={state.rawMaterials || []}
            stockMovements={state.stockMovements || []}
            wastages={state.materialWastages || []}
            expenses={(state.expenses || []).filter((entry) => !state.openingBalanceDate || entry.date >= state.openingBalanceDate)}
            incomes={(state.incomes || []).filter((entry) => !state.openingBalanceDate || entry.date >= state.openingBalanceDate)}
            onRecordPayment={handleRecordPayment}
            onOpenTab={(tabId, customerId) => {
              setCurrentTab(tabId);
              if (customerId) {
                setSelectedCustomerIdForDeepNav(customerId);
              }
            }}
            lowStockThreshold={state.settings?.lowStockAlertThreshold ?? 5}
            openingBalance={state.openingBalance ?? 0}
            openingBalanceDate={state.openingBalanceDate}
            onSetOpeningBalance={handleSetOpeningBalance}
            onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
            onViewInvoice={(invoice) => openInvoiceViewer(invoice, false)}
          />
        )}

        {currentTab === "calculator" && (
          <Calculator
            language={language}
            services={state.services || []}
            materials={state.rawMaterials || []}
          />
        )}

        {currentTab === "smartPrint" && (
          <SmartPrintWorkspace
            language={language}
            customers={state.customers || []}
            services={state.services || []}
            materials={state.rawMaterials || []}
            onSendSmartPrintDraft={handleSendSmartPrintDraft}
          />
        )}

        {currentTab === "jobEntry" && (
          <div key={`job-entry-${jobFormResetKey}-${activeInvoiceToEdit?.id || "new"}`}>
            <JobEntryForm
              language={language}
              customers={state.customers || []}
              services={state.services || []}
              products={state.products || []}
              materials={state.rawMaterials || []}
              onSaveInvoice={handleSaveInvoice}
              onAddQuickCustomer={handleAddQuickCustomer}
              activeInvoiceToEdit={activeInvoiceToEdit}
              lastSavedInvoice={lastSavedInvoice}
              onViewInvoice={(invoice) => openInvoiceViewer(invoice, false)}
            />
          </div>
        )}

        {currentTab === "customers" && (
          <CustomerManagement
            language={language}
            customers={state.customers || []}
            invoices={state.invoices || []}
            creditLedgers={state.creditLedgers || []}
            companyProfile={state.companyProfile}
            onAddCustomer={handleAddCustomer}
            onUpdateCustomer={handleUpdateCustomer}
            onUpdateCreditLedger={handleUpdateCreditLedger}
            onDeleteCreditLedgerEntry={handleDeleteCreditLedgerEntry}
            onLogAction={handleLogAction}
            initialSelectedCustId={selectedCustomerIdForDeepNav}
            onViewInvoice={(invoice) => openInvoiceViewer(invoice, false)}
          />
        )}

        {currentTab === "services" && (
          <ProductsServices
            language={language}
            services={state.services || []}
            products={state.products || []}
            materials={state.rawMaterials || []}
            onAddService={handleAddService}
            onAddProduct={handleAddProduct}
            onUpdateService={handleUpdateService}
            onDeleteService={handleDeleteService}
            onImportServices={handleImportServices}
            onUpdateProduct={handleUpdateProduct}
            onLogAction={handleLogAction}
            initialTab="services"
          />
        )}

        {currentTab === "rawMaterials" && (
          <RawMaterialsList
            language={language}
            materials={state.rawMaterials || []}
            purchases={state.purchaseLogs || []}
            stockMovements={state.stockMovements || []}
            wastages={state.materialWastages || []}
            onAddMaterial={handleAddRawMaterial}
            onUpdateMaterial={handleUpdateRawMaterial}
            onRecordPurchase={handleRecordPurchase}
            onAdjustStock={handleAdjustStock}
            onRecordWastage={handleRecordWastage}
            onImportMaterials={handleImportMaterials}
            onLogAction={handleLogAction}
            lowStockThreshold={state.settings?.lowStockAlertThreshold ?? 5}
          />
        )}

        {currentTab === "finance" && (
          <FinanceTracking
            language={language}
            expenses={(state.expenses || []).filter((entry) => !state.openingBalanceDate || entry.date >= state.openingBalanceDate)}
            incomes={(state.incomes || []).filter((entry) => !state.openingBalanceDate || entry.date >= state.openingBalanceDate)}
            invoices={state.invoices || []}
            customers={state.customers || []}
            onAddExpense={handleAddExpense}
            onAddIncome={handleAddIncome}
            onLogAction={handleLogAction}
            openingBalance={state.openingBalance ?? 0}
            openingBalanceDate={state.openingBalanceDate}
            onSetOpeningBalance={handleSetOpeningBalance}
          />
        )}

        {currentTab === "emergencyReserve" && (
          <EmergencyReserve
            language={language}
            incomes={state.incomes || []}
            settings={state.emergencyReserveSettings}
            entries={state.emergencyReserveEntries || []}
            onUpdateSettings={handleUpdateEmergencyReserveSettings}
            onManualRelease={handleManualReserveRelease}
          />
        )}

        {currentTab === "activityLog" && (
          <ActivityLogs
            language={language}
            logs={state.activityLogs || []}
            onClearLogs={handleClearLogs}
          />
        )}

        {currentTab === "settings" && (
          <SettingsPanel
            language={language}
            companyProfile={state.companyProfile}
            systemSettings={state.settings}
            onUpdateProfile={handleUpdateProfile}
            onUpdateInvoiceDesign={handleUpdateInvoiceDesign}
            onUpdatePassword={handleUpdatePassword}
            onBackupDatabase={handleBackupDatabase}
            onResetDatabase={handleResetDatabase}
            onLogAction={handleLogAction}
            healthSnapshot={systemHealth}
            diagnosticsSnapshot={diagnosticsSnapshot}
            lastSavedInvoice={lastSavedInvoice || [...(state.invoices || [])].sort((a, b) => `${b.date || ""} ${b.time || ""}`.localeCompare(`${a.date || ""} ${a.time || ""}`))[0] || null}
          />
        )}
      </main>

      <div className="fixed bottom-6 left-[calc(18rem+1rem)] z-40 hidden items-center gap-1 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-1 shadow-2xl backdrop-blur md:flex">
        {(["dark", "light", "system"] as const).map((mode) => (
          <button key={mode} type="button" onClick={() => setUiTheme(mode)} title={`${mode} mode`}
            className={`rounded-xl p-2 ${uiTheme === mode ? "bg-blue-600 text-white" : "text-zinc-500 hover:bg-zinc-900 hover:text-white"}`}>
            {mode === "dark" ? <Moon className="h-4 w-4" /> : mode === "light" ? <Sun className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setShowInvoiceSearch(true)}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-2xl bg-blue-600 px-3 py-3 text-xs font-semibold text-white shadow-2xl shadow-blue-950/40 hover:bg-blue-500 sm:bottom-6 sm:right-6 sm:px-4"
        title="Search Invoice / Job"
      >
        <Search className="h-4 w-4" /> <span className="hidden sm:inline">Invoice / Job Search</span>
      </button>

      {showInvoiceSearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 p-4">
              <div><h3 className="font-semibold text-white">Invoice / Job Search</h3><p className="text-[10px] text-zinc-500">Active and deleted jobs are included.</p></div>
              <button onClick={() => { setShowInvoiceSearch(false); setSelectedSearchInvoice(null); }} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-900 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
              <aside className="min-h-0 border-r border-zinc-800 p-4">
                <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" /><input autoFocus value={invoiceSearchQuery} onChange={(e)=>setInvoiceSearchQuery(e.target.value)} placeholder="INV-000123 / customer / phone" className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-3 pl-10 pr-3 text-xs text-white outline-none focus:border-blue-500" /></div>
                <div className="max-h-[68vh] space-y-2 overflow-auto pr-1">
                  {invoiceSearchResults.map((invoice) => <button key={invoice.id} onClick={()=>setSelectedSearchInvoice(invoice)} className={`w-full rounded-xl border p-3 text-left ${selectedSearchInvoice?.id===invoice.id ? "border-blue-600 bg-blue-950/20" : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-700"}`}><div className="flex items-center justify-between"><strong className="text-xs text-white">{invoice.id}</strong>{invoice.isDeleted && <span className="rounded-full bg-red-950/40 px-2 py-0.5 text-[9px] text-red-400">VOID</span>}</div><p className="mt-1 text-[10px] text-zinc-400">{invoice.customerName}</p><p className="text-[9px] text-zinc-600">{invoice.date} • {invoice.time || "--:--"} • Balance Rs. {invoice.balance}</p></button>)}
                </div>
              </aside>
              <section className="min-h-0 overflow-auto p-5">
                {!selectedSearchInvoice ? <div className="flex h-full items-center justify-center text-sm text-zinc-600">Select an invoice or job.</div> : <div className="space-y-5">
                  <div className="flex flex-col gap-3 border-b border-zinc-800 pb-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><h4 className="text-xl font-bold text-white">{selectedSearchInvoice.id}</h4>{selectedSearchInvoice.isDeleted && <span className="rounded-full bg-red-950/40 px-2 py-1 text-[10px] text-red-400">VOID / Reversed</span>}</div><p className="mt-1 text-xs text-zinc-400">{selectedSearchInvoice.customerName}{selectedSearchInvoice.customerPhone ? ` • ${selectedSearchInvoice.customerPhone}` : ""}</p><p className="text-[10px] text-zinc-600">{selectedSearchInvoice.date} • {selectedSearchInvoice.time || "--:--"}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>openInvoiceViewer(selectedSearchInvoice,false)} className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[10px] text-white"><Eye className="h-3.5 w-3.5"/> View Bill</button><button onClick={()=>{setActiveInvoiceToEdit(selectedSearchInvoice);setCurrentTab("jobEntry");setShowInvoiceSearch(false);}} disabled={selectedSearchInvoice.isDeleted} className="flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-2 text-[10px] text-zinc-200 disabled:opacity-40"><Edit3 className="h-3.5 w-3.5"/> Edit Job</button>{!selectedSearchInvoice.isDeleted && <button onClick={()=>handleSoftDeleteInvoice(selectedSearchInvoice.id)} className="flex items-center gap-1 rounded-lg bg-red-950/30 px-3 py-2 text-[10px] text-red-400"><Trash2 className="h-3.5 w-3.5"/> VOID / Reverse</button>}</div></div>
                  {selectedSearchInvoice.isDeleted && <div className="rounded-xl border border-red-900/30 bg-red-950/10 p-3 text-xs text-red-300"><strong>VOID Date:</strong> {selectedSearchInvoice.deletedAt ? new Date(selectedSearchInvoice.deletedAt).toLocaleString() : "-"}<br/><strong>VOID Reason:</strong> {selectedSearchInvoice.deletedReason || "-"}</div>}
                  <div className="grid gap-3 sm:grid-cols-4"><div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><span className="text-[9px] text-zinc-500">Grand Total</span><strong className="block text-sm text-white">Rs. {selectedSearchInvoice.grandTotal}</strong></div><div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><span className="text-[9px] text-zinc-500">Paid</span><strong className="block text-sm text-green-400">Rs. {selectedSearchInvoice.paidAmount}</strong></div><div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><span className="text-[9px] text-zinc-500">Balance</span><strong className="block text-sm text-red-400">Rs. {selectedSearchInvoice.balance}</strong></div><div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><span className="text-[9px] text-zinc-500">Status</span><strong className="block text-sm text-white">{selectedSearchInvoice.designStatus}</strong></div></div>
                  <div><h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Job Details</h5><div className="space-y-2">{selectedSearchInvoice.items.map((item,index)=><div key={index} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3"><div className="flex justify-between gap-3"><strong className="text-xs text-white">{item.name}</strong><span className="text-xs text-zinc-300">{item.quantity} × Rs. {item.unitPrice} = Rs. {item.amount}</span></div><p className="mt-1 text-[10px] text-zinc-500">{item.description}</p></div>)}</div></div>
                  {(selectedSearchInvoice.extraAmount || 0) > 0 && <div className="rounded-xl border border-blue-900/30 bg-blue-950/10 p-4"><h5 className="text-xs font-semibold text-blue-300">Extra Payment Allocation</h5><p className="mt-2 text-xs text-zinc-300">Extra received: Rs. {selectedSearchInvoice.extraAmount}</p><p className="text-xs text-zinc-300">Applied to old outstanding: Rs. {selectedSearchInvoice.extraAppliedToOutstanding || 0}</p><p className="text-xs text-zinc-300">Added to customer credit: Rs. {selectedSearchInvoice.extraCreditedAmount || 0}</p><div className="mt-3 space-y-1">{(selectedSearchInvoice.extraSettlementAllocations || []).map((allocation)=><div key={allocation.invoiceId} className="flex justify-between rounded-lg bg-zinc-950 px-3 py-2 text-[10px]"><span className="text-zinc-400">Settled {allocation.invoiceId}</span><strong className="text-blue-300">Rs. {allocation.amount}</strong></div>)}</div></div>}
                  {settlementSourcesForSelected.length > 0 && <div className="rounded-xl border border-amber-900/30 bg-amber-950/10 p-4"><h5 className="text-xs font-semibold text-amber-300">This invoice was settled by later extra payments</h5><div className="mt-3 space-y-2">{settlementSourcesForSelected.map((source)=>{const allocation=(source.extraSettlementAllocations||[]).find(a=>a.invoiceId===selectedSearchInvoice.id);return <div key={source.id} className="flex justify-between rounded-lg bg-zinc-950 px-3 py-2 text-[10px]"><span className="text-zinc-400">From {source.id} • {source.date} {source.time}</span><strong className="text-amber-300">Rs. {allocation?.amount || 0}</strong></div>})}</div></div>}
                </div>}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Stable A6 Invoice Printing / Sharing Modal */}
      {invoiceViewer.invoice && (
        <div key={`invoice-viewer-${invoiceViewer.sessionId}`}>
          <InvoiceA6
            language={language}
            invoice={invoiceViewer.invoice}
            companyProfile={state.companyProfile}
            invoiceDesignSettings={{
              ...DEFAULT_INVOICE_DESIGN_SETTINGS,
              ...(state.settings?.invoiceDesign || {}),
            }}
            onClose={closeInvoiceViewer}
          />
        </div>
      )}
    </div>
  );
}
