import LoginForm from "../components/LoginForm/LoginForm";
import { useLoginPage } from "../hooks/useLoginPage";
import sendalLogo from "../assets/sendal-logo.png";
import "./Login.css";

export default function Login() {
  const { message, handleLogin } = useLoginPage();

  return (
    <main className="login-page" dir="rtl">
      <section className="login-card" aria-labelledby="login-title">
        <header className="login-brand">
          <img src={sendalLogo} alt="شعار سندال" />
          <span>سندال</span>
        </header>
        <div className="login-intro">
          <p className="login-eyebrow">نظام إدارة الأعمال</p>
          <h1 id="login-title">مرحبًا بعودتك</h1>
          <p>سجّل الدخول للمتابعة إلى لوحة إدارة متجرك.</p>
        </div>
        <LoginForm error={message} onSubmit={handleLogin} />
        <footer className="login-footer">
          © {new Date().getFullYear()} سندال لإدارة الأعمال
        </footer>
      </section>
      <aside className="login-aside" aria-hidden="true">
        <div className="login-aside-orb login-aside-orb-top" />
        <div className="login-aside-orb login-aside-orb-bottom" />
        <div className="login-aside-content">
          <span className="login-aside-mark">S</span>
          <p>كل أعمالك، في مكان واحد</p>
          <h2>
            إدارة أوضح.
            <br />
            قرارات أفضل.
          </h2>
          <span className="login-aside-caption">
            منظومة سندال لإدارة المتاجر والأعمال
          </span>
        </div>
      </aside>
    </main>
  );
}
