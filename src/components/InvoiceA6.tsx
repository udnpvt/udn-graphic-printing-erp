import React, { useEffect, useRef, useState } from "react";
import { Download, Mail, MessageSquare, Printer, X } from "lucide-react";
import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { AppLanguage, CompanyProfile, Invoice, InvoiceDesignSettings, InvoiceTextGroup, InvoiceTextStyle } from "../types";
import { formatLKR, getEmailShareLink } from "../utils";

interface InvoiceA6Props {
  language: AppLanguage;
  invoice: Invoice;
  companyProfile: CompanyProfile;
  invoiceDesignSettings?: InvoiceDesignSettings;
  onClose: () => void;
  displayMode?: "modal" | "page" | "preview";
  selectedTextGroup?: InvoiceTextGroup | null;
  onSelectTextGroup?: (group: InvoiceTextGroup) => void;
  onInvoiceLogoPositionChange?: (xMm: number, yMm: number) => void;
}

const waitForImages = async (root: HTMLElement) => {
  const images = Array.from(root.querySelectorAll("img"));

  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();

      return new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      });
    }),
  );
};

const normalizeWhatsAppNumber = (value?: string) => {
  const digits = (value || "").replace(/\D/g, "");

  if (!digits) return "";
  if (digits.startsWith("94")) return digits;
  if (digits.startsWith("0")) return `94${digits.slice(1)}`;

  return digits;
};


const formatInvoiceTime12Hour = (value?: string) => {
  if (!value) return "";

  const normalized = value.trim();
  const twelveHourMatch = normalized.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (twelveHourMatch) {
    const hour = String(Math.min(12, Math.max(1, Number(twelveHourMatch[1])))).padStart(2, "0");
    return `${hour}:${twelveHourMatch[2]} ${twelveHourMatch[3].toUpperCase()}`;
  }

  const twentyFourHourMatch = normalized.match(/^(\d{1,2}):(\d{2})/);
  if (!twentyFourHourMatch) return normalized;

  const hours24 = Math.min(23, Math.max(0, Number(twentyFourHourMatch[1])));
  const minutes = twentyFourHourMatch[2];
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;

  return `${String(hours12).padStart(2, "0")}:${minutes} ${period}`;
};

// Smart PDF drafts can use two different sheet prices in one invoice row.
// Manual Job Entry items continue to use their normal numeric unit price.

const getSmartPdfCompactDescription = (item: any) => {
  const description = typeof item?.description === "string" ? item.description : "";
  const itemName = typeof item?.name === "string" ? item.name.toLowerCase() : "";
  const isSmartPdfRow = itemName.endsWith(".pdf") && /\d+\s+Pages/i.test(description);

  if (!isSmartPdfRow) return { isSmartPdfRow: false, text: description };

  const pages = description.match(/(\d+)\s+Pages/i)?.[1];
  const doubleCount = description.match(/Double\s*:\s*(\d+)/i)?.[1];
  const singleCount = description.match(/Single\s*:\s*(\d+)/i)?.[1];
  const copies = description.match(/Copies\s*:\s*(\d+)/i)?.[1];

  // Prices are already shown in the Unit Price column. Keeping only page counts here
  // prevents A6 rows from stretching while preserving the approved readable font size.
  const parts: string[] = [];
  if (pages) parts.push(`${pages}P`);
  if (doubleCount) parts.push(`D:${doubleCount}`);
  if (singleCount) parts.push(`S:${singleCount}`);
  if (copies && Number(copies) > 1) parts.push(`C:${copies}`);

  return {
    isSmartPdfRow: true,
    text: parts.join(" | ") || description.replace(/\s*\n\s*/g, " | "),
  };
};

const getInvoiceItemNameDisplay = (item: any) => {
  const rawName = typeof item?.name === "string" ? item.name.trim() : "";
  const description = typeof item?.description === "string" ? item.description : "";
  const isSmartPdfRow = rawName.toLowerCase().endsWith(".pdf") && /\d+\s+Pages/i.test(description);

  if (!isSmartPdfRow || rawName.length <= 34) return rawName;

  const extension = ".pdf";
  const baseName = rawName.slice(0, -extension.length).trim();
  return `${baseName.slice(0, 27).trimEnd()}…${extension}`;
};

const getInvoiceUnitPriceDisplay = (item: any) => {
  const description = typeof item?.description === "string" ? item.description : "";
  const itemName = typeof item?.name === "string" ? item.name.toLowerCase() : "";
  const isSmartPdfRow = itemName.endsWith(".pdf") && /\d+\s+Pages/i.test(description);

  if (!isSmartPdfRow) return formatLKR(item.unitPrice);

  const doublePrice = description.match(/Double\s*:\s*\d+\s*[×x]\s*(Rs\.?\s*[\d,.]+)/i)?.[1];
  const singlePrice = description.match(/Single\s*:\s*\d+\s*[×x]\s*(Rs\.?\s*[\d,.]+)/i)?.[1];

  if (doublePrice && singlePrice) return `${doublePrice} / ${singlePrice}`;
  return doublePrice || singlePrice || formatLKR(item.unitPrice);
};

