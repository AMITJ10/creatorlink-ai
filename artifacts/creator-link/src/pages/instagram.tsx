import {
  useListInstagramAccounts,
  getListInstagramAccountsQueryKey,
  useDisconnectInstagramAccount,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import {
  Instagram,
  CheckCircle2,
  AlertCircle,
  Clock,
  Link2,
  ShieldCheck,
  Zap,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

const STATUS_CONFIG = {
  connected: { icon: CheckCircle2, color: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/20", label: "Connected" },
  expired: { icon: Clock, color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", label: "Token Expired" },
  error: { icon: AlertCircle, color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", label: "Error" },
};

const META_OAUTH_URL = `https://www.facebook.com/v20.0/dialog/oauth?client_id=YOUR_META_APP_ID&redirect_uri=${encodeURIComponent("https://yourapp.com/api/instagram/callback")}&scope=instagram_basic,instagram_manage_comments,instagram_manage_messages,pages_manage_metadata&response_type=code`;

const REQUIRED_PERMISSIONS = [
  "instagram_basic — Read basic profile info",
  "instagram_manage_comments — Detect and reply to comments",
  "instagram_manage_messages — Send DMs to commenters",
  "pages_manage_metadata — Link Instagram to Facebook Page",
];

export default function InstagramPage() {
  const queryClient = useQueryClient();
  const accounts = useListInstagramAccounts();
  const disconnectAccount = useDisconnectInstagramAccount();
  const [disconnectId, setDisconnectId] = useState<string | null>(null);

  const handleDisconnect = (id: string) => {
    disconnectAccount.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInstagramAccountsQueryKey() });
        toast({ title: "Account disconnected" });
        setDisconnectId(null);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to disconnect account.", variant: "destructive" });
      },
    });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground" data-testid="heading-instagram">Instagram Accounts</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Connect your Instagram Professional account via Meta OAuth</p>
      </div>

      {/* Connected accounts */}
      <div className="mb-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Connected Accounts</h2>

        {accounts.isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : accounts.data && accounts.data.length > 0 ? (
          <div className="space-y-3">
            {accounts.data.map((account) => {
              const statusCfg = STATUS_CONFIG[account.status] || STATUS_CONFIG.connected;
              const StatusIcon = statusCfg.icon;
              return (
                <div key={account.id} className="bg-card border border-border rounded-xl p-5 flex items-center gap-4" data-testid={`account-card-${account.id}`}>
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0">
                    {account.profilePicture ? (
                      <img src={account.profilePicture} alt={account.username} className="w-12 h-12 rounded-full object-cover" />
                    ) : (
                      <Instagram className="w-6 h-6 text-white" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-foreground">@{account.username}</span>
                      <Badge className={`${statusCfg.bg} ${statusCfg.color} ${statusCfg.border} text-xs`}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {statusCfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Connected {formatDistanceToNow(new Date(account.connectedAt), { addSuffix: true })}
                    </p>
                  </div>
                  <button
                    onClick={() => setDisconnectId(account.id)}
                    className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    data-testid={`btn-disconnect-${account.id}`}
                    title="Disconnect"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl p-8 text-center">
            <Instagram className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-sm text-muted-foreground">No Instagram accounts connected yet</p>
          </div>
        )}
      </div>

      {/* Connect new account */}
      <div className="bg-card border border-border rounded-xl p-6 mb-6">
        <h2 className="text-base font-semibold text-foreground mb-2">Connect Instagram Account</h2>
        <p className="text-sm text-muted-foreground mb-6">
          Connect your Instagram Professional account using Meta's official OAuth flow. We only use officially approved API permissions.
        </p>

        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          {[
            { step: "01", icon: Link2, title: "Click Connect", desc: "You'll be redirected to Facebook/Instagram to authorize" },
            { step: "02", icon: ShieldCheck, title: "Grant Permissions", desc: "Allow the required Instagram API permissions" },
            { step: "03", icon: Zap, title: "Start Automating", desc: "Create campaigns and watch the DMs flow automatically" },
          ].map(({ step, icon: Icon, title, desc }) => (
            <div key={step} className="bg-secondary rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-md bg-primary/15 flex items-center justify-center">
                  <Icon className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-xs font-mono text-muted-foreground font-bold">{step}</span>
              </div>
              <div className="text-sm font-medium text-foreground mb-1">{title}</div>
              <div className="text-xs text-muted-foreground">{desc}</div>
            </div>
          ))}
        </div>

        <a href={META_OAUTH_URL} target="_blank" rel="noreferrer">
          <Button data-testid="btn-connect-instagram" className="bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white border-0">
            <Instagram className="w-4 h-4 mr-2" />
            Connect Instagram Account
            <ExternalLink className="w-3.5 h-3.5 ml-2" />
          </Button>
        </a>
        <p className="text-xs text-muted-foreground mt-3">
          Requires an Instagram Professional account (Creator or Business). Personal accounts are not supported by the Meta API.
        </p>
      </div>

      {/* Permissions */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          Required API Permissions
        </h2>
        <div className="space-y-2">
          {REQUIRED_PERMISSIONS.map((perm) => (
            <div key={perm} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
              <span className="text-xs text-muted-foreground font-mono">{perm}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-secondary rounded-lg">
          <p className="text-xs text-muted-foreground">
            We use only official Meta Graph API permissions. Your password is never stored. Access tokens are encrypted at rest.
          </p>
        </div>
      </div>

      <AlertDialog open={!!disconnectId} onOpenChange={() => setDisconnectId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect account?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will disconnect your Instagram account. Active campaigns using this account will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => disconnectId && handleDisconnect(disconnectId)} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground" data-testid="btn-confirm-disconnect">Disconnect</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
