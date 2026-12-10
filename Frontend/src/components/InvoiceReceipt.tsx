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
    documentTitle: `Invoice-${details.bill.id}`,
    pageStyle: "@page { size: 80mm auto; margin: 3mm; }",
    print: async (printFrame) => {
      if (window.sendalDesktop?.printInvoice) {
        const contentHeight =
          printFrame.contentDocument?.body.scrollHeight ??
          contentRef.current?.scrollHeight ??
          0;
        await window.sendalDesktop.printInvoice(contentHeight);
        return;
      }
      const printWindow = printFrame.contentWindow;
      if (!printWindow) throw new Error("تعذر فتح معاينة الطباعة.");
      printWindow.focus();
      printWindow.print();
    },
    onAfterPrint,
    onPrintError: (_location, error) => setPrintError(error.message),
  });

  useEffect(() => {
    if (!autoPrint || autoPrintStarted.current) return;
    autoPrintStarted.current = true;
    const timer = window.setTimeout(() => printReceipt(), 300);
    return () => window.clearTimeout(timer);
  }, [autoPrint, printReceipt]);

  return (
    <div
      className="payment-overlay invoice-receipt-overlay"
      role="presentation"
    >
      <section
        className="invoice-receipt-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`إيصال الفاتورة ${details.bill.id}`}
        dir="rtl"
      >
        <div className="invoice-receipt-sheet" ref={contentRef}>
          <h2>سندال</h2>
          <p>فاتورة بيع #{details.bill.id}</p>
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
              <strong>{money.format(item.price * item.quantity)}</strong>
            </div>
          ))}
          <hr />
          <div className="invoice-receipt-line">
            <span>الخصم</span>
            <strong>{money.format(details.bill.discount_amount)}</strong>
          </div>
          <div className="invoice-receipt-line">
            <span>صافي الفاتورة</span>
            <strong>{money.format(details.bill.amount)}</strong>
          </div>
          <div className="invoice-receipt-line">
            <span>المدفوع</span>
            <strong>{money.format(paid)}</strong>
          </div>
          <div className="invoice-receipt-line">
            <span>المتبقي</span>
            <strong>
              {money.format(Math.max(0, details.bill.amount - paid))}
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
            onClick={() => printReceipt()}
          >
            طباعة إيصال 80 مم
          </button>
        </footer>
      </section>
    </div>
  );
}
