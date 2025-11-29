/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STELLAR_VOTE_CORE_ADDRESS?: string;
  readonly VITE_SEPOLIA_CHAIN_ID?: string;
  readonly VITE_SEPOLIA_RPC_URL?: string;
  readonly VITE_ZAMA_GATEWAY_URL?: string;
  readonly VITE_ZAMA_KMS_VERIFIER_ADDRESS?: string;
  readonly VITE_ZAMA_ACL_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
