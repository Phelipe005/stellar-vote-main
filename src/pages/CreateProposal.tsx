import Navigation from "@/components/layout/Navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, X, Sparkles } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useWallet } from "@/context/wallet-context";
import { isContractConfigured, createProposalTx } from "@/lib/stellarVote";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

const CreateProposal = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isConnected, connect } = useWallet();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [choices, setChoices] = useState(["", ""]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [maxVotes, setMaxVotes] = useState("1");
  const contractReady = isContractConfigured();

  const createMutation = useMutation({
    mutationFn: async () => {
      const trimmedChoices = choices.map((choice) => choice.trim()).filter((choice) => choice.length > 0);
      if (trimmedChoices.length < 2) {
        throw new Error("Please provide at least two voting options.");
      }

      const startMs = Date.parse(startDate);
      const endMs = Date.parse(endDate);
      if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
        throw new Error("Invalid start or end date.");
      }
      if (endMs <= startMs) {
        throw new Error("End date must be after the start date.");
      }

      await createProposalTx({
        title: title.trim(),
        description: description.trim(),
        choices: trimmedChoices,
        startTime: startMs,
        endTime: endMs,
        maxVotesPerUser: Number(maxVotes) || 1,
      });
    },
    onSuccess: () => {
      toast.success("Proposal created successfully!", {
        description: "Your proposal is now available on-chain.",
      });
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      setTitle("");
      setDescription("");
      setChoices(["", ""]);
      setStartDate("");
      setEndDate("");
      setMaxVotes("1");
      navigate("/");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to create proposal";
      toast.error(message);
    },
  });

  const addChoice = () => {
    setChoices([...choices, ""]);
  };

  const removeChoice = (index: number) => {
    if (choices.length > 2) {
      setChoices(choices.filter((_, i) => i !== index));
    }
  };

  const updateChoice = (index: number, value: string) => {
    const newChoices = [...choices];
    newChoices[index] = value;
    setChoices(newChoices);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!contractReady) {
      toast.error("Contract address is not configured.");
      return;
    }

    if (!isConnected) {
      toast.error("Connect a wallet to submit proposals.");
      void connect();
      return;
    }

    if (!title.trim() || !description.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }

    await createMutation.mutateAsync();
  };

  return (
    <div className="min-h-screen pb-20">
      <Navigation />

      <div className="container mx-auto max-w-3xl px-4 pt-24">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Sparkles className="h-4 w-4" />
            Create New Proposal
          </div>
          <h1 className="mb-2 font-heading text-4xl font-bold">
            Submit Your{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Proposal
            </span>
          </h1>
          <p className="text-muted-foreground">
            Create a new governance proposal for the community to vote on
          </p>
        </div>

        <Card className="border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-8 backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title" className="text-base font-semibold">
                Proposal Title *
              </Label>
              <Input
                id="title"
                placeholder="e.g., Implement Cross-Chain Bridge Integration"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-muted/30"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-base font-semibold">
                Description *
              </Label>
              <Textarea
                id="description"
                placeholder="Provide a detailed description of your proposal..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                className="bg-muted/30"
              />
            </div>

            {/* Choices */}
            <div className="space-y-2">
              <Label className="text-base font-semibold">Voting Options *</Label>
              <div className="space-y-3">
                {choices.map((choice, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      placeholder={`Option ${index + 1}`}
                      value={choice}
                      onChange={(e) => updateChoice(index, e.target.value)}
                      className="bg-muted/30"
                    />
                    {choices.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeChoice(index)}
                        className="flex-shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addChoice}
                className="mt-2"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Option
              </Button>
            </div>

            {/* Dates */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="startDate" className="text-base font-semibold">
                  Start Date *
                </Label>
                <Input
                  id="startDate"
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-muted/30"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="endDate" className="text-base font-semibold">
                  End Date *
                </Label>
                <Input
                  id="endDate"
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-muted/30"
                />
              </div>
            </div>

            {/* Max Votes */}
            <div className="space-y-2">
              <Label htmlFor="maxVotes" className="text-base font-semibold">
                Maximum Votes per User
              </Label>
              <Input
                id="maxVotes"
                type="number"
                min="1"
                value={maxVotes}
                onChange={(e) => setMaxVotes(e.target.value)}
                className="bg-muted/30"
              />
              <p className="text-sm text-muted-foreground">
                How many times can each user vote on this proposal?
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/")}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || !contractReady}
                className="flex-1 bg-gradient-to-r from-primary to-accent font-medium shadow-glow disabled:opacity-60"
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Proposal"
                )}
              </Button>
            </div>
          </form>

          {!contractReady && (
            <p className="mt-4 text-sm text-destructive">
              Please set VITE_STELLAR_VOTE_CORE_ADDRESS to deploy proposals on-chain.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};

export default CreateProposal;
