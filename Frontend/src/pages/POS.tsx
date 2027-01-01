import { useState } from "react";
import { usePOS } from "../features/pos/usePOS";
import SearchForm from "../components/SearchForm/SearchForm";
import Purchase from "../components/Purchase/Purchase";
import DiscountApprovalDialog from "../components/POS/DiscountApprovalDialog";
import PaymentDialog from "../components/POS/PaymentDialog";
import InvoiceReceipt from "../components/InvoiceReceipt";
import "./POS.css";

export default function POS() {
  const state = usePOS();
  const {
    navigate,
    products,
    customers,
    loading,
    search,
    setSearch,
    items,
    paymentStep,
    setPaymentStep,
    issuing,
    payments,
    setPayments,
    error,
    setError,
    customerId,
    setCustomerId,
    discountAmount,
    setDiscountAmount,
    discountModalOpen,
    setDiscountModalOpen,
    discountError,
    setDiscountError,
    customerModalOpen,
    setCustomerModalOpen,
    customerSaving,
    issuedReceipt,
    subtotal,
    total,
    paid,
    remaining,
    invalidDiscount,
    invalidPayments,
    isDiscountApproved,
    selectedQuantities,
    matchingProducts,
    addProduct,
    changeQuantity,
    clearInvoice,
    startPayment,
    handleApproveDiscount,
    handleCreateCustomer,
    handleIssueInvoice,
    setItems,
    invalidateDiscountApproval,
  } = state;

  return (
    <main className="page pos-page" dir="rtl">
      <header className="pos-heading">
        <div>
          <p className="pos-eyebrow">نقطة البيع</p>
          <h1>فاتورة جديدة</h1>
          <p>ابحث عن المنتجات وأضفها إلى الفاتورة.</p>
        </div>
        <button
          className="pos-back-button"
          type="button"
          onClick={() => navigate("/Bills")}
        >
          العودة للفواتير
        </button>
      </header>
      {loading ? (
        <div className="page-state">جارٍ تحميل المنتجات والعملاء…</div>
      ) : error && !products.length ? (
        <div className="page-state error" role="alert">
          {error}
        </div>
      ) : (
        <div className="pos-columns">
          <SearchForm
            products={matchingProducts}
            search={search}
            selectedQuantities={selectedQuantities}
            onSearchChange={setSearch}
            onAddProduct={addProduct}
          />
          <Purchase
            items={items}
            products={products}
            customers={customers}
            customerId={customerId}
            warranty={state.warranty}
            notes={state.notes}
            subtotal={subtotal}
            total={total}
            discountAmount={discountAmount}
            isDiscountApproved={isDiscountApproved}
            invalidDiscount={invalidDiscount}
            error={error}
            onCustomerChange={setCustomerId}
            onCreateCustomer={() => setCustomerModalOpen(true)}
            onWarrantyChange={state.setWarranty}
            onNotesChange={state.setNotes}
            onDiscountChange={(amount) => {
              setDiscountAmount(Math.round(amount * 100) / 100);
              invalidateDiscountApproval();
            }}
            onRequestDiscountApproval={() => {
              setDiscountError("");
              setDiscountModalOpen(true);
            }}
            onQuantityChange={changeQuantity}
            onRemoveLine={(productId) => {
              setItems((current) =>
                current.filter((item) => item.productId !== productId),
              );
              invalidateDiscountApproval();
            }}
            onClearInvoice={clearInvoice}
            onContinueToPayment={startPayment}
          />
        </div>
      )}
      {discountModalOpen && (
        <DiscountApprovalDialog
          discountAmount={discountAmount}
          error={discountError}
          onApprove={handleApproveDiscount}
          onClose={() => setDiscountModalOpen(false)}
        />
      )}
      {paymentStep && (
        <PaymentDialog
          total={total}
          paid={paid}
          remaining={remaining}
          payments={payments}
          invalidPayments={invalidPayments}
          error={error}
          isIssuing={issuing}
          onAddPayment={() =>
            setPayments((current) => [
              ...current,
              {
                id: `${Date.now()}-${Math.random()}`,
                method: "cash",
                amount: "",
              },
            ])
          }
          onUpdatePayment={(id, updates) =>
            setPayments((current) =>
              current.map((payment) =>
                payment.id === id ? { ...payment, ...updates } : payment,
              ),
            )
          }
          onRemovePayment={(id) =>
            setPayments((current) =>
              current.filter((payment) => payment.id !== id),
            )
          }
          onClose={() => {
            setPaymentStep(false);
            setError("");
          }}
          onIssue={handleIssueInvoice}
        />
      )}
      {issuedReceipt && (
        <InvoiceReceipt
          details={issuedReceipt}
          customer={customers.find(
            (customer) => customer.id === issuedReceipt.bill.buyer_id,
          )}
          autoPrint
          onAfterPrint={() =>
            navigate("/Bills", {
              state: {
                issuedInvoiceNumber: String(issuedReceipt.bill.invoice_number),
              },
            })
          }
          onClose={() =>
            navigate("/Bills", {
              state: {
                issuedInvoiceNumber: String(issuedReceipt.bill.invoice_number),
              },
            })
          }
        />
      )}
      {customerModalOpen && (
        <CustomerQuickCreate
          saving={customerSaving}
          onClose={() => setCustomerModalOpen(false)}
          onSave={handleCreateCustomer}
        />
      )}
    </main>
  );
}

function CustomerQuickCreate({
  saving,
  onClose,
  onSave,
}: {
  saving: boolean;
  onClose: () => void;
  onSave: (name: string, phone: string) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  return (
    <div className="payment-overlay" role="presentation">
      <form
        className="payment-dialog discount-approval-form"
        dir="rtl"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(name.trim(), phone.trim());
        }}
      >
        <h2>إضافة عميل</h2>
        <label className="invoice-field">
          <span>اسم العميل</span>
          <input
            autoFocus
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="invoice-field">
          <span>رقم الهاتف</span>
          <input
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </label>
        <footer className="payment-actions">
          <button
            type="button"
            className="payment-back-button"
            onClick={onClose}
          >
            إلغاء
          </button>
          <button className="checkout-button" disabled={saving} type="submit">
            {saving ? "جارٍ الحفظ…" : "حفظ العميل"}
          </button>
        </footer>
      </form>
    </div>
  );
}
