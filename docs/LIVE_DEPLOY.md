# Live deploy (judges need a public URL)

## What is on-chain (X Layer Testnet, chain 1952)

| Contract | Address |
|----------|---------|
| PendingGuard | `0x35E7Baf44c256C8D8a922Df6831A4513146264E5` |
| MockContainer | `0x182bB0CC0DA4c6EA2198a339658D31Cbb846D613` |
| MockCircuitNFT | `0x91f417972D51E5072CDE89789BaF7ce23470dE19` |

RPC: `https://testrpc.xlayer.tech`  
Explorer: https://www.oklink.com/x-layer-testnet

## MetaMask network for judges

- Network name: X Layer Testnet
- RPC: https://testrpc.xlayer.tech
- Chain ID: **1952** (not 195)
- Symbol: OKB
- Explorer: https://www.oklink.com/x-layer-testnet

## Deploy frontend to Vercel (recommended)

1. Push the repo to GitHub (never commit `.env` — private keys stay local).
2. https://vercel.com → New Project → import the repo.
3. **Root Directory:** `frontend`
4. **Build Command:** `npm run build`
5. **Output Directory:** `dist`
6. Env vars (optional if baked in `.env.production`):
   - `VITE_PENDING_GUARD`
   - `VITE_CONTAINER`
   - `VITE_MOCK_NFT`
   - `VITE_XLAYER_RPC`
7. Deploy → copy the `https://….vercel.app` URL into the hackathon form.

### CLI alternative (no GitHub UI)

```powershell
cd frontend
npm i -g vercel
vercel --prod
```

## Security

Do not put `DEPLOYER_KEY` / `VERIFIER_KEY` in Vercel. Frontend only needs the public addresses above. Rotate any key that appeared in screenshots after the demo.
