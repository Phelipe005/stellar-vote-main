import { NavLink } from "@/components/NavLink";
import { Button } from "@/components/ui/button";
import { Vote, Plus, List, Wallet } from "lucide-react";
import { useWallet } from "@/context/wallet-context";

const Navigation = () => {
  const { address, isConnected, isConnecting, connect, disconnect, hasProvider } = useWallet();

  const shortAddress = address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";
  const walletLabel = isConnected ? shortAddress : isConnecting ? "Connecting..." : "Connect Wallet";
  const walletDisabled = isConnecting || (!hasProvider && !isConnected);

  const handleWalletClick = () => {
    if (isConnected) {
      disconnect();
    } else {
      void connect();
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-card/80 backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <NavLink 
            to="/" 
            className="flex items-center gap-2 text-2xl font-heading font-bold tracking-wider transition-all hover:text-primary"
          >
            <Vote className="h-7 w-7 text-primary" />
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              StellarVote
            </span>
          </NavLink>

          <div className="flex items-center gap-6">
            <NavLink
              to="/"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeClassName="text-primary"
            >
              <List className="inline h-4 w-4 mr-1" />
              Proposals
            </NavLink>
            <NavLink
              to="/create"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeClassName="text-primary"
            >
              <Plus className="inline h-4 w-4 mr-1" />
              Create
            </NavLink>
            
            <Button
              variant="default"
              size="sm"
              onClick={handleWalletClick}
              disabled={walletDisabled}
              className="bg-gradient-to-r from-primary to-accent font-medium shadow-glow transition-all hover:shadow-elevated disabled:opacity-60"
            >
              <Wallet className="mr-2 h-4 w-4" />
              {walletLabel}
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
