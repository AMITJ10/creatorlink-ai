import { useGenerateAiCopy } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { Sparkles, Copy, CheckCircle2, MessageCircle, Tag, MessageSquare } from "lucide-react";

const schema = z.object({
  offerType: z.string().min(1, "Required"),
  targetAudience: z.string().min(1, "Required"),
  tone: z.string().min(1, "Required"),
  linkPurpose: z.string().min(1, "Required"),
});

type FormValues = z.infer<typeof schema>;

type GeneratedCopy = {
  dmMessages: string[];
  publicReplies: string[];
  keywords: string[];
  followUpMessages: string[];
};

function CopyCard({ text, index }: { text: string; index: number }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Copied to clipboard!" });
  };
  return (
    <div className="group flex items-start gap-3 bg-secondary rounded-lg p-3" data-testid={`copy-card-${index}`}>
      <span className="text-xs text-muted-foreground font-mono mt-0.5 w-4 flex-shrink-0">{index + 1}</span>
      <p className="flex-1 text-sm text-foreground leading-relaxed">{text}</p>
      <button
        onClick={handleCopy}
        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-border transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100"
        data-testid={`btn-copy-${index}`}
      >
        {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

function ResultSection({ title, icon: Icon, items, badge }: { title: string; icon: any; items: string[]; badge?: boolean }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" />
        {title}
      </h3>
      <div className="space-y-2">
        {items.map((item, i) =>
          badge ? (
            <Badge key={i} className="mr-2 mb-2 bg-primary/10 text-primary border-primary/20 font-mono text-sm cursor-pointer hover:bg-primary/20" onClick={() => { navigator.clipboard.writeText(item); toast({ title: "Copied!" }); }} data-testid={`keyword-badge-${i}`}>
              {item}
            </Badge>
          ) : (
            <CopyCard key={i} text={item} index={i} />
          )
        )}
      </div>
    </div>
  );
}

export default function AiGeneratorPage() {
  const generateCopy = useGenerateAiCopy();
  const [result, setResult] = useState<GeneratedCopy | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      offerType: "",
      targetAudience: "",
      tone: "Friendly",
      linkPurpose: "",
    },
  });

  const onSubmit = (values: FormValues) => {
    generateCopy.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          setResult(data);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to generate copy.", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-3" data-testid="heading-ai-generator">
          <Sparkles className="w-6 h-6 text-primary" />
          AI DM Copy Generator
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Generate personalized, non-spammy DM copy that converts</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Form */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-5 sticky top-6">
            <h2 className="text-sm font-semibold text-foreground mb-5">Your Campaign Details</h2>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="offerType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Offer Type</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Free fitness guide, Recipe ebook" data-testid="input-offer-type" className="bg-input border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="targetAudience" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target Audience</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Fitness beginners, Home cooks" data-testid="input-target-audience" className="bg-input border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="tone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tone</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-input border-border" data-testid="select-tone">
                          <SelectValue placeholder="Select tone" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-popover border-border">
                        {["Friendly", "Professional", "Casual", "Excited"].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="linkPurpose" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Link Purpose</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Download the guide, Join waitlist" data-testid="input-link-purpose" className="bg-input border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <Button
                  type="submit"
                  disabled={generateCopy.isPending}
                  data-testid="btn-generate-copy"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {generateCopy.isPending ? "Generating..." : "Generate Copy"}
                </Button>
              </form>
            </Form>
          </div>
        </div>

        {/* Results */}
        <div className="lg:col-span-3 space-y-5">
          {generateCopy.isPending ? (
            <>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-card border border-border rounded-xl p-5">
                  <Skeleton className="h-5 w-36 mb-4" />
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, j) => <Skeleton key={j} className="h-12 rounded-lg" />)}
                  </div>
                </div>
              ))}
            </>
          ) : result ? (
            <>
              <ResultSection title="DM Messages" icon={MessageCircle} items={result.dmMessages} />
              <ResultSection title="Public Comment Replies" icon={MessageSquare} items={result.publicReplies} />
              <div className="bg-card border border-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-primary" />
                  Keyword Suggestions
                </h3>
                <div className="flex flex-wrap gap-2">
                  {result.keywords.map((k, i) => (
                    <Badge
                      key={i}
                      className="bg-primary/10 text-primary border-primary/20 font-mono text-sm cursor-pointer hover:bg-primary/20 transition-colors"
                      onClick={() => { navigator.clipboard.writeText(k); toast({ title: `"${k}" copied!` }); }}
                      data-testid={`keyword-badge-${i}`}
                    >
                      {k}
                    </Badge>
                  ))}
                </div>
              </div>
              <ResultSection title="Follow-up Messages" icon={MessageCircle} items={result.followUpMessages} />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-card border border-border rounded-xl">
              <Sparkles className="w-10 h-10 text-muted-foreground mb-4 opacity-40" />
              <h3 className="text-base font-semibold text-foreground mb-2">Ready to generate</h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                Fill in your campaign details and hit Generate to get AI-powered DM copy that converts.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
