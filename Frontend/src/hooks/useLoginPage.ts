import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LoginCredentials } from "../components/LoginForm/LoginForm";
import { login as loginRequest } from "../services/authService";
import { useAuth } from "../auth/AuthContext";

export function useLoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [message, setMessage] = useState("");
  async function handleLogin(credentials: LoginCredentials) {
    setMessage("");
    try {
      const result = await loginRequest(
        credentials.username,
        credentials.password,
      );
      login(result.user, result.token, credentials.rememberMe);
      navigate("/Home", { replace: true });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "تعذر الاتصال بخادم الاختبار.",
      );
    }
  }
  return { message, handleLogin };
}
