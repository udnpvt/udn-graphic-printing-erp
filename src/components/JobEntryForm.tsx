import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  Coins,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  UserPlus,
  X,
} from "lucide-react";
import {
  AppLanguage,
  Customer,
  DeliveryStatus,
  DesignStatus,
  ExtraHandling,
  Invoice,
  JobItem,
  Product,
  Service,
  JobItemSpecification,
  ServiceCategory,
  RawMaterial,
  PdfJobAttachment,
  SmartBookSize,
} from "../types";
import { translations } from "../translations";
import { formatLKR } from "../utils";

interface JobEntryFormProps {
  language: AppLanguage;
  customers: Customer[];
  services: Service[];
  products: Product[];
  materials: RawMaterial[];
  onSaveInvoice: (invoice: Invoice) => void;
  onAddQuickCustomer: (name: string, phone: string) => Customer;
  activeInvoiceToEdit?: Invoice | null;
  lastSavedInvoice?: Invoice | null;
  onViewInvoice?: (invoice: Invoice) => void;
}


interface SmartPrintStoredDraft {
  id: string;
  createdAt: string;
  title: string;
  items: JobItem[];
  customerFiles: PdfJobAttachment[];
  subTotal: number;
  source: "smartPdfWorkspace";
}

interface JobDraft {
  invoiceId: string;
  date: string;
  time: string;
  customerId: string;
  items: JobItem[];
  discount: number;
  paidAmount: number;
  dueDate: string;
  designStatus: DesignStatus;
  deliveryStatus: DeliveryStatus;
  isQuotation: boolean;
  extraHandling: ExtraHandling;
  customerFileName: string;
  customerFileData: string;
  applyCredit: boolean;
  customerFiles?: PdfJobAttachment[];
}

const DRAFT_KEY = "udn_job_entry_draft_v1";
const SMART_PRINT_TRANSFER_KEY = "udn_smart_print_transfer_v1";
const SMART_PRINT_DRAFTS_KEY = "udn_smart_print_drafts_v1";
const FAVORITES_KEY = "udn_job_entry_favourite_services_v1";

const normalizeSearch = (value: string) => value.trim().toLowerCase();

const formatLocalDate = (value: Date) => {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatLocalTime = (value: Date) =>
  `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;


const formatTime12Hour = (value?: string) => {
  if (!value) return "";
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;
  const hours24 = Math.min(23, Math.max(0, Number(match[1])));
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, "0")}:${match[2]} ${period}`;
};

