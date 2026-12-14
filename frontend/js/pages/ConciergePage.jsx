import { useState } from "react";
import { Send, Sparkles, ShieldCheck } from "lucide-react";
import { api } from "../api.js";

const starterQuestions = [
  "What time is standard check-in and check-out?",
  "What is HotelEase's cancellation and billing policy?",
  "Are breakfast and Wi-Fi included with stays?",
];

export default function ConciergePage() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Welcome to HotelEase Concierge. Ask about check-in hours, hotel policies, amenities, or dining—answers are grounded in our verified policy documents.",
      sources: [],
    },
  ]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendQuestion(promptText) {
    const clean = promptText.trim();
    if (clean.length < 3 || busy) return;
    setError("");
    setMessages((prev) => [...prev, { role: "user", text: clean, sources: [] }]);
    setQuestion("");
    setBusy(true);
    try {
      const result = await api("/ai", { method: "POST", body: { question: clean } });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: result.answer,
          sources: result.sources || [],
        },
      ]);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">AI CONCIERGE · RAG ASSISTANT</p>
          <h1>Ask HotelEase Concierge.</h1>
        </div>
        <span className="count-pill inline-flex items-center gap-1.5">
          <ShieldCheck size={12} aria-hidden="true" /> Rate-limited backend proxy
        </span>
      </div>

      <section className="panel space-y-4">
        <div className="flex flex-wrap gap-2">
          {starterQuestions.map((item) => (
            <button
              key={item}
              type="button"
              className="button button-outline text-xs py-1.5 px-3"
              onClick={() => sendQuestion(item)}
              disabled={busy}
            >
              <Sparkles size={12} aria-hidden="true" /> {item}
            </button>
          ))}
        </div>

        <div className="space-y-3 max-h-[460px] overflow-y-auto p-4 bg-[#f8f7f3] border border-[#e4e5e0] rounded-[4px]">
          {messages.map((msg, index) => (
            <div
              key={`${msg.role}-${index}`}
              className={`p-3.5 rounded-[4px] text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#173446] text-white ml-auto max-w-[82%]"
                  : "bg-white text-[#203443] border border-[#e4e5e0] mr-auto max-w-[88%]"
              }`}
            >
              <p className="m-0 whitespace-pre-wrap">{msg.text}</p>
              {msg.sources?.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#eee] flex flex-wrap gap-1.5">
                  {msg.sources.map((src, sIdx) => (
                    <span key={`${src.source}-${sIdx}`} className="bg-[#f3f1e9] text-[#806c47] px-2 py-0.5 rounded-full text-[10px]">
                      Source: {src.source}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {busy && <p className="text-xs text-[#75828a]">Concierge is reviewing hotel policies…</p>}
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            sendQuestion(question);
          }}
        >
          <label className="sr-only" htmlFor="concierge-input">Ask a hotel policy question</label>
          <input
            id="concierge-input"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            minLength={3}
            maxLength={1000}
            placeholder="Ask about check-in, late checkout, amenities, or cancellations…"
            required
          />
          <button type="submit" className="button button-dark" disabled={busy}>
            <Send size={14} aria-hidden="true" /> Send
          </button>
        </form>
      </section>
    </main>
  );
}
