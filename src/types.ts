/**
 * UDN Graphic & Printing ERP - System Types
 */

export interface CompanyProfile {
  logoUrl: string; // Base64 or URL
  companyName: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
}

export type AppLanguage = "en" | "si";
export type AppTheme = "dark" | "light" | "system" | "glassmorphism";
export type InvoicePrintTheme = "premium" | "inkSaver" | "minimal";
export type InvoiceLayoutDesign =
  "classicV6" | "modernSplit" | "boldHeader" | "cleanBoxed";

export interface InvoiceCustomFont {
  id: string;
  name: string;
  family: string;
  dataUrl: string;
  format: "truetype" | "opentype";
}

export type InvoiceTextGroup =
  | "companyName"
  | "companyAddress"
  | "companyPhone"
  | "companyEmail"
  | "invoiceTitle"
  | "invoiceNumberLabel"
  | "invoiceNumberValue"
  | "dateLabel"
  | "dateValue"
  | "customerSectionTitle"
  | "customerNameLabel"
  | "customerNameValue"
  | "customerPhoneLabel"
  | "customerPhoneValue"
  | "itemsHeader"
  | "itemNumber"
  | "serviceName"
  | "itemDescription"
  | "quantity"
  | "unitPrice"
  | "amount"
  | "extraPayment"
  | "subtotalLabel"
  | "subtotalValue"
  | "discountLabel"
  | "discountValue"
  | "grandTotalLabel"
  | "grandTotalValue"
  | "paidLabel"
  | "paidValue"
  | "balanceLabel"
  | "balanceValue"
  | "footer"
  | "thankYou"
  | "signature";

export interface InvoiceTextStyle {
  fontFamily: string;
  sizePt: number;
  weight: number;
  italic?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
  color?: string;
}

export interface InvoiceDesignSettings {
  layoutDesign: InvoiceLayoutDesign;
  theme: InvoicePrintTheme;
  logoWidthMm: number;
  logoHeightMm: number;
  logoOffsetXmm: number;
  logoOffsetYmm: number;
  keepLogoAspectRatio: boolean;
  barcodeWidthPercent: number;
  barcodeHeightMm: number;
  qrSizeMm: number;
  showThankYou: boolean;

  /** Optional logo used only on invoices, PDF, print and invoice sharing. */
  invoiceLogoUrl?: string;

  companyFontFamily: string;
  companyFontSizePt: number;
  companyFontWeight: number;

  headerFontFamily: string;
  headerFontSizePt: number;
  headerFontWeight: number;

  labelFontFamily: string;
  labelFontSizePt: number;
  labelFontWeight: number;

  valueFontFamily: string;
  valueFontSizePt: number;
  valueFontWeight: number;

  footerFontFamily: string;
  footerFontSizePt: number;
  footerFontWeight: number;

  thankYouFontFamily: string;
  thankYouFontSizePt: number;
  thankYouFontWeight: number;

  customFonts: InvoiceCustomFont[];
  /** Fine-grained typography groups. Missing groups automatically inherit legacy font settings. */
  textStyles?: Partial<Record<InvoiceTextGroup, InvoiceTextStyle>>;
  favoriteFontGroups?: InvoiceTextGroup[];
}

export interface SystemSettings {
  language: AppLanguage;
  theme: AppTheme;
  autoBackup: boolean;
  lowStockAlertThreshold: number;
  invoiceDesign?: InvoiceDesignSettings;
}

export interface Product {
  id: string;
  name: string;
  purchasePrice: number;
  costPrice?: number; // alias
  sellingPrice: number;
  unit: string;
  stockQuantity?: number; // from ProductsServices
}

export type ServiceCategory =
  | "banner"
  | "sticker"
  | "photoPrint"
  | "flexPrint"
  | "visitingCard"
  | "frame"
  | "documentPrint"
  | "lamination"
  | "binding"
  | "designOnly"
  | "typeSetting"
  | "other";

export type ServiceMaterialType =
  | "paper"
  | "sticker"
  | "photoPaper"
  | "banner"
  | "vinyl"
  | "canvas"
  | "frame"
  | "other";

export type ServiceMode =
  "designOnly" | "printing" | "designAndPrinting" | "typeSetting";
