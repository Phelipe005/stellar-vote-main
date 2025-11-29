import { createInstance, initSDK } from "@zama-fhe/relayer-sdk/web";
import { RELAYER_CONFIG } from "./config";

type FheInstance = Awaited<ReturnType<typeof createInstance>>;

export interface EncryptedInputResult {
  handles: string[];
  inputProof?: string;
  proof?: string;
  encryptedData?: string;
  [key: string]: unknown;
}

export interface PublicDecryptionResult {
  cleartexts: string;
  decryptionProof: string;
  values?: Array<string | number>;
  clearValues?: Record<string, string | number>;
  [key: string]: unknown;
}

let instance: FheInstance | null = null;
let initPromise: Promise<FheInstance> | null = null;

export async function initializeFheInstance(): Promise<FheInstance> {
  if (instance) {
    return instance;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await initSDK();
      const created = await createInstance(RELAYER_CONFIG);
      instance = created;
      return created;
    })();
  }

  return initPromise;
}

export async function createEncryptedVoteInput(
  contractAddress: string,
  userAddress: string,
  value = 1,
): Promise<EncryptedInputResult> {
  const fhe = await initializeFheInstance();
  const input = fhe.createEncryptedInput(contractAddress, userAddress);
  input.add32(value);
  return (await input.encrypt()) as EncryptedInputResult;
}

export async function decryptHandles(handles: string[]): Promise<PublicDecryptionResult> {
  const fhe = await initializeFheInstance();
  return (await fhe.publicDecrypt(handles)) as PublicDecryptionResult;
}

export type InitializedFheInstance = FheInstance;
