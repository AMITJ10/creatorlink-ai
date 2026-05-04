import {
  useGetDashboardStats,
  getGetDashboardStatsQueryKey,
  useGetRecentActivity,
  getGetRecentActivityQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Megaphone,
  MessageCircle,
  Send,
  MousePointerClick,
  TrendingUp,
  Plus,
  ArrowRight,
  Activity,
  CheckCircle2,
  XCircle,
  Link2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function StatCard({ label, value, icon: Icon, sub }: { label: string; value: string | number; icon: any; sub?: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5" data-testid={`stat-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
      </div>
      <div className="text-2xl font-bold text-foreground">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

const ACTIVITY_ICONS: Record<string, any> = {
  comment_received: MessageCircle,
  dm_sent: CheckCircle2,
  dm_failed: XCircle,
  link_clicked: Link2,
};

const ACTIVITY_COLORS: Record<string, string> = {
  comment_received: "text-blue-400",
  dm_sent: "text-green-400",
  dm_failed: "text-red-400",
  link_clicked: "text-purple-400",
};

export default function DashboardPage() {
  const stats = useGetDashboardStats();
  const activity = useGetRecentActivity();

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="heading-dashboard">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Your CreatorLink AI overview</p>
        </div>
        <Link href="/campaigns/new">
          <Button data-testid="btn-new-campaign" className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus className="w-4 h-4 mr-2" />
            New Campaign
          </Button>
        </Link>
      </div>

      {/* Stats grid */}
      {stats.isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : stats.data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Campaigns" value={stats.data.totalCampaigns} icon={Megaphone} sub={`${stats.data.activeCampaigns} active`} />
          <StatCard label="Comments Captured" value={stats.data.totalComments.toLocaleString()} icon={MessageCircle} />
          <StatCard label="DMs Sent" value={stats.data.totalDmsSent.toLocaleString()} icon={Send} />
          <StatCard label="Link Clicks" value={stats.data.totalClicks.toLocaleString()} icon={MousePointerClick} />
          <StatCard label="Conversion Rate" value={`${stats.data.conversionRate}%`} icon={TrendingUp} />
          <StatCard label="DMs This Month" value={stats.data.dmsThisMonth} icon={Activity} sub={`of ${stats.data.dmsLimit} limit`} />
          <div className="col-span-2 bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Monthly Usage</span>
              <span className="text-xs text-muted-foreground">{stats.data.dmsThisMonth} / {stats.data.dmsLimit}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{ width: `${Math.min(100, (stats.data.dmsThisMonth / stats.data.dmsLimit) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {stats.data.dmsLimit - stats.data.dmsThisMonth} DMs remaining this month
            </p>
          </div>
        </div>
      ) : null}

      {/* Quick actions + activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Quick actions */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { href: "/campaigns/new", label: "Create a campaign", icon: Plus },
              { href: "/instagram", label: "Connect Instagram", icon: Activity },
              { href: "/ai-generator", label: "Generate DM copy", icon: TrendingUp },
            ].map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href}>
                <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors cursor-pointer group" data-testid={`quick-${label.toLowerCase().replace(/\s/g, "-")}`}>
                  <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-sm text-foreground">{label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            <Link href="/campaigns">
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground h-7">
                View all <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </Link>
          </div>

          {activity.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
            </div>
          ) : activity.data && activity.data.length > 0 ? (
            <div className="space-y-1">
              {activity.data.map((item) => {
                const Icon = ACTIVITY_ICONS[item.type] || Activity;
                const color = ACTIVITY_COLORS[item.type] || "text-muted-foreground";
                return (
                  <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors" data-testid={`activity-item-${item.id}`}>
                    <Icon className={`w-4 h-4 flex-shrink-0 ${color}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">{item.campaignName}</p>
                      {item.details && <p className="text-xs text-muted-foreground truncate">{item.details}</p>}
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Activity className="w-8 h-8 text-muted-foreground mb-3 opacity-50" />
              <p className="text-sm text-muted-foreground">No activity yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create a campaign to get started</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChevronRight({ className }: { className?: string }) {
  return <ArrowRight className={className} />;
}
