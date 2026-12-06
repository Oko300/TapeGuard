/**
 * TapeGuard — wallet hook (MetaMask / injected provider via ethers v6).
 * Quietly switches to X Layer testnet (1952); ignores benign network-change noise.
 */

import { useState, useCallback, useEffect } from "react";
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

function isBenignNetworkNoise(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes("network changed") ||
    m.includes("network_error") ||
    m.includes("user rejected") ||
    m.includes("user denied")
  );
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

  const refresh = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts: string[] = await provider.send("eth_accounts", []);
      if (!accounts.length) {
        setState((s) => ({
          ...s,
          address: null,
          provider: null,
          signer: null,
          chainId: null,
        }));
        return;
      }
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      const network = await provider.getNetwork();
      setState((s) => ({
        ...s,
        address,
        provider,
        signer,
        chainId: Number(network.chainId),
        error: null,
      }));
    } catch {
      /* ignore refresh noise */
    }
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    const onAccounts = () => {
      void refresh();
    };
    const onChain = () => {
      // Expected when we switch 196/195 -> 1952; do not surface as error
      void refresh();
    };

    window.ethereum.on?.("accountsChanged", onAccounts);
    window.ethereum.on?.("chainChanged", onChain);
    return () => {
      window.ethereum?.removeListener?.("accountsChanged", onAccounts);
      window.ethereum?.removeListener?.("chainChanged", onChain);
    };
  }, [refresh]);

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setState((s) => ({ ...s, error: "No wallet detected. Install MetaMask." }));
      return;
    }

    setState((s) => ({ ...s, connecting: true, error: null }));

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);

      let network = await provider.getNetwork();
      let chainId = Number(network.chainId);

      if (chainId !== XLAYER_CHAIN_ID) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: `0x${XLAYER_CHAIN_ID.toString(16)}` }],
          });
        } catch (switchErr: any) {
          // 4902 = chain not added
          if (switchErr?.code === 4902 || String(switchErr?.message || "").includes("4902")) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: `0x${XLAYER_CHAIN_ID.toString(16)}`,
                  chainName: "X Layer Testnet",
                  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
                  rpcUrls: [XLAYER_RPC, "https://testrpc.xlayer.tech/terigon"],
                  blockExplorerUrls: ["https://www.oklink.com/x-layer-testnet"],
                },
              ],
            });
          } else if (!isBenignNetworkNoise(String(switchErr?.message || ""))) {
            throw switchErr;
          }
        }
        // Re-bind after switch
        const p2 = new ethers.BrowserProvider(window.ethereum);
        network = await p2.getNetwork();
        chainId = Number(network.chainId);
      }

      const pFinal = new ethers.BrowserProvider(window.ethereum);
      const signer = await pFinal.getSigner();
      const address = await signer.getAddress();

      setState({
        address,
        provider: pFinal,
        signer,
        chainId,
        connecting: false,
        error:
          chainId !== XLAYER_CHAIN_ID
            ? `Wrong network (${chainId}). Switch MetaMask to X Layer Testnet (1952).`
            : null,
      });
    } catch (err) {
      const msg = (err as Error).message || String(err);
      if (isBenignNetworkNoise(msg)) {
        // After MetaMask finishes switching, refresh state quietly
        setState((s) => ({ ...s, connecting: false, error: null }));
        setTimeout(() => void refresh(), 400);
        return;
      }
      setState((s) => ({
        ...s,
        connecting: false,
        error: msg,
      }));
    }
  }, [refresh]);

  const disconnect = useCallback(() => {
    setState({
      address: null,
      provider: null,
      signer: null,
      chainId: null,
      connecting: false,
      error: null,
    });
  }, []);

  return { ...state, connect, disconnect };
}

declare global {
  interface Window {
    ethereum?: any;
  }
}
