import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "../api.js";
import { passwordChangeSchema } from "../schemas.js";

export default function ChangePasswordForm() {
  const [serverError, setServerError] = useState("");
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  async function onSubmit(values) {
    setServerError("");
    setMessage("");
    try {
      await api("/auth/password", { method: "PATCH", body: values });
      reset();
      setMessage("Password updated. Other active sessions have been signed out.");
    } catch (issue) {
      setServerError(issue.message);
    }
  }

  const displayError = serverError || Object.values(errors)[0]?.message;

  return (
    <form className="form-stack password-change-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <label>
        Current password
        <input type="password" autoComplete="current-password" maxLength={72} {...register("currentPassword")} />
      </label>
      <label>
        New password
        <input type="password" autoComplete="new-password" maxLength={72} {...register("newPassword")} />
        <small>12+ characters with uppercase, lowercase, a number, and a symbol.</small>
      </label>
      {displayError && <p className="form-error" role="alert">{displayError}</p>}
      {message && <p className="success-message" role="status">{message}</p>}
      <button className="button button-dark" disabled={isSubmitting}>
        {isSubmitting ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