export type ServiceType = "standard" | "multiMaterial" | "smartBook";
export type SmartBookSize = "A6" | "A5" | "A4";
export type SmartPrintType = "bw" | "color";
export type SmartPrintSideSupport =
  "singleOnly" | "doubleOnly" | "singleAndDouble";

/** Legacy key retained for saved-data compatibility; this now powers the generic Smart Print Builder. */
export interface SmartBookConfig {
  supportedSizes: SmartBookSize[];
  supportedPrintTypes: SmartPrintType[];
  printSideSupport: SmartPrintSideSupport;
  paperMaterialId: string;
  bwSingleServiceId: string;
  colorSingleServiceId: string;
  bwDoubleServiceId?: string;
  colorDoubleServiceId?: string;
  /** Kept only for older saved records. New builders start with a zero runtime design charge. */
  defaultDesignCharge?: number;
}
export type DesignFileFormat =
  "PSD" | "PDF" | "TIFF" | "AI" | "CDR" | "SVG" | "PNG" | "JPG" | "DOCX";

export interface ServiceMaterialAllocation {
  materialId: string;
  materialName?: string;
  usagePerUnit: number;
}

export interface Service {
  id: string;
  name: string;
  sizeSpec: string; // e.g., "2x3 ft", "A4", etc.
  defaultPrice: number;
  description: string;
  status: "active" | "inactive";
  category?: ServiceCategory;
  serviceMode?: ServiceMode;
  serviceType?: ServiceType;
  smartBookConfig?: SmartBookConfig;
  outputFormats?: DesignFileFormat[];
  typeSettingLanguages?: string[];
  /** Only services using paper that can print both faces should enable this. */
  supportsDoubleSide?: boolean;
  /** Price used when Single Side is selected. Falls back to defaultPrice. */
  singleSidePrice?: number;
  /** Price used when Double Side is selected. */
  doubleSidePrice?: number;
  materialType?: ServiceMaterialType;
  usesInventory?: boolean;
  linkedMaterialId?: string;
  /** Physical material units consumed per job quantity. Single and double side both use one sheet per copy. */
  stockUsagePerUnit?: number;
  /** Materials consumed by one unit of this service. Supports frame + print and other combined services. */
  materialAllocations?: ServiceMaterialAllocation[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  /** Optional WhatsApp number. Falls back to phone when omitted. */
  whatsapp?: string;
  address: string;
  /** Legacy optional field retained for backward compatibility. */
  email?: string;
  notes: string;
  creditBalance: number; // Option 2: Active credit balance
  pendingCredit: number; // Option 3: Held for later decision
}

export interface CreditLedgerEntry {
  id: string;
  customerId: string;
  date: string;
  invoiceNo: string;
  creditAdded: number;
  creditUsed: number;
  balance: number;
  notes: string;
}

export type StockMovementType =
  | "opening"
  | "purchase"
  | "jobUsage"
  | "manualAdd"
  | "manualRemove"
  | "jobRestore"
  | "jobRededuct"
  | "wastage";

export interface StockMovement {
  id: string;
  materialId: string;
  materialName: string;
  type: StockMovementType;
  date: string;
  time: string;
  quantityIn: number;
  quantityOut: number;
  balanceAfter: number;
  unitCost?: number;
  referenceId?: string;
  notes?: string;
}

export interface RawMaterial {
  id: string;
  purchaseDate?: string;
  materialName?: string;
  name?: string; // from RawMaterialsList
  unit?: string; // from RawMaterialsList
  unitCost?: number; // from RawMaterialsList
  threshold?: number; // from RawMaterialsList
  supplier?: string;
  category?: string;
  /** Whether this material can be printed on one side only or both sides. */
  printSideSupport?: "single" | "singleAndDouble";
  status?: "active" | "archived";
  createdAt?: string;
  updatedAt?: string;
  quantity: number;
  unitPrice?: number;
  totalPrice?: number;
  notes?: string;
  invoiceFileName?: string;
  invoiceFileData?: string; // Base64 representation
}

export interface PurchaseLog {
  id: string;
  materialId: string;
  materialName: string;
  date: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  invoiceFileName?: string;
  invoiceFileUrl?: string;
  supplier?: string;
}

export interface MaterialWastage {
  id: string;
  materialId: string;
  materialName: string;
  date: string;
  time: string;
  quantity: number;
  unitCost: number;
  totalLoss: number;
  reason: string;
  referenceId?: string;
  notes?: string;
}

export interface JobItemSpecification {
  width?: string;
  height?: string;
  diameter?: string;
  measurementUnit?: "ft" | "inch" | "mm" | "cm";
  material?: string;
  finish?: string;
  shape?: "rectangle" | "round";
  paperType?: string;
  printSide?: "single" | "double";
  lamination?: string;
  cutType?: string;
  frameType?: string;
  frameColour?: string;
  eyelets?: boolean;
  pocket?: boolean;
  welding?: boolean;
  notes?: string;
  bookSize?: SmartBookSize;
  pagesPerBook?: number;
  bookQuantity?: number;
  bookPrintType?: "bw" | "color";
  designCharge?: number;
  calculatedA4Sheets?: number;
}

export interface JobMaterialAllocation {
  materialId: string;
  materialName: string;
  usagePerUnit: number;
}

export interface JobItem {
  serviceId?: string;
  productId?: string;
  /** Material selected from Stock Management for this job line. */
  stockMaterialId?: string;
  stockMaterialName?: string;
  /** Stock quantity consumed per one job quantity. */
  stockUsagePerUnit?: number;
  /** Exact material recipe copied from the selected service when the row is created. */
  materialAllocations?: JobMaterialAllocation[];
  name: string;
  description: string;
  unitPrice: number;
  quantity: number;
  amount: number;
  /** Optional one-time manual charge for custom work on this job line. */
  extraWorkChargeEnabled?: boolean;
  extraWorkCharge?: number;
  serviceCategory?: ServiceCategory;
  specifications?: JobItemSpecification;
}

export interface PdfJobAttachment {
  fileName: string;
  fileUrl: string;
  fileSize?: number;
  /** Total source pages before exclusions. */
  pageCount: number;
  /** Optional excluded-page expression such as 1-5,8,12,15-20. */
  excludePages?: string;
  /** Blank pages are tracked separately and are not billed. */
  blankPages?: string;
  excludedPageCount?: number;
  blankPageCount?: number;
  printablePageCount?: number;
  /** Distinguishes uploaded PDFs from calculator-only manual jobs. */
  sourceMode?: "pdf" | "manual";
  copies: number;
  printMode: "single" | "double";
  serviceId?: string;
  singleSidePrice: number;
  doubleSidePrice: number;
  /** Physical double-sided sheets across all copies. */
  doubleSheets?: number;
  /** Physical single-sided sheets across all copies. */
  singleSheets?: number;
  paperSheets: number;
  lineTotal: number;
}

export type DesignStatus =
  "pending" | "designing" | "printing" | "ready" | "delivered";
export type DeliveryStatus = "pending" | "shipped" | "delivered";
export type ExtraHandling = "bonus" | "credit" | "hold" | "handedBack" | null;

export interface Invoice {
  id: string; // e.g. "INV-0001"
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  customerId: string;
  customerName: string; // Cached for easy lookup/display
  customerPhone: string; // Cached
  items: JobItem[];
  subTotal: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number; // GrandTotal - PaidAmount. If positive, it is outstanding.
  extraAmount: number; // PaidAmount - GrandTotal. If positive, extra handling applies.
  extraAmountHandling: ExtraHandling;
  /** Customer credit consumed by this invoice, stored for safe VOID reversal. */
  creditUsed?: number;
  customerCreditBefore?: number;
  customerCreditAfter?: number;
  /** Portion of an overpayment used to settle older outstanding invoices. */
  extraAppliedToOutstanding?: number;
  /** Remaining overpayment stored as usable customer credit. */
  extraCreditedAmount?: number;
  /** Allocation details used to reverse/edit the transaction safely. */
  extraSettlementAllocations?: Array<{
    invoiceId: string;
    amount: number;
  }>;
  designStatus: DesignStatus;
  deliveryStatus: DeliveryStatus;
  dueDate: string;
  deliveryDate?: string;
  customerFileUrl?: string; // File uploaded by customer
  customerFileName?: string;
  /** Multiple source PDFs saved by the Smart PDF Print Calculator. */
  customerFiles?: PdfJobAttachment[];
  qrCodeData?: string; // Custom QR code data url or string
  /** Exact material quantities deducted when this job was saved. */
  stockUsageAllocations?: Array<{
    materialId: string;
    materialName: string;
    quantity: number;
    serviceId?: string;
    itemName: string;
    /** Unit cost frozen when the invoice is saved. */
    unitCost?: number;
    /** quantity × frozen unit cost. */
    totalCost?: number;
  }>;
  /** Actual material cost frozen when this invoice is saved. */
  materialCost?: number;
  /** grandTotal - materialCost. */
  grossProfit?: number;
  /** Gross profit as a percentage of grandTotal. */
  profitMarginPercent?: number;
  /** Timestamp of the latest cost snapshot calculation. */
  costCalculatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedReason?: string;
  /** Professional audit status for reversed invoices. */
  voidedAt?: string;
  voidReason?: string;
  voidedBy?: string;
}

export type ExpenseCategory =
  | "Business Expense"
  | "Internet / Communication"
  | "Personal Withdrawal"
  | "Material Wastage"
  | "Stock Purchase"
  | "Rent"
  | "Utilities"
  | "Salaries"
  | "Transport"
  | "Other";

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory | string;
  description: string;
  amount: number;
  notes?: string;
  /** Personal withdrawals affect cash balance but are excluded from operating profit. */
  affectsProfit?: boolean;
  sourceType?: "manual" | "purchase" | "wastage" | "system";
}

