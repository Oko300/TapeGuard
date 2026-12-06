
export const XLAYER_CHAIN_ID = 1952;
export const XLAYER_RPC = "https://testrpc.xlayer.tech";

const env = (import.meta as any).env ?? {};

export const ADDRESSES = {
  pendingGuard: (env.VITE_PENDING_GUARD as string) || "0x35E7Baf44c256C8D8a922Df6831A4513146264E5",
  container:    (env.VITE_CONTAINER as string)    || "0x182bB0CC0DA4c6EA2198a339658D31Cbb846D613",
  mockNft:      (env.VITE_MOCK_NFT as string)     || "0x91f417972D51E5072CDE89789BaF7ce23470dE19",
  siteRegistry: "0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6",
  dewebHub:     "0xe61A9C7213a6Aa616C246a2B569e555B417b25ee",
} as const;

export const PENDING_GUARD_ABI = [
  "function enable(address container, uint32 windowBlocks, uint8 threshold, uint8 fallbackPolicy) external",
  "function addVerifier(address container, address verifier) external",
  "function removeVerifier(address container, address verifier) external",
  "function submitUpdate(address container, bytes32 contentRoot) external returns (uint256)",
  "function forcePublish(uint256 pendingId) external",
  "function cancel(uint256 pendingId) external",
  "function resolveExpired(uint256 pendingId) external",
  "function getPending(uint256 pendingId) view returns (address,address,uint64,uint64,uint8,uint8,uint8,bytes32)",
  "function configs(address) view returns (uint32,uint8,uint8,bool)",
  "function isHolder(address container, address account) view returns (bool)",
  "function allowedVerifiers(address container, address verifier) view returns (bool)",
  "event UpdateSubmitted(address indexed container, uint256 indexed pendingId, address submitter, uint64 windowEndBlock, bytes32 contentRoot)",
  "event VerdictSubmitted(uint256 indexed pendingId, address indexed verifier, bool approve, bytes32 reportHash)",
  "event UpdateResolved(uint256 indexed pendingId, uint8 status)",
] as const;

export const MOCK_NFT_ABI = [
  "function mint() external returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function name() view returns (string)",
] as const;

export const STATUS_LABELS = [
  "None", "Pending", "Approved", "Rejected", "Cancelled", "Expired",
] as const;

export const EXPLORER = "https://www.oklink.com/x-layer-testnet";
