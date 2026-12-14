import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "../useAuth.js";
import { loginSchema } from "../schemas.js";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values) {
    setServerError("");
    try {
      const user = await login(values);
      navigate(location.state?.from || (user.role === "Customer" ? "/customer-dashboard" : "/admin-dashboard"), { replace: true });
    } catch (issue) {
      setServerError(issue.message);
    }
  }

  const displayError = serverError || Object.values(errors)[0]?.message;

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Your stay, just a step away.</h1>
        <p className="muted">Sign in to pick up where you left off.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="form-stack" noValidate>
          <label>
            Email address
            <input type="email" autoComplete="email" maxLength={254} {...register("email")} />
          </label>
          <label>
            Password
            <input type="password" autoComplete="current-password" maxLength={72} {...register("password")} />
          </label>
          {displayError && <p className="form-error" role="alert">{displayError}</p>}
          <button className="button button-dark" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="auth-foot">New to HotelEase? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  );
}