export type OtherIncomeCategory =
  | "Scrap Sale"
  | "Delivery Charge"
  | "Design Charge"
  | "Supplier Refund"
  | "Bank Interest"
  | "Other";

export type PaymentMethod = "Cash" | "Bank" | "Card" | "Online Transfer";

export interface Income {
  id: string;
  date: string;
  source: string;
  category?: string; // alias/tag used in finance console
  description: string;
  amount: number;
  paymentMethod?: PaymentMethod | string;
  notes?: string;
  attachmentName?: string;
  attachmentData?: string;
  sourceType?: "invoice" | "payment" | "other" | "system";
  /** Invoice or transaction reference used for safe reversal. */
  referenceId?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  details: string;
}

export interface EmergencyReserveSettings {
  enabled: boolean;
  reserveRatePercent: number;
  lastProcessedDate?: string;
}

export type EmergencyReserveEntryType = "dailyReserve" | "manualRelease";

export interface EmergencyReserveEntry {
  id: string;
  date: string;
  time: string;
  type: EmergencyReserveEntryType;
  cashReceived: number;
  reserveAmount: number;
  reserveRatePercent: number;
  balanceAfter: number;
  reason?: string;
  processedIncomeIds?: string[];
}


export type SystemHealthStatus = "healthy" | "warning" | "error";

