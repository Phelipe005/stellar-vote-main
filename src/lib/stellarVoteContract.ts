import { BrowserProvider, Contract, JsonRpcProvider } from "ethers";
import { STELLAR_VOTE_CONTRACT_ADDRESS, SEPOLIA_RPC_URL } from "./config";
import { STELLAR_VOTE_CORE_ABI } from "./abi/stellarVoteCore";

const readOnlyProvider = new JsonRpcProvider(SEPOLIA_RPC_URL);

export function getReadOnlyProvider() {
  return readOnlyProvider;
}

export function getReadOnlyContract() {
  assertContractConfigured();
  return new Contract(STELLAR_VOTE_CONTRACT_ADDRESS, STELLAR_VOTE_CORE_ABI, readOnlyProvider);
}

export async function getSignerContract() {
  assertContractConfigured();
  if (!window.ethereum) {
    throw new Error("Wallet provider not found");
  }

  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new Contract(STELLAR_VOTE_CONTRACT_ADDRESS, STELLAR_VOTE_CORE_ABI, signer);
}

export function assertContractConfigured() {
  const address = STELLAR_VOTE_CONTRACT_ADDRESS?.toLowerCase();
  const isZeroAddress = address === "0x0000000000000000000000000000000000000000";

  if (!address || isZeroAddress) {
    throw new Error("VITE_STELLAR_VOTE_CORE_ADDRESS env var must be set to a deployed contract address");
  }
}
