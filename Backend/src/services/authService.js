import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const safeUser = ({ password_hashed: _hash, ...user }) => user;
export function createAuthService(
  users,
  {
    secret = () => process.env.JWT_SECRET,
    hashCompare = bcrypt.compare,
    sign = jwt.sign,
  } = {},
) {
  return {
    async login(username, password) {
      const user = await users.findByUsername(username);
      if (
        !user ||
        !(await hashCompare(String(password ?? ""), user.password_hashed))
      )
        throw Object.assign(
          new Error("اسم المستخدم أو كلمة المرور غير صحيحة."),
          { status: 401 },
        );
      return {
        token: sign(
          { id: user.id, role: user.role, name: user.name },
          secret(),
          { expiresIn: "12h" },
        ),
        user: safeUser(user),
      };
    },
    async approveDiscount({ username, password, amount, subtotal }) {
      const admin = await users.findAdminByUsername(username);
      if (
        !admin ||
        !(await hashCompare(String(password ?? ""), admin.password_hashed))
      )
        throw Object.assign(new Error("بيانات المدير غير صحيحة."), {
          status: 401,
        });
      if (
        !Number.isFinite(amount) ||
        !Number.isFinite(subtotal) ||
        amount <= 0 ||
        amount > subtotal
      )
        throw Object.assign(new Error("مبلغ الخصم غير صالح."), { status: 400 });
      return {
        approval_token: sign(
          {
            purpose: "discount",
            role: "admin",
            admin_id: admin.id,
            amount,
            subtotal,
          },
          secret(),
          { expiresIn: "10m" },
        ),
      };
    },
  };
}
