const DEFAULT_CONTRACT_ADDRESS = import.meta.env.VITE_STELLAR_VOTE_CORE_ADDRESS || "";

export const SEPOLIA_CHAIN_ID = Number(import.meta.env.VITE_SEPOLIA_CHAIN_ID || 11155111);
export const SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
export const ZAMA_GATEWAY_URL =
  import.meta.env.VITE_ZAMA_GATEWAY_URL || "https://gateway.sepolia.zama.ai";
export const ZAMA_KMS_VERIFIER_ADDRESS =
  import.meta.env.VITE_ZAMA_KMS_VERIFIER_ADDRESS || "0x208De73316E44722e16f6dDFF40881A3e4F86104";
export const ZAMA_ACL_ADDRESS =
  import.meta.env.VITE_ZAMA_ACL_ADDRESS || "0xc9990FEfE0c27D31D0C2aa36196b085c0c4d456c";

export const STELLAR_VOTE_CONTRACT_ADDRESS = DEFAULT_CONTRACT_ADDRESS;

export const RELAYER_CONFIG = {
  chainId: SEPOLIA_CHAIN_ID,
  gatewayUrl: ZAMA_GATEWAY_URL,
  kmsVerifierAddress: ZAMA_KMS_VERIFIER_ADDRESS,
  aclAddress: ZAMA_ACL_ADDRESS,
};
