export type PendingStatus = "None" | "Pending" | "Approved" | "Rejected" | "Cancelled" | "Expired";

export interface PendingItem {
  id: string;
  container: string;
  submitter: string;
  submittedAtBlock: string;
  windowEndBlock: string;
  status: PendingStatus;
  approveCount: number;
  rejectCount: number;
  contentRoot: string;
}

interface Props {
  pending: PendingItem;
  onForcePublish: (id: string) => void;
  onCancel: (id: string) => void;
  loading?: boolean;
}

const COLOR: Record<PendingStatus, string> = {
  None: "#666", Pending: "#e6a817", Approved: "#2ea043",
  Rejected: "#e5534b", Cancelled: "#888", Expired: "#888",
};

export function PendingCard({ pending, onForcePublish, onCancel, loading }: Props) {
  const canAct = pending.status === "Pending" || pending.status === "Rejected";
  const c = COLOR[pending.status];
  return (
    <div style={{ background:"#161a22", border:"1px solid #2a2f3a", borderRadius:12, padding:16, marginBottom:12 }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
        <strong style={{ color:"#f8fafc" }}>#{pending.id}</strong>
        <span style={{ border:"1px solid " + c, color:c, borderRadius:999, padding:"2px 10px", fontSize:12 }}>{pending.status}</span>
      </div>
      <div style={{ fontSize:13, opacity:0.85, lineHeight:1.8 }}>
        <div>Container: <code>{pending.container}</code></div>
        <div>Root: <code>{pending.contentRoot.slice(0,20)}…</code></div>
        <div>Approves {pending.approveCount} · Rejects {pending.rejectCount} · End block {pending.windowEndBlock}</div>
      </div>
      {canAct && (
        <div style={{ display:"flex", gap:8, marginTop:14 }}>
          <button onClick={() => onForcePublish(pending.id)} disabled={loading}
            style={{ background:"#2ea043", border:"none", color:"#fff", padding:"8px 12px", borderRadius:8, cursor:"pointer" }}>
            Force Publish
          </button>
          <button onClick={() => onCancel(pending.id)} disabled={loading}
            style={{ background:"#3a1515", border:"1px solid #a33", color:"#fcc", padding:"8px 12px", borderRadius:8, cursor:"pointer" }}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
