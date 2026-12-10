const fail = (status, message) => Object.assign(new Error(message), { status });
export function createInventoryService(repository) {
  return {
    async create(input, actor) {
      if (
        !input.name?.trim() ||
        !input.code?.trim() ||
        !Number.isInteger(input.stock) ||
        input.stock < 0 ||
        !(Number(input.selling_price) > 0) ||
        !(Number(input.buying_price) >= 0)
      )
        throw fail(400, "بيانات المنتج أو الأسعار غير صالحة.");
      return repository.create(input, actor);
    },
    async update(id, input, actor) {
      if ("selling_price" in input && !(Number(input.selling_price) > 0))
        throw fail(400, "سعر البيع يجب أن يكون أكبر من صفر.");
      if ("buying_price" in input && !(Number(input.buying_price) >= 0))
        throw fail(400, "سعر الشراء غير صالح.");
      const product = await repository.update(id, input, actor);
      if (!product) throw fail(404, "المنتج غير موجود.");
      return product;
    },
  };
}
