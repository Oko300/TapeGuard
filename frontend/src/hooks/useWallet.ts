/**
 * TapeGuard — wallet hook (MetaMask / injected provider via ethers v6).
 */

import { useState, useCallback } from "react";
import { ethers } from "ethers";
import { XLAYER_CHAIN_ID, XLAYER_RPC } from "../lib/contracts.js";

export interface WalletState {
  address: string | null;
  provider: ethers.BrowserProvider | null;
  signer: ethers.JsonRpcSigner | null;
  chainId: number | null;
  connecting: boolean;
  error: string | null;
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    address: null,
    provider: null,
    signer: null,
    chainId: null,
    connecting: false,
    error: null,
  });

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setState((s) => ({ ...s, error: "No wallet detected. Install MetaMask." }));
      return;
    }

    setState((s) => ({ ...s, connecting: true, error: null }));

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      // Switch to X Layer if needed
      if (chainId !== XLAYER_CHAIN_ID) {
        try {
          await provider.send("wallet_switchEthereumChain", [
            { chainId: `0x${XLAYER_CHAIN_ID.toString(16)}` },
          ]);
        } catch {
          await provider.send("wallet_addEthereumChain", [
            {
              chainId: `0x${XLAYER_CHAIN_ID.toString(16)}`,
              chainName: "X Layer Mainnet",
              nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
              rpcUrls: [XLAYER_RPC],
              blockExplorerUrls: ["https://www.oklink.com/xlayer"],
            },
          ]);
        }
      }

      setState({ address, provider, signer, chainId: XLAYER_CHAIN_ID, connecting: false, error: null });
    } catch (err) {
      setState((s) => ({
        ...s,
        connecting: false,
        error: (err as Error).message,
      }));
    }
  }, []);

  const disconnect = useCallback(() => {
    setState({ address: null, provider: null, signer: null, chainId: null, connecting: false, error: null });
  }, []);

  return { ...state, connect, disconnect };
}

// Extend window type for MetaMask
declare global {
  interface Window {
    ethereum?: any;
  }
}
