import { FormEvent,useEffect,useState } from "react";
import { BrainCircuit,RefreshCw,Sparkles } from "lucide-react";

type Health={status:string;model:string;modelAvailable?:boolean;models?:string[];error?:string};
const prompts=["Summarise our sales performance and identify the main trend.","Which products need attention based on stock and sales?","Suggest three practical actions to improve sales next month."];

export default function AIInsightsPage(){
 const [health,setHealth]=useState<Health|null>(null);const [question,setQuestion]=useState(prompts[0]);const [answer,setAnswer]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 async function check(){try{const r=await fetch("/api/ai/health");const b=await r.json();setHealth(b);}catch{setHealth({status:"offline",model:"configured model",error:"Unable to check Ollama."});}}
 useEffect(()=>{void check();},[]);
 async function ask(e:FormEvent){e.preventDefault();setBusy(true);setError("");setAnswer("");try{const r=await fetch("/api/ai/insights",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question})});const b=await r.json();if(!r.ok)throw new Error(b.error??"Could not generate insight");setAnswer(b.answer);}catch(e){setError(e instanceof Error?e.message:"Could not generate insight");}finally{setBusy(false);}}
 return <section className="module-page"><div className="module-heading"><div><p className="eyebrow">PRIVATE BUSINESS INTELLIGENCE</p><h2>AI insights</h2><p>Ask questions about sales and stock using your own Ollama model.</p></div><button className="secondary" onClick={()=>void check()}><RefreshCw size={14}/> Check Ollama</button></div>
 <div className="ai-status"><span className={health?.status==="online"&&health.modelAvailable?"ai-dot online":"ai-dot"}/><div><b>{health?.status==="online"&&health.modelAvailable?"Ollama is ready":"Ollama is not ready"}</b><small>Model: {health?.model??"Checking…"}{health?.status==="online"&&!health.modelAvailable?" · Model not found":""}</small></div></div>
 <section className="panel ai-panel"><div className="panel-title"><div><h3><BrainCircuit size={16}/> Ask your business analyst</h3><p>Only aggregated sales and stock data is sent to Ollama. Customer personal details are excluded.</p></div></div><div className="prompt-chips">{prompts.map(p=><button key={p} className="secondary" onClick={()=>setQuestion(p)}>{p}</button>)}</div><form onSubmit={ask}><label className="ai-question-label">Your question<textarea value={question} onChange={e=>setQuestion(e.target.value)} rows={3} maxLength={1200} placeholder="Ask about your sales, stock or business performance…"/></label><div className="ai-submit-row"><small>{question.length}/1200 characters</small><button className="primary" disabled={busy||question.trim().length<3}><Sparkles size={15}/>{busy?"Thinking…":"Generate insight"}</button></div></form>
 {error&&<div className="inline-error">{error}</div>}{answer&&<div className="ai-answer"><div><Sparkles size={16}/><b>BizNexa insight</b></div><p>{answer}</p></div>}
 </section></section>;
}