export interface SystemHealthCheck {
  id: string;
  name: string;
  status: SystemHealthStatus;
  message: string;
  details?: string;
}

export interface SystemHealthSnapshot {
  overallScore: number;
  healthyCount: number;
  warningCount: number;
  errorCount: number;
  totalCount: number;
  lastScanAt: string;
  checks: SystemHealthCheck[];
}

export type DiagnosticsStatus = "excellent" | "good" | "warning" | "critical";

export interface DiagnosticsIssue {
  id: string;
  category: "performance" | "storage" | "data" | "browser";
  severity: "info" | "warning" | "error";
  title: string;
  message: string;
}

export interface ERPDiagnosticsSnapshot {
  performanceScore: number;
  status: DiagnosticsStatus;
  startupTimeMs: number;
  memoryUsedMb: number | null;
  memoryLimitMb: number | null;
  storageUsedKb: number;
  totalRecords: number;
  brokenRecords: number;
  duplicateIds: number;
  online: boolean;
  generatedAt: string;
  issues: DiagnosticsIssue[];
}

export interface ERPDataState {
  companyProfile: CompanyProfile;
  settings: SystemSettings;
  adminPasswordHash: string; // Managed securely
  products: Product[];
  services: Service[];
  customers: Customer[];
  creditLedgers: CreditLedgerEntry[];
  rawMaterials: RawMaterial[];
  purchaseLogs?: PurchaseLog[]; // Track raw material purchase records
  stockMovements?: StockMovement[];
  materialWastages?: MaterialWastage[];
  invoices: Invoice[];
  expenses: Expense[];
  incomes: Income[];
  emergencyReserveSettings?: EmergencyReserveSettings;
  emergencyReserveEntries?: EmergencyReserveEntry[];
  activityLogs: ActivityLog[];
  openingBalance?: number;
  /** Date from which opening balance and finance calculations begin. */
  openingBalanceDate?: string;
}
