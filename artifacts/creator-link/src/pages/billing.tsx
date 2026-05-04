import { useGetCurrentSubscription, getGetCurrentSubscriptionQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Zap, CreditCard, ArrowUpRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const PLANS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    features: ["1 Instagram account", "1 campaign", "100 DMs/month", "Basic analytics"],
    current: true,
  },
  {
    name: "Starter",
    price: "$19",
    period: "/month",
    features: ["5 campaigns", "2,000 DMs/month", "Link tracking", "AI copy generator", "Priority support"],
    current: false,
    highlight: false,
  },
  {
    name: "Pro",
    price: "$49",
    period: "/month",
    features: ["Unlimited campaigns", "15,000 DMs/month", "Advanced analytics", "Follow-up sequences", "Webhook access"],
    current: false,
    highlight: true,
  },
  {
    name: "Agency",
    price: "$149",
    period: "/month",
    features: ["10 client accounts", "White-label reports", "Team access", "Custom integrations", "Dedicated support"],
    current: false,
    highlight: false,
  },
];

function UsageBar({ label, used, limit, unit = "" }: { label: string; used: number; limit: number; unit?: string }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const isHigh = pct > 80;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-xs text-foreground font-medium">{used}{unit} / {limit}{unit}</span>
      </div>
      <div className="w-full bg-secondary rounded-full h-1.5">
        <div
          className={`h-1.5 rounded-full transition-all ${isHigh ? "bg-yellow-400" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="text-xs text-muted-foreground mt-1">{pct}% used</div>
    </div>
  );
}

export default function BillingPage() {
  const subscription = useGetCurrentSubscription();

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground" data-testid="heading-billing">Billing & Plan</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your subscription and view usage</p>
      </div>

      {/* Current plan */}
      <div className="bg-card border border-border rounded-xl p-6 mb-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Current Plan</h2>
            {subscription.isLoading ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-foreground capitalize">{subscription.data?.plan ?? "Free"} Plan</span>
                <Badge className={
                  subscription.data?.status === "active"
                    ? "bg-green-500/10 text-green-400 border-green-500/20"
                    : "bg-secondary text-muted-foreground border-border"
                }>
                  {subscription.data?.status ?? "active"}
                </Badge>
              </div>
            )}
          </div>
          <CreditCard className="w-6 h-6 text-muted-foreground" />
        </div>

        {/* Usage bars */}
        {subscription.isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
          </div>
        ) : subscription.data ? (
          <div className="space-y-5">
            <UsageBar label="DMs this month" used={subscription.data.dmsUsed} limit={subscription.data.dmsLimit} />
            <UsageBar label="Campaigns" used={subscription.data.campaignsUsed} limit={subscription.data.campaignsLimit} />
            <UsageBar label="Instagram Accounts" used={subscription.data.accountsUsed} limit={subscription.data.accountsLimit} />
          </div>
        ) : null}

        {subscription.data?.plan === "free" && (
          <div className="mt-6 p-4 bg-primary/5 border border-primary/20 rounded-lg flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-foreground">Upgrade to unlock more</div>
              <div className="text-xs text-muted-foreground">Get 5 campaigns and 2,000 DMs for just $19/month</div>
            </div>
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground flex-shrink-0" data-testid="btn-upgrade-banner">
              <Zap className="w-4 h-4 mr-1.5" />
              Upgrade
            </Button>
          </div>
        )}
      </div>

      {/* Plan comparison */}
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-5">Available Plans</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`relative rounded-xl border p-5 flex flex-col ${plan.highlight ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card"}`}
            data-testid={`plan-card-${plan.name.toLowerCase()}`}
          >
            {plan.highlight && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground border-0 text-xs px-3">Popular</Badge>
              </div>
            )}
            <div className="mb-4">
              <div className="text-xs font-semibold text-muted-foreground mb-1">{plan.name}</div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-foreground">{plan.price}</span>
                <span className="text-xs text-muted-foreground">{plan.period}</span>
              </div>
            </div>
            <ul className="space-y-2 flex-1 mb-4">
              {plan.features.map((f) => (
                <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="w-3 h-3 text-primary flex-shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
            <Button
              size="sm"
              disabled={subscription.data?.plan === plan.name.toLowerCase()}
              className={plan.highlight ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "bg-secondary hover:bg-secondary/80 text-secondary-foreground"}
              data-testid={`btn-select-plan-${plan.name.toLowerCase()}`}
            >
              {subscription.data?.plan === plan.name.toLowerCase() ? "Current Plan" : `Upgrade to ${plan.name}`}
              {subscription.data?.plan !== plan.name.toLowerCase() && <ArrowUpRight className="w-3.5 h-3.5 ml-1" />}
            </Button>
          </div>
        ))}
      </div>

      {/* Compliance links */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-foreground mb-4">Account & Data</h2>
        <div className="flex flex-wrap gap-3">
          {[
            { label: "Privacy Policy", href: "/privacy" },
            { label: "Terms of Service", href: "/terms" },
            { label: "Data Export", href: "#" },
            { label: "Delete Account Data", href: "/data-deletion" },
          ].map(({ label, href }) => (
            <a
              key={label}
              href={href}
              className="text-xs text-muted-foreground hover:text-primary transition-colors underline-offset-2 hover:underline"
              data-testid={`link-${label.toLowerCase().replace(/\s/g, "-")}`}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