export default function JobEntryForm({
  language,
  customers,
  services,
  products,
  materials,
  onSaveInvoice,
  onAddQuickCustomer,
  activeInvoiceToEdit,
  lastSavedInvoice,
  onViewInvoice,
}: JobEntryFormProps) {
  const t = translations[language];
  const formRef = useRef<HTMLFormElement>(null);

  const [invoiceId, setInvoiceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [items, setItems] = useState<JobItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [designStatus, setDesignStatus] = useState<DesignStatus>("pending");
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>("pending");
  const [isQuotation, setIsQuotation] = useState(false);
  const [extraHandling, setExtraHandling] = useState<ExtraHandling>(null);

  const [customerFileName, setCustomerFileName] = useState("");
  const [customerFileData, setCustomerFileData] = useState("");
  const [customerFiles, setCustomerFiles] = useState<PdfJobAttachment[]>([]);

  const [applyCredit, setApplyCredit] = useState(false);
  const [creditToApply, setCreditToApply] = useState(0);

  const [showQuickCust, setShowQuickCust] = useState(false);
  const [quickCustName, setQuickCustName] = useState("");
  const [quickCustPhone, setQuickCustPhone] = useState("");

  const [customerSearch, setCustomerSearch] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [showCustomerResults, setShowCustomerResults] = useState(false);
  const [showServiceResults, setShowServiceResults] = useState(false);
  const [showProductResults, setShowProductResults] = useState(false);
  const [favouriteServiceIds, setFavouriteServiceIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [draftRecovered, setDraftRecovered] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string>("");
  const [showSmartDrafts, setShowSmartDrafts] = useState(false);
  const [smartDrafts, setSmartDrafts] = useState<SmartPrintStoredDraft[]>([]);
  const [selectedSmartDraftId, setSelectedSmartDraftId] = useState<string | null>(null);
  const [bookBuilderService, setBookBuilderService] = useState<Service | null>(null);
  const [bookSize, setBookSize] = useState<SmartBookSize>("A6");
  const [bookPages, setBookPages] = useState(100);
  const [bookQuantity, setBookQuantity] = useState(1);
  const [bookPrintType, setBookPrintType] = useState<"bw" | "color">("bw");
  const [bookPrintSide, setBookPrintSide] = useState<"single" | "double">("single");
  const [bookDesignCharge, setBookDesignCharge] = useState(0);

  const readSmartDrafts = () => {
    try {
      const saved = localStorage.getItem(SMART_PRINT_DRAFTS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      const drafts = Array.isArray(parsed) ? parsed : [];
      setSmartDrafts(drafts);
      return drafts as SmartPrintStoredDraft[];
    } catch (error) {
      console.warn("Could not read Smart Print drafts", error);
      setSmartDrafts([]);
      return [] as SmartPrintStoredDraft[];
    }
  };

  const loadSmartDraft = (draft: SmartPrintStoredDraft) => {
    createFreshForm();
    setItems(Array.isArray(draft.items) ? draft.items : []);
    const files = Array.isArray(draft.customerFiles) ? draft.customerFiles : [];
    setCustomerFiles(files);
    setCustomerFileName(files[0]?.fileName || "");
    setCustomerFileData(files[0]?.fileUrl || "");
    setSelectedSmartDraftId(draft.id);
    setDraftRecovered(true);
    setShowSmartDrafts(false);
  };

  const deleteSmartDraft = (draftId: string) => {
    const next = readSmartDrafts().filter((draft) => draft.id !== draftId);
    localStorage.setItem(SMART_PRINT_DRAFTS_KEY, JSON.stringify(next));
    setSmartDrafts(next);
    if (selectedSmartDraftId === draftId) setSelectedSmartDraftId(null);
  };

  const createFreshForm = () => {
    const now = new Date();
    const due = new Date();
    due.setDate(due.getDate() + 3);

    setDate(formatLocalDate(now));
    setTime(formatLocalTime(now));
    setDueDate(formatLocalDate(due));
    setInvoiceId(`INV-${Date.now().toString().slice(-6)}`);
    setCustomerId("");
    setItems([]);
    setDiscount(0);
    setPaidAmount(0);
    setDesignStatus("pending");
    setDeliveryStatus("pending");
    setExtraHandling(null);
    setCustomerFileName("");
    setCustomerFileData("");
    setCustomerFiles([]);
    setApplyCredit(false);
    setCreditToApply(0);
    setIsQuotation(false);
    setCustomerSearch("");
  };

  useEffect(() => {
    if (activeInvoiceToEdit) {
      setInvoiceId(activeInvoiceToEdit.id);
      setDate(activeInvoiceToEdit.date);
      setTime(activeInvoiceToEdit.time);
      setCustomerId(activeInvoiceToEdit.customerId);
      setItems(activeInvoiceToEdit.items);
      setDiscount(activeInvoiceToEdit.discount);
      setPaidAmount(activeInvoiceToEdit.paidAmount);
      setDueDate(activeInvoiceToEdit.dueDate);
      setDesignStatus(activeInvoiceToEdit.designStatus);
      setDeliveryStatus(activeInvoiceToEdit.deliveryStatus);
      setExtraHandling(activeInvoiceToEdit.extraAmountHandling);
      setCustomerFileName(activeInvoiceToEdit.customerFileName || "");
      setCustomerFileData(activeInvoiceToEdit.customerFileUrl || "");
      setCustomerFiles(activeInvoiceToEdit.customerFiles || []);
      setIsQuotation(activeInvoiceToEdit.id.startsWith("QT"));
      setDraftRecovered(false);
      return;
    }

    try {
      // Migrate one older Smart Print transfer into the new selectable draft list.
      const transferred = localStorage.getItem(SMART_PRINT_TRANSFER_KEY);
      if (transferred) {
        const oldDraft = JSON.parse(transferred) as { items?: JobItem[]; customerFiles?: PdfJobAttachment[]; subTotal?: number };
        const existingRaw = localStorage.getItem(SMART_PRINT_DRAFTS_KEY);
        const existing = existingRaw ? JSON.parse(existingRaw) : [];
        const migrated: SmartPrintStoredDraft = {
          id: `SPD-${Date.now()}`,
          createdAt: new Date().toISOString(),
          title: oldDraft.customerFiles?.[0]?.fileName || `Smart Print Draft ${new Date().toLocaleString()}`,
          items: Array.isArray(oldDraft.items) ? oldDraft.items : [],
          customerFiles: Array.isArray(oldDraft.customerFiles) ? oldDraft.customerFiles : [],
          subTotal: Number(oldDraft.subTotal || 0),
          source: "smartPdfWorkspace",
        };
        localStorage.setItem(SMART_PRINT_DRAFTS_KEY, JSON.stringify([migrated, ...(Array.isArray(existing) ? existing : [])]));
        localStorage.removeItem(SMART_PRINT_TRANSFER_KEY);
      }
      readSmartDrafts();

      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (savedDraft) {
        const draft = JSON.parse(savedDraft) as JobDraft;
        setInvoiceId(draft.invoiceId);
        setDate(draft.date);
        setTime(draft.time);
        setCustomerId(draft.customerId);
        setItems(draft.items || []);
        setDiscount(draft.discount || 0);
        setPaidAmount(draft.paidAmount || 0);
        setDueDate(draft.dueDate);
        setDesignStatus(draft.designStatus || "pending");
        setDeliveryStatus(draft.deliveryStatus || "pending");
        setIsQuotation(Boolean(draft.isQuotation));
        setExtraHandling(draft.extraHandling || null);
        setCustomerFileName(draft.customerFileName || "");
        setCustomerFileData(draft.customerFileData || "");
        setCustomerFiles(draft.customerFiles || []);
        setApplyCredit(Boolean(draft.applyCredit));
        setDraftRecovered(true);
        return;
      }
    } catch (error) {
      console.warn("Could not recover Job Entry draft", error);
    }

    createFreshForm();
  }, [activeInvoiceToEdit]);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === customerId) || null,
    [customers, customerId],
  );

  useEffect(() => {
    if (selectedCustomer && !customerSearch) {
      setCustomerSearch(selectedCustomer.phone ? `${selectedCustomer.name} (${selectedCustomer.phone})` : selectedCustomer.name);
    }
  }, [selectedCustomer, customerSearch]);

  const filteredCustomers = useMemo(() => {
    const query = normalizeSearch(customerSearch);
    if (!query) return customers.slice(0, 8);

    return customers
      .filter((customer) =>
        [customer.id, customer.name, customer.phone, customer.email]
          .filter(Boolean)
          .some((value) => normalizeSearch(String(value)).includes(query)),
      )
      .slice(0, 10);
  }, [customers, customerSearch]);

  const filteredServices = useMemo(() => {
    const query = normalizeSearch(serviceSearch);
    return services
      .filter((service) => service.status === "active" && service.serviceType !== "smartBook")
      .filter((service) =>
        !query
          ? true
          : [service.id, service.name, service.sizeSpec, service.description]
              .filter(Boolean)
              .some((value) => normalizeSearch(String(value)).includes(query)),
      )
      .slice(0, 12);
  }, [services, serviceSearch]);

  const filteredProducts = useMemo(() => {
    const query = normalizeSearch(productSearch);
    return products
      .filter((product) =>
        !query
          ? true
          : [product.id, product.name, product.unit]
              .filter(Boolean)
              .some((value) => normalizeSearch(String(value)).includes(query)),
      )
      .slice(0, 12);
  }, [products, productSearch]);

  const subTotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [items],
  );
  const totalBeforeCredits = useMemo(
    () => Math.max(0, subTotal - Math.max(0, discount)),
    [subTotal, discount],
  );
  const availableCredit = selectedCustomer?.creditBalance || 0;
  const actualCreditUsed = applyCredit
    ? Math.min(creditToApply, availableCredit, totalBeforeCredits)
    : 0;
  const amountPayable = Math.max(0, totalBeforeCredits - actualCreditUsed);
  const extraAmount = Math.max(0, paidAmount - amountPayable);
  const balanceDue = Math.max(0, amountPayable - paidAmount);

  // Automatically use the customer's saved credit on every NEW invoice.
  // Quotations only show prices, so credit is not consumed until converted to an invoice.
  // Existing invoices keep their original credit calculation while being edited.
  useEffect(() => {
    const usableCredit = Math.min(availableCredit, totalBeforeCredits);
    setCreditToApply(usableCredit);

    if (activeInvoiceToEdit) return;

    setApplyCredit(!isQuotation && usableCredit > 0);
  }, [availableCredit, totalBeforeCredits, isQuotation, activeInvoiceToEdit]);

  useEffect(() => {
    if (extraAmount > 0 && !extraHandling) setExtraHandling("credit");
    if (extraAmount === 0) setExtraHandling(null);
  }, [extraAmount, extraHandling]);

  useEffect(() => {
    if (activeInvoiceToEdit || !invoiceId) return;

    const timer = window.setTimeout(() => {
      const draft: JobDraft = {
        invoiceId,
        date,
        time,
        customerId,
        items,
        discount,
        paidAmount,
        dueDate,
        designStatus,
        deliveryStatus,
        isQuotation,
        extraHandling,
        customerFileName,
        customerFileData,
        customerFiles,
        applyCredit,
      };

      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        setDraftSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      } catch (error) {
        console.warn("Job Entry draft could not be saved", error);
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [
    activeInvoiceToEdit,
    invoiceId,
    date,
    time,
    customerId,
    items,
    discount,
    paidAmount,
    dueDate,
    designStatus,
    deliveryStatus,
    isQuotation,
    extraHandling,
    customerFileName,
    customerFileData,
    customerFiles,
    applyCredit,
  ]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
      if (event.key === "Escape") {
        setShowQuickCust(false);
        setShowCustomerResults(false);
        setShowServiceResults(false);
        setShowProductResults(false);
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const handleQuotationToggle = (checked: boolean) => {
    setIsQuotation(checked);
    const prefix = checked ? "QT" : "INV";
    const stamp = invoiceId.split("-")[1] || Date.now().toString().slice(-6);
    setInvoiceId(`${prefix}-${stamp}`);
  };

  const addService = (service: Service) => {
    if (service.serviceType === "smartBook") {
      const supported = service.smartBookConfig?.supportedSizes || ["A6", "A5", "A4"];
      setBookBuilderService(service);
      setBookSize(supported[0] || "A6");
      setBookPages(100);
      setBookQuantity(1);
      setBookPrintType("bw");
      setBookDesignCharge(0);
      setBookPrintType(service.smartBookConfig?.supportedPrintTypes?.[0] || "bw");
      setBookPrintSide(service.smartBookConfig?.printSideSupport === "doubleOnly" ? "double" : "single");
      setShowServiceResults(false);
      return;
    }
    const startingPrice = Number(service.singleSidePrice ?? service.defaultPrice ?? 0);
    const newItem: JobItem = {
      serviceId: service.id,
      stockMaterialId: service.linkedMaterialId || "",
      stockMaterialName: materials.find((material) =>
        material.id === service.linkedMaterialId ||
        (material.name || material.materialName || "").toLowerCase() === String(service.linkedMaterialId || "").toLowerCase()
      )?.name || materials.find((material) => material.id === service.linkedMaterialId)?.materialName || "",
      stockUsagePerUnit: Number(service.stockUsagePerUnit || 1),
      materialAllocations: (service.materialAllocations || []).map((entry) => ({
        materialId: entry.materialId,
        materialName: entry.materialName || materials.find((m) => m.id === entry.materialId)?.name || materials.find((m) => m.id === entry.materialId)?.materialName || "Material",
        usagePerUnit: Number(entry.usagePerUnit || 0),
      })),
      name: service.name,
      description: [
        service.sizeSpec,
        service.supportsDoubleSide ? "Single Side" : "",
        service.description,
      ].filter(Boolean).join(" | "),
      unitPrice: startingPrice,
      quantity: 1,
      amount: startingPrice,
      serviceCategory: service.category || "other",
      specifications: service.supportsDoubleSide ? { printSide: "single" } : {},
    };
    setItems((current) => [...current, newItem]);
    setServiceSearch("");
    setShowServiceResults(false);
  };

  const addSmartBookToDraft = () => {
    const service = bookBuilderService;
    if (!service?.smartBookConfig) return;
    const pagesPerA4Side = bookSize === "A6" ? 4 : bookSize === "A5" ? 2 : 1;
    const sidesPerSheet = bookPrintSide === "double" ? 2 : 1;
    const sheetsPerProduct = Math.ceil(Math.max(1, bookPages) / (pagesPerA4Side * sidesPerSheet));
    const totalSheets = sheetsPerProduct * Math.max(1, bookQuantity);
    const config = service.smartBookConfig;
    const mappedServiceId = bookPrintType === "bw"
      ? (bookPrintSide === "double" ? config.bwDoubleServiceId : config.bwSingleServiceId)
      : (bookPrintSide === "double" ? config.colorDoubleServiceId : config.colorSingleServiceId);
    const printService = services.find((entry) => entry.id === mappedServiceId);
    if (!printService) {
      alert(`Please map the A4 ${bookPrintType === "bw" ? "B/W" : "Colour"} ${bookPrintSide === "double" ? "Double Side" : "One Side"} service in Service Management.`);
      return;
    }
    const printUnitPrice = Number(bookPrintSide === "double" ? (printService.doubleSidePrice ?? printService.defaultPrice ?? 0) : (printService.singleSidePrice ?? printService.defaultPrice ?? 0));
    const printCharge = totalSheets * printUnitPrice;
    const designCharge = Math.max(0, Number(bookDesignCharge || 0));
    const total = printCharge + designCharge;
    const paper = materials.find((entry) => entry.id === config.paperMaterialId);
    if (!paper) { alert("Please map the A4 paper stock material in Service Management."); return; }
    if (totalSheets > Number(paper.quantity || 0)) {
      alert(`${paper.name || paper.materialName || "A4 Paper"} stock is not enough. Available: ${paper.quantity}. Required: ${totalSheets}.`);
      return;
    }
    const sideLabel = bookPrintSide === "double" ? "Double Side" : "One Side";
    const newItem: JobItem = {
      serviceId: service.id,
      stockMaterialId: paper.id,
      stockMaterialName: paper.name || paper.materialName || "A4 Paper",
      stockUsagePerUnit: totalSheets,
      materialAllocations: [{ materialId: paper.id, materialName: paper.name || paper.materialName || "A4 Paper", usagePerUnit: totalSheets }],
      name: `${service.name} – ${bookSize}`,
      description: `${bookPages} pages/sheets × ${bookQuantity} item(s) • ${bookPrintType === "bw" ? "Black & White" : "Colour"} • ${sideLabel} • ${totalSheets} A4 sheets • Print ${formatLKR(printCharge)} + Design ${formatLKR(designCharge)}`,
      unitPrice: total,
      quantity: 1,
      amount: total,
      serviceCategory: service.category || "other",
      specifications: { bookSize, pagesPerBook: bookPages, bookQuantity, bookPrintType, designCharge, calculatedA4Sheets: totalSheets, printSide: bookPrintSide },
    };
    setItems((current) => [...current, newItem]);
    setBookBuilderService(null);
    setServiceSearch("");
  };

  const addProduct = (product: Product) => {
    const newItem: JobItem = {
      productId: product.id,
      name: product.name,
      description: `Product Sale (per ${product.unit})`,
      unitPrice: Number(product.sellingPrice || 0),
      quantity: 1,
      amount: Number(product.sellingPrice || 0),
    };
    setItems((current) => [...current, newItem]);
    setProductSearch("");
    setShowProductResults(false);
  };

  const toggleFavouriteService = (serviceId: string) => {
    setFavouriteServiceIds((current) => {
      const next = current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [serviceId, ...current].slice(0, 10);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const updateItem = (index: number, patch: Partial<JobItem>) => {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        const next = { ...item, ...patch };
        const quantity = Math.max(1, Number(next.quantity || 1));
        const unitPrice = Math.max(0, Number(next.unitPrice || 0));
        return { ...next, quantity, unitPrice, amount: quantity * unitPrice };
      }),
    );
  };

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const updateItemSpecification = (
    index: number,
    key: keyof JobItemSpecification,
    value: JobItemSpecification[keyof JobItemSpecification],
  ) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              specifications: {
                ...(item.specifications || {}),
                [key]: value,
              },
            }
          : item,
      ),
    );
  };

  const updateServicePrintSide = (index: number, side: "single" | "double") => {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index || !item.serviceId) return item;
        const service = services.find((entry) => entry.id === item.serviceId);
        if (!service) return item;
        const safeSide = service.supportsDoubleSide ? side : "single";
        const unitPrice = safeSide === "double"
          ? Number(service.doubleSidePrice ?? service.singleSidePrice ?? service.defaultPrice ?? 0)
          : Number(service.singleSidePrice ?? service.defaultPrice ?? 0);
        const baseDescription = [service.sizeSpec, service.description].filter(Boolean).join(" | ");
        return {
          ...item,
          unitPrice,
          amount: unitPrice * Math.max(1, Number(item.quantity || 1)),
          description: [baseDescription, safeSide === "double" ? "Double Side" : "Single Side"]
            .filter(Boolean)
            .join(" | "),
          specifications: { ...(item.specifications || {}), printSide: safeSide },
        };
      }),
    );
  };

  const categoryLabel = (category?: ServiceCategory) => {
    const labels: Record<ServiceCategory, string> = {
      banner: "Banner",
      sticker: "Sticker",
      photoPrint: "Photo Print",
      flexPrint: "Flex Print",
      visitingCard: "Visiting Card",
      frame: "Photo Frame",
      documentPrint: "Document Print",
      lamination: "Lamination",
      binding: "Binding",
      designOnly: "Design Only",
      typeSetting: "Type Setting",
      other: "Other",
    };
    return labels[category || "other"];
  };

  const handleQuickCustomerSave = () => {
    const name = quickCustName.trim();
    const phone = quickCustPhone.trim();
    if (!name) return;

    const duplicate = customers.find((customer) =>
      phone
        ? normalizeSearch(customer.phone) === normalizeSearch(phone)
        : normalizeSearch(customer.name) === normalizeSearch(name) && !customer.phone?.trim(),
    );

    if (duplicate) {
      setCustomerId(duplicate.id);
      setCustomerSearch(duplicate.phone ? `${duplicate.name} (${duplicate.phone})` : duplicate.name);
    } else {
      const customer = onAddQuickCustomer(name, phone);
      setCustomerId(customer.id);
      setCustomerSearch(customer.phone ? `${customer.name} (${customer.phone})` : customer.name);
    }

    setQuickCustName("");
    setQuickCustPhone("");
    setShowQuickCust(false);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const maxSize = 12 * 1024 * 1024;
    if (file.size > maxSize) {
      alert("File is too large. Maximum supported size is 12 MB for the local version.");
      return;
    }

    setCustomerFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCustomerFileData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setDraftRecovered(false);
    setSelectedSmartDraftId(null);
    createFreshForm();
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!customerId) {
      alert("Please select or add a customer.");
      return;
    }
    if (items.length === 0) {
      alert("Please add at least one service or product.");
      return;
    }
    if (extraAmount > 0 && !extraHandling) {
      alert("Please select how the extra payment should be handled.");
      return;
    }

    // Validate selected stock materials before saving the job.
    const requiredByMaterial = new Map<string, number>();
    for (const item of items) {
      const recipe = item.materialAllocations?.length
        ? item.materialAllocations
        : item.stockMaterialId
          ? [{ materialId: item.stockMaterialId, usagePerUnit: Number(item.stockUsagePerUnit || 0) }]
          : [];
      for (const entry of recipe) {
        const required = Math.max(0, Number(item.quantity || 0) * Number(entry.usagePerUnit || 0));
        requiredByMaterial.set(entry.materialId, (requiredByMaterial.get(entry.materialId) || 0) + required);
      }
    }

    for (const [materialId, required] of requiredByMaterial.entries()) {
      const material = materials.find((entry) => entry.id === materialId);
      if (!material) {
        alert("A selected stock material could not be found. Please select it again.");
        return;
      }
      if (required > Number(material.quantity || 0)) {
        alert(
          `${material.name || material.materialName || "Material"} stock is not enough. Available: ${material.quantity} ${material.unit || "units"}. Required: ${required} ${material.unit || "units"}.`,
        );
        return;
      }
    }

    const customerCreditAfter = Math.max(0, availableCredit - actualCreditUsed);
    const invoicePayload: Invoice & {
      creditUsed?: number;
      customerCreditBefore?: number;
      customerCreditAfter?: number;
    } = {
      id: invoiceId,
      date,
      time,
      customerId,
      customerName: selectedCustomer?.name || "Unknown",
      customerPhone: selectedCustomer?.phone || "",
      items,
      subTotal,
      discount,
      grandTotal: totalBeforeCredits,
      paidAmount,
      balance: balanceDue,
      extraAmount,
      extraAmountHandling: extraHandling,
      creditUsed: actualCreditUsed,
      customerCreditBefore: availableCredit,
      customerCreditAfter,
      designStatus,
      deliveryStatus,
      dueDate,
      customerFileName: customerFileName || undefined,
      customerFileUrl: customerFileData || undefined,
      customerFiles: customerFiles.length ? customerFiles : undefined,
      qrCodeData: `UDN ERP INVOICE ${invoiceId}`,
    };

    localStorage.removeItem(DRAFT_KEY);
    if (selectedSmartDraftId) {
      const next = readSmartDrafts().filter((draft) => draft.id !== selectedSmartDraftId);
      localStorage.setItem(SMART_PRINT_DRAFTS_KEY, JSON.stringify(next));
      setSmartDrafts(next);
      setSelectedSmartDraftId(null);
    }
    onSaveInvoice(invoicePayload);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 border-b border-zinc-800/50 pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-display font-semibold tracking-tight text-white">
            {activeInvoiceToEdit ? "Modify Billing Record" : t.newJob}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
            <span>{invoiceId || "Preparing invoice..."}</span>
            {!activeInvoiceToEdit && draftSavedAt && <span>• Draft saved {draftSavedAt}</span>}
            <span>• Ctrl + S to save</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeInvoiceToEdit && (
            <button
              type="button"
              onClick={() => { readSmartDrafts(); setShowSmartDrafts(true); }}
              className="flex items-center gap-1.5 rounded-xl border border-blue-800/60 bg-blue-950/30 px-3 py-2 text-xs text-blue-300 hover:bg-blue-950/50"
            >
              <FileText className="h-3.5 w-3.5" /> Smart Print Drafts
              {smartDrafts.length > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">{smartDrafts.length}</span>
              )}
            </button>
          )}
          {!activeInvoiceToEdit && (
            <button
              type="button"
              onClick={clearDraft}
              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> New / Clear Draft
            </button>
          )}
          {lastSavedInvoice && onViewInvoice && (
            <button
              type="button"
              onClick={() => onViewInvoice(lastSavedInvoice)}
              className="flex items-center gap-1.5 rounded-xl border border-green-900/50 bg-green-950/30 px-3 py-2 text-xs text-green-300 hover:bg-green-950/50"
              title={`Open ${lastSavedInvoice.id}`}
            >
              <Eye className="h-3.5 w-3.5" /> Last Saved Bill
              <span className="hidden text-[10px] text-green-500 sm:inline">
                {lastSavedInvoice.id} • {lastSavedInvoice.date} {formatTime12Hour(lastSavedInvoice.time)}
              </span>
            </button>
          )}
          <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900/60 p-1">
            <button
              type="button"
              onClick={() => handleQuotationToggle(false)}
              className={`rounded-lg px-4 py-2 text-xs font-medium ${
                !isQuotation ? "bg-blue-600 text-white" : "text-zinc-400"
              }`}
            >
              Invoice
            </button>
            <button
              type="button"
              onClick={() => handleQuotationToggle(true)}
              className={`rounded-lg px-4 py-2 text-xs font-medium ${
                isQuotation ? "bg-amber-600 text-white" : "text-zinc-400"
              }`}
            >
              Quotation
            </button>
          </div>
        </div>
      </div>

      {draftRecovered && !activeInvoiceToEdit && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-900/40 bg-blue-950/20 px-4 py-3 text-xs text-blue-300">
          <AlertCircle className="h-4 w-4" /> Draft loaded. Complete customer, payment and other details, then use Final Save.
        </div>
      )}

      {showSmartDrafts && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-white">Smart Print Drafts</h3>
                <p className="mt-1 text-[11px] text-zinc-500">Select a draft to auto-fill Job Entry. Stock is not deducted until Final Save.</p>
              </div>
              <button type="button" onClick={() => setShowSmartDrafts(false)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-900 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-5">
              {smartDrafts.length ? smartDrafts.map((draft) => (
                <div key={draft.id} className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <button type="button" onClick={() => loadSmartDraft(draft)} className="min-w-0 flex-1 text-left">
                    <strong className="block truncate text-sm text-white">{draft.title}</strong>
                    <span className="mt-1 block text-[10px] text-zinc-500">
                      {new Date(draft.createdAt).toLocaleString()} • {draft.items?.length || 0} item(s) • {formatLKR(draft.subTotal || 0)}
                    </span>
                    <span className="mt-2 block text-[11px] text-blue-400">Select and auto-fill →</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { if (window.confirm("Delete this Smart Print draft?")) deleteSmartDraft(draft.id); }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-red-900/50 bg-red-950/20 px-3 py-2 text-[11px] text-red-400 hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              )) : (
                <div className="rounded-xl border border-dashed border-zinc-800 px-5 py-12 text-center text-xs text-zinc-500">
                  No Smart Print drafts yet. Create one from SMART PRINT WORKSPACE.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <form ref={formRef} onSubmit={handleFormSubmit} className="grid grid-cols-1 gap-7 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section className="space-y-4 rounded-2xl border border-zinc-800/60 bg-zinc-900/40 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Customer</h3>
              <button
                type="button"
                onClick={() => setShowQuickCust(true)}
                className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300"
              >
                <UserPlus className="h-4 w-4" /> Quick Add
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
              <input
                value={customerSearch}
                onFocus={() => setShowCustomerResults(true)}
                onChange={(event) => {
                  setCustomerSearch(event.target.value);
                  setCustomerId("");
                  setShowCustomerResults(true);
                }}
                placeholder="Search customer by name, phone, email or ID..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-3 pl-10 pr-10 text-xs text-white outline-none focus:border-blue-500"
              />
              {customerSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerSearch("");
                    setCustomerId("");
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {showCustomerResults && (
                <div className="absolute z-30 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-2 shadow-2xl">
                  {filteredCustomers.length ? (
                    filteredCustomers.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => {
                          setCustomerId(customer.id);
                          setCustomerSearch(customer.phone ? `${customer.name} (${customer.phone})` : customer.name);
                          setShowCustomerResults(false);
                          // Credit will be applied automatically as soon as this
                          // customer has credit and the new job has a total.
                          setApplyCredit(customer.creditBalance > 0 && !isQuotation);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-zinc-900"
                      >
                        <span>
                          <strong className="block text-xs text-white">{customer.name}</strong>
                          <small className="text-[10px] text-zinc-500">{customer.phone ? `${customer.phone} • ` : ""}{customer.id}</small>
                        </span>
                        <span className="text-[10px] text-blue-400">Credit {formatLKR(customer.creditBalance)}</span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-6 text-center text-xs text-zinc-500">No matching customer.</div>
                  )}
                </div>
              )}
            </div>

            {selectedCustomer && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800/50 bg-zinc-950/50 p-4 text-xs sm:grid-cols-3">
                <div><span className="block text-zinc-500">Address</span><strong className="text-zinc-300">{selectedCustomer.address || "N/A"}</strong></div>
                <div><span className="block text-zinc-500">Email</span><strong className="text-zinc-300">{selectedCustomer.email || "N/A"}</strong></div>
                <div><span className="block text-zinc-500">Available Credit</span><strong className="text-blue-400">{formatLKR(selectedCustomer.creditBalance)}</strong></div>
              </div>
            )}
          </section>

          <section className="space-y-5 rounded-2xl border border-zinc-800/60 bg-zinc-900/40 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Job Items</h3>
              <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-2xl">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                  <input
                    value={serviceSearch}
                    onFocus={() => setShowServiceResults(true)}
                    onChange={(event) => {
                      setServiceSearch(event.target.value);
                      setShowServiceResults(true);
                    }}
                    placeholder="Select or search a service..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-3 text-xs text-blue-300 outline-none focus:border-blue-500"
                  />
                  {showServiceResults && (
                    <div className="absolute right-0 z-30 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-2 shadow-2xl sm:min-w-[360px]">
                      {filteredServices.map((service) => (
                        <div key={service.id} className="flex items-center rounded-lg hover:bg-zinc-900">
                          <button type="button" onClick={() => addService(service)} className="flex flex-1 items-center justify-between px-3 py-2.5 text-left">
                            <span><strong className="block text-xs text-white">{service.name}</strong><small className="text-[10px] text-zinc-500">{service.serviceType === "smartBook" ? "🧩 Smart Print Builder" : (service.materialAllocations?.length || 0) > 1 ? "📦 Multi-Material" : categoryLabel(service.category)} • {service.sizeSpec || "No size"}</small></span>
                            <span className="text-[10px] text-blue-400">{service.serviceType === "smartBook" ? "Build Draft" : formatLKR(service.defaultPrice)}</span>
                          </button>
                          <button type="button" onClick={() => toggleFavouriteService(service.id)} className="mr-2 rounded-md p-1.5 text-zinc-500 hover:text-amber-400">
                            <Star className={`h-3.5 w-3.5 ${favouriteServiceIds.includes(service.id) ? "fill-current text-amber-400" : ""}`} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                  <input
                    value={productSearch}
                    onFocus={() => setShowProductResults(true)}
                    onChange={(event) => {
                      setProductSearch(event.target.value);
                      setShowProductResults(true);
                    }}
                    placeholder="Search + add product"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-3 text-xs text-indigo-300 outline-none focus:border-indigo-500"
                  />
                  {showProductResults && (
                    <div className="absolute right-0 z-30 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-2 shadow-2xl sm:min-w-[340px]">
                      {filteredProducts.map((product) => (
                        <button key={product.id} type="button" onClick={() => addProduct(product)} className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-zinc-900">
                          <span><strong className="block text-xs text-white">{product.name}</strong><small className="text-[10px] text-zinc-500">Per {product.unit} • Stock {product.stockQuantity ?? "-"}</small></span>
                          <span className="text-[10px] text-indigo-400">{formatLKR(product.sellingPrice)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-zinc-500">
              Select the service once. Saved service details and price are applied automatically; enter only the required quantity.
            </p>

            {items.length ? (
              <div className="space-y-3">
                {items.map((item, index) => (
                  <div key={`${item.serviceId || item.productId || item.name}-${index}`} className="rounded-xl border border-zinc-800/70 bg-zinc-950/60 p-4">
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_90px_125px_40px] xl:items-end">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                          <strong className="text-xs text-white">{item.name}</strong>{item.serviceId && <span className="rounded-full border border-blue-900/40 bg-blue-950/30 px-2 py-0.5 text-[9px] text-blue-300">{categoryLabel(item.serviceCategory)}</span>}
                        </div>
                        <textarea
                          rows={2}
                          value={item.description}
                          onChange={(event) => updateItem(index, { description: event.target.value })}
                          placeholder="Description / specification"
                          className="w-full resize-none rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-[11px] text-zinc-300 outline-none focus:border-blue-500"
                        />
                        {item.serviceId && item.serviceCategory !== "other" && (
                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {(["banner", "sticker", "flexPrint", "frame"].includes(item.serviceCategory || "") ) && (
                              <>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Width
                                  <input value={item.specifications?.width || ""} onChange={(e) => updateItemSpecification(index, "width", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Height
                                  <input value={item.specifications?.height || ""} onChange={(e) => updateItemSpecification(index, "height", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Unit
                                  <select value={item.specifications?.measurementUnit || "ft"} onChange={(e) => updateItemSpecification(index, "measurementUnit", e.target.value as JobItemSpecification["measurementUnit"])} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white"><option value="ft">Feet</option><option value="inch">Inch</option><option value="mm">mm</option><option value="cm">cm</option></select>
                                </label>
                              </>
                            )}
                            {(["banner", "sticker", "flexPrint"].includes(item.serviceCategory || "")) && (
                              <label className="text-[9px] uppercase tracking-wide text-zinc-500">Material
                                <input value={item.specifications?.material || ""} onChange={(e) => updateItemSpecification(index, "material", e.target.value)} placeholder="Vinyl / Flex / Paper" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                              </label>
                            )}
                            {item.serviceCategory === "sticker" && (
                              <>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Shape
                                  <input value={item.specifications?.shape || ""} onChange={(e) => updateItemSpecification(index, "shape", e.target.value)} placeholder="Round / Square" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Cut Type
                                  <select value={item.specifications?.cutType || "kiss-cut"} onChange={(e) => updateItemSpecification(index, "cutType", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white"><option value="kiss-cut">Kiss Cut</option><option value="die-cut">Die Cut</option><option value="straight">Straight Cut</option></select>
                                </label>
                              </>
                            )}
                            {item.serviceCategory === "photoPrint" && (
                              <>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Photo Size
                                  <input value={item.specifications?.width || ""} onChange={(e) => updateItemSpecification(index, "width", e.target.value)} placeholder="4x6 / A4" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Paper Type
                                  <input value={item.specifications?.paperType || ""} onChange={(e) => updateItemSpecification(index, "paperType", e.target.value)} placeholder="Glossy / Matte" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Finish
                                  <input value={item.specifications?.finish || ""} onChange={(e) => updateItemSpecification(index, "finish", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                              </>
                            )}
                            {(() => {
                              const service = services.find((entry) => entry.id === item.serviceId);
                              const linkedMaterial = materials.find((entry) => entry.id === item.stockMaterialId);
                              const canDouble = service?.supportsDoubleSide && linkedMaterial?.printSideSupport === "singleAndDouble";
                              if (!canDouble) return null;
                              return (
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Print Side
                                  <select
                                    value={item.specifications?.printSide || "single"}
                                    onChange={(e) => updateServicePrintSide(index, e.target.value as "single" | "double")}
                                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white"
                                  >
                                    <option value="single">Single Side — {formatLKR(service.singleSidePrice ?? service.defaultPrice)}</option>
                                    <option value="double">Double Side — {formatLKR(service.doubleSidePrice ?? service.defaultPrice)}</option>
                                  </select>
                                </label>
                              );
                            })()}
                            {item.serviceCategory === "visitingCard" && (
                              <label className="text-[9px] uppercase tracking-wide text-zinc-500">Finish
                                <input value={item.specifications?.finish || ""} onChange={(e) => updateItemSpecification(index, "finish", e.target.value)} placeholder="Matt / Gloss" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                              </label>
                            )}
                            {item.serviceCategory === "frame" && (
                              <>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Frame Type
                                  <input value={item.specifications?.frameType || ""} onChange={(e) => updateItemSpecification(index, "frameType", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Colour
                                  <input value={item.specifications?.frameColour || ""} onChange={(e) => updateItemSpecification(index, "frameColour", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                              </>
                            )}
                            {(["documentPrint", "lamination", "binding"].includes(item.serviceCategory || "")) && (
                              <>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Paper / Size
                                  <input value={item.specifications?.paperType || ""} onChange={(e) => updateItemSpecification(index, "paperType", e.target.value)} placeholder="A4 / A3 / 80gsm" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                                <label className="text-[9px] uppercase tracking-wide text-zinc-500">Finish / Method
                                  <input value={item.specifications?.finish || ""} onChange={(e) => updateItemSpecification(index, "finish", e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[10px] text-white" />
                                </label>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="min-w-[180px]">
                        <label className="text-[9px] uppercase tracking-wider text-zinc-500">Stock Material
                          <select
                            value={item.stockMaterialId || ""}
                            onChange={(event) => {
                              const material = materials.find((entry) => entry.id === event.target.value);
                              updateItem(index, {
                                stockMaterialId: material?.id || "",
                                stockMaterialName: material ? (material.name || material.materialName || "Material") : "",
                                stockUsagePerUnit: item.stockUsagePerUnit || 1,
                                specifications: {
                                  ...(item.specifications || {}),
                                  printSide: material?.printSideSupport === "singleAndDouble"
                                    ? (item.specifications?.printSide || "single")
                                    : "single",
                                },
                              });
                            }}
                            className="mt-1 w-full rounded-lg border border-emerald-900/60 bg-zinc-900 px-2 py-2 text-[10px] text-white outline-none focus:border-emerald-500"
                          >
                            <option value="">No stock deduction</option>
                            {materials.map((material) => (
                              <option key={material.id} value={material.id}>
                                {material.name || material.materialName || "Material"} — Available {material.quantity} {material.unit || "units"} — {material.printSideSupport === "singleAndDouble" ? "Single + Double" : "Single Only"}
                              </option>
                            ))}
                          </select>
                        </label>
                        {item.stockMaterialId && (() => {
                          const selectedMaterial = materials.find((entry) => entry.id === item.stockMaterialId);
                          const requiredStock = Math.max(0, Number(item.quantity || 0) * Number(item.stockUsagePerUnit || 0));
                          const availableStock = Number(selectedMaterial?.quantity || 0);
                          const remainingStock = availableStock - requiredStock;
                          const insufficient = remainingStock < 0;
                          return (
                            <div className="mt-2 space-y-2">
                              <div className={`rounded-lg border px-3 py-2 text-[10px] ${insufficient ? "border-red-900/60 bg-red-950/20 text-red-300" : "border-emerald-900/50 bg-emerald-950/10 text-emerald-300"}`}>
                                <div className="flex items-center justify-between gap-2">
                                  <span>Available Stock</span>
                                  <strong>{availableStock} {selectedMaterial?.unit || "units"}</strong>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2 text-zinc-400">
                                  <span>This Job Uses</span>
                                  <strong className={insufficient ? "text-red-300" : "text-zinc-200"}>{requiredStock} {selectedMaterial?.unit || "units"}</strong>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2 border-t border-zinc-800/70 pt-1">
                                  <span>After Saving</span>
                                  <strong>{Math.max(0, remainingStock)} {selectedMaterial?.unit || "units"}</strong>
                                </div>
                                {insufficient && <p className="mt-1 font-semibold">Not enough stock for this job.</p>}
                              </div>
                              <label className="block text-[9px] uppercase tracking-wider text-zinc-500">Used Per Job Qty
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.stockUsagePerUnit ?? 1}
                                  onChange={(event) => updateItem(index, { stockUsagePerUnit: Math.max(0, Number(event.target.value)) })}
                                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-center text-[10px] text-white"
                                />
                              </label>
                            </div>
                          );
                        })()}
                      </div>
                      <label className="text-[9px] uppercase tracking-wider text-zinc-500">Qty
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
                          className="mt-1 w-full rounded-lg border border-blue-900/60 bg-zinc-900 px-2 py-2 text-center text-xs font-semibold text-white outline-none focus:border-blue-500"
                        />
                      </label>
                      <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2">
                        <span className="block text-[9px] uppercase tracking-wider text-zinc-500">Saved Unit Price</span>
                        <strong className="mt-1 block text-right font-mono text-xs text-blue-300">{formatLKR(item.unitPrice)}</strong>
                        <span className="mt-2 block border-t border-zinc-800 pt-2 text-[9px] uppercase tracking-wider text-zinc-500">Amount</span>
                        <strong className="mt-1 block text-right font-mono text-xs text-white">{formatLKR(item.amount)}</strong>
                      </div>
                      <button type="button" onClick={() => removeItem(index)} title="Remove this item" className="rounded-lg p-2 text-zinc-500 hover:bg-red-950/30 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/30 py-10 text-center text-xs text-zinc-500">Select a service or product, then enter the quantity.</div>
            )}
          </section>

          <section className="grid gap-6 rounded-2xl border border-zinc-800/60 bg-zinc-900/40 p-5 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Customer File</h3>
              {customerFileName ? (
                <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="flex min-w-0 items-center gap-3"><FileText className="h-5 w-5 shrink-0 text-blue-400" /><span className="truncate text-xs text-zinc-300">{customerFileName}</span></div>
                  <button type="button" onClick={() => { setCustomerFileName(""); setCustomerFileData(""); }} className="rounded-lg p-2 text-zinc-500 hover:bg-red-950/30 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                </div>
              ) : (
                <label className="relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-6 text-center hover:border-blue-500/40">
                  <UploadCloud className="mb-2 h-7 w-7 text-zinc-600" /><span className="text-xs text-zinc-400">Upload JPG, PNG, PDF, ZIP, AI, PSD or CDR</span><small className="mt-1 text-[10px] text-zinc-600">Maximum 12 MB in local mode</small>
                  <input type="file" onChange={handleFileUpload} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </label>
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Workflow</h3>
              <div className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800/60 bg-zinc-950/40 p-3">
                <p className="text-[10px] leading-relaxed text-zinc-500">
                  Current local date and time are added automatically. For an older job, change them manually below.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setDate(formatLocalDate(now));
                    setTime(formatLocalTime(now));
                  }}
                  className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-[10px] font-semibold text-blue-300 hover:border-blue-500/50"
                >
                  Use Current
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[11px] text-zinc-500">Job Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white" required /></label>
                <label className="text-[11px] text-zinc-500">Entry Time<input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white" required /></label>
                <label className="text-[11px] text-zinc-500">Due Date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white" /></label>
                <label className="text-[11px] text-zinc-500">Design Status<select value={designStatus} onChange={(event) => setDesignStatus(event.target.value as DesignStatus)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"><option value="pending">Pending</option><option value="designing">Designing</option><option value="printing">Printing</option><option value="ready">Ready</option><option value="delivered">Delivered</option></select></label>
              </div>
              <label className="block text-[11px] text-zinc-500">Delivery Status<select value={deliveryStatus} onChange={(event) => setDeliveryStatus(event.target.value as DeliveryStatus)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"><option value="pending">Pending</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option></select></label>
            </div>
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
          <div className="space-y-5 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-5">
            <h3 className="border-b border-zinc-800/60 pb-3 text-sm font-semibold uppercase tracking-wide text-white">Checkout & Financials</h3>
            <div className="space-y-3 text-xs text-zinc-400">
              <div className="flex justify-between"><span>Sub Total</span><strong className="font-mono text-zinc-200">{formatLKR(subTotal)}</strong></div>
              <label className="flex items-center justify-between"><span>Discount (Rs.)</span><input type="number" min="0" value={discount || ""} onChange={(event) => setDiscount(Math.max(0, Number(event.target.value)))} className="w-28 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-right font-mono text-xs text-white" /></label>
              <div className="border-t border-zinc-800/60" />
              <div className="flex justify-between text-sm"><strong className="text-white">Grand Total</strong><strong className="font-mono text-white">{formatLKR(totalBeforeCredits)}</strong></div>
            </div>

            {selectedCustomer && availableCredit > 0 && (
              <div className="space-y-3 rounded-xl border border-blue-900/30 bg-blue-950/20 p-3.5">
                <div className="flex justify-between text-[11px] text-blue-300"><span>Available Credit</span><strong>{formatLKR(availableCredit)}</strong></div>
                <div className="flex items-center justify-between text-[10px] text-zinc-400"><span>Auto Apply Credit</span><button type="button" onClick={() => setApplyCredit((value) => !value)} className={`rounded-lg px-3 py-1.5 font-semibold ${applyCredit ? "bg-blue-600 text-white" : "bg-zinc-950 text-zinc-400"}`}>{applyCredit ? "Auto Applied" : "Disabled"}</button></div>
                {applyCredit && <div className="flex justify-between text-[10px] text-blue-300"><span>Credit Used</span><strong>-{formatLKR(actualCreditUsed)}</strong></div>}
              </div>
            )}

            <div className="flex justify-between rounded-xl border border-zinc-800/50 bg-zinc-950/50 p-3 text-xs"><span className="text-zinc-400">Amount Payable</span><strong className="font-mono text-white">{formatLKR(amountPayable)}</strong></div>

            <label className="block text-xs text-zinc-400">Customer Paid (Rs.)<div className="relative mt-2"><Coins className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" /><input type="number" min="0" step="0.01" value={paidAmount || ""} onChange={(event) => setPaidAmount(Math.max(0, Number(event.target.value)))} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-4 text-right font-mono text-xs text-white outline-none focus:border-blue-500" /></div></label>

            {extraAmount > 0 && (
              <div className="space-y-3 rounded-xl border border-green-900/30 bg-green-950/20 p-4">
                <div className="flex justify-between text-xs text-green-400"><span>Extra Amount</span><strong>{formatLKR(extraAmount)}</strong></div>
                <select value={extraHandling || ""} onChange={(event) => setExtraHandling(event.target.value as ExtraHandling)} className="w-full rounded-xl border border-green-900/40 bg-zinc-950 px-3 py-2 text-xs text-white"><option value="">Choose handling</option><option value="credit">Customer Credit / Next Job</option><option value="handedBack">Returned to Customer</option><option value="bonus">Business Bonus</option><option value="hold">Advance Payment / Hold</option></select>
              </div>
            )}

            {balanceDue > 0 && <div className="flex justify-between rounded-xl border border-red-900/30 bg-red-950/10 px-4 py-3 text-xs text-red-400"><span>Balance Due</span><strong>{formatLKR(balanceDue)}</strong></div>}

            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-xs font-semibold text-white hover:bg-blue-500"><CheckCircle className="h-4 w-4" /> {activeInvoiceToEdit ? "Update Job / Invoice" : t.saveJob}</button>
          </div>
        </aside>
      </form>

      {showQuickCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between"><div><h3 className="text-base font-semibold text-white">Quick Add Customer</h3><p className="text-[10px] text-zinc-500">Customer name is required. Phone number is optional.</p></div><button type="button" onClick={() => setShowQuickCust(false)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-900 hover:text-white"><X className="h-4 w-4" /></button></div>
            <input autoFocus value={quickCustName} onChange={(event) => setQuickCustName(event.target.value)} placeholder="Customer name" className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs text-white outline-none focus:border-blue-500" />
            <input value={quickCustPhone} onChange={(event) => setQuickCustPhone(event.target.value)} placeholder="Phone / WhatsApp number (optional)" className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs text-white outline-none focus:border-blue-500" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowQuickCust(false)} className="rounded-xl border border-zinc-800 px-4 py-2 text-xs text-zinc-400">Cancel</button><button type="button" onClick={handleQuickCustomerSave} disabled={!quickCustName.trim()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"><Plus className="h-4 w-4" /> Save Customer</button></div>
          </div>
        </div>
      )}

    </div>
  );
}
