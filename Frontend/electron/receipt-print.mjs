const money = new Intl.NumberFormat("ar-EG", { style: "currency", currency: "EGP", maximumFractionDigits: 2 });
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export function receiptDocument(receipt) {
  const line = (label, value) => `<div class="line"><span>${escapeHtml(label)}</span><strong><bdi>${escapeHtml(value)}</bdi></strong></div>`;
  const formatMoney = (value) => money.format(Number(value) || 0);
  const paid = (receipt.payments ?? []).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const items = (receipt.items ?? []).map((item) =>
    line(`${item.name} × ${item.quantity}`, formatMoney(Number(item.price) * Number(item.quantity))),
  ).join("");
  const number = String(receipt.number).padStart(5, "0");
  const customer = [receipt.customerName, receipt.customerPhone].filter(Boolean).join(" — ");
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>Invoice-${escapeHtml(number)}</title><style>
    @page { margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: white; color: black; }
    body { width: 80mm; font: 12px 'Segoe UI', Tahoma, sans-serif; }
    main { width: 72mm; margin: 0 auto; padding: 4mm 0; }
    h1, p { text-align: center; margin: 3px 0; }
    h1 { font-size: 20px; }
    hr { border: 0; border-top: 1px solid black; margin: 6px 0; }
    .line { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; padding: 3px 0; }
    .line strong { flex-shrink: 0; }
    bdi { unicode-bidi: isolate; }
    .notes { text-align: right; white-space: pre-wrap; overflow-wrap: anywhere; }
    </style></head><body><main>
    <h1>سندال</h1><p>فاتورة بيع #${escapeHtml(number)}</p>
    ${customer ? `<p>${escapeHtml(customer)}</p>` : ""}
    <p>${escapeHtml(receipt.date)}</p><hr>${items}<hr>
    ${line("الخصم", formatMoney(receipt.discount))}
    ${line("صافي الفاتورة", formatMoney(receipt.amount))}
    ${line("المدفوع", formatMoney(paid))}
    ${line("المتبقي", formatMoney(Math.max(0, Number(receipt.amount) - paid)))}
    ${receipt.notes ? `<p class="notes">${escapeHtml(receipt.notes)}</p>` : ""}
    </main></body></html>`;
}
