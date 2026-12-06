import React, { useState } from "react";
const S: React.CSSProperties = { width:"100%", padding:"0.5rem 0.75rem", borderRadius:8, border:"1px solid #334155", background:"#1e293b", color:"#f8fafc", fontSize:"0.85rem", marginTop:"0.25rem", boxSizing:"border-box" };
const L: React.CSSProperties = { color:"#94a3b8", fontSize:"0.8rem", display:"block", marginBottom:"0.75rem" };
export function LookupForm({ onLookup, loading }: any) {
  const [id, setId] = useState("");
  return (
    <form onSubmit={e=>{e.preventDefault();onLookup(id);}} style={{background:"#0f172a",border:"1px solid #334155",borderRadius:12,padding:"1.25rem",marginBottom:"1rem"}}>
      <h3 style={{color:"#f8fafc",marginTop:0}}>Check Pending Update</h3>
      <label style={L}>Pending ID<input style={S} value={id} onChange={e=>setId(e.target.value)} placeholder="e.g. 1" required/></label>
      <button type="submit" disabled={loading} style={{background:"#0ea5e9",color:"#fff",border:"none",borderRadius:8,padding:"0.6rem 1.5rem",fontWeight:700,cursor:"pointer",width:"100%"}}>{loading?"Loading…":"Fetch"}</button>
    </form>
  );
}
