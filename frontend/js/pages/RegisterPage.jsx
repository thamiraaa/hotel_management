import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "../useAuth.js";
import { registerSchema } from "../schemas.js";

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values) {
    setServerError("");
    try {
      const { confirmPassword: _confirmPassword, ...account } = values;
      await registerUser(account);
      navigate("/customer-dashboard", { replace: true });
    } catch (issue) {
      setServerError(issue.message);
    }
  }

  const displayError = serverError || Object.values(errors)[0]?.message;

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">MAKE YOURSELF AT HOME</p>
        <h1>Create your guest account.</h1>
        <p className="muted">Your next lovely stay starts here.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="form-stack" noValidate>
          <label>
            Full name
            <input autoComplete="name" maxLength={100} {...register("name")} />
          </label>
          <label>
            Email address
            <input type="email" autoComplete="email" maxLength={254} {...register("email")} />
          </label>
          <label>
            Phone <span className="optional">(optional)</span>
            <input type="tel" autoComplete="tel" maxLength={30} {...register("phone")} />
          </label>
          <label>
            Password
            <input type="password" autoComplete="new-password" maxLength={72} {...register("password")} />
            <small>At least 12 characters with uppercase, lowercase, a number, and a symbol.</small>
          </label>
          <label>
            Confirm password
            <input type="password" autoComplete="new-password" maxLength={72} {...register("confirmPassword")} />
          </label>
          {displayError && <p className="form-error" role="alert">{displayError}</p>}
          <button className="button button-dark" disabled={isSubmitting}>
            {isSubmitting ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="auth-foot">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
