import React, { useState } from 'react';
import { ADDRESSES } from '../lib/contracts.js';

const S: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem 0.75rem',
  borderRadius: 8,
  border: '1px solid #334155',
  background: '#1e293b',
  color: '#f8fafc',
  fontSize: '0.85rem',
  marginTop: '0.25rem',
  boxSizing: 'border-box',
};
const L: React.CSSProperties = {
  color: '#94a3b8',
  fontSize: '0.8rem',
  display: 'block',
  marginBottom: '0.75rem',
};

interface Props {
  onEnable: (args: {
    container: string;
    windowBlocks: number;
    threshold: number;
    fallback: number;
    verifier: string;
  }) => Promise<void>;
  loading: boolean;
}

export function EnableForm({ onEnable, loading }: Props) {
  const [c, setC] = useState(ADDRESSES.container);
  const [b, setB] = useState('450');
  // Single live verifier on Render → threshold 1 for demo
  const [t, setT] = useState('1');
  const [f, setF] = useState('1');
  const [v, setV] = useState('');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onEnable({
          container: c,
          windowBlocks: Number(b),
          threshold: Number(t),
          fallback: Number(f),
          verifier: v,
        });
      }}
      style={{
        background: '#0f172a',
        border: '1px solid #334155',
        borderRadius: 12,
        padding: '1.25rem',
      }}
    >
      <h3 style={{ color: '#f8fafc', marginTop: 0 }}>Enable TapeGuard</h3>
      <label style={L}>
        Container (ERC-6551)
        <input style={S} value={c} onChange={(e) => setC(e.target.value)} placeholder="0x…" required />
      </label>
      <label style={L}>
        Window blocks (450 ≈ 3 min on X Layer)
        <input style={S} type="number" value={b} onChange={(e) => setB(e.target.value)} min={1} required />
      </label>
      <label style={L}>
        Threshold (use 1 for the single Render verifier)
        <input style={S} type="number" value={t} onChange={(e) => setT(e.target.value)} min={1} required />
      </label>
      <label style={L}>
        Fallback policy
        <select style={S} value={f} onChange={(e) => setF(e.target.value)}>
          <option value="0">Publish (go live if no verdict)</option>
          <option value="1">StayBlocked</option>
          <option value="2">AutoCancel</option>
        </select>
      </label>
      <label style={L}>
        Verifier address (optional — add your verifier wallet)
        <input style={S} value={v} onChange={(e) => setV(e.target.value)} placeholder="0x…" />
      </label>
      <button
        type="submit"
        disabled={loading}
        style={{
          background: '#6366f1',
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          padding: '0.6rem 1.5rem',
          fontWeight: 700,
          cursor: 'pointer',
          width: '100%',
        }}
      >
        {loading ? 'Enabling…' : 'Enable on X Layer'}
      </button>
    </form>
  );
}
