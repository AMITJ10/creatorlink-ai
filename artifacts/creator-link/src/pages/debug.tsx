import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@clerk/react";
import { formatDistanceToNow } from "date-fns";
import {
  Bug,
  Copy,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Shield,
  Zap,
  AlertTriangle,
  MessageCircle,
  Send,
  Globe,
  ExternalLink,
} from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string, token: string) {
  const res = await fetch(`${BASE_URL}/api${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

function StatusBadge({ ok }: { ok: boolean }) {
  return ok ? (
    <Badge className="bg-green-500/10 text-green-400 border-green-500/20 text-xs">
      <CheckCircle2 className="w-3 h-3 mr-1" /> Set
    </Badge>
  ) : (
    <Badge className="bg-red-500/10 text-red-400 border-red-500/20 text-xs">
      <XCircle className="w-3 h-3 mr-1" /> Missing
    </Badge>
  );
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        toast({ title: "Copied!" });
        setTimeout(() => setCopied(false), 2000);
      }}
      className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex-shrink-0"
      title={`Copy ${label || ""}`}
    >
      {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

const DM_STATUS_STYLES: Record<string, { color: string; icon: any; label: string }> = {
  sent: { color: "text-green-400", icon: CheckCircle2, label: "Sent" },
  failed: { color: "text-red-400", icon: XCircle, label: "Failed" },
  pending: { color: "text-yellow-400", icon: Clock, label: "Pending" },
  permission_error: { color: "text-orange-400", icon: Shield, label: "No Token" },
  skipped_duplicate: { color: "text-blue-400", icon: Copy, label: "Duplicate" },
};

export default function DebugPage() {
  const { getToken } = useAuth();
  const [info, setInfo] = useState<any>(null);
  const [events, setEvents] = useState<any>(null);
  const [logs, setLogs] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"config" | "events" | "logs">("config");

  const load = async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const [infoData, eventsData, logsData] = await Promise.all([
        apiFetch("/debug/info", token),
        apiFetch("/debug/events?limit=30", token),
        apiFetch("/debug/logs?limit=20", token),
      ]);
      setInfo(infoData);
      setEvents(eventsData);
      setLogs(logsData);
    } catch (err: any) {
      toast({ title: "Failed to load debug info", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const refresh = () => { setRefreshing(true); load(); };

  const envConfigured = info ? Object.values(info.envStatus as Record<string, boolean>).filter(Boolean).length : 0;
  const envTotal = info ? Object.keys(info.envStatus as Record<string, boolean>).length : 0;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2" data-testid="heading-debug">
            <Bug className="w-6 h-6 text-primary" />
            Developer Panel
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Meta webhook configuration, event logs, and debug info</p>
        </div>
        <Button onClick={refresh} disabled={refreshing} variant="outline" size="sm" className="border-border gap-2">
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-secondary rounded-lg p-1 w-fit">
        {(["config", "events", "logs"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            data-testid={`tab-${tab}`}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
              activeTab === tab
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
            {tab === "events" && events && (
              <span className="ml-2 text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
                {events.commentEvents.length + events.dmEvents.length}
              </span>
            )}
            {tab === "logs" && logs && (
              <span className="ml-2 text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
                {logs.logs.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Config Tab ── */}
      {activeTab === "config" && (
        <div className="space-y-5">
          {/* Env overview */}
          <div className={`rounded-xl border p-4 flex items-center gap-4 ${
            !loading && envConfigured === envTotal
              ? "bg-green-500/5 border-green-500/20"
              : "bg-yellow-500/5 border-yellow-500/20"
          }`}>
            {loading ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <>
                {envConfigured === envTotal
                  ? <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
                  : <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0" />}
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {envConfigured}/{envTotal} environment variables configured
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {envConfigured < envTotal
                      ? "Add the missing variables to enable Instagram DM automation."
                      : "All required Meta variables are set."}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Webhook URL */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              Webhook Configuration
            </h2>
            {loading ? (
              <div className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Callback URL (enter this in Meta App Dashboard)</div>
                  <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
                    <code className="flex-1 text-xs text-primary font-mono break-all" data-testid="webhook-url">
                      {info?.webhookUrl}
                    </code>
                    <CopyButton text={info?.webhookUrl} label="webhook URL" />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Verify Token (enter this in Meta App Dashboard)</div>
                  <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
                    <code className="flex-1 text-xs text-foreground font-mono" data-testid="verify-token">
                      {info?.verifyToken}
                    </code>
                    <StatusBadge ok={info?.verifyTokenConfigured} />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Graph API Version</div>
                  <div className="bg-secondary rounded-lg px-3 py-2">
                    <code className="text-xs text-foreground font-mono">{info?.graphApiVersion}</code>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Subscribed Fields</div>
                  <div className="bg-secondary rounded-lg px-3 py-2">
                    <code className="text-xs text-foreground font-mono">comments</code>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* OAuth Routes */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              OAuth Routes (Placeholder)
            </h2>
            {loading ? <Skeleton className="h-20" /> : (
              <div className="space-y-3">
                {[
                  { label: "Start OAuth flow", url: info?.oauthStartUrl },
                  { label: "OAuth callback", url: info?.oauthCallbackUrl },
                ].map(({ label, url }) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-foreground">{label}</div>
                      <code className="text-xs text-muted-foreground font-mono">{url}</code>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CopyButton text={url} label={label} />
                      <a href={url} target="_blank" rel="noreferrer" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground pt-1 border-t border-border">
                  OAuth is scaffolded for future use. Currently using <code className="text-primary">META_ACCESS_TOKEN</code> env var (MVP mode).
                </p>
              </div>
            )}
          </div>

          {/* Env vars */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Environment Variables</h2>
            {loading ? (
              <div className="space-y-2">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
            ) : (
              <div className="divide-y divide-border">
                {Object.entries(info?.envStatus ?? {}).map(([key, ok]) => (
                  <div key={key} className="flex items-center justify-between py-2.5">
                    <code className="text-xs font-mono text-foreground">{key}</code>
                    <StatusBadge ok={ok as boolean} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Required permissions */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              Required Meta Permissions
            </h2>
            {loading ? <Skeleton className="h-32" /> : (
              <div className="space-y-2">
                {(info?.requiredPermissions ?? []).map((perm: string) => (
                  <div key={perm} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                    <code className="text-xs font-mono text-muted-foreground">{perm}</code>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-4 p-3 bg-secondary rounded-lg">
              Request these permissions during Meta App Review before going live. In dev mode you can test with your own account without review.
            </p>
          </div>

          {/* Setup guide */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-primary mb-4">Meta App Setup Checklist</h2>
            <ol className="space-y-2.5">
              {[
                "Create a Meta App at developers.facebook.com/apps",
                'Add "Instagram" product to your app',
                "Generate a Page Access Token with required permissions",
                'Add META_APP_ID, META_APP_SECRET, META_ACCESS_TOKEN to Replit Secrets',
                'Set META_VERIFY_TOKEN to a random string (e.g. "creatorlink_webhook_secret")',
                'In Meta Dashboard → Webhooks → Subscribe to "instagram" product',
                "Set Callback URL and Verify Token — hit Verify & Save",
                'Subscribe to the "comments" field',
                "Create a campaign with your reel/post ID and activate it",
                "Comment the keyword on the post to test end-to-end",
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-foreground">
                  <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* ── Events Tab ── */}
      {activeTab === "events" && (
        <div className="space-y-5">
          {/* Comment events */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Comment Events</h2>
              {events && (
                <Badge className="ml-auto bg-secondary text-muted-foreground border-border text-xs">
                  {events.commentEvents.length} events
                </Badge>
              )}
            </div>
            {loading ? (
              <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : events?.commentEvents.length === 0 ? (
              <div className="p-8 text-center">
                <MessageCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-40" />
                <p className="text-sm text-muted-foreground">No comment events yet</p>
                <p className="text-xs text-muted-foreground mt-1">Comment the trigger keyword on your post to see events here</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {events?.commentEvents.map((e: any) => (
                  <div key={e.id} className="px-5 py-3 hover:bg-secondary/30 transition-colors" data-testid={`comment-event-${e.id}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge className="bg-primary/10 text-primary border-primary/20 font-mono text-xs">
                            {e.matchedKeyword}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            @{e.commenterUsername || e.commenterUserId || "unknown"}
                          </span>
                        </div>
                        <p className="text-sm text-foreground truncate">{e.commentText}</p>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">comment ID: {e.instagramCommentId}</p>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {formatDistanceToNow(new Date(e.processedAt), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* DM events */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <Send className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">DM Events</h2>
              {events && (
                <Badge className="ml-auto bg-secondary text-muted-foreground border-border text-xs">
                  {events.dmEvents.length} events
                </Badge>
              )}
            </div>
            {loading ? (
              <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : events?.dmEvents.length === 0 ? (
              <div className="p-8 text-center">
                <Send className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-40" />
                <p className="text-sm text-muted-foreground">No DM events yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {events?.dmEvents.map((e: any) => {
                  const statusCfg = DM_STATUS_STYLES[e.status] ?? DM_STATUS_STYLES.pending;
                  const StatusIcon = statusCfg.icon;
                  return (
                    <div key={e.id} className="px-5 py-3 hover:bg-secondary/30 transition-colors" data-testid={`dm-event-${e.id}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <div className={`flex items-center gap-1 text-xs font-medium ${statusCfg.color}`}>
                              <StatusIcon className="w-3.5 h-3.5" />
                              {statusCfg.label}
                            </div>
                            {e.recipientUserId && (
                              <span className="text-xs text-muted-foreground">→ user {e.recipientUserId}</span>
                            )}
                          </div>
                          <p className="text-xs text-foreground truncate">{e.messageText}</p>
                          {e.errorMessage && (
                            <p className="text-xs text-red-400 mt-0.5 truncate">Error: {e.errorMessage}</p>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {formatDistanceToNow(new Date(e.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Logs Tab ── */}
      {activeTab === "logs" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <Bug className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Raw Webhook Logs</h2>
            {logs && (
              <Badge className="ml-auto bg-secondary text-muted-foreground border-border text-xs">
                {logs.logs.length} requests
              </Badge>
            )}
          </div>
          {loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
          ) : logs?.logs.length === 0 ? (
            <div className="p-8 text-center">
              <Bug className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No webhook requests logged yet</p>
              <p className="text-xs text-muted-foreground mt-1">Meta will POST here when someone comments on your post</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {logs?.logs.map((log: any) => (
                <div key={log.id} className="px-5 py-4" data-testid={`webhook-log-${log.id}`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={
                        log.errorMessage
                          ? "bg-red-500/10 text-red-400 border-red-500/20"
                          : "bg-green-500/10 text-green-400 border-green-500/20"
                      }>
                        {log.errorMessage ? "Error" : "OK"}
                      </Badge>
                      {log.signatureValid !== null && (
                        <Badge className={
                          log.signatureValid
                            ? "bg-green-500/10 text-green-400 border-green-500/20"
                            : "bg-red-500/10 text-red-400 border-red-500/20"
                        }>
                          Sig: {log.signatureValid ? "valid" : "invalid"}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {log.commentsFound} comments → {log.campaignsMatched} matched
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {formatDistanceToNow(new Date(log.receivedAt), { addSuffix: true })}
                    </span>
                  </div>
                  {log.errorMessage && (
                    <p className="text-xs text-red-400 mb-2">Error: {log.errorMessage}</p>
                  )}
                  <details className="group">
                    <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                      Raw payload
                    </summary>
                    <pre className="mt-2 text-xs text-foreground bg-secondary rounded-lg p-3 overflow-auto max-h-48">
                      {JSON.stringify(log.rawPayload, null, 2)}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
