import Navigation from "@/components/layout/Navigation";
import StatusBadge from "@/components/proposals/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Shield,
  Unlock,
  User,
  Vote,
} from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPendingHandles,
  fetchProposalDetail,
  isContractConfigured,
  requestRevealTx,
  resolveRevealTx,
  submitEncryptedVoteTx,
} from "@/lib/stellarVote";
import { createEncryptedVoteInput, decryptHandles } from "@/lib/fhe";
import { STELLAR_VOTE_CONTRACT_ADDRESS, SEPOLIA_CHAIN_ID } from "@/lib/config";
import { useWallet } from "@/context/wallet-context";

const ProposalDetail = () => {
  const { id } = useParams<{ id: string }>();
  const proposalId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { address, isConnected, connect, isConnecting, chainId } = useWallet();
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  const contractReady = isContractConfigured();
  const canLoadProposal = contractReady && Number.isFinite(proposalId) && proposalId > 0;

  const {
    data: proposal,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["proposal", proposalId, address],
    queryFn: () => fetchProposalDetail(proposalId, address),
    enabled: canLoadProposal,
  });

  const pendingHandlesQuery = useQuery({
    queryKey: ["pendingHandles", proposalId],
    queryFn: () => fetchPendingHandles(proposalId),
    enabled: Boolean(proposal && !proposal.resultsRevealed && proposal.status !== "active"),
    refetchInterval: proposal && !proposal.resultsRevealed && proposal.status !== "active" ? 12000 : false,
  });

  const voteMutation = useMutation({
    mutationFn: async (choiceIndex: number) => {
      if (!STELLAR_VOTE_CONTRACT_ADDRESS) throw new Error("Contract address not configured");
      if (!address) throw new Error("Connect a wallet to vote");

      const encrypted = await createEncryptedVoteInput(STELLAR_VOTE_CONTRACT_ADDRESS, address, 1);
      const handle = encrypted?.handles?.[0];
      const proof = (encrypted as { inputProof?: string; proof?: string })?.inputProof ?? encrypted?.proof;

      if (!handle || !proof) {
        throw new Error("Failed to encrypt ballot");
      }

      await submitEncryptedVoteTx({
        proposalId,
        choiceIndex,
        encryptedHandle: handle,
        inputProof: proof,
      });
    },
    onSuccess: () => {
      toast.success("Vote submitted successfully!", {
        description: "Your encrypted ballot has been recorded on-chain.",
      });
      setSelectedChoice(null);
      void queryClient.invalidateQueries({ queryKey: ["proposal", proposalId] });
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to submit vote";
      toast.error(message);
    },
  });

  const requestRevealMutation = useMutation({
    mutationFn: async () => {
      if (!isConnected) {
        throw new Error("Connect a wallet to request the reveal");
      }
      await requestRevealTx(proposalId);
    },
    onSuccess: () => {
      toast.success("Reveal requested", {
        description: "Handles emitted. Use the decrypt step to finalize results.",
      });
      void pendingHandlesQuery.refetch();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to request reveal";
      toast.error(message);
    },
  });

  const finalizeRevealMutation = useMutation({
    mutationFn: async () => {
      const handles = pendingHandlesQuery.data;
      if (!handles || handles.length === 0) {
        throw new Error("No pending handles to decrypt");
      }
      const decrypted = await decryptHandles(handles);
      await resolveRevealTx({
        proposalId,
        cleartexts: decrypted.cleartexts,
        decryptionProof: decrypted.decryptionProof,
      });
      return decrypted;
    },
    onSuccess: (result) => {
      let decryptedSummary = "";
      if (Array.isArray(result?.values)) {
        decryptedSummary = result.values.map((value) => value.toString()).join(", ");
      } else if (result && typeof (result as Record<string, unknown>).clearValues === "object") {
        const clearValues = Object.values(
          (result as { clearValues: Record<string, unknown> }).clearValues,
        ).map((value) => (value as { toString?: () => string })?.toString?.() ?? String(value));
        decryptedSummary = clearValues.join(", ");
      }
      toast.success("Results published on-chain", {
        description: decryptedSummary ? `Decrypted tallies: ${decryptedSummary}` : undefined,
      });
      void queryClient.invalidateQueries({ queryKey: ["proposal", proposalId] });
      void pendingHandlesQuery.refetch();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to finalize reveal";
      toast.error(message);
    },
  });

  const timeRemainingDays = useMemo(() => {
    if (!proposal) return 0;
    const diff = proposal.endTime - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [proposal]);

  const votingOpen = proposal?.status === "active";
  const voteLimitReached =
    proposal && proposal.userVoteCount !== undefined
      ? proposal.userVoteCount >= proposal.maxVotesPerUser
      : false;
  const canRequestReveal = proposal && proposal.status === "ended" && !proposal.resultsRevealed;
  const canFinalizeReveal =
    canRequestReveal && Boolean(pendingHandlesQuery.data && pendingHandlesQuery.data.length > 0);

  const handleSubmitVote = async () => {
    if (!votingOpen) {
      toast.error("Voting session is not active");
      return;
    }

    if (!isConnected) {
      toast.error("Connect a wallet to vote");
      void connect();
      return;
    }

    if (selectedChoice === null) {
      toast.error("Please select an option to vote");
      return;
    }

    await voteMutation.mutateAsync(selectedChoice);
  };

  const formatDateTime = (timestamp: number) =>
    new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));

  const contractErrorMessage = !contractReady
    ? "VITE_STELLAR_VOTE_CORE_ADDRESS is missing. Set it to interact with the contract."
    : undefined;

  const networkMismatch = isConnected && chainId !== undefined && chainId !== SEPOLIA_CHAIN_ID;

  return (
    <div className="min-h-screen pb-20">
      <Navigation />

      <div className="container mx-auto px-4 pt-24">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6 text-muted-foreground hover:text-foreground"
        >
          ← Back to Proposals
        </Button>

        {contractErrorMessage && (
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-dashed border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            <span>{contractErrorMessage}</span>
          </div>
        )}

        {!canLoadProposal && !isLoading && (
          <Card className="p-8 text-center text-muted-foreground">
            Invalid proposal identifier.
          </Card>
        )}

        {isLoading && (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading proposal details...
          </div>
        )}

        {error && !isLoading && (
          <Card className="border-destructive/40 bg-destructive/5 p-6 text-destructive">
            Failed to load proposal: {error instanceof Error ? error.message : "Unknown error"}
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          </Card>
        )}

        {proposal && (
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-8 backdrop-blur-sm">
                <div className="mb-6 flex items-start justify-between">
                  <h1 className="font-heading text-3xl font-bold leading-tight">
                    {proposal.title}
                  </h1>
                  <StatusBadge status={proposal.status} />
                </div>

                <p className="text-lg leading-relaxed text-muted-foreground">
                  {proposal.description}
                </p>

                {networkMismatch && (
                  <div className="mt-6 flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    Please switch your wallet to the Sepolia network.
                  </div>
                )}

                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                    <User className="h-5 w-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Created by</div>
                      <div className="font-mono text-sm">
                        {proposal.creator.slice(0, 8)}...{proposal.creator.slice(-6)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                    <Clock className="h-5 w-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Time Remaining</div>
                      <div className="font-semibold">
                        {proposal.status === "active" ? `${timeRemainingDays} days` : "Closed"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Start Date</div>
                      <div className="text-sm">{formatDateTime(proposal.startTime)}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">End Date</div>
                      <div className="text-sm">{formatDateTime(proposal.endTime)}</div>
                    </div>
                  </div>
                </div>
              </Card>

              {votingOpen && (
                <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-8 backdrop-blur-sm">
                  <div className="mb-6 flex items-center gap-3">
                    <Vote className="h-6 w-6 text-primary" />
                    <h2 className="font-heading text-2xl font-bold">Cast Your Vote</h2>
                  </div>

                  <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4">
                    <div className="flex items-start gap-3">
                      <Info className="h-5 w-5 flex-shrink-0 text-primary" />
                      <div className="text-sm">
                        <p className="font-medium text-foreground">Encrypted Voting</p>
                        <p className="text-muted-foreground">
                          Your vote is encrypted via the Zama Relayer SDK. Only aggregated tallies are revealed after verification.
                        </p>
                      </div>
                    </div>
                  </div>

                  <RadioGroup
                    value={selectedChoice !== null ? selectedChoice.toString() : ""}
                    onValueChange={(value) => setSelectedChoice(Number(value))}
                  >
                    <div className="space-y-3">
                      {proposal.choices.map((choice, index) => (
                        <div
                          key={choice}
                          className="flex items-center space-x-3 rounded-lg border border-border/50 bg-muted/20 p-4 transition-all hover:border-primary/50 hover:bg-muted/40"
                        >
                          <RadioGroupItem value={index.toString()} id={`choice-${index}`} />
                          <Label
                            htmlFor={`choice-${index}`}
                            className="flex-1 cursor-pointer text-base font-medium"
                          >
                            {choice}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>

                  <div className="mt-6 flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      You have used{" "}
                      <span className="font-semibold text-foreground">
                        {proposal.userVoteCount ?? 0}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-foreground">{proposal.maxVotesPerUser}</span>{" "}
                      votes
                    </div>
                    <Button
                      size="lg"
                      onClick={handleSubmitVote}
                      disabled={
                        voteMutation.isPending ||
                        selectedChoice === null ||
                        voteLimitReached ||
                        networkMismatch
                      }
                      className="bg-gradient-to-r from-primary to-accent font-medium shadow-glow"
                    >
                      {voteMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 h-5 w-5" />
                          Submit Vote
                        </>
                      )}
                    </Button>
                  </div>
                  {voteLimitReached && (
                    <p className="mt-3 text-sm text-destructive">You have reached the voting limit.</p>
                  )}
                </Card>
              )}

              {proposal.resultsRevealed && proposal.results && (
                <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-8 backdrop-blur-sm">
                  <div className="mb-6 flex items-center gap-3">
                    <Shield className="h-5 w-5 text-primary" />
                    <h2 className="font-heading text-2xl font-bold">Final Results</h2>
                  </div>

                  <div className="space-y-4">
                    {proposal.choices.map((choice, index) => (
                      <div key={choice}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="font-medium">{choice}</span>
                          <span className="text-muted-foreground">
                            {proposal.results?.tallies[index] ?? 0} votes
                          </span>
                        </div>
                        <Progress
                          value={Math.min(
                            100,
                            ((proposal.results.tallies[index] ?? 0) /
                              Math.max(1, proposal.results.tallies.reduce((sum, value) => sum + value, 0))) *
                              100,
                          )}
                          className="h-2"
                        />
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Reveal time: {formatDateTime(proposal.results.revealTime)}
                  </p>
                </Card>
              )}
            </div>

            <div className="space-y-6">
              <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-6 backdrop-blur-sm">
                <h3 className="mb-4 font-heading text-lg font-semibold">Voting Info</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status</span>
                    <StatusBadge status={proposal.status} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Votes/User</span>
                    <span className="font-semibold">{proposal.maxVotesPerUser}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Your Votes</span>
                    <span className="font-semibold">{proposal.userVoteCount ?? 0}</span>
                  </div>
                </div>
              </Card>

              {canRequestReveal && (
                <Card className="border-primary/30 bg-gradient-to-br from-primary/10 to-accent/10 p-6 backdrop-blur-sm">
                  <h3 className="mb-2 font-heading text-lg font-semibold">Public Reveal</h3>
                  <p className="text-sm text-muted-foreground">
                    Trigger the FHE public decryption flow using Zama&apos;s relayer and publish the verified tallies on-chain.
                  </p>
                  <div className="mt-4 flex flex-col gap-3">
                    <Button
                      disabled={requestRevealMutation.isPending || !isConnected}
                      onClick={() => requestRevealMutation.mutate()}
                      className="w-full"
                      variant="secondary"
                    >
                      {requestRevealMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Requesting...
                        </>
                      ) : (
                        <>
                          <Unlock className="mr-2 h-4 w-4" />
                          Request Reveal
                        </>
                      )}
                    </Button>
                    <Button
                      variant="default"
                      disabled={finalizeRevealMutation.isPending || !canFinalizeReveal}
                      onClick={() => finalizeRevealMutation.mutate()}
                      className="w-full bg-gradient-to-r from-primary to-accent"
                    >
                      {finalizeRevealMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Publishing...
                        </>
                      ) : (
                        <>
                          <Shield className="mr-2 h-4 w-4" />
                          Decrypt & Finalize
                        </>
                      )}
                    </Button>
                    {pendingHandlesQuery.data && pendingHandlesQuery.data.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Pending handles: {pendingHandlesQuery.data.length}
                      </p>
                    )}
                  </div>
                </Card>
              )}

              <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-6 backdrop-blur-sm">
                <h3 className="mb-2 font-heading text-lg font-semibold">Need Help?</h3>
                <p className="text-sm text-muted-foreground">
                  Learn more about our encrypted voting system powered by the FHEVM 0.9 release and the Zama relayer SDK.
                </p>
                <Button variant="outline" className="mt-4 w-full border-primary/50">
                  View Documentation
                </Button>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProposalDetail;
