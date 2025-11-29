import { BytesLike } from "ethers";
import { STELLAR_VOTE_CONTRACT_ADDRESS } from "./config";
import { getReadOnlyContract, getSignerContract, assertContractConfigured } from "./stellarVoteContract";

export type ProposalStatus = "pending" | "active" | "ended" | "published";

export interface ProposalSummary {
  id: number;
  title: string;
  description: string;
  creator: string;
  startTime: number;
  endTime: number;
  status: ProposalStatus;
  resultsRevealed: boolean;
  totalChoices: number;
}

export interface ProposalDetail extends ProposalSummary {
  choices: string[];
  maxVotesPerUser: number;
  userVoteCount?: number;
  results?: PublishedResults | null;
}

export interface PublishedResults {
  proposalId: number;
  tallies: number[];
  revealTime: number;
}

const STATUS_MAP: Record<number, ProposalStatus> = {
  0: "pending",
  1: "active",
  2: "ended",
  3: "published",
};

function mapStatus(code: number, revealed: boolean): ProposalStatus {
  if (revealed) return "published";
  return STATUS_MAP[code] ?? "pending";
}

function toNumber(value: bigint | number): number {
  if (typeof value === "number") return value;
  return Number(value);
}

export async function fetchProposalsSummary(): Promise<ProposalSummary[]> {
  assertContractConfigured();
  const contract = getReadOnlyContract();
  const total = Number(await contract.getTotalProposals());

  const summaries: ProposalSummary[] = [];
  for (let id = 1; id <= total; id++) {
    const [title, description, choices, startTimestamp, endTimestamp, resultsRevealed, creator] =
      await contract.getProposalDetails(id);
    const statusCode = Number(await contract.getProposalStatus(id));

    summaries.push({
      id,
      title,
      description,
      creator,
      startTime: toNumber(startTimestamp) * 1000,
      endTime: toNumber(endTimestamp) * 1000,
      status: mapStatus(statusCode, resultsRevealed),
      resultsRevealed,
      totalChoices: choices.length,
    });
  }

  return summaries;
}

export async function fetchProposalDetail(proposalId: number, account?: string): Promise<ProposalDetail> {
  assertContractConfigured();
  const contract = getReadOnlyContract();
  const [title, description, choices, startTimestamp, endTimestamp, resultsRevealed, creator] =
    await contract.getProposalDetails(proposalId);
  const statusCode = Number(await contract.getProposalStatus(proposalId));
  const maxVotes = Number(await contract.getMaxVotesPerParticipant(proposalId));

  let userVoteCount: number | undefined;
  if (account) {
    userVoteCount = Number(await contract.getParticipantVoteCount(account, proposalId));
  }

  let results: PublishedResults | null = null;
  if (resultsRevealed) {
    const stored = await contract.getPublishedResults(proposalId);
    results = {
      proposalId,
      tallies: stored.tallies.map((value: bigint) => Number(value)),
      revealTime: toNumber(stored.revealTime) * 1000,
    };
  }

  return {
    id: proposalId,
    title,
    description,
    creator,
    choices,
    startTime: toNumber(startTimestamp) * 1000,
    endTime: toNumber(endTimestamp) * 1000,
    status: mapStatus(statusCode, resultsRevealed),
    resultsRevealed,
    totalChoices: choices.length,
    maxVotesPerUser: maxVotes,
    userVoteCount,
    results,
  };
}

export async function createProposalTx(params: {
  title: string;
  description: string;
  choices: string[];
  startTime: number;
  endTime: number;
  maxVotesPerUser: number;
}) {
  assertContractConfigured();
  const contract = await getSignerContract();
  const tx = await contract.initializeProposal(
    params.title,
    params.description,
    params.choices,
    Math.floor(params.startTime / 1000),
    Math.floor(params.endTime / 1000),
    params.maxVotesPerUser,
  );
  return tx.wait();
}

export async function submitEncryptedVoteTx(params: {
  proposalId: number;
  choiceIndex: number;
  encryptedHandle: BytesLike;
  inputProof: BytesLike;
}) {
  const contract = await getSignerContract();
  const tx = await contract.submitEncryptedChoice(
    params.proposalId,
    params.choiceIndex,
    params.encryptedHandle,
    params.inputProof,
  );
  return tx.wait();
}

export async function requestRevealTx(proposalId: number) {
  const contract = await getSignerContract();
  const tx = await contract.requestTallyReveal(proposalId);
  await tx.wait();
  return contract.getPendingRevealHandles(proposalId);
}

export async function resolveRevealTx(params: {
  proposalId: number;
  cleartexts: BytesLike;
  decryptionProof: BytesLike;
}) {
  const contract = await getSignerContract();
  const tx = await contract.resolveTallyCallback(params.proposalId, params.cleartexts, params.decryptionProof);
  return tx.wait();
}

export async function fetchPendingHandles(proposalId: number): Promise<string[]> {
  const contract = getReadOnlyContract();
  const handles = await contract.getPendingRevealHandles(proposalId);
  return handles.map((handle: string) => handle);
}

export function isContractConfigured() {
  return Boolean(STELLAR_VOTE_CONTRACT_ADDRESS);
}
