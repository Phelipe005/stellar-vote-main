import Navigation from "@/components/layout/Navigation";
import ProposalCard from "@/components/proposals/ProposalCard";
import { Button } from "@/components/ui/button";
import { fetchProposalsSummary, isContractConfigured } from "@/lib/stellarVote";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Plus, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

const ProposalsList = () => {
  const navigate = useNavigate();
  const contractReady = isContractConfigured();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["proposals"],
    queryFn: fetchProposalsSummary,
    enabled: contractReady,
    retry: 1,
  });

  const errorMessage =
    !contractReady && !isLoading
      ? "Configure VITE_STELLAR_VOTE_CORE_ADDRESS to load on-chain proposals."
      : error instanceof Error
        ? error.message
        : undefined;

  return (
    <div className="min-h-screen pb-20">
      <Navigation />

      <div className="container mx-auto px-4 pt-24">
        <div className="mb-12 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Sparkles className="h-4 w-4" />
            Decentralized Governance Platform
          </div>
          <h1 className="mb-4 font-heading text-5xl font-bold tracking-tight">
            Active{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Proposals
            </span>
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            Vote on proposals using encrypted ballots powered by Fully Homomorphic Encryption (FHE).
            Your vote remains private until results are published.
          </p>
          <Button
            onClick={() => navigate("/create")}
            size="lg"
            className="mt-6 bg-gradient-to-r from-primary to-accent font-medium shadow-glow transition-all hover:shadow-elevated"
          >
            <Plus className="mr-2 h-5 w-5" />
            Create New Proposal
          </Button>
        </div>

        {!contractReady && (
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-dashed border-destructive/50 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isError && errorMessage && contractReady && (
          <div className="mb-6 flex items-center justify-between rounded-lg border border-border/50 bg-card/60 px-4 py-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span>{errorMessage}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        )}

        {isLoading && (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading proposals from Sepolia...
          </div>
        )}

        {!isLoading && data && data.length === 0 && (
          <div className="rounded-xl border border-dashed border-border/50 bg-card/50 p-12 text-center text-muted-foreground">
            No proposals found on-chain yet. Be the first to create one!
          </div>
        )}

        {data && data.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.map((proposal) => (
              <ProposalCard key={proposal.id} {...proposal} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProposalsList;
