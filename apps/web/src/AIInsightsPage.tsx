import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "./i18n";
import { BrainCircuit, CheckCircle2, Download, RefreshCw, Sparkles } from "lucide-react";

type Health = {
  status: string;
  ready?: boolean;
  analystModel?: string;
  reviewerModel?: string;
  analystAvailable?: boolean;
  reviewerAvailable?: boolean;
  installedModels?: string[];
  error?: string;
};
type Insight = {
  answer: string;
  analystModel: string;
  reviewerModel: string;
  reviewStatus: "reviewed" | "unavailable";
  reviewNote: string;
};

const prompts = [
  "Summarise our sales performance and identify the main trend.",
  "Which products need attention based on stock and sales?",
  "Suggest three practical actions to improve sales next month.",
];

export default function AIInsightsPage() {
 const {t}=useLanguage();
  const [health, setHealth] = useState<Health | null>(null);
  const [question, setQuestion] = useState(prompts[0]);
  const [result, setResult] = useState<Insight | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function check() {
    try {
      const response = await fetch("/api/ai/health");
      const body = await response.json();
      setHealth(body);
    } catch {
      setHealth({ status: "offline", ready: false, error: "Unable to check the Ollama service." });
    }
  }

  useEffect(() => { void check(); }, []);

  async function ask(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not generate insight");
      setResult(body as Insight);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate insight");
    } finally {
      setBusy(false);
    }
  }

  const ready = health?.ready === true;

  return <section className="module-page">
    <div className="module-heading">
      <div><p className="eyebrow">PRIVATE, LOCAL AI BUSINESS INTELLIGENCE</p><h2>{t("AI insights")}</h2><p>{t("Two Ollama models work together: one analyzes, the other independently reviews.")}</p></div>
      <button className="secondary" onClick={() => void check()}><RefreshCw size={14}/> {t("Check models")}</button>
    </div>

    <div className={ready ? "ai-status ai-status-ready" : "ai-status"}>
      <span className={ready ? "ai-dot online" : "ai-dot"}/>
      <div className="ai-status-copy">
        <b>{ready ? "Both Ollama models are ready" : "Ollama setup required"}</b>
        <small>Analyst: {health?.analystModel ?? "qwen2.5-coder:7b"} · {health?.analystAvailable ? "Installed" : "Not detected"}</small>
        <small>Reviewer: {health?.reviewerModel ?? "qwen2.5:7b"} · {health?.reviewerAvailable ? "Installed" : "Not detected"}</small>
        {health?.error && <small>{health.error}</small>}
      </div>
      <span className="ai-model-tag">LOCAL MODELS</span>
    </div>

    {!ready && <section className="panel ollama-setup">
      <div className="panel-title"><div><h3><Download size={16}/> Prepare the two free models</h3><p>Run these commands on the computer or server where Ollama is installed.</p></div></div>
      <div className="ollama-command"><code>ollama pull qwen2.5-coder:7b</code><button className="secondary" onClick={() => void navigator.clipboard?.writeText("ollama pull qwen2.5-coder:7b")}>Copy</button></div>
      <div className="ollama-command"><code>ollama pull qwen2.5:7b</code><button className="secondary" onClick={() => void navigator.clipboard?.writeText("ollama pull qwen2.5:7b")}>Copy</button></div>
      <p className="ollama-help">Then keep Ollama running and configure the API's OLLAMA_BASE_URL to reach it. The API checks both models before enabling reviewed insights.</p>
    </section>}

    <section className="panel ai-panel">
      <div className="panel-title"><div><h3><BrainCircuit size={16}/> Ask your two-model business analyst</h3><p>Only aggregated sales and stock data is sent to Ollama. Customer personal details are excluded.</p></div></div>
      <div className="ai-model-flow"><span>1 · Qwen2.5-Coder analyzes</span><span>→</span><span>2 · Qwen2.5 reviews</span><span>→</span><span>Final answer</span></div>
      <div className="prompt-chips">{prompts.map((prompt) => <button key={prompt} className="secondary" onClick={() => setQuestion(prompt)}>{prompt}</button>)}</div>
      <form onSubmit={ask}>
        <label className="ai-question-label">Your question<textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={3} maxLength={1200} placeholder="Ask about your sales, stock or business performance…"/></label>
        <div className="ai-submit-row"><small>{question.length}/1200 characters</small><button className="primary" disabled={busy || question.trim().length < 3 || !ready}><Sparkles size={15}/>{busy ? "Analyzing and reviewing…" : "Generate reviewed insight"}</button></div>
      </form>
      {error && <div className="inline-error">{error}</div>}
      {result && <div className="ai-answer">
        <div><Sparkles size={16}/><b>BizNexa insight</b><span className={result.reviewStatus === "reviewed" ? "review-status" : "review-status review-pending"}>{result.reviewStatus === "reviewed" ? <CheckCircle2 size={13}/> : null}{result.reviewStatus === "reviewed" ? "Peer reviewed" : "Review unavailable"}</span></div>
        <p>{result.answer}</p>
        <small>{result.analystModel} → {result.reviewerModel} · {result.reviewNote}</small>
      </div>}
    </section>
  </section>;
}
