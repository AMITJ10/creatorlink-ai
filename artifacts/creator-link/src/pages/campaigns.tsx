import {
  useListCampaigns,
  getListCampaignsQueryKey,
  useToggleCampaign,
  useDeleteCampaign,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useState } from "react";
import {
  Plus,
  Search,
  MessageCircle,
  Send,
  MousePointerClick,
  Edit2,
  Trash2,
  BarChart3,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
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
import { toast } from "@/hooks/use-toast";

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const campaigns = useListCampaigns();
  const toggleCampaign = useToggleCampaign();
  const deleteCampaign = useDeleteCampaign();
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = campaigns.data?.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.keyword.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  const handleToggle = (id: string) => {
    toggleCampaign.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign updated" });
      },
    });
  };

  const handleDelete = (id: string) => {
    deleteCampaign.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign deleted" });
        setDeleteId(null);
      },
    });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="heading-campaigns">Campaigns</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your keyword automation campaigns</p>
        </div>
        <Link href="/campaigns/new">
          <Button data-testid="btn-new-campaign" className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus className="w-4 h-4 mr-2" />
            New Campaign
          </Button>
        </Link>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search campaigns..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="input-search-campaigns"
          className="w-full pl-9 pr-4 py-2.5 bg-input border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 max-w-sm"
        />
      </div>

      {/* Campaign list */}
      {campaigns.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-card border border-border rounded-xl">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
            <MessageCircle className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-base font-semibold text-foreground mb-2">
            {search ? "No campaigns found" : "No campaigns yet"}
          </h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs">
            {search ? "Try a different search term" : "Create your first campaign to start automating your DM funnel"}
          </p>
          {!search && (
            <Link href="/campaigns/new">
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                <Plus className="w-4 h-4 mr-2" />
                Create Campaign
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((campaign) => (
            <div
              key={campaign.id}
              data-testid={`campaign-card-${campaign.id}`}
              className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-foreground truncate">{campaign.name}</h3>
                    <Badge
                      className={campaign.status === "active"
                        ? "bg-green-500/10 text-green-400 border-green-500/20"
                        : "bg-secondary text-muted-foreground border-border"
                      }
                    >
                      {campaign.status}
                    </Badge>
                    <Badge className="bg-primary/10 text-primary border-primary/20 font-mono text-xs">
                      {campaign.keyword}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mb-3">
                    {campaign.destinationUrl}
                  </p>
                  <div className="flex items-center gap-5">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span data-testid={`campaign-comments-${campaign.id}`}>{campaign.commentsCount} comments</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Send className="w-3.5 h-3.5" />
                      <span data-testid={`campaign-dms-${campaign.id}`}>{campaign.dmsSentCount} DMs</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MousePointerClick className="w-3.5 h-3.5" />
                      <span data-testid={`campaign-clicks-${campaign.id}`}>{campaign.clicksCount} clicks</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleToggle(campaign.id)}
                    data-testid={`btn-toggle-${campaign.id}`}
                    className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                    title={campaign.status === "active" ? "Deactivate" : "Activate"}
                  >
                    {campaign.status === "active"
                      ? <ToggleRight className="w-5 h-5 text-green-400" />
                      : <ToggleLeft className="w-5 h-5" />
                    }
                  </button>
                  <Link href={`/campaigns/${campaign.id}`}>
                    <button data-testid={`btn-analytics-${campaign.id}`} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" title="Analytics">
                      <BarChart3 className="w-4 h-4" />
                    </button>
                  </Link>
                  <Link href={`/campaigns/${campaign.id}/edit`}>
                    <button data-testid={`btn-edit-${campaign.id}`} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" title="Edit">
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </Link>
                  <button
                    onClick={() => setDeleteId(campaign.id)}
                    data-testid={`btn-delete-${campaign.id}`}
                    className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete campaign?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will permanently delete the campaign and all its data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && handleDelete(deleteId)}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              data-testid="btn-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