export default function InvoiceA6({
  language,
  invoice,
  companyProfile,
  invoiceDesignSettings,
  onClose,
  displayMode = "modal",
  selectedTextGroup = null,
  onSelectTextGroup,
  onInvoiceLogoPositionChange,
}: InvoiceA6Props) {
  const printRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [whatsAppQr, setWhatsAppQr] = useState("");
  const logoDragRef = useRef<{ pointerId: number; startX: number; startY: number; startOffsetX: number; startOffsetY: number } | null>(null);

  const design: InvoiceDesignSettings = {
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
    ...(invoiceDesignSettings || {}),
  };

  const legacyTextStyle = (group: InvoiceTextGroup): InvoiceTextStyle => {
    const company = ["companyName", "companyAddress", "companyPhone", "companyEmail"].includes(group);
    const header = ["invoiceTitle", "invoiceNumberLabel", "invoiceNumberValue", "dateLabel", "dateValue"].includes(group);
    const footer = ["footer", "signature"].includes(group);
    const thank = group === "thankYou";
    const label = ["customerSectionTitle", "customerNameLabel", "customerPhoneLabel", "itemsHeader", "subtotalLabel", "discountLabel", "grandTotalLabel", "paidLabel", "balanceLabel"].includes(group);
    return company
      ? { fontFamily: design.companyFontFamily, sizePt: design.companyFontSizePt, weight: design.companyFontWeight }
      : header
        ? { fontFamily: design.headerFontFamily, sizePt: design.headerFontSizePt, weight: design.headerFontWeight }
        : footer
          ? { fontFamily: design.footerFontFamily, sizePt: design.footerFontSizePt, weight: design.footerFontWeight }
          : thank
            ? { fontFamily: design.thankYouFontFamily, sizePt: design.thankYouFontSizePt, weight: design.thankYouFontWeight }
            : label
              ? { fontFamily: design.labelFontFamily, sizePt: design.labelFontSizePt, weight: design.labelFontWeight }
              : { fontFamily: design.valueFontFamily, sizePt: design.valueFontSizePt, weight: design.valueFontWeight };
  };

  const groupStyle = (group: InvoiceTextGroup): React.CSSProperties => {
    const style = { ...legacyTextStyle(group), ...(design.textStyles?.[group] || {}) };
    return {
      fontFamily: style.fontFamily,
      fontSize: `${style.sizePt}pt`,
      fontWeight: style.weight,
      fontStyle: style.italic ? "italic" : "normal",
      letterSpacing: `${style.letterSpacing || 0}px`,
      lineHeight: style.lineHeight || 1.2,
      textAlign: style.align || undefined,
      textTransform: style.uppercase ? "uppercase" : undefined,
      color: style.color || undefined,
    };
  };

  const groupProps = (group: InvoiceTextGroup) => ({
    style: {
      ...groupStyle(group),
      ...(displayMode === "preview" && selectedTextGroup === group
        ? { outline: "2px solid #3b82f6", outlineOffset: "2px", borderRadius: "3px" }
        : {}),
      ...(displayMode === "preview" && onSelectTextGroup ? { cursor: "pointer" } : {}),
    } as React.CSSProperties,
    "data-invoice-text-group": group,
    onClick: displayMode === "preview" && onSelectTextGroup
      ? (event: React.MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          onSelectTextGroup(group);
        }
      : undefined,
    title: displayMode === "preview" && onSelectTextGroup ? "Click to edit this text" : undefined,
  });

  const handleLogoPointerDown = (event: React.PointerEvent<HTMLImageElement>) => {
    if (displayMode !== "preview" || !onInvoiceLogoPositionChange) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    logoDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: design.logoOffsetXmm,
      startOffsetY: design.logoOffsetYmm,
    };
  };

  const handleLogoPointerMove = (event: React.PointerEvent<HTMLImageElement>) => {
    const drag = logoDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !onInvoiceLogoPositionChange) return;
    const pxPerMm = 3.78;
    const nextX = Math.max(-35, Math.min(35, drag.startOffsetX + (event.clientX - drag.startX) / pxPerMm));
    const nextY = Math.max(-25, Math.min(25, drag.startOffsetY + (event.clientY - drag.startY) / pxPerMm));
    onInvoiceLogoPositionChange(Number(nextX.toFixed(1)), Number(nextY.toFixed(1)));
  };

  const handleLogoPointerEnd = (event: React.PointerEvent<HTMLImageElement>) => {
    if (logoDragRef.current?.pointerId === event.pointerId) logoDragRef.current = null;
  };

  const invoiceStyle = {
    "--invoice-logo-width": `${design.logoWidthMm}mm`,
    "--invoice-logo-height": `${design.logoHeightMm}mm`,
    "--invoice-logo-x": `${design.logoOffsetXmm}mm`,
    "--invoice-logo-y": `${design.logoOffsetYmm}mm`,
    "--invoice-logo-fit": design.keepLogoAspectRatio ? "contain" : "fill",
    "--invoice-qr-size": `${design.qrSizeMm}mm`,
    "--invoice-company-font": design.companyFontFamily,
    "--invoice-company-size": `${design.companyFontSizePt}pt`,
    "--invoice-company-weight": design.companyFontWeight,
    "--invoice-header-font": design.headerFontFamily,
    "--invoice-header-size": `${design.headerFontSizePt}pt`,
    "--invoice-header-weight": design.headerFontWeight,
    "--invoice-label-font": design.labelFontFamily,
    "--invoice-label-size": `${design.labelFontSizePt}pt`,
    "--invoice-label-weight": design.labelFontWeight,
    "--invoice-value-font": design.valueFontFamily,
    "--invoice-value-size": `${design.valueFontSizePt}pt`,
    "--invoice-value-weight": design.valueFontWeight,
    "--invoice-footer-font": design.footerFontFamily,
    "--invoice-footer-size": `${design.footerFontSizePt}pt`,
    "--invoice-footer-weight": design.footerFontWeight,
    "--invoice-thank-font": design.thankYouFontFamily,
    "--invoice-thank-size": `${design.thankYouFontSizePt}pt`,
    "--invoice-thank-weight": design.thankYouFontWeight,
  } as React.CSSProperties;

  const customFontCss = (design.customFonts || [])
    .map(
      (font) =>
        `@font-face{font-family:"${font.family.replace(/"/g, "")}";src:url("${font.dataUrl}") format("${font.format}");font-style:normal;font-display:swap;}`,
    )
    .join("\n");

  useEffect(() => {
    let cancelled = false;

    const createQr = async () => {
      const number = normalizeWhatsAppNumber(companyProfile.whatsapp || companyProfile.phone);

      if (!number) {
        setWhatsAppQr("");
        return;
      }

      try {
        const dataUrl = await QRCode.toDataURL(`https://wa.me/${number}`, {
          width: 220,
          margin: 1,
          color: {
            dark: "#000000",
            light: "#ffffff",
          },
          errorCorrectionLevel: "M",
        });

        if (!cancelled) setWhatsAppQr(dataUrl);
      } catch (error) {
        console.error("WhatsApp QR generation failed", error);
        if (!cancelled) setWhatsAppQr("");
      }
    };

    void createQr();

    return () => {
      cancelled = true;
    };
  }, [companyProfile.phone, companyProfile.whatsapp]);

  const handlePrint = async () => {
    const element = printRef.current;

    if (!element) return;

    try {
      await document.fonts?.ready;
      await waitForImages(element);

      // Render the exact working on-screen invoice before opening print.
      // This avoids missing Tailwind/global styles inside a print iframe.
      const canvas = await html2canvas(element, {
        scale: 4,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        imageTimeout: 15000,
        scrollX: 0,
        scrollY: -window.scrollY,
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
      });

      const invoiceImage = canvas.toDataURL("image/png");
      const printFrame = document.createElement("iframe");
      printFrame.setAttribute("title", "Invoice print frame");
      printFrame.setAttribute("aria-hidden", "true");
      printFrame.style.position = "fixed";
      printFrame.style.right = "0";
      printFrame.style.bottom = "0";
      printFrame.style.width = "1px";
      printFrame.style.height = "1px";
      printFrame.style.border = "0";
      printFrame.style.opacity = "0";
      printFrame.style.pointerEvents = "none";
      document.body.appendChild(printFrame);

      const frameDocument = printFrame.contentDocument;
      const frameWindow = printFrame.contentWindow;

      if (!frameDocument || !frameWindow) {
        printFrame.remove();
        return;
      }

      frameDocument.open();
      frameDocument.write(`<!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>${invoice.id || "Invoice"}</title>
            <style>
              @page {
                size: 105mm 148mm;
                margin: 0;
              }

              * {
                box-sizing: border-box;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }

              html,
              body {
                width: 105mm;
                height: 148mm;
                margin: 0;
                padding: 0;
                overflow: hidden;
                background: #ffffff;
              }

              body {
                display: flex;
                align-items: center;
                justify-content: center;
              }

              .print-safe-area {
                width: 97mm;
                height: 140mm;
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: hidden;
                background: #ffffff;
              }

              .invoice-print-image {
                display: block;
                width: 96.6mm;
                height: 136.16mm;
                max-width: 100%;
                max-height: 100%;
                object-fit: fill;
                border: 0;
                outline: 0;
              }
            </style>
          </head>
          <body>
            <div class="print-safe-area">
              <img class="invoice-print-image" src="${invoiceImage}" alt="Invoice" />
            </div>
          </body>
        </html>`);
      frameDocument.close();

      const image = frameDocument.querySelector("img");
      if (image && !image.complete) {
        await new Promise<void>((resolve) => {
          image.onload = () => resolve();
          image.onerror = () => resolve();
        });
      }

      await new Promise<void>((resolve) => {
        frameWindow.requestAnimationFrame(() =>
          frameWindow.requestAnimationFrame(() => resolve()),
        );
      });

      const cleanup = () => {
        window.setTimeout(() => printFrame.remove(), 500);
      };

      frameWindow.addEventListener("afterprint", cleanup, { once: true });
      frameWindow.focus();
      frameWindow.print();

      // Fallback cleanup for browsers that do not fire afterprint on iframes.
      window.setTimeout(() => {
        if (printFrame.isConnected) printFrame.remove();
      }, 60000);
    } catch (error) {
      console.error("Invoice print failed", error);
      alert(
        language === "si"
          ? "ඉන්වොයිසය මුද්‍රණය කිරීමට නොහැකි විය. නැවත උත්සාහ කරන්න."
          : "Could not print the invoice. Please try again.",
      );
    }
  };

  const createInvoicePdfBlob = async (): Promise<Blob> => {
    const element = printRef.current;

    if (!element) throw new Error("Invoice element is not available.");

    await document.fonts?.ready;
    await waitForImages(element);

    const canvas = await html2canvas(element, {
      scale: 4,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      imageTimeout: 15000,
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a6",
      compress: true,
    });

    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      0,
      0,
      105,
      148,
      undefined,
      "FAST",
    );

    return pdf.output("blob");
  };

  const downloadPdfBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleWhatsAppPdfShare = async () => {
    if (isSharingPdf || isGeneratingPdf) return;

    const fileName = `${invoice.id || "invoice"}.pdf`;
    const customerNumber = normalizeWhatsAppNumber(invoice.customerPhone);
    const customerName = invoice.customerName || "Customer";
    const message = `Hello ${customerName}, here is your invoice ${invoice.id || ""} from ${companyProfile.companyName || "UDN Graphic & Printing"}.`;

    try {
      setIsSharingPdf(true);
      const pdfBlob = await createInvoicePdfBlob();
      const pdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });
      const shareNavigator = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (navigator.share && shareNavigator.canShare?.({ files: [pdfFile] })) {
        await navigator.share({
          title: invoice.id || "Invoice",
          text: message,
          files: [pdfFile],
        });
        return;
      }

      downloadPdfBlob(pdfBlob, fileName);

      if (customerNumber) {
        const fallbackMessage = `${message}\n\nThe PDF has been downloaded. Please attach ${fileName} to this chat.`;
        window.open(
          `https://wa.me/${customerNumber}?text=${encodeURIComponent(fallbackMessage)}`,
          "_blank",
          "noopener,noreferrer",
        );
      } else {
        alert(
          language === "si"
            ? "PDF ගොනුව බාගත කළා. පාරිභෝගික WhatsApp අංකයක් නොමැති නිසා chat එක ස්වයංක්‍රීයව විවෘත කළ නොහැක."
            : "The PDF was downloaded, but the customer WhatsApp number is missing.",
        );
      }
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return;
      console.error("WhatsApp PDF share failed", error);
      alert(
        language === "si"
          ? "WhatsApp සඳහා PDF ගොනුව සූදානම් කිරීමට නොහැකි විය. නැවත උත්සාහ කරන්න."
          : "Could not prepare the PDF for WhatsApp. Please try again.",
      );
    } finally {
      setIsSharingPdf(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!printRef.current || isGeneratingPdf || isSharingPdf) return;

    try {
      setIsGeneratingPdf(true);
      const pdfBlob = await createInvoicePdfBlob();
      downloadPdfBlob(pdfBlob, `${invoice.id || "invoice"}.pdf`);
    } catch (error) {
      console.error("PDF generation failed", error);
      alert(
        language === "si"
          ? "PDF ගොනුව සෑදීමට නොහැකි විය. නැවත උත්සාහ කරන්න."
          : "Could not create the PDF. Please try again.",
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const invoiceWithCredit = invoice as Invoice & {
    creditUsed?: number;
    customerCreditBefore?: number;
    customerCreditAfter?: number;
  };

  // New invoices store these values explicitly. The fallback keeps old saved
  // invoices compatible by deriving the credit portion from their totals.
  const customerCreditUsed = Math.max(
    0,
    Number(
      invoiceWithCredit.creditUsed ??
        invoice.grandTotal -
          (invoice.paidAmount + invoice.balance - invoice.extraAmount),
    ),
  );
  const customerCreditAfter = Math.max(
    0,
    Number(
      invoiceWithCredit.customerCreditAfter ??
        Math.max(
          0,
          Number(invoiceWithCredit.customerCreditBefore || 0) -
            customerCreditUsed,
        ),
    ),
  );

  const extraStatus =
    invoice.extraAmountHandling === "bonus"
      ? "Business Bonus"
      : invoice.extraAmountHandling === "credit"
        ? "Customer Credit"
        : invoice.extraAmountHandling === "hold"
          ? "Advance Payment"
          : invoice.extraAmountHandling === "handedBack"
            ? "Returned to Customer"
            : "";

  const companyPhone = companyProfile.phone || "";
  const companyWhatsApp = companyProfile.whatsapp || companyPhone;

  const isPageMode = displayMode === "page";
  const isPreviewMode = displayMode === "preview";

  return (
    <div
      className={
        isPreviewMode
          ? "w-full bg-transparent"
          : isPageMode
            ? "fixed inset-0 z-50 overflow-y-auto bg-zinc-950"
            : "fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm"
      }
    >
      <div
        className={
          isPreviewMode
            ? "w-full bg-transparent"
            : isPageMode
              ? "flex min-h-screen w-full flex-col bg-zinc-950"
              : "flex max-h-[96vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        }
      >
        {!isPreviewMode && <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-white">{invoice.id}</p>
            <p className="text-[11px] text-zinc-500">
              A6 Portrait Customer Invoice
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPDF}
              disabled={isGeneratingPdf}
              className="rounded-lg bg-blue-600 p-2 text-white disabled:opacity-50"
              title="Download PDF"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              onClick={handlePrint}
              className="rounded-lg bg-zinc-800 p-2 text-white"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>

            <button
              onClick={handleWhatsAppPdfShare}
              disabled={isSharingPdf || isGeneratingPdf}
              className="rounded-lg bg-green-950 p-2 text-green-400 disabled:cursor-not-allowed disabled:opacity-50"
              title={isSharingPdf ? "Preparing WhatsApp PDF..." : "Share PDF via WhatsApp"}
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              onClick={() =>
                window.open(
                  getEmailShareLink(
                    invoice,
                    invoice.customerPhone,
                    companyProfile.companyName,
                  ),
                  "_blank",
                )
              }
              className="rounded-lg bg-blue-950 p-2 text-blue-400"
              title="Email"
            >
              <Mail className="h-4 w-4" />
            </button>

            <button
              onClick={onClose}
              className="rounded-lg bg-zinc-800 p-2 text-zinc-300"
              title={isPageMode ? "Back to Job Entry" : "Close"}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>}

        <div className={isPreviewMode ? "flex w-full items-start justify-center overflow-visible bg-transparent p-0" : `flex-1 overflow-auto bg-zinc-900 p-4 sm:p-8 ${isPageMode ? "flex items-start justify-center" : ""}`} >
          <div
            id="print-area"
            ref={printRef}
            style={invoiceStyle}
            className={`invoice-paper invoice-v5 invoice-theme-${design.theme} invoice-layout-${design.layoutDesign} ${invoice.items.length >= 4 ? "invoice-items-dense" : ""}`}
          >
            {customFontCss && <style>{customFontCss}</style>}
            <style>{`
              /* Font binding fix: every invoice text group follows the Invoice Designer. */
              .invoice-paper .inv5-company-name {
                font-family: var(--invoice-company-font) !important;
                font-size: var(--invoice-company-size) !important;
                font-weight: var(--invoice-company-weight) !important;
              }
              .invoice-paper .inv5-doc-title {
                font-family: var(--invoice-header-font) !important;
                font-size: var(--invoice-header-size) !important;
                font-weight: var(--invoice-header-weight) !important;
              }
              .invoice-paper .inv5-section-badge,
              .invoice-paper .inv5-doc-label,
              .invoice-paper .inv5-customer-label,
              .invoice-paper .inv5-th,
              .invoice-paper .inv5-extra-label,
              .invoice-paper .inv5-total-row > span:first-child {
                font-family: var(--invoice-label-font) !important;
                font-size: var(--invoice-label-size) !important;
                font-weight: var(--invoice-label-weight) !important;
              }
              .invoice-paper .inv5-doc-value,
              .invoice-paper .inv5-customer-value,
              .invoice-paper .inv5-td,
              .invoice-paper .inv5-item-name,
              .invoice-paper .inv5-item-note,
              .invoice-paper .inv5-extra-value,
              .invoice-paper .inv5-total-row strong {
                font-family: var(--invoice-value-font) !important;
                font-size: var(--invoice-value-size) !important;
                font-weight: var(--invoice-value-weight) !important;
              }
              .invoice-paper .inv5-footer,
              .invoice-paper .inv5-qr-label,
              .invoice-paper .inv5-qr-num,
              .invoice-paper .inv5-qr-hint,
              .invoice-paper .inv5-appreciate,
              .invoice-paper .inv5-powered {
                font-family: var(--invoice-footer-font) !important;
                font-size: var(--invoice-footer-size) !important;
                font-weight: var(--invoice-footer-weight) !important;
              }
              .invoice-paper .inv5-thank {
                font-family: var(--invoice-thank-font) !important;
                font-size: var(--invoice-thank-size) !important;
                font-weight: var(--invoice-thank-weight) !important;
              }
              .invoice-paper .inv5-qr-num { white-space: nowrap !important; }

              /* Extra-payment notes use the full box width in every layout. */
              .invoice-paper .inv5-extra-note-row {
                display: grid !important;
                grid-template-columns: 1fr !important;
                gap: 0.6mm !important;
                align-items: start !important;
                padding-top: 1.2mm !important;
              }
              .invoice-paper .inv5-extra-note-row .inv5-extra-sep {
                display: none !important;
              }
              .invoice-paper .inv5-extra-note-row .inv5-extra-label {
                width: 100% !important;
              }
              .invoice-paper .inv5-extra-note {
                display: block !important;
                width: 100% !important;
                max-width: none !important;
                text-align: left !important;
                white-space: normal !important;
                overflow-wrap: normal !important;
                word-break: normal !important;
                hyphens: none !important;
                line-height: 1.25 !important;
                font-size: max(5.5pt, calc(var(--invoice-value-size) * 0.86)) !important;
              }


              /* Update 03: refined Ink Saver output without changing the approved layout. */
              .invoice-theme-inkSaver .inv5-doc-title,
              .invoice-theme-inkSaver .inv5-grand-row,
              .invoice-theme-inkSaver .inv5-balance-row,
              .invoice-theme-inkSaver .inv5-section-badge {
                background: #fff !important;
                color: #000 !important;
                border-color: #000 !important;
              }
              .invoice-theme-inkSaver .inv5-th {
                background: #fff !important;
                color: #000 !important;
              }
              .invoice-theme-inkSaver * {
                box-shadow: none !important;
                text-shadow: none !important;
              }

              /* Keep text readable: compact spacing only, never reduce the selected font size. */
              .invoice-items-dense .inv5-th,
              .invoice-items-dense .inv5-td {
                padding-top: 0.6mm !important;
                padding-bottom: 0.6mm !important;
                line-height: 1.12 !important;
              }
              .invoice-items-dense .inv5-customer,
              .invoice-items-dense .inv5-totals-wrap {
                margin-top: 1.5mm !important;
              }
              .invoice-paper .inv5-smart-pdf-note {
                display: block !important;
                margin-top: 0.35mm !important;
                line-height: 1.12 !important;
                white-space: nowrap !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
              }
              .invoice-paper .inv5-item-name {
                display: block !important;
                line-height: 1.12 !important;
                overflow-wrap: normal !important;
                word-break: normal !important;
              }

              /* Update 02 layout variants. Classic V6 remains unchanged. */
              .invoice-layout-modernSplit .inv5-header {
                grid-template-columns: 38% 62%;
                gap: 0;
                border: 1.5px solid #000;
              }
              .invoice-layout-modernSplit .inv5-brand {
                border-right: 1.5px solid #000;
                padding: 3.5mm;
              }
              .invoice-layout-modernSplit .inv5-doc-head {
                padding: 3.5mm;
              }
              .invoice-layout-modernSplit .inv5-doc-title {
                border: 0;
                border-bottom: 2px solid #000;
                background: transparent;
                color: #000;
                text-align: left;
                padding-left: 0;
              }
              .invoice-layout-modernSplit .inv5-customer,
              .invoice-layout-modernSplit .inv5-table,
              .invoice-layout-modernSplit .inv5-totals-box,
              .invoice-layout-modernSplit .inv5-extra-box {
                border-radius: 0;
              }

              .invoice-layout-boldHeader .inv5-header {
                display: block;
                border: 2px solid #000;
              }
              .invoice-layout-boldHeader .inv5-brand {
                display: grid;
                grid-template-columns: auto 1fr;
                column-gap: 3mm;
                align-items: center;
                padding: 3mm;
                border-bottom: 2px solid #000;
              }
              .invoice-layout-boldHeader .inv5-logo,
              .invoice-layout-boldHeader .inv5-logo-fallback {
                grid-row: 1 / span 4;
              }
              .invoice-layout-boldHeader .inv5-company-name,
              .invoice-layout-boldHeader .inv5-address,
              .invoice-layout-boldHeader .inv5-contact {
                grid-column: 2;
              }
              .invoice-layout-boldHeader .inv5-doc-head {
                display: grid;
                grid-template-columns: 1fr auto;
                gap: 1.5mm 3mm;
                padding: 0;
              }
              .invoice-layout-boldHeader .inv5-doc-title {
                grid-column: 1 / -1;
                background: #000;
                color: #fff;
                border: 0;
                padding: 2.4mm 3mm;
                text-align: left;
              }
              .invoice-layout-boldHeader .inv5-barcode {
                grid-column: 2;
                grid-row: 2 / span 2;
                align-self: center;
              }
              .invoice-layout-boldHeader .inv5-customer {
                border: 2px solid #000;
              }
              .invoice-layout-boldHeader .inv5-section-badge {
                left: 0;
                top: 0;
                width: 100%;
                background: #000;
                color: #fff;
                border: 0;
                transform: none;
              }
              .invoice-layout-boldHeader .inv5-customer-grid,
              .invoice-layout-boldHeader .inv5-extra-box > :not(.inv5-section-badge) {
                margin-top: 3mm;
              }
              .invoice-layout-boldHeader .inv5-grand-row,
              .invoice-layout-boldHeader .inv5-balance-row {
                background: #000;
                color: #fff;
              }

              .invoice-layout-cleanBoxed .inv5-header,
              .invoice-layout-cleanBoxed .inv5-table,
              .invoice-layout-cleanBoxed .inv5-totals-box,
              .invoice-layout-cleanBoxed .inv5-footer {
                border: 1px solid #000;
                border-radius: 2mm;
                overflow: hidden;
              }
              .invoice-layout-cleanBoxed .inv5-customer,
              .invoice-layout-cleanBoxed .inv5-extra-box {
                border: 1px solid #000;
                border-radius: 2mm;
                overflow: visible;
              }
              .invoice-layout-cleanBoxed .inv5-header {
                padding: 3mm;
              }
              .invoice-layout-cleanBoxed .inv5-doc-title {
                background: #fff;
                color: #000;
                border: 1px solid #000;
                border-radius: 1.5mm;
              }
              .invoice-layout-cleanBoxed .inv5-section-badge {
                display: block !important;
                visibility: visible !important;
                opacity: 1 !important;
                z-index: 5 !important;
                border-radius: 1mm;
                white-space: nowrap;
              }
              .invoice-layout-cleanBoxed .inv5-customer,
              .invoice-layout-cleanBoxed .inv5-extra-box {
                position: relative;
              }
              .invoice-layout-cleanBoxed .inv5-table thead {
                border-bottom: 1.5px solid #000;
              }
              .invoice-layout-cleanBoxed .inv5-footer {
                padding: 3mm;
              }
            `}</style>
            {/* ===== HEADER ===== */}
            <header className="inv5-header">
              <div className="inv5-brand">
                {(invoiceDesignSettings.invoiceLogoUrl || companyProfile.logoUrl) ? (
                  <img
                    className={`inv5-logo ${displayMode === "preview" && onInvoiceLogoPositionChange ? "cursor-move touch-none" : ""}`}
                    src={invoiceDesignSettings.invoiceLogoUrl || companyProfile.logoUrl}
                    alt="Company logo"
                    onPointerDown={handleLogoPointerDown}
                    onPointerMove={handleLogoPointerMove}
                    onPointerUp={handleLogoPointerEnd}
                    onPointerCancel={handleLogoPointerEnd}
                    title={displayMode === "preview" && onInvoiceLogoPositionChange ? "Drag to move invoice logo" : undefined}
                  />
                ) : (
                  <div className="inv5-logo-fallback">UDN</div>
                )}
                <h1 className="inv5-company-name" {...groupProps("companyName")}>
                  {companyProfile.companyName || "UDN Graphic & Printing"}
                </h1>
                {companyProfile.address && (
                  <p className="inv5-address" {...groupProps("companyAddress")}>{companyProfile.address}</p>
                )}
                <div className="inv5-contact">
                  {companyPhone && <p {...groupProps("companyPhone")}>Tel: {companyPhone}</p>}
                  <p {...groupProps("companyEmail")}>Email: {companyProfile.email || "www.udngraphics@gmail.com"}</p>
                </div>
              </div>

              <div className="inv5-doc-head">
                <div className="inv5-doc-title" {...groupProps("invoiceTitle")}>CUSTOMER INVOICE</div>
                <div className="inv5-doc-line">
                  <span className="inv5-doc-label" {...groupProps("invoiceNumberLabel")}>Invoice No</span>
                  <span className="inv5-doc-sep">:</span>
                  <span className="inv5-doc-value" {...groupProps("invoiceNumberValue")}>{invoice.id || "-"}</span>
                </div>
                <div className="inv5-doc-line">
                  <span className="inv5-doc-label" {...groupProps("dateLabel")}>Date</span>
                  <span className="inv5-doc-sep">:</span>
                  <span className="inv5-doc-value" {...groupProps("dateValue")}>{invoice.date || "-"}{invoice.time ? `    ${formatInvoiceTime12Hour(invoice.time)}` : ""}</span>
                </div>
              </div>
            </header>

            {/* ===== CUSTOMER DETAILS ===== */}
            <section className="inv5-customer">
              <div className="inv5-section-badge" {...groupProps("customerSectionTitle")}>CUSTOMER DETAILS</div>
              <div className="inv5-customer-grid">
                <div className="inv5-customer-row">
                  <span className="inv5-customer-label" {...groupProps("customerNameLabel")}>Customer Name</span>
                  <span className="inv5-customer-sep">:</span>
                  <span className="inv5-customer-value" {...groupProps("customerNameValue")}>{invoice.customerName || "-"}</span>
                </div>
                {invoice.customerPhone?.trim() && (
                  <div className="inv5-customer-row">
                    <span className="inv5-customer-label" {...groupProps("customerPhoneLabel")}>Phone</span>
                    <span className="inv5-customer-sep">:</span>
                    <span className="inv5-customer-value" {...groupProps("customerPhoneValue")}>{invoice.customerPhone}</span>
                  </div>
                )}
              </div>
            </section>

            {/* ===== ITEMS TABLE ===== */}
            <table className="inv5-table">
              <thead>
                <tr {...groupProps("itemsHeader")}>
                  <th className="inv5-th inv5-th-num">#</th>
                  <th className="inv5-th inv5-th-desc">Description</th>
                  <th className="inv5-th inv5-th-qty">Qty</th>
                  <th className="inv5-th inv5-th-price">Unit Price (Rs.)</th>
                  <th className="inv5-th inv5-th-amt">Amount (Rs.)</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item, index) => (
                  <tr key={`${item.name}-${index}`}>
                    <td className="inv5-td inv5-td-num" {...groupProps("itemNumber")}>{index + 1}</td>
                    <td className="inv5-td inv5-td-desc">
                      <strong
                        className="inv5-item-name"
                        title={item.name}
                        {...groupProps("serviceName")}
                      >
                        {getInvoiceItemNameDisplay(item)}
                      </strong>
                      {item.description && (() => {
                        const compact = getSmartPdfCompactDescription(item);
                        return (
                          <small
                            className={`inv5-item-note ${compact.isSmartPdfRow ? "inv5-smart-pdf-note" : ""}`}
                            style={{ whiteSpace: compact.isSmartPdfRow ? "normal" : "pre-line" }}
                            title={compact.isSmartPdfRow ? item.description : undefined}
                            {...groupProps("itemDescription")}
                          >
                            {compact.text}
                          </small>
                        );
                      })()}
                    </td>
                    <td className="inv5-td inv5-td-qty" {...groupProps("quantity")}>{item.quantity}</td>
                    <td className="inv5-td inv5-td-price" {...groupProps("unitPrice")}>{getInvoiceUnitPriceDisplay(item)}</td>
                    <td className="inv5-td inv5-td-amt" {...groupProps("amount")}>{formatLKR(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* ===== TOTALS & EXTRA ===== */}
            <section className="inv5-totals-wrap">
              {invoice.extraAmount > 0 && (
                <div className="inv5-extra-box" {...groupProps("extraPayment")}>
                  <div className="inv5-section-badge">EXTRA PAYMENT DETAILS</div>
                  <div className="inv5-extra-row">
                    <span className="inv5-extra-label">Extra Received</span>
                    <span className="inv5-extra-sep">:</span>
                    <span className="inv5-extra-value">{formatLKR(invoice.extraAmount)}</span>
                  </div>
                  <div className="inv5-extra-row">
                    <span className="inv5-extra-label">Handled As</span>
                    <span className="inv5-extra-sep">:</span>
                    <span className="inv5-extra-value">{extraStatus || "-"}</span>
                  </div>
                  {invoice.extraAmountHandling === "credit" && (
                    <div className="inv5-extra-row">
                      <span className="inv5-extra-label">Current Credit Balance</span>
                      <span className="inv5-extra-sep">:</span>
                      <span className="inv5-extra-value">{formatLKR(invoice.extraAmount)}</span>
                    </div>
                  )}
                  {invoice.extraAmountHandling === "credit" && (
                    <div className="inv5-extra-row inv5-extra-note-row">
                      <span className="inv5-extra-label">Note</span>
                      <span className="inv5-extra-sep">:</span>
                      <span className="inv5-extra-value inv5-extra-note">This amount can be used for future jobs.</span>
                    </div>
                  )}
                </div>
              )}

              <div className="inv5-totals-box">
                <div className="inv5-total-row">
                  <span {...groupProps("subtotalLabel")}>Sub Total</span>
                  <span className="inv5-total-sep">:</span>
                  <strong {...groupProps("subtotalValue")}>{formatLKR(invoice.subTotal)}</strong>
                </div>
                <div className="inv5-total-row">
                  <span {...groupProps("discountLabel")}>Discount</span>
                  <span className="inv5-total-sep">:</span>
                  <strong {...groupProps("discountValue")}>{formatLKR(invoice.discount)}</strong>
                </div>
                <div className="inv5-total-row inv5-grand-row">
                  <span>GRAND TOTAL</span>
                  <span className="inv5-total-sep">:</span>
                  <strong {...groupProps("grandTotalValue")}>{formatLKR(invoice.grandTotal)}</strong>
                </div>
                {customerCreditUsed > 0 && (
                  <div className="inv5-total-row">
                    <span>Customer Credit Used</span>
                    <span className="inv5-total-sep">:</span>
                    <strong>-{formatLKR(customerCreditUsed)}</strong>
                  </div>
                )}
                <div className="inv5-total-row">
                  <span>Cash / Payment Received</span>
                  <span className="inv5-total-sep">:</span>
                  <strong {...groupProps("paidValue")}>{formatLKR(invoice.paidAmount)}</strong>
                </div>
                <div className="inv5-total-row inv5-balance-row">
                  <span>BALANCE DUE</span>
                  <span className="inv5-total-sep">:</span>
                  <strong {...groupProps("balanceValue")}>{formatLKR(invoice.balance)}</strong>
                </div>
                {customerCreditUsed > 0 && (
                  <div className="inv5-total-row">
                    <span>Remaining Customer Credit</span>
                    <span className="inv5-total-sep">:</span>
                    <strong>{formatLKR(customerCreditAfter)}</strong>
                  </div>
                )}
              </div>
            </section>

            {/* ===== FOOTER ===== */}
            <footer className="inv5-footer" {...groupProps("footer")}>
              <div className="inv5-footer-left">
                {whatsAppQr ? (
                  <img
                    className="inv5-qr"
                    src={whatsAppQr}
                    alt="Company WhatsApp QR code"
                  />
                ) : (
                  <div className="inv5-qr-placeholder">QR</div>
                )}
                <div className="inv5-qr-info">
                  <span className="inv5-qr-label">WhatsApp</span>
                  <strong className="inv5-qr-num">{companyWhatsApp || "-"}</strong>
                  <small className="inv5-qr-hint">Chat with us on WhatsApp!</small>
                </div>
              </div>

              {design.showThankYou && (
                <div className="inv5-footer-center">
                  <strong className="inv5-thank">Thank You!</strong>
                  <span className="inv5-appreciate">For Choosing Us. See You Again!</span>
                </div>
              )}
            </footer>

            <div className="inv5-powered">
              Generated by UDN Graphic ERP System
            </div>
          </div>
        </div>

        <div className={`flex flex-wrap items-center justify-end gap-2 border-t border-zinc-800 p-3 ${isPageMode ? "sticky bottom-0 bg-zinc-950/95 backdrop-blur" : ""}`}>
          <button
            onClick={handleDownloadPDF}
            disabled={isGeneratingPdf}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {isGeneratingPdf ? "Generating PDF..." : "Download PDF"}
          </button>

          <button
            onClick={handleWhatsAppPdfShare}
            disabled={isSharingPdf || isGeneratingPdf}
            className="rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSharingPdf ? "Preparing WhatsApp PDF..." : "WhatsApp PDF"}
          </button>

          <button
            onClick={handlePrint}
            className="rounded-xl bg-zinc-800 px-4 py-2 text-xs font-semibold text-white"
          >
            Print Invoice
          </button>
        </div>
      </div>
    </div>
  );
}
