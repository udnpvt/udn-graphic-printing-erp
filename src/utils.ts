/**
 * UDN Graphic & Printing ERP - Shared Utilities
 */

import { Invoice, Customer, RawMaterial, Product, Service, Expense, Income } from "./types";

// Format Sri Lankan Rupees
export function formatLKR(amount: number): string {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("LKR", "Rs.");
}

// Generate an A6 print-ready HTML template or PDF trigger
export function triggerPrint() {
  window.print();
}

// Trigger browser native share or fallback copy
export async function shareInvoiceText(invoice: Invoice, companyName: string, phone: string) {
  const shareText = `*${companyName}* - Invoice ${invoice.id}\nDate: ${invoice.date}\nTotal: ${formatLKR(invoice.grandTotal)}\nPaid: ${formatLKR(invoice.paidAmount)}\nBalance Due: ${formatLKR(invoice.balance)}\nThank you for choosing us!`;
  
  if (navigator.share) {
    try {
      await navigator.share({
        title: `Invoice ${invoice.id}`,
        text: shareText,
      });
      return true;
    } catch (e) {
      console.log("Sharing failed or cancelled", e);
    }
  }
  
  // Fallback to clipboard
  try {
    await navigator.clipboard.writeText(shareText);
    return "copied";
  } catch (err) {
    console.error("Clipboard copy failed", err);
    return false;
  }
}

// Trigger WhatsApp Direct Web Link
export function getWhatsAppShareLink(invoice: Invoice, customerPhone: string, companyName: string) {
  const cleanPhone = customerPhone.replace(/[^0-9]/g, "");
  const text = encodeURIComponent(
    `*${companyName}*\n\n` +
    `Hello, here is your invoice details:\n` +
    `*Invoice No:* ${invoice.id}\n` +
    `*Date:* ${invoice.date}\n` +
    `*Total:* ${formatLKR(invoice.grandTotal)}\n` +
    `*Paid:* ${formatLKR(invoice.paidAmount)}\n` +
    `*Balance:* ${formatLKR(invoice.balance)}\n\n` +
    `Thank you!\n` +
    `Phone: ${invoice.customerPhone}`
  );
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

// Trigger Email Client Link
export function getEmailShareLink(invoice: Invoice, customerEmail: string, companyName: string) {
  const subject = encodeURIComponent(`Invoice ${invoice.id} from ${companyName}`);
  const body = encodeURIComponent(
    `Dear Customer,\n\n` +
    `Thank you for your business. Here is a summary of your invoice ${invoice.id} dated ${invoice.date}:\n\n` +
    `Total Amount: ${formatLKR(invoice.grandTotal)}\n` +
    `Paid Amount: ${formatLKR(invoice.paidAmount)}\n` +
    `Outstanding Balance: ${formatLKR(invoice.balance)}\n\n` +
    `Best regards,\n` +
    `${companyName}`
  );
  return `mailto:${customerEmail}?subject=${subject}&body=${body}`;
}

// Simple CSV export generator for Invoices
export function exportToCSV(filename: string, headers: string[], rows: any[][]) {
  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((e) => e.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
  
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Export Outstanding balances to Excel (CSV)
export function exportOutstandingToCSV(data: { customerName: string; phone: string; invoiceCount: number; latestInvoiceNo: string; latestInvoiceDate: string; totalAmount: number; totalPaid: number; balance: number }[]) {
  const headers = ["Customer Name", "Phone", "Invoice Count", "Latest Invoice No", "Latest Invoice Date", "Total Amount", "Total Paid", "Outstanding Balance"];
  const rows = data.map((d) => [
    d.customerName,
    d.phone,
    d.invoiceCount,
    d.latestInvoiceNo,
    d.latestInvoiceDate,
    d.totalAmount,
    d.totalPaid,
    d.balance,
  ]);
  exportToCSV("UDN_Outstanding_Balances.csv", headers, rows);
}

// Trigger native print PDF by using window.print() after setting target
export function printElementById(id: string) {
  const printContent = document.getElementById(id);
  if (!printContent) return;
  const originalContent = document.body.innerHTML;
  
  // Custom print overlay
  const printWindow = window.open("", "", "height=600,width=800");
  if (printWindow) {
    printWindow.document.write(`
      <html>
        <head>
          <title>Print Document</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: black; background: white; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
            .header { text-align: center; margin-bottom: 20px; }
            .footer { margin-top: 30px; text-align: center; font-size: 12px; }
            .flex { display: flex; justify-content: space-between; }
            .text-right { text-align: right; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
          <script>
            window.onload = function() {
              window.print();
              window.close();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }
}
