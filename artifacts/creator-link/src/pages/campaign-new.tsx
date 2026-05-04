import { useCreateCampaign, useListInstagramAccounts, getListCampaignsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Eye, Zap } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";

const schema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  instagramAccountId: z.string().optional(),
  postId: z.string().min(1, "Post ID is required"),
  keyword: z.string().min(1, "Keyword is required").toUpperCase(),
  destinationUrl: z.string().url("Must be a valid URL"),
  publicReplyText: z.string().min(1, "Public reply is required"),
  dmMessageText: z.string().min(1, "DM message is required"),
  utmParams: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function CampaignNewPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createCampaign = useCreateCampaign();
  const accounts = useListInstagramAccounts();
  const [preview, setPreview] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      instagramAccountId: "",
      postId: "",
      keyword: "",
      destinationUrl: "",
      publicReplyText: "Check your DMs! Sent",
      dmMessageText: "Hey {{first_name}}, here's the link you asked for: {{link}}",
      utmParams: "",
    },
  });

  const watchedValues = form.watch();

  const onSubmit = (values: FormValues) => {
    createCampaign.mutate(
      {
        data: {
          name: values.name,
          postId: values.postId,
          keyword: values.keyword.toUpperCase(),
          destinationUrl: values.destinationUrl,
          publicReplyText: values.publicReplyText,
          dmMessageText: values.dmMessageText,
          utmParams: values.utmParams || undefined,
          instagramAccountId: values.instagramAccountId || undefined,
        },
      },
      {
        onSuccess: (campaign) => {
          queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
          toast({ title: "Campaign created!", description: "Your campaign is ready. Activate it to start automating." });
          setLocation(`/campaigns/${campaign.id}`);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to create campaign.", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/campaigns">
          <button className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="heading-new-campaign">New Campaign</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Set up keyword-triggered DM automation</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <div className="bg-card border border-border rounded-xl p-5 space-y-5">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  Campaign Details
                </h2>

                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Campaign Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Free Fitness Guide" data-testid="input-campaign-name" className="bg-input border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="instagramAccountId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instagram Account</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-input border-border" data-testid="select-instagram-account">
                          <SelectValue placeholder="Select account (optional)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value="none">No account (manual)</SelectItem>
                        {accounts.data?.map((acc) => (
                          <SelectItem key={acc.id} value={acc.id}>@{acc.username}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField control={form.control} name="postId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Instagram Post ID</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="17854360229135492" data-testid="input-post-id" className="bg-input border-border font-mono text-sm" />
                      </FormControl>
                      <FormDescription className="text-xs">Found in the post URL or via Meta API</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="keyword" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trigger Keyword</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                          placeholder="GUIDE"
                          data-testid="input-keyword"
                          className="bg-input border-border font-mono text-sm uppercase"
                        />
                      </FormControl>
                      <FormDescription className="text-xs">e.g. LINK, GUIDE, RECIPE, PRICE</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <FormField control={form.control} name="destinationUrl" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Destination URL</FormLabel>
                    <FormControl>
                      <Input {...field} type="url" placeholder="https://example.com/your-offer" data-testid="input-destination-url" className="bg-input border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="utmParams" render={({ field }) => (
                  <FormItem>
                    <FormLabel>UTM Parameters <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="utm_source=instagram&utm_medium=dm" data-testid="input-utm-params" className="bg-input border-border font-mono text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="bg-card border border-border rounded-xl p-5 space-y-5">
                <h2 className="text-sm font-semibold text-foreground">Response Messages</h2>

                <FormField control={form.control} name="publicReplyText" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Public Comment Reply</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Check your DMs! Sent" data-testid="input-public-reply" className="bg-input border-border" />
                    </FormControl>
                    <FormDescription className="text-xs">Visible reply under the comment (keep it short)</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="dmMessageText" render={({ field }) => (
                  <FormItem>
                    <FormLabel>DM Message</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={3}
                        placeholder="Hey {{first_name}}, here's the link you asked for: {{link}}"
                        data-testid="input-dm-message"
                        className="bg-input border-border resize-none font-mono text-sm"
                      />
                    </FormControl>
                    <FormDescription className="text-xs">
                      Use <code className="bg-secondary px-1 rounded text-primary text-xs">{"{{first_name}}"}</code> and <code className="bg-secondary px-1 rounded text-primary text-xs">{"{{link}}"}</code> as placeholders
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="flex gap-3">
                <Button
                  type="submit"
                  disabled={createCampaign.isPending}
                  data-testid="btn-submit-campaign"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {createCampaign.isPending ? "Creating..." : "Create Campaign"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setPreview(!preview)} className="border-border">
                  <Eye className="w-4 h-4 mr-2" />
                  {preview ? "Hide" : "Preview"}
                </Button>
              </div>
            </form>
          </Form>
        </div>

        {/* Preview panel */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">DM Preview</h3>
            <div className="bg-secondary rounded-xl p-4 text-sm text-foreground font-mono">
              {watchedValues.dmMessageText
                .replace("{{first_name}}", "Sarah")
                .replace("{{link}}", watchedValues.destinationUrl || "https://your-link.com") || "Your DM will appear here..."}
            </div>
            <p className="text-xs text-muted-foreground mt-3">As seen by: Sarah (commenter)</p>
          </div>

          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Campaign Summary</h3>
            <div className="space-y-2.5">
              {[
                { label: "Keyword", value: watchedValues.keyword || "—" },
                { label: "Post ID", value: watchedValues.postId ? watchedValues.postId.slice(0, 12) + "..." : "—" },
                { label: "Reply", value: watchedValues.publicReplyText || "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-start justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <span className="text-xs text-foreground font-medium text-right max-w-[60%] truncate">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
            <h3 className="text-xs font-semibold text-primary mb-2">How it works</h3>
            <ol className="space-y-1.5 text-xs text-muted-foreground">
              <li>1. Someone comments <span className="text-primary font-mono">{watchedValues.keyword || "KEYWORD"}</span> on your post</li>
              <li>2. CreatorLink AI detects it instantly</li>
              <li>3. Sends them: "{watchedValues.publicReplyText || "..."}"</li>
              <li>4. They get a DM with your tracked link</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
