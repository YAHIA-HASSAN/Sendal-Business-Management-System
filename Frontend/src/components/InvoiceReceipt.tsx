import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import type { getBillDetails } from "../services/billingService";
import type { Customer } from "../data/invoiceStore";
import "./InvoiceReceipt.css";

export type ReceiptDetails = Awaited<ReturnType<typeof getBillDetails>>;
const money = new Intl.NumberFormat("ar-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

export default function InvoiceReceipt({
  details,
  customer,
  onClose,
  autoPrint = false,
  onAfterPrint,
}: {
  details: ReceiptDetails;
  customer?: Customer;
  onClose: () => void;
  autoPrint?: boolean;
  onAfterPrint?: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const autoPrintStarted = useRef(false);
  const [printError, setPrintError] = useState("");
  const paid = details.payments.reduce(
    (sum, payment) => sum + payment.amount,
    0,
  );
  const printReceipt = useReactToPrint({
    contentRef,
    documentTitle: `Invoice-${details.bill.invoice_number}`,
    pageStyle: "@page { size: auto; margin: 3mm; } body { width: 74mm; margin: 0; }",
    print: async (printFrame) => {
      const printWindow = printFrame.contentWindow;
      if (!printWindow) throw new Error("تعذر فتح معاينة الطباعة.");
      printWindow.focus();
      printWindow.print();
    },
    onAfterPrint,
    onPrintError: (_location, error) => setPrintError(error.message),
  });

  function printInvoice() {
    setPrintError("");
    if (!window.sendalDesktop?.printInvoice) {
      printReceipt();
      return;
    }
    void window.sendalDesktop.printInvoice({
      number: details.bill.invoice_number,
      date: new Date(details.bill.issue_datetime).toLocaleString("ar-EG"),
      customerName: customer?.name,
      customerPhone: customer?.phoneNumber,
      items: details.items.map(({ name, quantity, price }) => ({ name, quantity, price })),
      payments: details.payments.map(({ amount }) => ({ amount })),
      amount: details.bill.amount,
      discount: details.bill.discount_amount,
      notes: details.bill.notes,
    }).then(() => onAfterPrint?.()).catch((error: unknown) => {
      setPrintError(error instanceof Error ? error.message : "تعذرت طباعة الإيصال.");
    });
  }

  useEffect(() => {
    if (!autoPrint || autoPrintStarted.current) return;
    const timer = window.setTimeout(() => {
      autoPrintStarted.current = true;
      printInvoice();
    }, 300);
    return () => window.clearTimeout(timer);
    // The receipt is fixed for the lifetime of this dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint]);

  return (
    <div
      className="payment-overlay invoice-receipt-overlay"
      role="presentation"
    >
      <section
        className="invoice-receipt-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`إيصال الفاتورة ${details.bill.invoice_number}`}
        dir="rtl"
      >
        <div className="invoice-receipt-sheet" dir="rtl" lang="ar" ref={contentRef}>
          <h2>سندال</h2>
          <p>فاتورة بيع #{String(details.bill.invoice_number).padStart(5, "0")}</p>
          {customer && (
            <p>
              {customer.name}
              {customer.phoneNumber ? ` — ${customer.phoneNumber}` : ""}
            </p>
          )}
          <p>{new Date(details.bill.issue_datetime).toLocaleString("ar-EG")}</p>
          <hr />
          {details.items.map((item) => (
            <div className="invoice-receipt-line" key={item.id}>
              <span>
                {item.name} × {item.quantity}
              </span>
              <strong><bdi>{money.format(item.price * item.quantity)}</bdi></strong>
            </div>
          ))}
          <hr />
          <div className="invoice-receipt-line">
            <span>الخصم</span>
            <strong><bdi>{money.format(details.bill.discount_amount)}</bdi></strong>
          </div>
          <div className="invoice-receipt-line">
            <span>صافي الفاتورة</span>
            <strong><bdi>{money.format(details.bill.amount)}</bdi></strong>
          </div>
          <div className="invoice-receipt-line">
            <span>المدفوع</span>
            <strong><bdi>{money.format(paid)}</bdi></strong>
          </div>
          <div className="invoice-receipt-line">
            <span>المتبقي</span>
            <strong>
              <bdi>{money.format(Math.max(0, details.bill.amount - paid))}</bdi>
            </strong>
          </div>
          {details.bill.notes && (
            <p className="invoice-receipt-notes">{details.bill.notes}</p>
          )}
        </div>
        {printError && <p className="invoice-receipt-error" role="alert">{printError}</p>}
        <footer className="invoice-receipt-actions">
          <button
            className="payment-back-button"
            type="button"
            onClick={onClose}
          >
            إغلاق
          </button>
          <button
            className="checkout-button"
            type="button"
            onClick={printInvoice}
          >
            طباعة إيصال 80 مم
          </button>
        </footer>
      </section>
    </div>
  );
}
