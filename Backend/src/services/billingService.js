import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const fail = (status, message) => Object.assign(new Error(message), { status });

export function createBillingService(
  repository,
  {
    verifyApproval = (token) => jwt.verify(token, process.env.JWT_SECRET),
    uuid = randomUUID,
    now = () => new Date().toISOString(),
  } = {},
) {
  async function recordPayment(db, billId, invoiceNumber, payment, userId, datetime) {
    const saved = await db.addPayment({
      billId,
      amount: payment.amount,
      method: payment.payment_method,
      datetime,
    });
    if (payment.payment_method === "cash") {
      const movementId = uuid();
      await db.createCashMovement({
        id: movementId,
        datetime,
        amount: payment.amount,
        type: "in",
        reason: `دفعة نقدية للفاتورة رقم ${invoiceNumber}`,
        userId,
        billId,
      });
      await db.increaseDrawer(payment.amount, movementId);
    }
    return saved;
  }

  return {
    async issueBill(input, actor) {
      if (!Array.isArray(input.items) || !input.items.length)
        throw fail(400, "يجب أن تحتوي الفاتورة على منتج واحد على الأقل.");
      const discount = Number(input.discount_amount ?? 0);
      const payments = Array.isArray(input.payments) ? input.payments : [];
      return repository.transaction(async (db) => {
        if (input.buyer_id && !(await db.customerExists(input.buyer_id)))
          throw fail(400, "العميل غير موجود.");
        const products = new Map();
        for (const line of input.items) {
          if (!Number.isInteger(line.quantity) || line.quantity <= 0)
            throw fail(400, "كمية المنتج غير صالحة.");
          const product =
            products.get(line.product_id)?.product ??
            (await db.lockSaleProduct(line.product_id));
          if (!product) throw fail(400, "المنتج غير موجود أو غير نشط.");
          if (Number(product.price) !== Number(line.price_per_each))
            throw fail(
              409,
              `تغير سعر المنتج ${product.name}. حدّث الفاتورة قبل الإصدار.`,
            );
          const current = products.get(line.product_id) ?? {
            product,
            quantity: 0,
          };
          current.quantity += line.quantity;
          products.set(line.product_id, current);
        }
        let subtotal = 0;
        for (const { product, quantity } of products.values()) {
          if (quantity > product.stock)
            throw fail(409, `المخزون غير كافٍ للمنتج ${product.name}.`);
          subtotal += quantity * Number(product.price);
        }
        subtotal = roundMoney(subtotal);
        if (!Number.isFinite(discount) || discount < 0 || discount > subtotal)
          throw fail(400, "قيمة الخصم غير صالحة.");
        if (discount > 0) {
          try {
            const proof = verifyApproval(input.discount_approval_token);
            if (
              proof.purpose !== "discount" ||
              proof.role !== "admin" ||
              proof.amount !== discount ||
              proof.subtotal !== subtotal
            )
              throw new Error();
          } catch {
            throw fail(403, "اعتماد المدير للخصم غير صالح أو منتهي.");
          }
        }
        const total = roundMoney(subtotal - discount);
        if (
          payments.some(
            (p) =>
              !Number.isFinite(Number(p.amount)) ||
              Number(p.amount) < 0 ||
              !["cash", "wallet", "card", "bank"].includes(p.payment_method),
          )
        )
          throw fail(400, "بيانات الدفعات غير صالحة.");
        const paid = roundMoney(
          payments.reduce((sum, p) => sum + Number(p.amount), 0),
        );
        if (paid > total)
          throw fail(400, "المدفوع لا يمكن أن يتجاوز صافي الفاتورة.");
        const billId = `bill-${uuid()}`;
        const invoiceNumber = await db.nextInvoiceNumber();
        const datetime = now();
        const remaining = roundMoney(total - paid);
        const bill = await db.createBill({
          id: billId,
          datetime,
          status: remaining === 0 ? "paid" : paid === 0 ? "unpaid" : "partial",
          sellerId: actor.id,
          customerId: input.buyer_id || null,
          notes: String(input.notes ?? ""),
          amount: total,
          discount,
          invoiceNumber,
        });
        for (const { product, quantity } of products.values()) {
          await db.createSoldItem({
            productId: product.id,
            billId,
            quantity,
            price: Number(product.price),
          });
          await db.decreaseStock(product.id, quantity);
          await db.createStockMovement({
            type: "out",
            quantity,
            productId: product.id,
            userId: actor.id,
            billId,
          });
        }
        for (const payment of payments.filter(
          (item) => Number(item.amount) > 0,
        ))
          await recordPayment(
            db,
            billId,
            invoiceNumber,
            { ...payment, amount: Number(payment.amount) },
            actor.id,
            datetime,
          );
        return bill;
      });
    },
    async addBillPayment(invoiceNumberInput, input, actor) {
      const invoiceNumber = Number(invoiceNumberInput);
      if (!Number.isSafeInteger(invoiceNumber) || invoiceNumber <= 0)
        throw fail(400, "رقم الفاتورة غير صالح.");
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0)
        throw fail(400, "مبلغ الدفعة غير صالح.");
      if (!["cash", "wallet", "card", "bank"].includes(input.payment_method))
        throw fail(400, "طريقة الدفع غير صالحة.");
      return repository.transaction(async (db) => {
        const bill = await db.lockBillByNumber(invoiceNumber);
        if (!bill) throw fail(404, "الفاتورة غير موجودة.");
        const paid = await db.paidForBill(bill.id);
        if (roundMoney(paid + amount) > Number(bill.amount))
          throw fail(400, "الدفعة تتجاوز المبلغ المتبقي.");
        const payment = await recordPayment(
          db,
          bill.id,
          bill.invoice_number,
          { amount, payment_method: input.payment_method },
          actor.id,
          now(),
        );
        await db.updateBillStatus(
          bill.id,
          roundMoney(paid + amount) === Number(bill.amount)
            ? "paid"
            : "partial",
        );
        return payment;
      });
    },
    async deleteBill(invoiceNumberInput, actor) {
      const invoiceNumber = Number(invoiceNumberInput);
      if (!Number.isSafeInteger(invoiceNumber) || invoiceNumber <= 0)
        throw fail(400, "رقم الفاتورة غير صالح.");
      const existingBill = await repository.getBillByNumber(invoiceNumber);
      if (!existingBill) throw fail(404, "الفاتورة غير موجودة.");
      const bill = await repository.deleteBill(existingBill.id, actor);
      if (!bill) throw fail(404, "الفاتورة غير موجودة.");
      return bill;
    },
    async getBill(invoiceNumberInput) {
      const invoiceNumber = Number(invoiceNumberInput);
      if (!Number.isSafeInteger(invoiceNumber) || invoiceNumber <= 0)
        throw fail(400, "رقم الفاتورة غير صالح.");
      const bill = await repository.getBillByNumber(invoiceNumber);
      if (!bill) throw fail(404, "الفاتورة غير موجودة.");
      return bill;
    },
  };
}
