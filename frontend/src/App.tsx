import React, { useState } from 'react';
import { ethers } from 'ethers';
import { useWallet } from './hooks/useWallet.js';
import { usePendingGuard } from './hooks/usePendingGuard.js';
import { PendingCard, type PendingItem } from './components/PendingCard.js';
import { EnableForm } from './components/EnableForm.js';
import { LookupForm } from './components/LookupForm.js';
import { ADDRESSES, MOCK_NFT_ABI, EXPLORER } from './lib/contracts.js';

const page: React.CSSProperties = { minHeight:'100vh', background:'#020617', color:'#f8fafc', fontFamily:"'Inter',system-ui,sans-serif", padding:'2rem 1rem' };
const wrap: React.CSSProperties = { maxWidth:720, margin:'0 auto' };
const tag:  React.CSSProperties = { background:'#6366f1', color:'#fff', borderRadius:6, padding:'2px 8px', fontSize:'0.75rem', fontWeight:600, marginLeft:8 };
const card: React.CSSProperties = { background:'#0f172a', border:'1px solid #334155', borderRadius:12, padding:'1rem', marginBottom:'1rem' };
const btn  = (bg: string): React.CSSProperties => ({ background:bg, color:'#fff', border:'none', borderRadius:8, padding:'0.5rem 1.2rem', fontWeight:700, cursor:'pointer', fontSize:'0.85rem' });

