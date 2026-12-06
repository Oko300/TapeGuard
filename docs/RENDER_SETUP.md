# Render setup (verifier + frontend)

## Verifier web service (what you are configuring now)

| Field | Value |
|-------|--------|
| **Language / Runtime** | **Node** (not Python) |
| **Branch** | `main` |
| **Root Directory** | `verifier` |
| **Build Command** | `npm install` |
| **Start Command** | `npx tsx src/index.ts` |
| **Instance** | Free is fine |

### Environment variables

| KEY | VALUE |
|-----|--------|
| `XLAYER_RPC` | `https://testrpc.xlayer.tech` |
| `CHAIN_ID` | `1952` |
| `PENDING_GUARD` | your PendingGuard address |
| `VERIFIER_KEY` | verifier private key (secret) |
| `GEMINI_API_KEY_1` | first Gemini key |
| `GEMINI_API_KEY_2` | second Gemini key |
| `GEMINI_API_KEY_3` | third Gemini key |
| `SCAN_TIMEOUT_MS` | `120000` |

You can also use a single `GEMINI_API_KEY` or comma-separated `GEMINI_API_KEYS=key1,key2,key3`.
On 429 / quota errors the scanner rotates to the next key.

## Frontend static site (separate service)

| Field | Value |
|-------|--------|
| **Type** | Static Site |
| **Root Directory** | `frontend` |
| **Build Command** | `npm install && npm run build` |
| **Publish Directory** | `dist` |

No private keys on the frontend.
