import { FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";

type User = { id: string; name: string; email: string; role: string };

export default function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({email,password})});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error??"Unable to sign in.");
      onLogin(body.user as User);
    } catch(err) {
      setError(err instanceof Error?err.message:"Unable to sign in.");
    } finally { setBusy(false); }
  }

  return <main className="login-shell">
    <div className="login-brand"><span className="brand-mark">B</span><span>biz<span>nexa</span><small>BUSINESS OS</small></span></div>
    <section className="login-card">
      <div className="login-icon"><LockKeyhole size={21}/></div>
      <p className="eyebrow">WELCOME BACK</p><h1>Sign in to BizNexa</h1><p className="login-subtitle">Manage your business with clarity and confidence.</p>
      <form onSubmit={submit}>
        <label>Email address<div className="login-input"><Mail size={16}/><input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></div></label>
        <label>Password<div className="login-input"><LockKeyhole size={16}/><input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/></div></label>
        {error&&<p className="login-error">{error}</p>}
        <button className="primary login-submit" disabled={busy}>{busy?"Signing in…":"Sign in"}<ArrowRight size={16}/></button>
      </form>
      <p className="login-foot">Secure owner and staff access</p>
    </section>
    <p className="login-copyright">BizNexa · Business management, made clearer.</p>
  </main>;
}
