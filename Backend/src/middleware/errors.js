export function notFound(_req, res) {
  res.status(404).json({ message: "المسار المطلوب غير موجود." });
}

export function errorHandler(error, _req, res, _next) {
  const status = error.status ?? (error.code === "23505" ? 409 : 500);
  if (status >= 500) console.error(error);
  const message =
    error.code === "23505"
      ? "القيمة مستخدمة بالفعل."
      : (error.message ?? "حدث خطأ غير متوقع.");
  res.status(status).json({ message });
}
