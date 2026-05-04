import {
  useGetCampaign,
  getGetCampaignQueryKey,
  useUpdateCampaign,
  getListCampaignsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Save } from "lucide-react";

const schema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  postId: z.string().min(1, "Post ID is required"),
  keyword: z.string().min(1, "Keyword is required"),
  destinationUrl: z.string().url("Must be a valid URL"),
  publicReplyText: z.string().min(1, "Public reply is required"),
  dmMessageText: z.string().min(1, "DM message is required"),
  utmParams: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function CampaignEditPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const id = params.id;

  const campaign = useGetCampaign(id, { query: { enabled: !!id, queryKey: getGetCampaignQueryKey(id) } });
  const updateCampaign = useUpdateCampaign();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      postId: "",
      keyword: "",
      destinationUrl: "",
      publicReplyText: "",
      dmMessageText: "",
      utmParams: "",
    },
  });

  useEffect(() => {
    if (campaign.data) {
      form.reset({
        name: campaign.data.name,
        postId: campaign.data.postId,
        keyword: campaign.data.keyword,
        destinationUrl: campaign.data.destinationUrl,
        publicReplyText: campaign.data.publicReplyText,
        dmMessageText: campaign.data.dmMessageText,
        utmParams: campaign.data.utmParams ?? "",
      });
    }
  }, [campaign.data]);

  const onSubmit = (values: FormValues) => {
    updateCampaign.mutate(
      { id, data: { ...values, keyword: values.keyword.toUpperCase() } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCampaignQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
          toast({ title: "Campaign updated!" });
          setLocation(`/campaigns/${id}`);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to update campaign.", variant: "destructive" });
        },
      }
    );
  };

  if (campaign.isLoading) {
    return (
      <div className="p-6 max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href={`/campaigns/${id}`}>
          <button className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-foreground" data-testid="heading-edit-campaign">Edit Campaign</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{campaign.data?.name}</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Campaign Name</FormLabel>
                <FormControl><Input {...field} className="bg-input border-border" data-testid="input-campaign-name" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="postId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Post ID</FormLabel>
                  <FormControl><Input {...field} className="bg-input border-border font-mono text-sm" data-testid="input-post-id" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="keyword" render={({ field }) => (
                <FormItem>
                  <FormLabel>Trigger Keyword</FormLabel>
                  <FormControl>
                    <Input {...field} onChange={(e) => field.onChange(e.target.value.toUpperCase())} className="bg-input border-border font-mono text-sm uppercase" data-testid="input-keyword" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <FormField control={form.control} name="destinationUrl" render={({ field }) => (
              <FormItem>
                <FormLabel>Destination URL</FormLabel>
                <FormControl><Input {...field} type="url" className="bg-input border-border" data-testid="input-destination-url" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="utmParams" render={({ field }) => (
              <FormItem>
                <FormLabel>UTM Parameters <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                <FormControl><Input {...field} className="bg-input border-border font-mono text-xs" data-testid="input-utm-params" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="publicReplyText" render={({ field }) => (
              <FormItem>
                <FormLabel>Public Comment Reply</FormLabel>
                <FormControl><Input {...field} className="bg-input border-border" data-testid="input-public-reply" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="dmMessageText" render={({ field }) => (
              <FormItem>
                <FormLabel>DM Message</FormLabel>
                <FormControl>
                  <Textarea {...field} rows={3} className="bg-input border-border resize-none font-mono text-sm" data-testid="input-dm-message" />
                </FormControl>
                <FormDescription className="text-xs">
                  Use <code className="bg-secondary px-1 rounded text-primary text-xs">{"{{first_name}}"}</code> and <code className="bg-secondary px-1 rounded text-primary text-xs">{"{{link}}"}</code>
                </FormDescription>
                <FormMessage />
              </FormItem>
            )} />
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={updateCampaign.isPending} data-testid="btn-save-campaign" className="bg-primary hover:bg-primary/90 text-primary-foreground">
              <Save className="w-4 h-4 mr-2" />
              {updateCampaign.isPending ? "Saving..." : "Save Changes"}
            </Button>
            <Link href={`/campaigns/${id}`}>
              <Button type="button" variant="outline" className="border-border">Cancel</Button>
            </Link>
          </div>
        </form>
      </Form>
    </div>
  );
}
