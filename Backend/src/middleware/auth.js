import jwt from "jsonwebtoken";

export function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "يلزم تسجيل الدخول." });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res
      .status(401)
      .json({ message: "انتهت صلاحية الجلسة. سجل الدخول مرة أخرى." });
  }
}

export function allowRoles(...roles) {
  return (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : res
          .status(403)
          .json({ message: "ليس لديك صلاحية لتنفيذ هذا الإجراء." });
}
