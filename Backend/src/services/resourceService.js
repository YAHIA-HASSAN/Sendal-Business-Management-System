import bcrypt from "bcryptjs";
import {
  adminReadResources,
  resourceDefinitions,
} from "../domain/resourceDefinitions.js";

const fail = (status, message) => Object.assign(new Error(message), { status });
const safeUser = ({ password_hashed: _hash, ...user }) => user;
export function createResourceService(
  repository,
  { hashPassword = (password) => bcrypt.hash(password, 10) } = {},
) {
  return {
    async list(resource, query, actor) {
      if (!Object.hasOwn(resourceDefinitions, resource))
        throw fail(404, "المورد غير موجود.");
      if (adminReadResources.has(resource) && actor.role !== "admin")
        throw fail(403, "ليس لديك صلاحية لعرض هذه البيانات.");
      return repository.list(resource, query);
    },
    async get(resource, id) {
      if (resource !== "bills") throw fail(404, "السجل غير موجود.");
      const row = await repository.getBill(id);
      if (!row) throw fail(404, "الفاتورة غير موجودة.");
      return row;
    },
    async create(resource, input, actor) {
      if (!["customers", "categories", "users"].includes(resource))
        throw fail(405, "استخدم العملية المخصصة لهذا المورد.");
      if (["categories", "users"].includes(resource) && actor.role !== "admin")
        throw fail(403, "هذه العملية للمدير فقط.");
      if (resource === "categories") {
        if (!input.name?.trim()) throw fail(400, "اسم التصنيف مطلوب.");
        return repository.createCategory(input.name.trim());
      }
      if (resource === "customers") {
        if (!input.name?.trim() || !input.phone_number?.trim())
          throw fail(400, "اسم العميل ورقم هاتفه مطلوبان.");
        return repository.createCustomer({
          ...input,
          name: input.name.trim(),
          phone_number: input.phone_number.trim(),
        });
      }
      if (
        !input.name?.trim() ||
        !input.username?.trim() ||
        !input.password ||
        !["admin", "seller"].includes(input.role) ||
        !input.start_date
      )
        throw fail(400, "بيانات المستخدم غير مكتملة.");
      const row = await repository.createUser({
        ...input,
        password_hashed: await hashPassword(input.password),
        salary: Number(input.salary ?? 0),
        mobile_number: input.mobile_number ?? "",
      });
      return safeUser(row);
    },
    async update(resource, id, input, actor) {
      if (!["customers", "users"].includes(resource))
        throw fail(405, "لا يمكن تعديل هذا المورد مباشرة.");
      if (resource === "users" && actor.role !== "admin")
        throw fail(403, "هذه العملية للمدير فقط.");
      if (
        resource === "users" &&
        input.role &&
        !["admin", "seller"].includes(input.role)
      )
        throw fail(400, "دور المستخدم غير صالح.");
      const patch = { ...input };
      delete patch.password;
      if (resource === "users" && input.password)
        patch.password_hashed = await hashPassword(input.password);
      const row = await repository.update(resource, id, patch);
      if (!row) throw fail(404, "السجل غير موجود.");
      return resource === "users" ? safeUser(row) : row;
    },
    async remove(resource, id, actor) {
      if (resource === "products") {
        if (actor.role !== "admin") throw fail(403, "هذه العملية للمدير فقط.");
        const [product, impactedBills] = await Promise.all([
          repository.delete(resource, id),
          repository.impactedBills(id),
        ]);
        if (!product) throw fail(404, "المنتج غير موجود.");
        return { ...product, impacted_bills: impactedBills };
      }
      if (!["customers", "users"].includes(resource))
        throw fail(405, "لا يمكن حذف هذا المورد.");
      if (resource === "users" && actor.role !== "admin")
        throw fail(403, "هذه العملية للمدير فقط.");
      const row = await repository.delete(resource, id);
      if (!row) throw fail(404, "السجل غير موجود.");
      return resource === "users" ? safeUser(row) : row;
    },
  };
}
