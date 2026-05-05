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
  Trash2,
  RefreshCw,
  AlertTriangle,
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
import { useState, useEffect } from "react";
import { useLocation } from "wouter";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
// The OAuth flow starts server-side so it can embed the user ID securely in the state param.
const OAUTH_START_URL = `${BASE_URL}/api/auth/meta/start`;

const STATUS_CONFIG = {
  connected: { icon: CheckCircle2, color: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/20", label: "Connected" },
  expired:   { icon: Clock,        color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", label: "Token Expired" },
  error:     { icon: AlertCircle,  color: "text-red-400",    bg: "bg-red-500/10",    border: "border-red-500/20",    label: "Error" },
};

const REQUIRED_PERMISSIONS = [
  { perm: "instagram_basic",             desc: "Read basic profile info" },
  { perm: "instagram_manage_comments",   desc: "Detect and reply to comments" },
  { perm: "instagram_manage_messages",   desc: "Send private DMs to commenters" },
  { perm: "pages_show_list",             desc: "List connected Facebook Pages" },
  { perm: "pages_read_engagement",       desc: "Read page engagement data" },
  { perm: "pages_manage_metadata",       desc: "Link Instagram to Facebook Page" },
];

export default function InstagramPage() {
  const queryClient = useQueryClient();
  const accounts = useListInstagramAccounts();
  const disconnectAccount = useDisconnectInstagramAccount();
  const [disconnectId, setDisconnectId] = useState<string | null>(null);
  const [location] = useLocation();

  // Show success/error toasts from OAuth redirect params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const error = params.get("error");

    if (connected) {
      const count = Number(connected);
      toast({
        title: `✅ Instagram connected!`,
        description: `${count} account${count !== 1 ? "s" : ""} successfully linked to your CreatorLink profile.`,
      });
      // Remove query params from URL without triggering navigation
      window.history.replaceState({}, "", window.location.pathname);
      queryClient.invalidateQueries({ queryKey: getListInstagramAccountsQueryKey() });
    } else if (error) {
      toast({
        title: "Connection failed",
        description: decodeURIComponent(error),
        variant: "destructive",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const handleDisconnect = (id: string) => {
    disconnectAccount.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInstagramAccountsQueryKey() });
        toast({ title: "Account disconnected" });
        setDisconnectId(null);
      },
      onError: () => toast({ title: "Error", description: "Failed to disconnect account.", variant: "destructive" }),
    });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground" data-testid="heading-instagram">
          Instagram Accounts
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Connect your Instagram Professional account via Meta's official OAuth
        </p>
      </div>

      {/* Connected accounts */}
      <div className="mb-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
          Connected Accounts
        </h2>

        {accounts.isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : accounts.data && accounts.data.length > 0 ? (
          <div className="space-y-3">
            {accounts.data.map((account) => {
              const statusCfg = STATUS_CONFIG[account.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.connected;
              const StatusIcon = statusCfg.icon;
              return (
                <div
                  key={account.id}
                  className="bg-card border border-border rounded-xl p-5 flex items-center gap-4"
                  data-testid={`account-card-${account.id}`}
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {account.profilePicture ? (
                      <img src={account.profilePicture} alt={account.username} className="w-12 h-12 object-cover" />
                    ) : (
                      <Instagram className="w-6 h-6 text-white" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-semibold text-foreground">@{account.username}</span>
                      <Badge className={`${statusCfg.bg} ${statusCfg.color} ${statusCfg.border} text-xs`}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {statusCfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Connected {formatDistanceToNow(new Date(account.connectedAt), { addSuffix: true })}
                      {account.pageId && <span className="ml-2 opacity-60">• Page ID: {account.pageId}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {account.status === "expired" && (
                      <a href={OAUTH_START_URL}>
                        <button
                          className="p-2 rounded-lg text-yellow-400 hover:bg-yellow-500/10 transition-colors"
                          title="Reconnect (token expired)"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </a>
                    )}
                    <button
                      onClick={() => setDisconnectId(account.id)}
                      className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      data-testid={`btn-disconnect-${account.id}`}
                      title="Disconnect"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl p-8 text-center">
            <Instagram className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-sm text-muted-foreground">No Instagram accounts connected yet</p>
            <p className="text-xs text-muted-foreground mt-1">Use the button below to connect via Meta OAuth</p>
          </div>
        )}
      </div>

      {/* Connect new account */}
      <div className="bg-card border border-border rounded-xl p-6 mb-6">
        <h2 className="text-base font-semibold text-foreground mb-2">Connect Instagram Account</h2>
        <p className="text-sm text-muted-foreground mb-6">
          Connect your Instagram Professional account using Meta's official OAuth. Your password is never stored — only an API token is saved, encrypted at rest.
        </p>

        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          {[
            { step: "01", icon: Link2,     title: "Click Connect",     desc: "You'll be redirected to Facebook to authorize this app" },
            { step: "02", icon: ShieldCheck, title: "Grant Permissions", desc: "Allow the required Instagram API permissions" },
            { step: "03", icon: Zap,       title: "Start Automating",  desc: "Create campaigns and watch the DMs send automatically" },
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

        {/* OAuth connect button — links to backend which handles the redirect securely */}
        <a href={OAUTH_START_URL}>
          <Button
            data-testid="btn-connect-instagram"
            className="bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white border-0"
          >
            <Instagram className="w-4 h-4 mr-2" />
            Connect Instagram Account
          </Button>
        </a>
        <p className="text-xs text-muted-foreground mt-3">
          Requires an Instagram Professional account (Creator or Business). Personal accounts are not supported by the Meta API.
        </p>
      </div>

      {/* Important prerequisites */}
      <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-5 mb-6">
        <h2 className="text-sm font-semibold text-yellow-400 mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Before connecting
        </h2>
        <ul className="space-y-1.5">
          {[
            "Your Instagram must be a Professional account (Creator or Business)",
            "Your Instagram must be linked to a Facebook Page",
            "You must be an admin of that Facebook Page",
            "META_APP_ID must be set in Replit Secrets (see .env.example)",
          ].map((item) => (
            <li key={item} className="text-xs text-muted-foreground flex items-start gap-2">
              <span className="text-yellow-400 mt-0.5 flex-shrink-0">•</span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Required permissions list */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          Required API Permissions
        </h2>
        <div className="space-y-2">
          {REQUIRED_PERMISSIONS.map(({ perm, desc }) => (
            <div key={perm} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-xs font-mono text-foreground">{perm}</span>
                <span className="text-xs text-muted-foreground ml-2">— {desc}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-secondary rounded-lg">
          <p className="text-xs text-muted-foreground">
            We use only official Meta Graph API permissions. Your password is never stored. Access tokens are AES-256 encrypted at rest.
          </p>
        </div>
      </div>

      <AlertDialog open={!!disconnectId} onOpenChange={() => setDisconnectId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect account?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will disconnect your Instagram account. Active campaigns using this account will stop sending DMs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => disconnectId && handleDisconnect(disconnectId)}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              data-testid="btn-confirm-disconnect"
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