export default function App() {
  const wallet = useWallet();
  const guard  = usePendingGuard(wallet.signer);
  const [updates, setUpdates]   = useState<PendingItem[]>([]);
  const [tab, setTab]           = useState<'check'|'enable'|'submit'|'demo'>('demo');
  const [minting, setMinting]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastPendingId, setLastPendingId] = useState<string|null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  const tabBtn = (active: boolean): React.CSSProperties => ({
    background: active ? '#6366f1' : 'transparent', color: active ? '#fff' : '#94a3b8',
    border: '1px solid ' + (active ? '#6366f1' : '#334155'), borderRadius:8,
    padding:'0.4rem 0.9rem', cursor:'pointer', fontWeight:600, fontSize:'0.82rem',
  });

  const handleLookup = async (id: string) => {
    const u = await guard.fetchPending(id);
    if (u) setUpdates(prev => [u as PendingItem, ...prev.filter(x => x.id !== id)]);
    else setStatusMsg('Pending ID not found.');
  };

  const handleEnable = async (args: { container:string; windowBlocks:number; threshold:number; fallback:number; verifier:string }) => {
    await guard.enable(args.container, args.windowBlocks, args.threshold, args.fallback);
    if (args.verifier) await guard.addVerifier(args.container, args.verifier);
    setStatusMsg('TapeGuard enabled! Tx: ' + guard.txHash);
  };

  const mintTestNFT = async () => {
    if (!wallet.signer) return;
    setMinting(true); setStatusMsg('');
    try {
      const nft = new ethers.Contract(ADDRESSES.mockNft, MOCK_NFT_ABI, wallet.signer);
      const tx = await (nft as any).mint();
      setStatusMsg('Minting Circuit NFT... tx: ' + tx.hash);
      await tx.wait();
      setStatusMsg('✅ Circuit NFT minted! You are now a Circuit holder.');
    } catch(e: any) { setStatusMsg('Error: ' + e.message); }
    finally { setMinting(false); }
  };

  const submitTestUpdate = async () => {
    if (!wallet.signer) return;
    setSubmitting(true); setStatusMsg('');
    try {
      const contract = new ethers.Contract(ADDRESSES.pendingGuard,
        ["function submitUpdate(address container, bytes32 contentRoot) external returns (uint256)"],
        wallet.signer);
      const fakeRoot = ethers.keccak256(ethers.toUtf8Bytes('demo-update-' + Date.now()));
      const tx = await (contract as any).submitUpdate(ADDRESSES.container, fakeRoot);
      setStatusMsg('Submitting update...');
      const receipt = await tx.wait();
      // Parse UpdateSubmitted event to get pendingId
      const iface = new ethers.Interface(["event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot)"]);
      for (const log of receipt.logs) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed) {
            const id = parsed.args.pendingId.toString();
            setLastPendingId(id);
            setStatusMsg('✅ Update submitted! Pending ID: ' + id + ' — now fetch it in Check Update tab');
          }
        } catch {}
      }
    } catch(e: any) { setStatusMsg('Error: ' + e.message); }
    finally { setSubmitting(false); }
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
                <div style={{ fontSize:'0.72rem', color:'#64748b' }}>Connected — X Layer Testnet (1952)</div>
                <div style={{ fontSize:'0.85rem', color:'#10b981', fontWeight:600 }}>{wallet.address.slice(0,6)}…{wallet.address.slice(-4)}</div>
              </div>
              <button onClick={wallet.disconnect} style={{ background:'transparent', border:'1px solid #334155', color:'#94a3b8', borderRadius:8, padding:'0.4rem 1rem', cursor:'pointer', fontSize:'0.82rem' }}>Disconnect</button>
            </>
          ) : (
            <button onClick={wallet.connect} disabled={wallet.connecting} style={btn('#6366f1')}>
              {wallet.connecting ? 'Connecting…' : 'Connect Wallet'}
            </button>
          )}
        </div>

        {/* Status messages */}
        {(wallet.error || guard.error || statusMsg) && (
          <div style={{ background:'#1e293b', border:'1px solid #334155', borderRadius:8, padding:'0.75rem 1rem', marginBottom:'1rem', fontSize:'0.82rem', color: statusMsg.startsWith('✅') ? '#10b981' : '#f59e0b', wordBreak:'break-all' }}>
            {wallet.error || guard.error || statusMsg}
          </div>
        )}
        {guard.txHash && <div style={{ color:'#10b981', fontSize:'0.75rem', marginBottom:'0.75rem', wordBreak:'break-all' }}>Last tx: <a href={EXPLORER+'/tx/'+guard.txHash} target="_blank" style={{color:'#6366f1'}}>{guard.txHash.slice(0,20)}…</a></div>}

        {/* Tabs */}
        <div style={{ display:'flex', gap:'0.5rem', marginBottom:'1.25rem', flexWrap:'wrap' }}>
          <button style={tabBtn(tab==='demo')}   onClick={()=>setTab('demo')}>Demo Info</button>
          <button style={tabBtn(tab==='check')}  onClick={()=>setTab('check')}>Check Update</button>
          <button style={tabBtn(tab==='submit')} onClick={()=>setTab('submit')}>Submit Update</button>
          <button style={tabBtn(tab==='enable')} onClick={()=>setTab('enable')}>Enable Guard</button>
        </div>

        {/* Demo Info tab */}
        {tab === 'demo' && (
          <div style={card}>
            <h3 style={{ color:'#f8fafc', marginTop:0 }}>🧪 Live Demo — X Layer Testnet</h3>
            <div style={{ fontSize:'0.82rem', color:'#94a3b8', lineHeight:2 }}>
              <div><b style={{color:'#cbd5e1'}}>PendingGuard:</b> <a href={EXPLORER+'/address/'+ADDRESSES.pendingGuard} target="_blank" style={{color:'#6366f1'}}>{ADDRESSES.pendingGuard}</a></div>
              <div><b style={{color:'#cbd5e1'}}>MockContainer:</b> <a href={EXPLORER+'/address/'+ADDRESSES.container} target="_blank" style={{color:'#6366f1'}}>{ADDRESSES.container}</a></div>
              <div><b style={{color:'#cbd5e1'}}>MockCircuitNFT:</b> <a href={EXPLORER+'/address/'+ADDRESSES.mockNft} target="_blank" style={{color:'#6366f1'}}>{ADDRESSES.mockNft}</a></div>
            </div>
            <div style={{ marginTop:'1rem', background:'#1e293b', borderRadius:8, padding:'0.9rem', fontSize:'0.82rem', color:'#94a3b8', lineHeight:1.9 }}>
              <b style={{color:'#f8fafc'}}>How to test:</b>
              <ol style={{ marginTop:'0.5rem', paddingLeft:'1.2rem' }}>
                <li>Connect MetaMask on X Layer Testnet (chain 1952). Approve any MetaMask site warning once (new Render domain).</li>
                <li>Go to <b style={{color:'#f8fafc'}}>Submit Update</b> tab → submit a pending site update</li>
                <li>Go to <b style={{color:'#f8fafc'}}>Check Update</b> tab → enter the Pending ID to see the verdict</li>
                <li>The AI verifier node watches on-chain and posts approve/reject automatically</li>
              </ol>
            </div>
            {wallet.address && (
              <div style={{ marginTop:'1rem', display:'flex', gap:'0.75rem', flexWrap:'wrap' }}>
                <button onClick={mintTestNFT} disabled={minting} style={btn('#7c3aed')}>
                  {minting ? 'Minting…' : '🪙 Mint Test Circuit NFT'}
                </button>
              </div>
            )}
            {!wallet.address && <p style={{color:'#64748b', marginTop:'0.75rem', fontSize:'0.82rem'}}>Connect wallet to interact.</p>}
          </div>
        )}

        {/* Submit Update tab */}
        {tab === 'submit' && (
          <div style={card}>
            <h3 style={{ color:'#f8fafc', marginTop:0 }}>Submit Pending Update</h3>
            <p style={{ fontSize:'0.82rem', color:'#94a3b8' }}>
              Simulates a DeWEB site update being submitted to TapeGuard for review.
              The AI verifier scans it and posts a verdict on-chain.
            </p>
            <div style={{ fontSize:'0.8rem', color:'#64748b', marginBottom:'1rem' }}>
              Container: <code style={{color:'#a5b4fc'}}>{ADDRESSES.container.slice(0,20)}…</code>
            </div>
            {wallet.address ? (
              <button onClick={submitTestUpdate} disabled={submitting} style={{...btn('#f59e0b'), width:'100%', padding:'0.7rem'}}>
                {submitting ? 'Submitting…' : '📤 Submit Test Site Update'}
              </button>
            ) : <p style={{color:'#64748b'}}>Connect wallet first.</p>}
            {lastPendingId && (
              <div style={{ marginTop:'1rem', background:'#1e293b', borderRadius:8, padding:'0.75rem', fontSize:'0.85rem' }}>
                ✅ Pending ID: <b style={{color:'#10b981'}}>{lastPendingId}</b> — go to Check Update tab and enter this ID
              </div>
            )}
          </div>
        )}

        {/* Check Update tab */}
        {tab === 'check' && (
          <>
            <LookupForm onLookup={handleLookup} loading={guard.loading} />
            {updates.length > 0 && (
              <div style={{ marginTop:'1rem' }}>
                {updates.map(u => (
                  <PendingCard key={u.id} pending={u} loading={guard.loading}
                    onForcePublish={guard.forcePublish} onCancel={guard.cancel} />
                ))}
              </div>
            )}
          </>
        )}

        {/* Enable Guard tab */}
        {tab === 'enable' && wallet.address && <EnableForm onEnable={handleEnable} loading={guard.loading} />}
        {tab === 'enable' && !wallet.address && <p style={{color:'#64748b'}}>Connect wallet first.</p>}

        <p style={{ color:'#1e293b', fontSize:'0.7rem', marginTop:'2rem', textAlign:'center' }}>
          TapeGuard · X Layer TapeOut Accelerate Hackathon · CC0 · <a href="https://github.com/Oko300/TapeGuard" target="_blank" style={{color:'#334155'}}>GitHub</a>
        </p>
      </div>
    </div>
  );
}
