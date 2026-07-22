import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Settings,
  UploadCloud,
  Lock,
  Database,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  Building,
  Image as ImageIcon,
  SlidersHorizontal,
  Save,
  Type,
  Trash2,
  FileDown,
  FileUp,
  RotateCcw,
  AlertTriangle,
  Activity,
  Wifi,
  Clock3,
  Gauge,
  HardDrive,
  Cpu,
  FileWarning,
  ClipboardCheck,
  Zap,
} from "lucide-react";
import {
  CompanyProfile,
  AppLanguage,
  SystemSettings,
  InvoiceDesignSettings,
  InvoicePrintTheme,
  InvoiceCustomFont,
  InvoiceLayoutDesign,
  InvoiceTextGroup,
  InvoiceTextStyle,
  Invoice,
  SystemHealthSnapshot,
  ERPDiagnosticsSnapshot,
} from "../types";
import { translations } from "../translations";
import InvoiceA6 from "./InvoiceA6";

type PreviewSection =
  | "company"
  | "header"
  | "customer"
  | "items"
  | "totals"
  | "footer"
  | "full";
interface SettingsPanelProps {
  language: AppLanguage;
  companyProfile: CompanyProfile;
  systemSettings: SystemSettings;
  onUpdateProfile: (profile: CompanyProfile) => void;
  onUpdateInvoiceDesign: (settings: InvoiceDesignSettings) => void;
  onUpdatePassword: (currentPass: string, newPass: string) => Promise<boolean>;
  onBackupDatabase: () => void;
  onResetDatabase: (type: "empty" | "demo") => void;
  onLogAction: (action: string, details: string) => void;
  lastSavedInvoice?: Invoice | null;
  healthSnapshot: SystemHealthSnapshot;
  diagnosticsSnapshot: ERPDiagnosticsSnapshot;
}


const INVOICE_FONT_GROUPS: Array<{ id: InvoiceTextGroup; label: string; section: PreviewSection }> = [
  { id: "companyName", label: "Company Name", section: "company" },
  { id: "companyAddress", label: "Company Address", section: "company" },
  { id: "companyPhone", label: "Company Phone", section: "company" },
  { id: "companyEmail", label: "Company Email", section: "company" },
  { id: "invoiceTitle", label: "Invoice Title", section: "header" },
  { id: "invoiceNumberLabel", label: "Invoice Number Label", section: "header" },
  { id: "invoiceNumberValue", label: "Invoice Number Value", section: "header" },
  { id: "dateLabel", label: "Date / Time Label", section: "header" },
  { id: "dateValue", label: "Date / Time Value", section: "header" },
  { id: "customerSectionTitle", label: "Customer Section Title", section: "customer" },
  { id: "customerNameLabel", label: "Customer Name Label", section: "customer" },
  { id: "customerNameValue", label: "Customer Name Value", section: "customer" },
  { id: "customerPhoneLabel", label: "Customer Phone Label", section: "customer" },
  { id: "customerPhoneValue", label: "Customer Phone Value", section: "customer" },
  { id: "itemsHeader", label: "Items Table Header", section: "items" },
  { id: "itemNumber", label: "Item Number", section: "items" },
  { id: "serviceName", label: "Service Name", section: "items" },
  { id: "itemDescription", label: "Item Description", section: "items" },
  { id: "quantity", label: "Quantity", section: "items" },
  { id: "unitPrice", label: "Unit Price", section: "items" },
  { id: "amount", label: "Amount", section: "items" },
  { id: "extraPayment", label: "Extra Payment Details", section: "totals" },
  { id: "subtotalLabel", label: "Subtotal Label", section: "totals" },
  { id: "subtotalValue", label: "Subtotal Value", section: "totals" },
  { id: "discountLabel", label: "Discount Label", section: "totals" },
  { id: "discountValue", label: "Discount Value", section: "totals" },
  { id: "grandTotalLabel", label: "Grand Total Label", section: "totals" },
  { id: "grandTotalValue", label: "Grand Total Value", section: "totals" },
  { id: "paidLabel", label: "Paid Label", section: "totals" },
  { id: "paidValue", label: "Paid Value", section: "totals" },
  { id: "balanceLabel", label: "Balance Label", section: "totals" },
  { id: "balanceValue", label: "Balance Value", section: "totals" },
  { id: "footer", label: "Footer", section: "footer" },
  { id: "thankYou", label: "Thank You", section: "footer" },
  { id: "signature", label: "Signature", section: "footer" },
];

