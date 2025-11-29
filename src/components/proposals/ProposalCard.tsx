import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import StatusBadge from "./StatusBadge";
import { Calendar, User, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ProposalStatus } from "@/lib/stellarVote";

interface ProposalCardProps {
  id: number;
  title: string;
  creator: string;
  startTime: number;
  endTime: number;
  status: ProposalStatus;
  resultsRevealed: boolean;
}

const ProposalCard = ({
  id,
  title,
  creator,
  startTime,
  endTime,
  status,
  resultsRevealed,
}: ProposalCardProps) => {
  const navigate = useNavigate();

  const formatDate = (timestamp: number) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  };

  return (
    <Card className="group relative overflow-hidden border border-border/50 bg-gradient-to-br from-card/60 to-card/40 p-6 backdrop-blur-sm transition-all hover:border-primary/50 hover:shadow-glow">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 opacity-0 transition-opacity group-hover:opacity-100" />
      
      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-heading text-xl font-semibold leading-tight text-foreground group-hover:text-primary transition-colors">
            {title}
          </h3>
          <StatusBadge status={status} />
        </div>

        <div className="space-y-2 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary/70" />
            <span className="font-mono text-xs">
              {creator.slice(0, 6)}...{creator.slice(-4)}
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary/70" />
            <span>{formatDate(startTime)}</span>
            <span className="text-muted-foreground/50">→</span>
            <span>{formatDate(endTime)}</span>
          </div>
        </div>

        {resultsRevealed && (
          <div className="flex items-center gap-2 text-xs text-status-published">
            <div className="h-2 w-2 rounded-full bg-status-published animate-pulse" />
            Results Available
          </div>
        )}

        <Button
          onClick={() => navigate(`/proposal/${id}`)}
          variant="secondary"
          className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-all"
        >
          View Details
          <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Button>
      </div>
    </Card>
  );
};

export default ProposalCard;
