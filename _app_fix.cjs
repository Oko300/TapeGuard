// Fix App.tsx — add auto-poll for verdict after submit + verdict display
const fs = require("fs");

fs.writeFileSync("frontend/src/App.tsx", `import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { useWallet } from './hooks/useWallet.js';
import { usePendingGuard } from './hooks/usePendingGuard.js';
import { PendingCard, type PendingItem } from './components/PendingCard.js';
import { EnableForm } from './components/EnableForm.js';
import { LookupForm } from './components/LookupForm.js';
import { ADDRESSES, MOCK_NFT_ABI, EXPLORER, PENDING_GUARD_ABI } from './lib/contracts.js';

const page: React.CSSProperties = { minHeight:'100vh', background:'#020617', color:'#f8fafc', fontFamily:"'Inter',system-ui,sans-serif", padding:'2rem 1rem' };
const wrap: React.CSSProperties = { maxWidth:720, margin:'0 auto' };
const tag:  React.CSSProperties = { background:'#6366f1', color:'#fff', borderRadius:6, padding:'2px 8px', fontSize:'0.75rem', fontWeight:600, marginLeft:8 };
const card: React.CSSProperties = { background:'#0f172a', border:'1px solid #334155', borderRadius:12, padding:'1.25rem', marginBottom:'1rem' };
const btn  = (bg: string, full?: boolean): React.CSSProperties => ({ background:bg, color:'#fff', border:'none', borderRadius:8, padding:'0.55rem 1.2rem', fontWeight:700, cursor:'pointer', fontSize:'0.85rem', width: full ? '100%' : undefined });

const STATUS_COLOR: Record<string, string> = {
  None:'#6b7280', Pending:'#f59e0b', Approved:'#10b981', Rejected:'#ef4444', Cancelled:'#6b7280', Expired:'#6b7280'
};

export default function App() {
  const wallet = useWallet();
  const guard  = usePendingGuard(wallet.signer);
  const [updates, setUpdates]     = useState<PendingItem[]>([]);
  const [tab, setTab]             = useState<'demo'|'check'|'submit'|'enable'>('demo');
  const [minting, setMinting]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [watchId, setWatchId]     = useState<string|null>(null);
  const [watchResult, setWatchResult] = useState<PendingItem|null>(null);
  const [polling, setPolling]     = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [mintedId, setMintedId]   = useState<string|null>(null);

  const tabBtn = (active: boolean): React.CSSProperties => ({
    background: active ? '#6366f1' : 'transparent', color: active ? '#fff' : '#94a3b8',
    border: '1px solid ' + (active ? '#6366f1' : '#334155'), borderRadius:8,
    padding:'0.4rem 0.9rem', cursor:'pointer', fontWeight:600, fontSize:'0.82rem',
  });

  // ── Auto-poll for verdict after submit ──────────────────────────────────
  const pollVerdict = useCallback(async (id: string) => {
    setPolling(true);
    let attempts = 0;
    const maxAttempts = 40; // poll for up to ~3 min
    const interval = setInterval(async () => {
      attempts++;
      const u = await guard.fetchPending(id);
      if (u) {
        setWatchResult(u);
        setUpdates(prev => [u as PendingItem, ...prev.filter(x => x.id !== id)]);
        // Stop polling once verdict is in
        if (u.status !== 'Pending' || attempts >= maxAttempts) {
          clearInterval(interval);
          setPolling(false);
        }
      }
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        setPolling(false);
      }
    }, 5000);
  }, [guard]);

  const handleLookup = async (id: string) => {
    const u = await guard.fetchPending(id);
    if (u) setUpdates(prev => [u as PendingItem, ...prev.filter(x => x.id !== id)]);
    else setStatusMsg('Pending ID not found.');
  };

  const handleEnable = async (args: { container:string; windowBlocks:number; threshold:number; fallback:number; verifier:string }) => {
    await guard.enable(args.container, args.windowBlocks, args.threshold, args.fallback);
    if (args.verifier) await guard.addVerifier(args.container, args.verifier);
    setStatusMsg('TapeGuard enabled!');
  };

  const mintTestNFT = async () => {
    if (!wallet.signer) return;
    setMinting(true); setStatusMsg('');
    try {
      const nft = new ethers.Contract(ADDRESSES.mockNft, MOCK_NFT_ABI, wallet.signer);
      const tx = await (nft as any).mint();
      setStatusMsg('Minting Circuit NFT...');
      const receipt = await tx.wait();
      setMintedId('1');
      setStatusMsg('✅ Circuit NFT minted! You are now a Circuit holder.');
    } catch(e: any) { setStatusMsg('Error: ' + e.message); }
    finally { setMinting(false); }
  };

  const submitTestUpdate = async () => {
    if (!wallet.signer) return;
    setSubmitting(true); setStatusMsg(''); setWatchResult(null);
    try {
      const contract = new ethers.Contract(
        ADDRESSES.pendingGuard,
        ["function submitUpdate(address container, bytes32 contentRoot) external returns (uint256)"],
        wallet.signer
      );
      const fakeRoot = ethers.keccak256(ethers.toUtf8Bytes('demo-update-' + Date.now()));
      const tx = await (contract as any).submitUpdate(ADDRESSES.container, fakeRoot);
      setStatusMsg('⏳ Submitting update on-chain...');
      const receipt = await tx.wait();

      const iface = new ethers.Interface([
        "event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot)"
      ]);
      let pendingId: string | null = null;
      for (const log of receipt.logs) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed) pendingId = parsed.args.pendingId.toString();
        } catch {}
      }

      if (pendingId) {
        setWatchId(pendingId);
        setStatusMsg('✅ Update submitted! Pending ID: ' + pendingId + ' — AI verifier scanning now...');
        // Start auto-polling
        pollVerdict(pendingId);
      }
    } catch(e: any) {
      setStatusMsg('Error: ' + (e.reason ?? e.message));
    } finally { setSubmitting(false); }
  };

  return (
    <div style={page}>
      <div style={wrap}>

        {/* Header */}
        <div style={{ marginBottom:'1.5rem' }}>
          <h1 style={{ margin:0, fontSize:'1.6rem', fontWeight:800 }}>
            🛡 TapeGuard <span style={tag}>X Layer Testnet</span>
          </h1>
          <p style={{ color:'#64748b', marginTop:'0.4rem', fontSize:'0.88rem' }}>
            AI-powered pending update scanner for TapeOut DeWEB on-chain sites
          </p>
        </div>

        {/* Wallet */}
        <div style={{...card, display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          {wallet.address ? (
            <>
              <div>
                <div style={{ fontSize:'0.72rem', color:'#64748b' }}>Connected — X Layer Testnet (195 / 1952)</div>
                <div style={{ fontSize:'0.85rem', color:'#10b981', fontWeight:600 }}>{wallet.address.slice(0,6)}…{wallet.address.slice(-4)}</div>
              </div>
              <button onClick={wallet.disconnect} style={{ background:'transparent', border:'1px solid #334155', color:'#94a3b8', borderRadius:8, padding:'0.4rem 1rem', cursor:'pointer', fontSize:'0.82rem' }}>Disconnect</button>
            </>
          ) : (
            <button onClick={wallet.connect} disabled={wallet.connecting} style={btn('#6366f1', true)}>
              {wallet.connecting ? 'Connecting…' : 'Connect Wallet'}
            </button>
          )}
        </div>

        {/* Status */}
        {(wallet.error || guard.error || statusMsg) && (
          <div style={{ background:'#1e293b', border:'1px solid #334155', borderRadius:8, padding:'0.75rem 1rem', marginBottom:'1rem', fontSize:'0.82rem', color: (statusMsg||'').startsWith('✅') ? '#10b981' : (statusMsg||'').startsWith('⏳') ? '#f59e0b' : '#fbbf24', wordBreak:'break-all' }}>
            {wallet.error || guard.error || statusMsg}
          </div>
        )}
        {guard.txHash && (
          <div style={{ color:'#64748b', fontSize:'0.72rem', marginBottom:'0.75rem', wordBreak:'break-all' }}>
            Last tx: <a href={EXPLORER+'/tx/'+guard.txHash} target="_blank" style={{color:'#6366f1'}}>{guard.txHash.slice(0,24)}…</a>
          </div>
        )}

        {/* Live Verdict Panel — shows after submit */}
        {(watchId || watchResult) && (
          <div style={{ background:'#0a1628', border:'2px solid ' + (watchResult ? STATUS_COLOR[watchResult.status] ?? '#6366f1' : '#f59e0b'), borderRadius:12, padding:'1.25rem', marginBottom:'1rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'0.75rem' }}>
              <span style={{ fontWeight:700, fontSize:'1rem' }}>
                {polling ? '⏳ AI Verifier Scanning...' : watchResult ? '🛡 Verdict Ready' : 'Waiting for verifier...'}
              </span>
              {watchResult && (
                <span style={{ background: STATUS_COLOR[watchResult.status], color:'#fff', borderRadius:6, padding:'2px 10px', fontSize:'0.8rem', fontWeight:700 }}>
                  {watchResult.status}
                </span>
              )}
            </div>
            <div style={{ fontSize:'0.8rem', color:'#94a3b8', lineHeight:2 }}>
              <div>Pending ID: <b style={{color:'#f8fafc'}}>#{watchId}</b></div>
              {watchResult && (
                <>
                  <div>Approve votes: <b style={{color:'#10b981'}}>{watchResult.approveCount}</b> · Reject votes: <b style={{color:'#ef4444'}}>{watchResult.rejectCount}</b></div>
                  <div>Window end block: <b style={{color:'#f8fafc'}}>{watchResult.windowEndBlock}</b></div>
                </>
              )}
              {polling && !watchResult?.status.match(/Approved|Rejected/) && (
                <div style={{ marginTop:'0.5rem', color:'#f59e0b' }}>
                  Verifier node is running pattern detection + Gemini AI scan...
                  <br/>Polling every 5s — verdict posts on-chain automatically.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div style={{ display:'flex', gap:'0.5rem', marginBottom:'1.25rem', flexWrap:'wrap' }}>
          <button style={tabBtn(tab==='demo')}   onClick={()=>setTab('demo')}>Demo Info</button>
          <button style={tabBtn(tab==='submit')} onClick={()=>setTab('submit')}>Submit Update</button>
          <button style={tabBtn(tab==='check')}  onClick={()=>setTab('check')}>Check Update</button>
          <button style={tabBtn(tab==='enable')} onClick={()=>setTab('enable')}>Enable Guard</button>
        </div>

        {/* Demo Info */}
        {tab === 'demo' && (
          <div style={card}>
            <h3 style={{ color:'#f8fafc', marginTop:0 }}>🧪 Live Demo — X Layer Testnet</h3>
            <div style={{ fontSize:'0.82rem', color:'#94a3b8', lineHeight:2.2 }}>
              <div><b style={{color:'#cbd5e1'}}>PendingGuard:</b>{' '}
                <a href={EXPLORER+'/address/'+ADDRESSES.pendingGuard} target="_blank" style={{color:'#6366f1', fontSize:'0.75rem'}}>{ADDRESSES.pendingGuard}</a>
              </div>
              <div><b style={{color:'#cbd5e1'}}>MockContainer:</b>{' '}
                <a href={EXPLORER+'/address/'+ADDRESSES.container} target="_blank" style={{color:'#6366f1', fontSize:'0.75rem'}}>{ADDRESSES.container}</a>
              </div>
              <div><b style={{color:'#cbd5e1'}}>MockCircuitNFT:</b>{' '}
                <a href={EXPLORER+'/address/'+ADDRESSES.mockNft} target="_blank" style={{color:'#6366f1', fontSize:'0.75rem'}}>{ADDRESSES.mockNft}</a>
              </div>
            </div>
            <div style={{ marginTop:'1rem', background:'#1e293b', borderRadius:8, padding:'0.9rem', fontSize:'0.82rem', color:'#94a3b8', lineHeight:2 }}>
              <b style={{color:'#f8fafc'}}>How to test (60 seconds):</b>
              <ol style={{ marginTop:'0.5rem', paddingLeft:'1.2rem' }}>
                <li>Connect MetaMask (X Layer Testnet)</li>
                <li>Go to <b style={{color:'#f8fafc'}}>Submit Update</b> → click the button</li>
                <li>Approve MetaMask tx → AI verifier scans automatically</li>
                <li>Watch the <b style={{color:'#10b981'}}>Live Verdict panel</b> above for the AI result</li>
                <li>Check <b style={{color:'#f8fafc'}}>Check Update</b> tab anytime with the Pending ID</li>
              </ol>
            </div>
            {wallet.address && (
              <div style={{ marginTop:'1rem' }}>
                <button onClick={mintTestNFT} disabled={minting} style={btn('#7c3aed')}>
                  {minting ? 'Minting…' : '🪙 Mint Test Circuit NFT'}
                </button>
                {mintedId && <span style={{ marginLeft:'0.75rem', color:'#10b981', fontSize:'0.82rem' }}>NFT #{mintedId} minted ✅</span>}
              </div>
            )}
            {!wallet.address && <p style={{color:'#64748b', marginTop:'0.75rem', fontSize:'0.82rem'}}>Connect wallet to interact.</p>}
          </div>
        )}

        {/* Submit Update */}
        {tab === 'submit' && (
          <div style={card}>
            <h3 style={{ color:'#f8fafc', marginTop:0 }}>Submit Pending Update</h3>
            <p style={{ fontSize:'0.82rem', color:'#94a3b8', lineHeight:1.7 }}>
              Simulates a DeWEB site update submitted to TapeGuard.
              The AI verifier node scans it with Gemini and posts a verdict on-chain.
            </p>
            <div style={{ fontSize:'0.78rem', color:'#64748b', marginBottom:'1rem', background:'#1e293b', borderRadius:8, padding:'0.6rem 0.9rem' }}>
              Container: <code style={{color:'#a5b4fc'}}>{ADDRESSES.container}</code>
            </div>
            {wallet.address ? (
              <button onClick={submitTestUpdate} disabled={submitting || polling} style={btn(submitting || polling ? '#374151' : '#f59e0b', true)}>
                {submitting ? '⏳ Submitting on-chain...' : polling ? '🔍 AI Verifier Scanning...' : '📤 Submit Test Site Update'}
              </button>
            ) : <p style={{color:'#64748b', fontSize:'0.82rem'}}>Connect wallet first.</p>}
          </div>
        )}

        {/* Check Update */}
        {tab === 'check' && (
          <>
            <LookupForm onLookup={handleLookup} loading={guard.loading} />
            {updates.length > 0 && updates.map(u => (
              <PendingCard key={u.id} pending={u} loading={guard.loading}
                onForcePublish={guard.forcePublish} onCancel={guard.cancel} />
            ))}
          </>
        )}

        {/* Enable Guard */}
        {tab === 'enable' && (
          <>
            <div style={{ background:'#1e293b', borderRadius:8, padding:'0.75rem 1rem', marginBottom:'1rem', fontSize:'0.82rem', color:'#f59e0b' }}>
              Already enabled for this container (done at deploy). Skip Enable — use Submit / Check Update.
            </div>
            {wallet.address && <EnableForm onEnable={handleEnable} loading={guard.loading} />}
            {!wallet.address && <p style={{color:'#64748b'}}>Connect wallet first.</p>}
          </>
        )}

        <p style={{ color:'#1e293b', fontSize:'0.7rem', marginTop:'2rem', textAlign:'center' }}>
          TapeGuard · X Layer TapeOut Accelerate Hackathon · CC0 ·{' '}
          <a href="https://github.com/Oko300/TapeGuard" target="_blank" style={{color:'#334155'}}>GitHub</a>
        </p>
      </div>
    </div>
  );
}
`);
console.log("✅ App.tsx updated with auto-polling verdict panel");
