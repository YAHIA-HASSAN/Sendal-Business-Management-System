import test from "node:test";
import assert from "node:assert/strict";
import { createBillingService } from "../../src/services/billingService.js";

function fakeRepository() {
  const state = {
    stock: 5,
    bills: [],
    sold: [],
    stockMoves: [],
    payments: [],
    cashMoves: [],
    cashBalance: 0,
    status: [],
    nextInvoiceNumber: 1,
  };
  const ops = {
    customerExists: async () => true,
    lockSaleProduct: async (id) => ({
      id,
      name: "شاحن",
      stock: state.stock,
      price: 100,
    }),
    nextInvoiceNumber: async () => state.nextInvoiceNumber++,
    createBill: async (row) => {
      const saved = { ...row, invoice_number: row.invoiceNumber };
      state.bills.push(saved);
      return saved;
    },
    createSoldItem: async (row) => state.sold.push(row),
    decreaseStock: async (_id, quantity) => {
      state.stock -= quantity;
    },
    createStockMovement: async (row) => state.stockMoves.push(row),
    addPayment: async (row) => {
      state.payments.push(row);
      return row;
    },
    createCashMovement: async (row) => state.cashMoves.push(row),
    increaseDrawer: async (amount) => {
      state.cashBalance += amount;
    },
    lockBillByNumber: async (invoiceNumber) => state.bills.find((bill) => bill.invoice_number === invoiceNumber),
    paidForBill: async (id) =>
      state.payments
        .filter((payment) => payment.billId === id)
        .reduce((sum, payment) => sum + payment.amount, 0),
    updateBillStatus: async (id, status) => state.status.push({ id, status }),
    lockDrawer: async () => ({ balance: state.cashBalance }),
    createCashMovementReturning: async (row) => row,
    decreaseDrawer: async (amount) => {
      state.cashBalance -= amount;
    },
    getBillByNumber: async (invoiceNumber) => state.bills.find((bill) => bill.invoice_number === invoiceNumber),
    deleteBill: async () => null,
  };
  return {
    state,
    repository: { ...ops, transaction: async (work) => work(ops) },
  };
}

test("issues an invoice with an atomic stock movement and cash payment", async () => {
  const { state, repository } = fakeRepository();
  let id = 0;
  const service = createBillingService(repository, {
    uuid: () => `id-${++id}`,
    now: () => new Date("2026-12-01T10:00:00.000Z"),
  });
  const bill = await service.issueBill(
    {
      items: [{ product_id: "p1", quantity: 2, price_per_each: 100 }],
      payments: [{ payment_method: "cash", amount: 50 }],
      discount_amount: 0,
    },
    { id: "seller-1" },
  );
  assert.equal(bill.status, "partial");
  assert.equal(bill.amount, 200);
  assert.equal(bill.invoice_number, 1);
  assert.equal(state.stock, 3);
  assert.equal(state.sold.length, 1);
  assert.equal(state.stockMoves[0].type, "out");
  assert.equal(state.cashMoves.length, 1);
  assert.equal(state.cashBalance, 50);
});

test("rejects stale prices, insufficient stock, and unapproved discounts before creating a bill", async () => {
  const { state, repository } = fakeRepository();
  const service = createBillingService(repository, {
    verifyApproval: () => {
      throw new Error("invalid");
    },
  });
  await assert.rejects(
    service.issueBill(
      {
        items: [{ product_id: "p1", quantity: 1, price_per_each: 90 }],
        payments: [],
        discount_amount: 0,
      },
      { id: "seller-1" },
    ),
    { status: 409 },
  );
  await assert.rejects(
    service.issueBill(
      {
        items: [{ product_id: "p1", quantity: 6, price_per_each: 100 }],
        payments: [],
        discount_amount: 0,
      },
      { id: "seller-1" },
    ),
    { status: 409 },
  );
  await assert.rejects(
    service.issueBill(
      {
        items: [{ product_id: "p1", quantity: 1, price_per_each: 100 }],
        payments: [],
        discount_amount: 5,
      },
      { id: "seller-1" },
    ),
    { status: 403 },
  );
  assert.equal(state.bills.length, 0);
  assert.equal(state.stock, 5);
});

test("rejects an overpayment and records a valid later cash payment", async () => {
  const { state, repository } = fakeRepository();
  const service = createBillingService(repository);
  state.bills.push({ id: "bill-1", invoice_number: 1, amount: 100, status: "unpaid" });
  await assert.rejects(
    service.addBillPayment(
      "1",
      { amount: 101, payment_method: "cash" },
      { id: "seller-1" },
    ),
    { status: 400 },
  );
  await service.addBillPayment(
    "1",
    { amount: 60, payment_method: "cash" },
    { id: "seller-1" },
  );
  assert.equal(state.payments.length, 1);
  assert.equal(state.cashBalance, 60);
  assert.equal(state.status[0].status, "partial");
});
