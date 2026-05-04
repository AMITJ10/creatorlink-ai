import { useUser, useClerk } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Shield, Bell, Globe, LogOut, ExternalLink } from "lucide-react";

export default function SettingsPage() {
  const { user } = useUser();
  const { signOut } = useClerk();

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground" data-testid="heading-settings">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your account preferences</p>
      </div>

      {/* Profile */}
      <div className="bg-card border border-border rounded-xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-foreground mb-4">Profile</h2>
        <div className="flex items-center gap-4">
          <Avatar className="w-14 h-14">
            <AvatarImage src={user?.imageUrl} />
            <AvatarFallback className="bg-primary/20 text-primary font-semibold">
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="text-base font-semibold text-foreground">{user?.fullName || "Creator"}</div>
            <div className="text-sm text-muted-foreground">{user?.primaryEmailAddress?.emailAddress}</div>
            <Badge className="mt-1.5 bg-primary/10 text-primary border-primary/20 text-xs">Free Plan</Badge>
          </div>
        </div>
        <div className="mt-5 pt-5 border-t border-border">
          <a
            href={`${import.meta.env.BASE_URL}sign-in`}
            className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors"
            data-testid="link-manage-account"
          >
            <ExternalLink className="w-4 h-4" />
            Manage account via Clerk
          </a>
        </div>
      </div>

      {/* Preferences */}
      <div className="bg-card border border-border rounded-xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-foreground mb-4">Preferences</h2>
        <div className="space-y-4">
          {[
            { icon: Bell, label: "Email Notifications", desc: "Receive alerts for failed DMs and campaign issues", enabled: true },
            { icon: Globe, label: "Webhook Notifications", desc: "Forward events to your own endpoint", enabled: false },
            { icon: Shield, label: "Two-Factor Authentication", desc: "Managed via your Clerk account", enabled: false },
          ].map(({ icon: Icon, label, desc, enabled }) => (
            <div key={label} className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-start gap-3">
                <Icon className="w-4 h-4 text-muted-foreground mt-0.5" />
                <div>
                  <div className="text-sm font-medium text-foreground">{label}</div>
                  <div className="text-xs text-muted-foreground">{desc}</div>
                </div>
              </div>
              <Badge className={enabled ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-secondary text-muted-foreground border-border"}>
                {enabled ? "On" : "Off"}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* Webhook config */}
      <div className="bg-card border border-border rounded-xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary" />
          Meta Webhook Configuration
        </h2>
        <p className="text-xs text-muted-foreground mb-4">
          Configure these in your Meta App Dashboard to receive Instagram comment events.
        </p>
        <div className="space-y-3">
          <div>
            <div className="text-xs text-muted-foreground mb-1.5">Webhook Callback URL</div>
            <div className="bg-secondary rounded-lg px-3 py-2 font-mono text-xs text-foreground">
              {window.location.origin}/api/webhooks/instagram
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1.5">Verify Token</div>
            <div className="bg-secondary rounded-lg px-3 py-2 font-mono text-xs text-foreground">
              creatorlink_webhook_secret
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1.5">Subscribed Fields</div>
            <div className="bg-secondary rounded-lg px-3 py-2 font-mono text-xs text-foreground">
              comments
            </div>
          </div>
        </div>
      </div>

      {/* Danger zone */}
      <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-destructive mb-4">Danger Zone</h2>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-foreground">Sign out of all devices</div>
            <div className="text-xs text-muted-foreground">You'll need to sign in again on all devices</div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => signOut()}
            data-testid="btn-sign-out-all"
            className="border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