export default function SettingsPanel({
  language,
  companyProfile,
  systemSettings,
  onUpdateProfile,
  onUpdateInvoiceDesign,
  onUpdatePassword,
  onBackupDatabase,
  onResetDatabase,
  onLogAction,
  lastSavedInvoice,
  healthSnapshot,
  diagnosticsSnapshot,
}: SettingsPanelProps) {
  const t = translations[language];
  const [healthScanAt, setHealthScanAt] = useState(healthSnapshot.lastScanAt);
  const [isScanningHealth, setIsScanningHealth] = useState(false);
  const [diagnosticsScanAt, setDiagnosticsScanAt] = useState(diagnosticsSnapshot.generatedAt);
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState(false);

  useEffect(() => {
    setHealthScanAt(healthSnapshot.lastScanAt);
  }, [healthSnapshot.lastScanAt]);

  useEffect(() => {
    setDiagnosticsScanAt(diagnosticsSnapshot.generatedAt);
  }, [diagnosticsSnapshot.generatedAt]);

  const refreshHealthScan = () => {
    setIsScanningHealth(true);
    window.setTimeout(() => {
      setHealthScanAt(new Date().toISOString());
      setIsScanningHealth(false);
    }, 450);
  };

  const runDiagnostics = () => {
    setIsRunningDiagnostics(true);
    window.setTimeout(() => {
      setDiagnosticsScanAt(new Date().toISOString());
      setIsRunningDiagnostics(false);
    }, 500);
  };

  const downloadDiagnosticsReport = () => {
    const report = {
      product: "UDN Graphic & Printing ERP",
      diagnostics: diagnosticsSnapshot,
      health: healthSnapshot,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `UDN_ERP_DIAGNOSTICS_${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };


  // Profile forms
  const [compName, setCompName] = useState(companyProfile.companyName);
  const [compOwner, setCompOwner] = useState(companyProfile.ownerName);
  const [compPhone, setCompPhone] = useState(companyProfile.phone);
  const [compWa, setCompWa] = useState(companyProfile.whatsapp);
  const [compEmail, setCompEmail] = useState(companyProfile.email);
  const [compAddress, setCompAddress] = useState(companyProfile.address);
  const [logoData, setLogoData] = useState(companyProfile.logoUrl || "");
  const [logoName, setLogoName] = useState("");

  const defaultInvoiceDesign: InvoiceDesignSettings = {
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

  const [invoiceDesign, setInvoiceDesign] =
    useState<InvoiceDesignSettings>({
      ...defaultInvoiceDesign,
      ...(systemSettings.invoiceDesign || {}),
    });
  const [invoiceDesignSuccess, setInvoiceDesignSuccess] = useState(false);

  // Keep the editor synchronized with the persisted server state after refresh/SSE updates.
  useEffect(() => {
    setInvoiceDesign({
      ...defaultInvoiceDesign,
      ...(systemSettings.invoiceDesign || {}),
      customFonts: systemSettings.invoiceDesign?.customFonts || [],
    });
  }, [systemSettings.invoiceDesign]);
  const [invoiceSettingsMessage, setInvoiceSettingsMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  // Only the complete invoice preview is shown. Section preview modes were intentionally removed.
  const [previewSection] = useState<PreviewSection>("full");
  const setPreviewSection = (_section: PreviewSection) => undefined;
  const [selectedFontGroup, setSelectedFontGroup] = useState<InvoiceTextGroup>("companyName");
  const layoutDesign: InvoiceLayoutDesign =
    invoiceDesign.layoutDesign || "classicV6";
  const previewInvoice = useMemo<Invoice>(() => lastSavedInvoice || ({
    id: "INV-PREVIEW",
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    customerId: "preview-customer",
    customerName: "Sample Customer",
    customerPhone: "077 123 4567",
    items: [{ id: "preview-item", name: "Photo Print & Frame", description: "8×10 glossy print", quantity: 1, unitPrice: 2500, amount: 2500 } as any],
    subTotal: 2500,
    discount: 0,
    grandTotal: 2500,
    paidAmount: 2500,
    balance: 0,
    extraAmount: 0,
    extraAmountHandling: null,
    designStatus: "delivered",
    deliveryStatus: "pending",
    dueDate: new Date().toISOString().slice(0, 10),
  } as Invoice), [lastSavedInvoice]);


  const layoutOptions: Array<{
    id: InvoiceLayoutDesign;
    name: string;
    note: string;
  }> = [
    { id: "classicV6", name: "Classic V6", note: "Current accepted design" },
    {
      id: "modernSplit",
      name: "Modern Split",
      note: "Clean two-column header",
    },
    { id: "boldHeader", name: "Bold Header", note: "Strong title and totals" },
    { id: "cleanBoxed", name: "Clean Boxed", note: "Simple bordered sections" },
  ];

  const builtInFonts = [
    "Arial",
    "Inter",
    "Space Grotesk",
    "JetBrains Mono",
    "Georgia",
    "Times New Roman",
    "Verdana",
    "Tahoma",
    "Trebuchet MS",
    "Courier New",
  ];

  const availableFonts = useMemo(
    () => [
      ...builtInFonts.map((family) => ({
        family,
        name: family,
        custom: false,
      })),
      ...(invoiceDesign.customFonts || []).map((font) => ({
        family: font.family,
        name: font.name,
        custom: true,
      })),
    ],
    [invoiceDesign.customFonts],
  );

  const customFontCss = (invoiceDesign.customFonts || [])
    .map(
      (font) =>
        `@font-face{font-family:"${font.family.replace(/"/g, "")}";src:url("${font.dataUrl}") format("${font.format}");font-style:normal;font-display:swap;}`,
    )
    .join("\n");

  const handleCustomFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isTtf = lowerName.endsWith(".ttf");
    const isOtf = lowerName.endsWith(".otf");

    if (!isTtf && !isOtf) {
      alert("Only TTF and OTF font files are supported.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      const safeBase = file.name
        .replace(/\.(ttf|otf)$/i, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "_");
      const family = `UDN_${safeBase}_${Date.now()}`;
      const customFont: InvoiceCustomFont = {
        id: `FONT-${Date.now()}`,
        name: file.name.replace(/\.(ttf|otf)$/i, ""),
        family,
        dataUrl: reader.result,
        format: isTtf ? "truetype" : "opentype",
      };

      setInvoiceDesign((current) => ({
        ...current,
        customFonts: [...(current.customFonts || []), customFont],
      }));
    };
    reader.readAsDataURL(file);
  };

  const removeCustomFont = (fontId: string) => {
    setInvoiceDesign((current) => {
      const font = (current.customFonts || []).find(
        (item) => item.id === fontId,
      );
      if (!font) return current;

      const fallback = "Arial";
      const replaceFamily = (family: string) =>
        family === font.family ? fallback : family;

      return {
        ...current,
        companyFontFamily: replaceFamily(current.companyFontFamily),
        headerFontFamily: replaceFamily(current.headerFontFamily),
        labelFontFamily: replaceFamily(current.labelFontFamily),
        valueFontFamily: replaceFamily(current.valueFontFamily),
        footerFontFamily: replaceFamily(current.footerFontFamily),
        thankYouFontFamily: replaceFamily(current.thankYouFontFamily),
        textStyles: Object.fromEntries(
          Object.entries(current.textStyles || {}).map(([key, style]) => [
            key,
            { ...((style || {}) as InvoiceTextStyle), fontFamily: replaceFamily((style as InvoiceTextStyle).fontFamily || fallback) },
          ]),
        ) as InvoiceDesignSettings["textStyles"],
        customFonts: (current.customFonts || []).filter(
          (item) => item.id !== fontId,
        ),
      };
    });
  };

  const legacyStyleForGroup = (group: InvoiceTextGroup): InvoiceTextStyle => {
    const companyGroups: InvoiceTextGroup[] = ["companyName", "companyAddress", "companyPhone", "companyEmail"];
    const headerGroups: InvoiceTextGroup[] = ["invoiceTitle", "invoiceNumberLabel", "invoiceNumberValue", "dateLabel", "dateValue"];
    const footerGroups: InvoiceTextGroup[] = ["footer", "signature"];
    const thankGroups: InvoiceTextGroup[] = ["thankYou"];
    const labelGroups: InvoiceTextGroup[] = ["customerSectionTitle", "customerNameLabel", "customerPhoneLabel", "itemsHeader", "subtotalLabel", "discountLabel", "grandTotalLabel", "paidLabel", "balanceLabel"];
    const source = companyGroups.includes(group)
      ? [invoiceDesign.companyFontFamily, invoiceDesign.companyFontSizePt, invoiceDesign.companyFontWeight]
      : headerGroups.includes(group)
        ? [invoiceDesign.headerFontFamily, invoiceDesign.headerFontSizePt, invoiceDesign.headerFontWeight]
        : footerGroups.includes(group)
          ? [invoiceDesign.footerFontFamily, invoiceDesign.footerFontSizePt, invoiceDesign.footerFontWeight]
          : thankGroups.includes(group)
            ? [invoiceDesign.thankYouFontFamily, invoiceDesign.thankYouFontSizePt, invoiceDesign.thankYouFontWeight]
            : labelGroups.includes(group)
              ? [invoiceDesign.labelFontFamily, invoiceDesign.labelFontSizePt, invoiceDesign.labelFontWeight]
              : [invoiceDesign.valueFontFamily, invoiceDesign.valueFontSizePt, invoiceDesign.valueFontWeight];
    return { fontFamily: String(source[0]), sizePt: Number(source[1]), weight: Number(source[2]), italic: false, letterSpacing: 0, lineHeight: 1.2, align: "left", uppercase: false, color: "#000000" };
  };

  const getFontGroupStyle = (group: InvoiceTextGroup): InvoiceTextStyle => ({
    ...legacyStyleForGroup(group),
    ...(invoiceDesign.textStyles?.[group] || {}),
  });

  const updateFontGroupStyle = (patch: Partial<InvoiceTextStyle>) => {
    setInvoiceDesign((current) => ({
      ...current,
      textStyles: {
        ...(current.textStyles || {}),
        [selectedFontGroup]: { ...getFontGroupStyle(selectedFontGroup), ...patch },
      },
    }));
  };


  const [resetConfirmType, setResetConfirmType] = useState<
    "empty" | "demo" | null
  >(null);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // Password forms
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [repeatPass, setRepeatPass] = useState("");
  const [passError, setPassError] = useState("");
  const [passSuccess, setPassSuccess] = useState(false);

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLogoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Invoice logo is stored separately from the main system/company logo.
  const handleInvoiceLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      window.alert("Please select a PNG, JPG, JPEG or WEBP image.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateInvoiceDesign("invoiceLogoUrl", reader.result);
        setPreviewSection("company");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Submit profile details
  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: CompanyProfile = {
      companyName: compName,
      ownerName: compOwner,
      phone: compPhone,
      whatsapp: compWa,
      email: compEmail,
      address: compAddress,
      logoUrl: logoData,
    };
    onUpdateProfile(payload);
    onLogAction(
      "Profile Updated",
      "Company contact, logo, and details updated inside central registry.",
    );
    setProfileSuccess(true);
    setTimeout(() => setProfileSuccess(false), 5000);
  };

  const updateInvoiceDesign = <K extends keyof InvoiceDesignSettings>(
    key: K,
    value: InvoiceDesignSettings[K],
  ) => {
    setInvoiceDesign((current) => ({ ...current, [key]: value }));
  };

  const handleResetInvoiceDesign = () => {
    const restored: InvoiceDesignSettings = {
      ...defaultInvoiceDesign,
      customFonts: [],
    };
    setInvoiceDesign(restored);
    onUpdateInvoiceDesign(restored);
    onLogAction(
      "Invoice Designer Reset",
      "Invoice design settings were restored to the approved Update 02 defaults.",
    );
    setInvoiceDesignSuccess(true);
    showInvoiceSettingsMessage(
      "success",
      "Invoice design reset to the approved default settings.",
    );
    window.setTimeout(() => setInvoiceDesignSuccess(false), 4000);
  };

  const handleInvoiceDesignSave = () => {
    onUpdateInvoiceDesign(invoiceDesign as InvoiceDesignSettings);
    onLogAction(
      "Invoice Designer Saved",
      `Saved ${layoutDesign} layout with ${invoiceDesign.theme} print theme, logo, fonts, barcode and QR settings.`,
    );
    setInvoiceDesignSuccess(true);
    setTimeout(() => setInvoiceDesignSuccess(false), 4000);
  };

  const showInvoiceSettingsMessage = (
    type: "success" | "error",
    text: string,
  ) => {
    setInvoiceSettingsMessage({ type, text });
    window.setTimeout(() => setInvoiceSettingsMessage(null), 5000);
  };

  const handleExportInvoiceSettings = () => {
    try {
      const backup = {
        fileType: "UDN_INVOICE_SETTINGS_BACKUP",
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: invoiceDesign,
      };

      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `UDN_INVOICE_SETTINGS_BACKUP_${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      onLogAction(
        "Invoice Settings Exported",
        "Invoice designer settings and installed custom fonts were exported as a backup file.",
      );
      showInvoiceSettingsMessage(
        "success",
        "Invoice settings backup exported successfully.",
      );
    } catch (error) {
      console.error("Invoice settings export failed", error);
      showInvoiceSettingsMessage(
        "error",
        "Could not export invoice settings. Please try again.",
      );
    }
  };

  const isInvoiceSettingsBackup = (value: unknown): value is Partial<InvoiceDesignSettings> => {
    if (!value || typeof value !== "object") return false;
    const candidate = value as Partial<InvoiceDesignSettings>;
    const validLayouts: InvoiceLayoutDesign[] = [
      "classicV6",
      "modernSplit",
      "boldHeader",
      "cleanBoxed",
    ];
    const validThemes: InvoicePrintTheme[] = ["premium", "inkSaver", "minimal"];

    return (
      (!candidate.layoutDesign || validLayouts.includes(candidate.layoutDesign)) &&
      (!candidate.theme || validThemes.includes(candidate.theme)) &&
      (!candidate.customFonts || Array.isArray(candidate.customFonts))
    );
  };

  const handleImportInvoiceSettings = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      showInvoiceSettingsMessage(
        "error",
        "Please select a valid UDN invoice settings JSON file.",
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (typeof reader.result !== "string") {
          throw new Error("The selected file could not be read.");
        }

        const parsed = JSON.parse(reader.result) as {
          fileType?: string;
          settings?: unknown;
        } | Partial<InvoiceDesignSettings>;

        const imported =
          typeof parsed === "object" && parsed !== null && "settings" in parsed
            ? parsed.settings
            : parsed;

        if (!isInvoiceSettingsBackup(imported)) {
          throw new Error("Invalid invoice settings backup format.");
        }

        const restored: InvoiceDesignSettings = {
          ...defaultInvoiceDesign,
          ...imported,
          customFonts: Array.isArray(imported.customFonts)
            ? imported.customFonts
            : [],
        };

        setInvoiceDesign(restored);
        onUpdateInvoiceDesign(restored);
        onLogAction(
          "Invoice Settings Imported",
          `Restored ${restored.layoutDesign} layout and ${restored.theme} theme from backup.`,
        );
        setInvoiceDesignSuccess(true);
        window.setTimeout(() => setInvoiceDesignSuccess(false), 4000);
        showInvoiceSettingsMessage(
          "success",
          "Invoice settings and custom fonts restored and saved successfully.",
        );
      } catch (error) {
        console.error("Invoice settings import failed", error);
        showInvoiceSettingsMessage(
          "error",
          error instanceof Error
            ? error.message
            : "Could not import invoice settings.",
        );
      }
    };
    reader.onerror = () =>
      showInvoiceSettingsMessage(
        "error",
        "Could not read the selected backup file.",
      );
    reader.readAsText(file);
  };

  // Submit password change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError("");
    setPassSuccess(false);

    if (!currentPass || !newPass || !repeatPass) {
      setPassError(t.requiredFields);
      return;
    }

    if (newPass !== repeatPass) {
      setPassError("Passwords do not match.");
      return;
    }

    const isOk = await onUpdatePassword(currentPass, newPass);
    if (isOk) {
      setPassSuccess(true);
      setCurrentPass("");
      setNewPass("");
      setRepeatPass("");
      onLogAction(
        "Password Altered",
        "Admin access password was successfully modified.",
      );
    } else {
      setPassError(t.authError);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in max-w-[1500px] mx-auto">
      <section className="lg:col-span-3 rounded-2xl border border-zinc-800/70 bg-zinc-900/45 p-5 shadow-xl shadow-black/10">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Activity className="h-5 w-5 text-blue-400" /> System Health Monitor
            </h3>
            <p className="mt-1 text-xs text-zinc-500">Automatic module, data-integrity and connection checks.</p>
          </div>
          <button type="button" onClick={refreshHealthScan} disabled={isScanningHealth}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${isScanningHealth ? "animate-spin" : ""}`} />
            {isScanningHealth ? "Scanning..." : "Refresh Health Scan"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 sm:col-span-2 xl:col-span-1">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Overall ERP Health</p>
            <div className="mt-2 flex items-end gap-2"><span className="text-4xl font-bold text-white">{healthSnapshot.overallScore}%</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${healthSnapshot.overallScore}%` }} /></div>
          </div>
          {[
            ["Healthy", healthSnapshot.healthyCount, "text-emerald-400", CheckCircle2],
            ["Warnings", healthSnapshot.warningCount, "text-amber-400", AlertTriangle],
            ["Errors", healthSnapshot.errorCount, "text-red-400", ShieldAlert],
            ["Modules", healthSnapshot.totalCount, "text-blue-400", Database],
          ].map(([label, value, color, Icon]: any) => (
            <div key={label} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
              <Icon className={`h-5 w-5 ${color}`} />
              <p className="mt-3 text-2xl font-bold text-white">{value}</p>
              <p className="text-[11px] text-zinc-500">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {healthSnapshot.checks.map((check) => {
            const healthy = check.status === "healthy";
            const warning = check.status === "warning";
            const Icon = healthy ? CheckCircle2 : warning ? AlertTriangle : ShieldAlert;
            return (
              <div key={check.id} className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/45 p-3">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${healthy ? "text-emerald-400" : warning ? "text-amber-400" : "text-red-400"}`} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><p className="truncate text-xs font-semibold text-zinc-100">{check.name}</p><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${healthy ? "bg-emerald-500/10 text-emerald-400" : warning ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400"}`}>{check.status}</span></div>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{check.message}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-800/70 pt-3 text-[10px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> Last scan: {new Date(healthScanAt).toLocaleString()}</span>
          <span className="inline-flex items-center gap-1.5"><Wifi className="h-3.5 w-3.5" /> Browser connection monitored</span>
          <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5" /> Duplicate IDs and required collections checked</span>
        </div>
      </section>

      <section className="lg:col-span-3 rounded-2xl border border-zinc-800/70 bg-zinc-900/45 p-5 shadow-xl shadow-black/10">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Gauge className="h-5 w-5 text-violet-400" /> ERP Performance & Diagnostics
            </h3>
            <p className="mt-1 text-xs text-zinc-500">Browser performance, storage use and broken-data checks.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadDiagnosticsReport}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950/60 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-900">
              <ClipboardCheck className="h-4 w-4" /> Download Report
            </button>
            <button type="button" onClick={runDiagnostics} disabled={isRunningDiagnostics}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-60">
              <RefreshCw className={`h-4 w-4 ${isRunningDiagnostics ? "animate-spin" : ""}`} />
              {isRunningDiagnostics ? "Running..." : "Run Diagnostics"}
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 sm:col-span-2 xl:col-span-1">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Performance Score</p>
            <div className="mt-2 flex items-end gap-2"><span className="text-4xl font-bold text-white">{diagnosticsSnapshot.performanceScore}</span><span className="mb-1 text-xs text-zinc-500">/100</span></div>
            <p className={`mt-2 text-[10px] font-bold uppercase ${diagnosticsSnapshot.status === "excellent" ? "text-emerald-400" : diagnosticsSnapshot.status === "good" ? "text-blue-400" : diagnosticsSnapshot.status === "warning" ? "text-amber-400" : "text-red-400"}`}>{diagnosticsSnapshot.status}</p>
          </div>
          {[
            ["Startup", `${diagnosticsSnapshot.startupTimeMs} ms`, Zap, "text-amber-400"],
            ["Memory", diagnosticsSnapshot.memoryUsedMb === null ? "Unavailable" : `${diagnosticsSnapshot.memoryUsedMb} MB`, Cpu, "text-cyan-400"],
            ["Storage", `${diagnosticsSnapshot.storageUsedKb} KB`, HardDrive, "text-blue-400"],
            ["Records", diagnosticsSnapshot.totalRecords, Database, "text-emerald-400"],
            ["Broken", diagnosticsSnapshot.brokenRecords, FileWarning, diagnosticsSnapshot.brokenRecords ? "text-red-400" : "text-zinc-400"],
          ].map(([label, value, Icon, color]: any) => (
            <div key={label} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
              <Icon className={`h-5 w-5 ${color}`} />
              <p className="mt-3 truncate text-xl font-bold text-white">{value}</p>
              <p className="text-[11px] text-zinc-500">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/45 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-zinc-200">Diagnostics Findings</p>
            <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-[10px] font-semibold text-zinc-400">{diagnosticsSnapshot.issues.length} issue{diagnosticsSnapshot.issues.length === 1 ? "" : "s"}</span>
          </div>
          {diagnosticsSnapshot.issues.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <p className="text-xs text-emerald-300">No performance, storage or data-integrity problems detected.</p>
            </div>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {diagnosticsSnapshot.issues.map((issue) => (
                <div key={issue.id} className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                  {issue.severity === "error" ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
                  <div><p className="text-xs font-semibold text-zinc-200">{issue.title}</p><p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{issue.message}</p></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-800/70 pt-3 text-[10px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> Last diagnostics: {new Date(diagnosticsScanAt).toLocaleString()}</span>
          <span className="inline-flex items-center gap-1.5"><Wifi className="h-3.5 w-3.5" /> {diagnosticsSnapshot.online ? "Online" : "Offline"}</span>
          <span className="inline-flex items-center gap-1.5"><FileWarning className="h-3.5 w-3.5" /> Duplicate IDs: {diagnosticsSnapshot.duplicateIds}</span>
        </div>
      </section>

      {/* LEFT: Profile & Logo Details Configuration (2 Cols span) */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
          <h3 className="text-md font-display font-semibold text-white mb-6 flex items-center">
            <Building className="w-5 h-5 text-blue-400 mr-2" />
            Company Details (Auto-Applied to Print Invoices)
          </h3>

          <form onSubmit={handleProfileSubmit} className="space-y-4 text-xs">
            {/* Logo upload row */}
            <div className="flex flex-col md:flex-row items-center gap-6 bg-zinc-950/40 p-4 rounded-xl border border-zinc-850">
              <div className="shrink-0">
                {logoData ? (
                  <img
                    src={logoData}
                    alt="Current Logo"
                    className="w-20 h-20 rounded-xl object-contain bg-zinc-900 border border-zinc-800"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-zinc-900 border border-dashed border-zinc-800 flex flex-col items-center justify-center text-zinc-600 text-[10px]">
                    <ImageIcon className="w-8 h-8 mb-1" /> No Logo
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2">
                <label className="block text-zinc-400">Company Logo *</label>
                <div className="border border-zinc-800 border-dashed rounded-xl p-3 flex items-center justify-center bg-zinc-950 relative hover:border-blue-500/30 transition-all">
                  <UploadCloud className="w-4 h-4 text-zinc-600 mr-2 shrink-0" />
                  <span className="text-zinc-500 font-medium truncate max-w-xs text-[10px]">
                    {logoName || "Choose JPG, PNG and attach logo"}
                  </span>
                  <input
                    type="file"
                    onChange={handleLogoUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                {logoData && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLogoData("");
                        setLogoName("");
                      }}
                      className="flex items-center justify-center gap-2 rounded-xl border border-red-900/40 bg-red-950/20 px-3 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-900/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove Logo
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-zinc-400 mb-2">
                  Company Business Name *
                </label>
                <input
                  type="text"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-2">
                  Proprietor / Owner Name *
                </label>
                <input
                  type="text"
                  value={compOwner}
                  onChange={(e) => setCompOwner(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-zinc-400 mb-2">
                  Telephone Hotline *
                </label>
                <input
                  type="text"
                  value={compPhone}
                  onChange={(e) => setCompPhone(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-2">
                  WhatsApp Direct Number
                </label>
                <input
                  type="text"
                  value={compWa}
                  onChange={(e) => setCompWa(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-2">
                  Contact Email Address
                </label>
                <input
                  type="email"
                  value={compEmail}
                  onChange={(e) => setCompEmail(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-2">
                Physical Shop Address *
              </label>
              <input
                type="text"
                value={compAddress}
                onChange={(e) => setCompAddress(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>

            {profileSuccess && (
              <div className="flex items-center space-x-1.5 text-green-400 bg-green-950/20 border border-green-900/40 p-2.5 rounded-lg text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {language === "si"
                    ? "සමාගම් තොරතුරු සාර්ථකව යාවත්කාලීන කරන ලදී!"
                    : "Company profile details successfully updated!"}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all font-semibold shadow-md cursor-pointer"
            >
              Save Company Profile
            </button>
          </form>
        </div>

        <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl space-y-6">
          <h3 className="text-md font-display font-semibold text-white flex items-center">
            <SlidersHorizontal className="w-5 h-5 text-blue-400 mr-2" />
            Invoice Designer
          </h3>

          <div className="grid grid-cols-1 xl:grid-cols-[0.9fr_1.1fr] gap-6">
            <div className="space-y-5 text-xs">
              <div>
                <label className="block text-zinc-400 mb-2">Print Theme</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    ["premium", "inkSaver", "minimal"] as InvoicePrintTheme[]
                  ).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => updateInvoiceDesign("theme", theme)}
                      className={`rounded-xl border px-2 py-2 font-semibold transition-all ${
                        invoiceDesign.theme === theme
                          ? "border-blue-500 bg-blue-600 text-white"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400"
                      }`}
                    >
                      {theme === "inkSaver"
                        ? "Ink Saver"
                        : theme[0].toUpperCase() + theme.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-2">
                  Invoice Layout Design
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {layoutOptions.map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      onClick={() => {
                        setInvoiceDesign((current) => ({
                          ...current,
                          layoutDesign: layout.id,
                        }));
                        setPreviewSection("header");
                      }}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        layoutDesign === layout.id
                          ? "border-blue-500 bg-blue-600/20 text-white"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <span className="block font-semibold">{layout.name}</span>
                      <span className="mt-1 block text-[10px] opacity-70">
                        {layout.note}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-zinc-500">
                  Classic V6 remains the default accepted invoice layout.
                </p>
              </div>

              <div
                className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
                onFocusCapture={() => setPreviewSection("company")}
                onClick={() => setPreviewSection("company")}
              >
                <div className="mb-4 flex items-center gap-2 text-white">
                  <SlidersHorizontal className="h-4 w-4 text-blue-400" />
                  <span className="font-semibold">Logo, Barcode & QR</span>
                </div>

                <div className="mb-5 rounded-xl border border-blue-900/40 bg-blue-950/10 p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-white p-2">
                      {invoiceDesign.invoiceLogoUrl ? (
                        <img
                          src={invoiceDesign.invoiceLogoUrl}
                          alt="Invoice logo"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="text-center text-[10px] font-semibold text-zinc-500">
                          No separate invoice logo
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white">Separate Invoice Logo</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                        This logo is used only on invoices. The system/sidebar company logo remains unchanged.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-blue-500">
                          <UploadCloud className="h-3.5 w-3.5" /> Upload Invoice Logo
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleInvoiceLogoUpload}
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </label>
                        {invoiceDesign.invoiceLogoUrl && (
                          <button
                            type="button"
                            onClick={() => updateInvoiceDesign("invoiceLogoUrl", "")}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-2 text-[10px] font-semibold text-red-400 hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove Invoice Logo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {[
                    ["Logo Width", "logoWidthMm", 10, 70, 1, "mm"],
                    ["Logo Height", "logoHeightMm", 6, 45, 1, "mm"],
                    ["Move Left / Right", "logoOffsetXmm", -10, 10, 0.5, "mm"],
                    ["Move Up / Down", "logoOffsetYmm", -10, 10, 0.5, "mm"],
                    ["Barcode Width", "barcodeWidthPercent", 30, 80, 1, "%"],
                    ["Barcode Height", "barcodeHeightMm", 3, 9, 0.5, "mm"],
                    ["WhatsApp QR Size", "qrSizeMm", 9, 18, 1, "mm"],
                  ].map(([label, key, min, max, step, unit]) => {
                    const settingKey = key as keyof InvoiceDesignSettings;
                    const value = invoiceDesign[settingKey] as number;
                    return (
                      <div key={String(key)}>
                        <div className="mb-2 flex items-center justify-between">
                          <label className="text-zinc-400">
                            {String(label)}
                          </label>
                          <span className="font-mono text-blue-300">
                            {value}
                            {String(unit)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Number(min)}
                          max={Number(max)}
                          step={Number(step)}
                          value={value}
                          onChange={(e) =>
                            updateInvoiceDesign(
                              settingKey,
                              Number(e.target.value) as never,
                            )
                          }
                          className="w-full accent-blue-500"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-zinc-300">
                    Keep Logo Ratio
                    <input
                      type="checkbox"
                      checked={invoiceDesign.keepLogoAspectRatio}
                      onChange={(e) =>
                        updateInvoiceDesign(
                          "keepLogoAspectRatio",
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 accent-blue-500"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-zinc-300">
                    Show Thank You
                    <input
                      type="checkbox"
                      checked={invoiceDesign.showThankYou}
                      onChange={(e) =>
                        updateInvoiceDesign("showThankYou", e.target.checked)
                      }
                      className="h-4 w-4 accent-blue-500"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                <div className="mb-4 flex items-center gap-2 text-white">
                  <Type className="h-4 w-4 text-blue-400" />
                  <span className="font-semibold">Invoice Font Manager Pro</span>
                </div>

                <div className="mb-4 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 p-3">
                  <label className="flex cursor-pointer items-center justify-center gap-2 text-zinc-300">
                    <UploadCloud className="h-4 w-4 text-blue-400" />
                    <span>Install TTF / OTF Font</span>
                    <input type="file" accept=".ttf,.otf,font/ttf,font/otf" onChange={handleCustomFontUpload} className="hidden" />
                  </label>
                </div>

                {(invoiceDesign.customFonts || []).length > 0 && (
                  <div className="mb-4 space-y-2">
                    {(invoiceDesign.customFonts || []).map((font) => (
                      <div key={font.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                        <span className="truncate text-zinc-300">{font.name}</span>
                        <button type="button" onClick={() => removeCustomFont(font.id)} className="rounded-md p-1.5 text-red-400 hover:bg-red-950/40"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mb-4 rounded-xl border border-blue-900/50 bg-blue-950/20 p-3 text-xs text-blue-200">
                  Click any text directly inside the Full Invoice Preview. The selected text will be outlined in blue, and its font controls will appear here. Changes remain preview-only until you press Save Preview Settings.
                </div>

                {(() => { const style = getFontGroupStyle(selectedFontGroup); const selected = INVOICE_FONT_GROUPS.find((group) => group.id === selectedFontGroup); return (
                  <div className="rounded-xl border border-blue-900/50 bg-blue-950/10 p-4">
                    <div className="mb-3"><p className="text-[10px] uppercase tracking-wider text-blue-400">Selected preview text</p><p className="font-semibold text-white">{selected?.label}</p></div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="text-[10px] text-zinc-500">Font<select value={style.fontFamily} onChange={(e) => updateFontGroupStyle({ fontFamily: e.target.value })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200">{availableFonts.map((font) => <option key={font.family} value={font.family}>{font.name}{font.custom ? " (Installed)" : ""}</option>)}</select></label>
                      <label className="text-[10px] text-zinc-500">Size<input type="number" min="4" max="28" step="0.5" value={style.sizePt} onChange={(e) => updateFontGroupStyle({ sizePt: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200" /></label>
                      <label className="text-[10px] text-zinc-500">Weight<select value={style.weight} onChange={(e) => updateFontGroupStyle({ weight: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200"><option value={400}>Regular</option><option value={500}>Medium</option><option value={600}>Semi Bold</option><option value={700}>Bold</option><option value={800}>Extra Bold</option><option value={900}>Black</option></select></label>
                      <label className="text-[10px] text-zinc-500">Letter spacing<input type="number" step="0.1" min="-1" max="5" value={style.letterSpacing || 0} onChange={(e) => updateFontGroupStyle({ letterSpacing: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200" /></label>
                      <label className="text-[10px] text-zinc-500">Line height<input type="number" step="0.05" min="0.8" max="2.5" value={style.lineHeight || 1.2} onChange={(e) => updateFontGroupStyle({ lineHeight: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200" /></label>
                      <label className="text-[10px] text-zinc-500">Alignment<select value={style.align || "left"} onChange={(e) => updateFontGroupStyle({ align: e.target.value as InvoiceTextStyle["align"] })} className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-200"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-300">Italic<input type="checkbox" checked={Boolean(style.italic)} onChange={(e) => updateFontGroupStyle({ italic: e.target.checked })} /></label>
                      <label className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-300">Uppercase<input type="checkbox" checked={Boolean(style.uppercase)} onChange={(e) => updateFontGroupStyle({ uppercase: e.target.checked })} /></label>
                    </div>
                  </div>
                ); })()}
              </div>

              {invoiceDesignSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-green-900/40 bg-green-950/20 p-2.5 text-green-400">
                  <CheckCircle2 className="h-4 w-4" /> Preview settings saved. The invoice design is now active for real invoices.
                </div>
              )}

              {invoiceSettingsMessage && (
                <div
                  className={`rounded-lg border p-2.5 text-xs ${
                    invoiceSettingsMessage.type === "success"
                      ? "border-green-900/40 bg-green-950/20 text-green-400"
                      : "border-red-900/40 bg-red-950/20 text-red-400"
                  }`}
                >
                  {invoiceSettingsMessage.text}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                <button
                  type="button"
                  onClick={handleInvoiceDesignSave}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-500"
                >
                  <Save className="h-4 w-4" /> Save Preview Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Reset invoice design to the approved default settings?")) {
                      handleResetInvoiceDesign();
                    }
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-amber-900/50 bg-amber-950/20 px-4 py-2.5 font-semibold text-amber-300 hover:bg-amber-900/30"
                >
                  <RefreshCw className="h-4 w-4" /> Reset Default
                </button>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                <div className="mb-2 font-semibold text-white">
                  Invoice Settings Backup
                </div>
                <p className="mb-3 text-[10px] leading-relaxed text-zinc-500">
                  Export your complete invoice design, including installed TTF/OTF
                  fonts. Import the file after a system reset to restore everything.
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleExportInvoiceSettings}
                    className="flex items-center justify-center gap-2 rounded-xl border border-blue-900/50 bg-blue-950/30 px-3 py-2.5 font-semibold text-blue-300 hover:bg-blue-900/40"
                  >
                    <FileDown className="h-4 w-4" /> Export Settings
                  </button>

                  <label className="relative flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 font-semibold text-zinc-200 hover:bg-zinc-800">
                    <FileUp className="h-4 w-4" /> Import Settings
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportInvoiceSettings}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="xl:sticky xl:top-4 self-start rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    Enlarged Edit Preview
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white">
                    {
                      layoutOptions.find((item) => item.id === layoutDesign)
                        ?.name
                    }
                  </p>
                </div>
                <span className="rounded-md border border-blue-900/60 bg-blue-950/30 px-2 py-1 text-[9px] font-semibold text-blue-300">
                  Full Invoice Preview
                </span>
              </div>

              <div className="overflow-auto rounded-xl bg-zinc-900 p-4">
                <div className="mx-auto w-full max-w-[760px]">
                  <InvoiceA6
                    language={language}
                    invoice={previewInvoice}
                    companyProfile={{ ...companyProfile, companyName: compName, ownerName: compOwner, phone: compPhone, whatsapp: compWa, email: compEmail, address: compAddress, logoUrl: logoData }}
                    invoiceDesignSettings={invoiceDesign}
                    selectedTextGroup={selectedFontGroup}
                    onSelectTextGroup={setSelectedFontGroup}
                    onInvoiceLogoPositionChange={(x, y) => {
                      setInvoiceDesign((current) => ({
                        ...current,
                        logoOffsetXmm: x,
                        logoOffsetYmm: y,
                      }));
                    }}
                    onClose={() => undefined}
                    displayMode="preview"
                  />
                </div>
                <div
                  className={`hidden mx-auto min-h-[430px] w-full max-w-[860px] overflow-hidden bg-white p-3 text-black shadow-xl ${
                    layoutDesign === "modernSplit"
                      ? "rounded-none"
                      : layoutDesign === "boldHeader"
                        ? "border-t-[10px] border-black"
                        : layoutDesign === "cleanBoxed"
                          ? "rounded-lg border-2 border-black"
                          : ""
                  }`}
                  style={{
                    fontFamily: invoiceDesign.valueFontFamily,
                    fontSize: `${Math.max(9, invoiceDesign.valueFontSizePt * 1.15)}pt`,
                    fontWeight: invoiceDesign.valueFontWeight,
                  }}
                >
                  {customFontCss && <style>{customFontCss}</style>}
                  <style>{`[data-preview-font-group="${selectedFontGroup}"]{outline:3px solid #2563eb!important;outline-offset:3px;background:rgba(37,99,235,.14)!important;border-radius:3px}`}</style>
                  <div className="mb-3 rounded-md bg-blue-600 px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-white">Highlight: {INVOICE_FONT_GROUPS.find((group) => group.id === selectedFontGroup)?.label}</div>
                  {previewSection === "company" && (
                    <div
                      className={`${layoutDesign === "modernSplit" ? "grid grid-cols-[38%_62%] gap-5" : ""}`}
                    >
                      <div
                        className={`${layoutDesign === "cleanBoxed" ? "rounded border-2 border-black p-4" : ""}`}
                      >
                        {invoiceDesign.invoiceLogoUrl ? (
                          <img
                            src={invoiceDesign.invoiceLogoUrl}
                            alt="Logo preview"
                            className="mb-4 object-contain object-left"
                            style={{
                              width: `${Math.min(100, invoiceDesign.logoWidthMm * 3)}%`,
                              height: `${Math.max(45, invoiceDesign.logoHeightMm * 3)}px`,
                              transform: `translate(${invoiceDesign.logoOffsetXmm * 1.4}px, ${invoiceDesign.logoOffsetYmm * 1.4}px)`,
                              objectFit: invoiceDesign.keepLogoAspectRatio
                                ? "contain"
                                : "fill",
                            }}
                          />
                        ) : (
                          <div className="mb-4 text-4xl font-black">UDN</div>
                        )}
                        <div
                          className="uppercase leading-tight"
                          style={{
                            fontFamily: invoiceDesign.companyFontFamily,
                            fontSize: `${Math.max(12, invoiceDesign.companyFontSizePt * 1.5)}pt`,
                            fontWeight: invoiceDesign.companyFontWeight,
                          }}
                        >
                          {compName || "UDN Graphic & Printing"}
                        </div>
                        <div className="mt-3 space-y-1 text-sm">
                          <div data-preview-font-group="companyAddress">{compAddress || "Company address"}</div>
                          <div data-preview-font-group="companyPhone">Tel: {compPhone || "-"}</div>
                          <div data-preview-font-group="companyEmail">
                            Email: {compEmail || "www.udngraphics@gmail.com"}
                          </div>
                        </div>
                      </div>
                      {layoutDesign === "modernSplit" && (
                        <div className="flex items-center justify-center bg-zinc-100 p-6 text-center">
                          <div>
                            <div className="text-3xl font-black">INVOICE</div>
                            <div className="mt-3 text-sm">
                              Professional printing service invoice
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {previewSection === "header" && (
                    <div>
                      <div
                        data-preview-font-group="invoiceTitle"
                        className={`px-5 py-5 text-center ${
                          layoutDesign === "boldHeader" ||
                          invoiceDesign.theme === "premium"
                            ? "bg-black text-white"
                            : layoutDesign === "modernSplit"
                              ? "border-l-8 border-black bg-zinc-100 text-left"
                              : "border-y-2 border-black"
                        }`}
                        style={{
                          fontFamily: invoiceDesign.headerFontFamily,
                          fontSize: `${Math.max(15, invoiceDesign.headerFontSizePt * 1.65)}pt`,
                          fontWeight: invoiceDesign.headerFontWeight,
                        }}
                      >
                        CUSTOMER INVOICE
                      </div>
                      <div className="mt-7 grid grid-cols-2 gap-6 text-base">
                        <div>
                          <span
                            data-preview-font-group="invoiceNumberLabel"
                            style={{
                              fontFamily: invoiceDesign.labelFontFamily,
                              fontWeight: invoiceDesign.labelFontWeight,
                            }}
                          >
                            Invoice No:
                          </span>{" "}
                          <span
                            data-preview-font-group="invoiceNumberValue"
                            style={{
                              fontFamily: invoiceDesign.valueFontFamily,
                              fontWeight: invoiceDesign.valueFontWeight,
                            }}
                          >
                            INV-000001
                          </span>
                        </div>
                        <div className="text-right">
                          <span
                            style={{
                              fontFamily: invoiceDesign.labelFontFamily,
                              fontWeight: invoiceDesign.labelFontWeight,
                            }}
                          >
                            Date:
                          </span>{" "}
                          <span
                            style={{
                              fontFamily: invoiceDesign.valueFontFamily,
                              fontWeight: invoiceDesign.valueFontWeight,
                            }}
                          >
                            2026-07-16
                          </span>
                        </div>
                      </div>
                      <div
                        className="mx-auto mt-8 bg-[repeating-linear-gradient(90deg,#000_0,#000_2px,transparent_2px,transparent_5px)]"
                        style={{
                          width: `${invoiceDesign.barcodeWidthPercent}%`,
                          height: `${Math.max(24, invoiceDesign.barcodeHeightMm * 4)}px`,
                        }}
                      />
                    </div>
                  )}

                  {previewSection === "customer" && (
                    <div
                      className={`relative mt-3 px-5 pb-5 pt-8 ${layoutDesign === "cleanBoxed" ? "border-2" : "border"} border-black`}
                    >
                      <div
                        data-preview-font-group="customerSectionTitle"
                        className={`${layoutDesign === "boldHeader" ? "absolute left-0 top-0 w-full bg-black px-4 py-2 text-white" : "absolute -top-4 left-4 bg-white px-3 py-1 border border-black"}`}
                        style={{
                          fontFamily: invoiceDesign.labelFontFamily,
                          fontSize: `${Math.max(11, invoiceDesign.labelFontSizePt * 1.45)}pt`,
                          fontWeight: invoiceDesign.labelFontWeight,
                        }}
                      >
                        CUSTOMER DETAILS
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-5">
                        <div>
                          <b data-preview-font-group="customerNameLabel">Customer Name:</b> <span data-preview-font-group="customerNameValue">{lastSavedInvoice?.customerName || "Sample Customer"}</span>
                        </div>
                        <div>
                          <b data-preview-font-group="customerPhoneLabel">Phone:</b> <span data-preview-font-group="customerPhoneValue">{lastSavedInvoice?.customerPhone || "077 123 4567"}</span>
                        </div>
                        <div className="col-span-2">
                          <b>Address:</b> Colombo, Sri Lanka
                        </div>
                      </div>
                    </div>
                  )}

                  {previewSection === "items" && (
                    <div className="overflow-hidden rounded border-2 border-black">
                      <div
                        data-preview-font-group="itemsHeader"
                        className={`grid grid-cols-[7%_43%_10%_19%_21%] ${layoutDesign === "boldHeader" || invoiceDesign.theme === "premium" ? "bg-black text-white" : "border-b-2 border-black"}`}
                        style={{
                          fontFamily: invoiceDesign.labelFontFamily,
                          fontSize: `${Math.max(10, invoiceDesign.labelFontSizePt * 1.35)}pt`,
                          fontWeight: invoiceDesign.labelFontWeight,
                        }}
                      >
                        <span className="border-r border-black/40 p-3 text-center">
                          #
                        </span>
                        <span className="border-r border-black/40 p-3">
                          Description
                        </span>
                        <span className="border-r border-black/40 p-3 text-center">
                          Qty
                        </span>
                        <span className="border-r border-black/40 p-3 text-right">
                          Unit Price
                        </span>
                        <span className="p-3 text-right">Amount</span>
                      </div>
                      <div className="grid grid-cols-[7%_43%_10%_19%_21%] text-sm">
                        <span className="border-r border-black/40 p-3 text-center">
                          1
                        </span>
                        <span className="border-r border-black/40 p-3">
                          <strong>Photo Print & Frame</strong>
                          <small className="mt-1 block">
                            8×10 glossy print
                          </small>
                        </span>
                        <span className="border-r border-black/40 p-3 text-center">
                          1
                        </span>
                        <span className="border-r border-black/40 p-3 text-right">
                          2,500.00
                        </span>
                        <span className="p-3 text-right">2,500.00</span>
                      </div>
                    </div>
                  )}

                  {previewSection === "totals" && (
                    <div className="ml-auto w-full max-w-[390px] overflow-hidden rounded border-2 border-black text-base">
                      {[
                        ["Sub Total", "2,500.00"],
                        ["Discount", "0.00"],
                        ["GRAND TOTAL", "2,500.00"],
                        ["Paid Amount", "2,500.00"],
                        ["BALANCE", "0.00"],
                      ].map(([label, value], index) => (
                        <div
                          key={label}
                          className={`grid grid-cols-2 border-b border-black px-4 py-3 last:border-b-0 ${index === 2 || index === 4 ? "bg-black text-white" : ""}`}
                        >
                          <span
                            style={{
                              fontFamily: invoiceDesign.labelFontFamily,
                              fontWeight: invoiceDesign.labelFontWeight,
                            }}
                          >
                            {label}
                          </span>
                          <strong
                            className="text-right"
                            style={{
                              fontFamily: invoiceDesign.valueFontFamily,
                              fontWeight: invoiceDesign.valueFontWeight,
                            }}
                          >
                            {value}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}


                  {previewSection === "full" && (
                    <div className="mx-auto aspect-[105/148] w-full max-w-[735px] overflow-hidden bg-white p-[4.2%] text-black shadow-lg">
                      <div
                        className="flex h-full flex-col"
                        style={{
                          fontFamily: invoiceDesign.valueFontFamily,
                          fontSize: `${Math.max(5.5, invoiceDesign.valueFontSizePt * 0.78)}pt`,
                          fontWeight: invoiceDesign.valueFontWeight,
                        }}
                      >
                        <div className="grid grid-cols-[42%_58%] border-b border-black pb-[2.2%]">
                          <div className="border-r border-black pr-[6%]">
                            {invoiceDesign.invoiceLogoUrl ? (
                              <img
                                src={invoiceDesign.invoiceLogoUrl}
                                alt="Full invoice logo preview"
                                style={{
                                  width: `${Math.min(95, invoiceDesign.logoWidthMm * 2.5)}%`,
                                  height: `${Math.min(54, invoiceDesign.logoHeightMm * 2.2)}px`,
                                  transform: `translate(${invoiceDesign.logoOffsetXmm * 0.8}px, ${invoiceDesign.logoOffsetYmm * 0.8}px)`,
                                  objectFit: invoiceDesign.keepLogoAspectRatio ? "contain" : "fill",
                                  objectPosition: "left center",
                                }}
                              />
                            ) : (
                              <div className="text-xl font-black">UDN</div>
                            )}
                            <div
                              className="mt-1 uppercase leading-tight"
                              style={{
                                fontFamily: invoiceDesign.companyFontFamily,
                                fontSize: `${Math.max(6, invoiceDesign.companyFontSizePt * 0.72)}pt`,
                                fontWeight: invoiceDesign.companyFontWeight,
                              }}
                            >
                              {compName || "UDN GRAPHIC & PRINTING"}
                            </div>
                            <div className="mt-1 text-[6px] leading-tight">{compAddress || "Company address"}</div>
                            <div className="text-[6px] leading-tight">Tel: {compPhone || "-"}</div>
                            <div className="text-[6px] leading-tight">Email: {compEmail || "www.udngraphics@gmail.com"}</div>
                          </div>
                          <div className="pl-[6%]">
                            <div
                              className={`${invoiceDesign.theme === "premium" ? "bg-black text-white" : "border-y border-black"} py-[3%] text-center leading-none`}
                              style={{
                                fontFamily: invoiceDesign.headerFontFamily,
                                fontSize: `${Math.max(7, invoiceDesign.headerFontSizePt * 0.7)}pt`,
                                fontWeight: invoiceDesign.headerFontWeight,
                              }}
                            >CUSTOMER INVOICE</div>
                            <div className="mt-[5%] text-[6px]">
                              <span style={{fontFamily: invoiceDesign.labelFontFamily, fontWeight: invoiceDesign.labelFontWeight}}>Invoice No:</span>{" "}
                              <span style={{fontFamily: invoiceDesign.valueFontFamily, fontWeight: invoiceDesign.valueFontWeight}}>INV-0001</span>
                            </div>
                            <div className="mx-auto mt-[4%] bg-[repeating-linear-gradient(90deg,#000_0,#000_1px,transparent_1px,transparent_3px)]" style={{width: `${invoiceDesign.barcodeWidthPercent}%`, height: `${Math.max(10, invoiceDesign.barcodeHeightMm * 2.2)}px`}} />
                            <div className="mt-[4%] text-[6px]">
                              <span style={{fontFamily: invoiceDesign.labelFontFamily, fontWeight: invoiceDesign.labelFontWeight}}>Date:</span>{" "}
                              <span style={{fontFamily: invoiceDesign.valueFontFamily, fontWeight: invoiceDesign.valueFontWeight}}>2026-07-12</span>
                            </div>
                          </div>
                        </div>
                        <div className="relative mt-[4%] rounded border border-black px-[3%] pb-[2.5%] pt-[4.5%]">
                          <div className="absolute -top-[8px] left-[3%] border border-black bg-white px-2 py-1 text-[6px]" style={{fontFamily: invoiceDesign.labelFontFamily, fontWeight: invoiceDesign.labelFontWeight}}>CUSTOMER DETAILS</div>
                          <div className="grid grid-cols-2 gap-y-1 text-[6px]">
                            <div><b style={{fontFamily: invoiceDesign.labelFontFamily}}>Customer Name:</b> <span style={{fontFamily: invoiceDesign.valueFontFamily}}>{lastSavedInvoice?.customerName || "Sample Customer"}</span></div>
                            <div><b style={{fontFamily: invoiceDesign.labelFontFamily}}>Phone:</b> <span style={{fontFamily: invoiceDesign.valueFontFamily}}>{lastSavedInvoice?.customerPhone || "077 123 4567"}</span></div>
                            <div className="col-span-2"><b style={{fontFamily: invoiceDesign.labelFontFamily}}>Address:</b> <span style={{fontFamily: invoiceDesign.valueFontFamily}}>Colombo, Sri Lanka</span></div>
                          </div>
                        </div>
                        <div className="mt-[4%] overflow-hidden rounded border border-black text-[6px]">
                          <div className={`${invoiceDesign.theme === "premium" ? "bg-black text-white" : "border-b border-black"} grid grid-cols-[7%_43%_10%_19%_21%]`} style={{fontFamily: invoiceDesign.labelFontFamily, fontWeight: invoiceDesign.labelFontWeight}}>
                            <span className="border-r border-black/40 p-1 text-center">#</span><span className="border-r border-black/40 p-1">DESCRIPTION</span><span className="border-r border-black/40 p-1 text-center">QTY</span><span className="border-r border-black/40 p-1 text-right">UNIT PRICE (RS.)</span><span className="p-1 text-right">AMOUNT (RS.)</span>
                          </div>
                          <div className="grid grid-cols-[7%_43%_10%_19%_21%]" style={{fontFamily: invoiceDesign.valueFontFamily, fontWeight: invoiceDesign.valueFontWeight}}>
                            <span className="border-r border-black/40 p-1 text-center">1</span><span className="border-r border-black/40 p-1"><strong style={{fontFamily: invoiceDesign.valueFontFamily}}>Photo Print & Frame</strong><small className="block">8×10 glossy print</small></span><span className="border-r border-black/40 p-1 text-center">1</span><span className="border-r border-black/40 p-1 text-right">2,500.00</span><span className="p-1 text-right">2,500.00</span>
                          </div>
                        </div>
                        <div className="ml-auto mt-[4%] w-[49%] overflow-hidden rounded border border-black text-[6px]">
                          {[ ["Sub Total","2,500.00"], ["Discount","0.00"], ["GRAND TOTAL","2,500.00"], ["Paid Amount","2,500.00"], ["BALANCE","0.00"] ].map(([label,value], index) => (
                            <div key={label} className={`grid grid-cols-2 px-2 py-1 ${index < 4 ? "border-b border-black/40" : ""} ${index === 2 || index === 4 ? (invoiceDesign.theme === "premium" ? "bg-black text-white" : "") : ""}`}>
                              <span style={{fontFamily: invoiceDesign.labelFontFamily, fontWeight: invoiceDesign.labelFontWeight}}>{label}</span><strong className="text-right" style={{fontFamily: invoiceDesign.valueFontFamily, fontWeight: invoiceDesign.valueFontWeight}}>{value}</strong>
                            </div>
                          ))}
                        </div>
                        <div className="mt-auto border-t border-black pt-[3%]">
                          <div className="grid grid-cols-2 items-center gap-2">
                            <div className="flex items-center gap-2"><div className="flex items-center justify-center border border-black text-[6px] font-bold" style={{width: `${Math.max(28, invoiceDesign.qrSizeMm * 2.3)}px`, height: `${Math.max(28, invoiceDesign.qrSizeMm * 2.3)}px`}}>QR</div><div style={{fontFamily: invoiceDesign.footerFontFamily, fontWeight: invoiceDesign.footerFontWeight}}><div className="text-[6px]">WhatsApp</div><div className="whitespace-nowrap text-[7px]">{compWa || "+94 76 115 8133"}</div><div className="text-[5px]">Scan to chat with us</div></div></div>
                            {invoiceDesign.showThankYou && <div className="text-center" style={{fontFamily: invoiceDesign.footerFontFamily, fontWeight: invoiceDesign.footerFontWeight}}><div className="italic" style={{fontFamily: invoiceDesign.thankYouFontFamily, fontSize: `${Math.max(10, invoiceDesign.thankYouFontSizePt * 1.15)}pt`, fontWeight: invoiceDesign.thankYouFontWeight}}>Thank You!</div><div className="text-[5px]">We appreciate your business.</div></div>}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {previewSection === "footer" && (
                    <div className="border-t-2 border-black pt-6">
                      <div className="grid grid-cols-2 items-center gap-8">
                        <div className="flex items-center gap-4">
                          <div
                            className="flex shrink-0 items-center justify-center border-2 border-black font-bold"
                            style={{
                              width: `${Math.max(65, invoiceDesign.qrSizeMm * 5)}px`,
                              height: `${Math.max(65, invoiceDesign.qrSizeMm * 5)}px`,
                            }}
                          >
                            QR
                          </div>
                          <div>
                            <div className="text-sm">WhatsApp</div>
                            <div className="whitespace-nowrap text-lg font-bold">
                              {compWa || "077 123 4567"}
                            </div>
                            <div className="text-xs">Scan to chat with us</div>
                          </div>
                        </div>
                        {invoiceDesign.showThankYou && (
                          <div
                            className="text-center"
                            style={{
                              fontFamily: invoiceDesign.thankYouFontFamily,
                              fontSize: `${Math.max(10, invoiceDesign.thankYouFontSizePt * 1.4)}pt`,
                              fontWeight: invoiceDesign.thankYouFontWeight,
                            }}
                          >
                            <div className="font-serif text-3xl italic">
                              Thank You!
                            </div>
                            <div className="mt-2">
                              We appreciate your business.
                            </div>
                          </div>
                        )}
                      </div>
                      <div
                        className={`mt-8 py-3 text-center text-xs ${layoutDesign === "boldHeader" || invoiceDesign.theme === "premium" ? "bg-black text-white" : "border-t border-black"}`}
                      >
                        Generated by UDN Graphic ERP System
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <p className="mt-3 text-center text-[10px] text-zinc-500">
                Full A6 invoice preview. Font changes update here instantly.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT: Passwords & Maintenance (1 Col span) */}
      <div className="space-y-6">
        {/* Passwords */}
        <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl">
          <h3 className="text-sm font-display text-white font-medium tracking-wide uppercase mb-6 flex items-center">
            <Lock className="w-4.5 h-4.5 text-blue-400 mr-2" />
            {language === "si" ? "මුරපද සැකසුම්" : "Change Admin Password"}
          </h3>

          <form onSubmit={handlePasswordSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-zinc-400 mb-2">
                {t.currentPassword}
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-2">
                New Security Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-2">
                Confirm New Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={repeatPass}
                onChange={(e) => setRepeatPass(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none"
              />
            </div>

            {passError && (
              <div className="flex items-center space-x-1.5 text-red-400 bg-red-950/20 border border-red-900/40 p-2.5 rounded-lg text-[10px]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{passError}</span>
              </div>
            )}

            {passSuccess && (
              <div className="flex items-center space-x-1.5 text-green-400 bg-green-950/20 border border-green-900/40 p-2.5 rounded-lg text-[10px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Password changed successfully!</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-zinc-950 hover:bg-zinc-900 text-zinc-300 hover:text-white font-semibold py-2 px-4 rounded-xl border border-zinc-800 transition-colors cursor-pointer"
            >
              Update Security Password
            </button>
          </form>
        </div>

        {/* Database backup & clear options */}
        <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl space-y-4">
          <h3 className="text-sm font-display text-white font-medium tracking-wide uppercase flex items-center">
            <Database className="w-4.5 h-4.5 text-blue-400 mr-2" />
            Database Maintenance
          </h3>

          <div className="space-y-3.5 text-xs">
            <p className="text-zinc-500 font-sans leading-relaxed">
              Export all transactions, credit ledgers, and inventory catalogs
              directly as a backup file.
            </p>

            <button
              onClick={onBackupDatabase}
              className="w-full bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white py-2.5 rounded-xl transition-all font-semibold flex items-center justify-center space-x-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {language === "si"
                  ? "දත්ත අපනයනය"
                  : "Export Full Database JSON"}
              </span>
            </button>

            <div className="border-t border-zinc-850 my-2"></div>

            <p className="text-zinc-500 font-sans leading-relaxed">
              Reset system data and reload the pre-populated sample graphic &
              printing records (customers, products, invoices, logs).
            </p>

            <button
              onClick={() => setResetConfirmType("demo")}
              className="w-full bg-blue-950/40 hover:bg-blue-600 border border-blue-900/40 hover:border-blue-600 text-blue-300 hover:text-white py-2.5 rounded-xl transition-all font-semibold cursor-pointer text-center"
            >
              {language === "si"
                ? "ආදර්ශ දත්ත පූරණය කරන්න (Load Demo Data)"
                : "Load Demo / Sample Data"}
            </button>

            <div className="border-t border-zinc-850 my-2"></div>

            <p className="text-zinc-500 font-sans leading-relaxed">
              Completely clear all data and reset ERP system to factory
              defaults.
            </p>

            <button
              onClick={() => setResetConfirmType("empty")}
              className="w-full bg-red-950/20 hover:bg-red-600 border border-red-900/30 hover:border-red-600 text-red-400 hover:text-white py-2.5 rounded-xl transition-all font-semibold cursor-pointer"
            >
              {language === "si"
                ? "පද්ධතිය සම්පූර්ණයෙන්ම නැවත සකසන්න"
                : "Trigger Database Reset (Delete All)"}
            </button>
          </div>
        </div>
      </div>

      {resetConfirmType && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start space-x-3.5 text-yellow-500">
              <ShieldAlert className="w-8 h-8 shrink-0 text-red-500" />
              <div>
                <h4 className="text-base font-semibold text-white">
                  {resetConfirmType === "empty"
                    ? language === "si"
                      ? "පද්ධතිය සම්පූර්ණයෙන්ම නැවත සැකසීම"
                      : "Complete Database Reset"
                    : language === "si"
                      ? "ආදර්ශ දත්ත පූරණය කිරීම (Load Demo Data)"
                      : "Load Sample Demo Data"}
                </h4>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  {resetConfirmType === "empty"
                    ? language === "si"
                      ? "මෙමගින් ඔබගේ සියලුම පාරිභෝගික ගිණුම්, ඉන්වොයිසි, වියදම් සහ ගිණුම් වාර්තා සදහටම මැකී යනු ඇත. මෙය ආපසු හැරවිය නොහැක!"
                      : "WARNING: This will permanently erase ALL customer accounts, ledger balances, invoices, and expense logs from the system. This action is irreversible!"
                    : language === "si"
                      ? "මෙමගින් පද්ධතියේ දැනට පවතින සියලුම දත්ත මකාදමා පෙර සැලසුම් කල ආදර්ශ දත්ත (Demo Data) ඇතුළත් කරනු ඇත."
                      : "This will overwrite your current database and load pre-populated printing sample records (customers, invoices, logs)."}
                </p>
              </div>
            </div>

            <div className="flex space-x-3.5 pt-2">
              <button
                onClick={() => setResetConfirmType(null)}
                className="flex-1 bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {language === "si" ? "අවලංගු කරන්න (Cancel)" : "No, Cancel"}
              </button>
              <button
                onClick={() => {
                  onResetDatabase(resetConfirmType);
                  setResetConfirmType(null);
                }}
                className={`flex-1 text-white py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  resetConfirmType === "empty"
                    ? "bg-red-600 hover:bg-red-500"
                    : "bg-blue-600 hover:bg-blue-500"
                }`}
              >
                {language === "si"
                  ? "ඔව්, තහවුරු කරන්න (Confirm)"
                  : "Yes, Proceed"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
