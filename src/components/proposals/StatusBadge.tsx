import { cn } from "@/lib/utils";
import type { ProposalStatus } from "@/lib/stellarVote";

interface StatusBadgeProps {
  status: ProposalStatus;
  className?: string;
}

const statusConfig = {
  pending: {
    label: "Pending",
    className: "bg-status-pending/10 text-status-pending border-status-pending/30",
  },
  active: {
    label: "Active",
    className: "bg-status-active/10 text-status-active border-status-active/30 shadow-[0_0_15px_rgba(34,197,94,0.2)]",
  },
  ended: {
    label: "Ended",
    className: "bg-status-ended/10 text-status-ended border-status-ended/30",
  },
  published: {
    label: "Results Published",
    className: "bg-status-published/10 text-status-published border-status-published/30",
  },
};

const StatusBadge = ({ status, className }: StatusBadgeProps) => {
  const config = statusConfig[status];
  
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium tracking-wide transition-all",
        config.className,
        className
      )}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      {config.label}
    </span>
  );
};

export default StatusBadge;
