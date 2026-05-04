import {
  useGetCampaign,
  getGetCampaignQueryKey,
  useGetCampaignAnalytics,
  getGetCampaignAnalyticsQueryKey,
  useToggleCampaign,
  useDeleteCampaign,
  getListCampaignsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation, Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ArrowLeft, Edit2, Trash2, ToggleLeft, ToggleRight, MessageCircle, Send, MousePointerClick, TrendingUp, ExternalLink, Copy } from "lucide-react";
import { toast } from "@/hooks/use-toast";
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

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const id = params.id;

  const campaign = useGetCampaign(id, { query: { enabled: !!id, queryKey: getGetCampaignQueryKey(id) } });
  const analytics = useGetCampaignAnalytics(id, { query: { enabled: !!id, queryKey: getGetCampaignAnalyticsQueryKey(id) } });
  const toggleCampaign = useToggleCampaign();
  const deleteCampaign = useDeleteCampaign();

  const handleToggle = () => {
    toggleCampaign.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCampaignQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign updated" });
      },
    });
  };

  const handleDelete = () => {
    deleteCampaign.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign deleted" });
        setLocation("/campaigns");
      },
    });
  };

  if (campaign.isLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!campaign.data) {
    return (
      <div className="p-6 max-w-5xl mx-auto text-center py-20">
        <p className="text-muted-foreground">Campaign not found</p>
        <Link href="/campaigns"><Button className="mt-4">Back to Campaigns</Button></Link>
      </div>
    );
  }

  const c = campaign.data;
  const a = analytics.data;
  const ctr = a ? `${(a.clickThroughRate * 100).toFixed(1)}%` : "—";

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/campaigns">
          <button className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-foreground" data-testid="heading-campaign-detail">{c.name}</h1>
            <Badge className={c.status === "active" ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-secondary text-muted-foreground border-border"}>
              {c.status}
            </Badge>
            <Badge className="bg-primary/10 text-primary border-primary/20 font-mono">{c.keyword}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleToggle} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" data-testid="btn-toggle-campaign">
            {c.status === "active" ? <ToggleRight className="w-5 h-5 text-green-400" /> : <ToggleLeft className="w-5 h-5" />}
          </button>
          <Link href={`/campaigns/${id}/edit`}>
            <button className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" data-testid="btn-edit-campaign">
              <Edit2 className="w-4 h-4" />
            </button>
          </Link>
          <button onClick={() => setDeleteOpen(true)} className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" data-testid="btn-delete-campaign">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Comments", value: c.commentsCount, icon: MessageCircle },
          { label: "DMs Sent", value: c.dmsSentCount, icon: Send },
          { label: "Failed DMs", value: a?.dmsFailed ?? 0, icon: Send },
          { label: "Link Clicks", value: c.clicksCount, icon: MousePointerClick },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4" data-testid={`stat-${label.toLowerCase().replace(/\s/g, "-")}`}>
            <div className="flex items-center gap-2 mb-2">
              <Icon className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{value}</div>
          </div>
        ))}
      </div>

      {/* CTR highlight */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-6 flex items-center gap-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <div>
          <div className="text-sm font-semibold text-foreground">Click-through Rate: {ctr}</div>
          <div className="text-xs text-muted-foreground">{c.dmsSentCount > 0 ? `${c.clicksCount} clicks from ${c.dmsSentCount} DMs sent` : "No DMs sent yet"}</div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-card border border-border rounded-xl p-5 mb-6">
        <h2 className="text-sm font-semibold text-foreground mb-5">7-Day Performance</h2>
        {analytics.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : a?.dailyData && a.dailyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={a.dailyData} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
              <defs>
                <linearGradient id="comments-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(263 70% 60%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(263 70% 60%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="dms-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="clicks-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 5% 20%)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(240 5% 65%)" }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(240 5% 65%)" }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: "hsl(240 8% 8%)", border: "1px solid hsl(240 5% 20%)", borderRadius: "8px", fontSize: "12px" }}
                labelStyle={{ color: "hsl(0 0% 98%)" }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", color: "hsl(240 5% 65%)" }} />
              <Area type="monotone" dataKey="comments" stroke="hsl(263 70% 60%)" fill="url(#comments-grad)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="dms" stroke="#10b981" fill="url(#dms-grad)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="clicks" stroke="#f59e0b" fill="url(#clicks-grad)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data yet</div>
        )}
      </div>

      {/* Campaign info */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Campaign Config</h2>
          <div className="space-y-3">
            {[
              { label: "Post ID", value: c.postId },
              { label: "Keyword", value: c.keyword },
              { label: "Short Code", value: c.shortCode ?? "—" },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-xs text-foreground font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Destination</h2>
          <div className="flex items-start gap-2">
            <span className="text-xs text-foreground break-all flex-1">{c.destinationUrl}</span>
            <div className="flex gap-1.5 flex-shrink-0">
              <button
                onClick={() => { navigator.clipboard.writeText(c.destinationUrl); toast({ title: "Copied!" }); }}
                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                data-testid="btn-copy-url"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <a href={c.destinationUrl} target="_blank" rel="noreferrer" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-xs text-muted-foreground mb-1">DM Message</div>
            <div className="bg-secondary rounded-lg p-3 text-xs text-foreground font-mono">{c.dmMessageText}</div>
          </div>
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete campaign?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground" data-testid="btn-confirm-delete">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
