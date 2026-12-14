import { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminPageHeader } from "./AdminComponents.jsx";

const questionSchema = z.string().trim().min(3).max(1000);

function sanitize(value) {
  return String(value || "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u001F]/g, " ").trim();
}

export default function AdminAssistant() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(prompt) {
    const parsed = questionSchema.safeParse(prompt);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please enter a valid question.");
      return;
    }
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const result = await api("/admin/ai", { method: "POST", body: { question: parsed.data } });
      setAnswer(sanitize(result.answer));
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="AI assistant" subtitle="Hotel operations insights, pricing questions and guest support." />
      <AdminCard title="Ask HotelEase">
        <div className="admin-assistant">
          <div className="admin-assistant-chips">
            {["Occupancy this week", "Suggest pricing", "Analyze guest feedback"].map((item) => (
              <button type="button" key={item} onClick={() => ask(item)} disabled={busy}><Sparkles size={13} />{item}</button>
            ))}
          </div>
          {answer && <div className="admin-assistant-answer" role="status">{answer}</div>}
          {error && <p className="admin-inline-error" role="alert">{error}</p>}
          <form onSubmit={(event) => { event.preventDefault(); ask(question); }}>
            <label htmlFor="admin-assistant-question" className="sr-only">Ask HotelEase AI</label>
            <input id="admin-assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1000} placeholder="Ask a hotel operations question…" />
            <button type="submit" disabled={busy || !question.trim()}><Send size={16} /> Ask</button>
          </form>
        </div>
      </AdminCard>
    </div>
  );
}
