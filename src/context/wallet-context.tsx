import {
  BrowserProvider,
  getAddress,
} from "ethers";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SEPOLIA_CHAIN_ID, SEPOLIA_RPC_URL } from "@/lib/config";

interface WalletContextValue {
  address?: string;
  chainId?: number;
  provider?: BrowserProvider;
  isConnected: boolean;
  isConnecting: boolean;
  hasProvider: boolean;
  error?: string;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const WalletContext = createContext<WalletContextValue | undefined>(undefined);

const SEPOLIA_CHAIN_ID_HEX = `0x${SEPOLIA_CHAIN_ID.toString(16)}`;

async function requestSepoliaNetworkSwitch() {
  if (!window.ethereum) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
    });
  } catch (error) {
    const err = error as { code?: number };
    if (err.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX,
            chainName: "Sepolia",
            rpcUrls: [SEPOLIA_RPC_URL],
            nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
          },
        ],
      });
      return;
    }
    throw error;
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [provider, setProvider] = useState<BrowserProvider>();
  const [address, setAddress] = useState<string>();
  const [chainId, setChainId] = useState<number>();
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string>();

  const hasProvider = typeof window !== "undefined" && !!window.ethereum;

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError("Wallet provider not detected");
      throw new Error("Wallet provider not detected");
    }

    setIsConnecting(true);
    setError(undefined);

    try {
      const nextProvider = new BrowserProvider(window.ethereum, SEPOLIA_CHAIN_ID);
      const network = await nextProvider.getNetwork();
      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        await requestSepoliaNetworkSwitch();
      }

      const signer = await nextProvider.getSigner();
      const userAddress = getAddress(await signer.getAddress());

      setProvider(nextProvider);
      setAddress(userAddress);
      setChainId(SEPOLIA_CHAIN_ID);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect wallet";
      setError(message);
      throw err;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setProvider(undefined);
    setAddress(undefined);
    setChainId(undefined);
  }, []);

  useEffect(() => {
    if (!window.ethereum) {
      return;
    }

    let cancelled = false;

    const restoreConnection = async () => {
      try {
        const accounts = (await window.ethereum.request({
          method: "eth_accounts",
        })) as string[];

        if (!accounts?.length || cancelled) {
          return;
        }

        const nextProvider = new BrowserProvider(window.ethereum, SEPOLIA_CHAIN_ID);
        const network = await nextProvider.getNetwork();
        if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
          await requestSepoliaNetworkSwitch();
        }

        if (cancelled) {
          return;
        }

        setProvider(nextProvider);
        setAddress(getAddress(accounts[0]));
        setChainId(SEPOLIA_CHAIN_ID);
      } catch (err) {
        console.warn("Failed to restore wallet connection", err);
      }
    };

    void restoreConnection();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!window.ethereum) {
      return;
    }

    const handleAccountsChanged = (accounts: string[]) => {
      if (!accounts.length) {
        disconnect();
      } else {
        setAddress(getAddress(accounts[0]));
      }
    };

    const handleChainChanged = (nextChainIdHex: string) => {
      const parsed = Number.parseInt(nextChainIdHex, 16);
      setChainId(parsed);
    };

    window.ethereum.on?.("accountsChanged", handleAccountsChanged);
    window.ethereum.on?.("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [disconnect]);

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      provider,
      isConnected: !!address && !!provider,
      isConnecting,
      hasProvider,
      connect,
      disconnect,
      error,
    }),
    [address, chainId, provider, isConnecting, hasProvider, connect, disconnect, error],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
}
