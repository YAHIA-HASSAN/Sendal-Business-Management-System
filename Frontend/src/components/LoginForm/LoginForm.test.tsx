import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LoginForm from "./LoginForm";

describe("LoginForm", () => {
  it("submits trimmed username, password, and remember preference", () => {
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/اسم المستخدم/), {
      target: { value: "  noah  " },
    });
    fireEvent.change(screen.getByPlaceholderText("أدخل كلمة المرور"), {
      target: { value: "demo123" },
    });
    fireEvent.click(screen.getByLabelText(/تذكرني/));
    fireEvent.click(screen.getByRole("button", { name: /تسجيل الدخول/ }));
    expect(onSubmit).toHaveBeenCalledWith({
      username: "noah",
      password: "demo123",
      rememberMe: true,
    });
  });

  it("renders API errors accessibly", () => {
    render(<LoginForm error="تعذر تسجيل الدخول" />);
    expect(screen.getByRole("alert")).toHaveTextContent("تعذر تسجيل الدخول");
  });
});
