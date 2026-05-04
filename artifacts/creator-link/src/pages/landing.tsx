import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import {
  MessageCircle,
  Zap,
  BarChart3,
  Link2,
  Shield,
  ChevronRight,
  CheckCircle2,
  Instagram,
  ArrowRight,
  Play,
  Users,
  TrendingUp,
  Bell,
} from "lucide-react";

const PRICING = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    features: ["1 Instagram account", "1 campaign", "100 DMs/month", "Basic analytics"],
    cta: "Get Started Free",
    highlighted: false,
  },
  {
    name: "Starter",
    price: "$19",
    period: "/month",
    features: ["5 campaigns", "2,000 DMs/month", "Link tracking", "AI copy generator", "Priority support"],
    cta: "Start Free Trial",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$49",
    period: "/month",
    features: ["Unlimited campaigns", "15,000 DMs/month", "Advanced analytics", "Follow-up sequences", "Webhook access"],
    cta: "Go Pro",
    highlighted: true,
  },
  {
    name: "Agency",
    price: "$149",
    period: "/month",
    features: ["10 client accounts", "White-label reports", "Team access", "Custom integrations", "Dedicated support"],
    cta: "Contact Sales",
    highlighted: false,
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Connect Your Instagram",
    desc: "Link your Instagram Professional account via Meta OAuth in under 2 minutes. No passwords stored — ever.",
    icon: Instagram,
  },
  {
    step: "02",
    title: "Create a Keyword Campaign",
    desc: "Set a trigger keyword like GUIDE, RECIPE, or LINK. Attach a destination URL and write your DM message.",
    icon: Zap,
  },
  {
    step: "03",
    title: "Sit Back & Watch It Work",
    desc: "CreatorLink AI detects matching comments and instantly sends personalized DMs with your tracked link.",
    icon: BarChart3,
  },
];

const USE_CASES = [
  { icon: Users, label: "Instagram Creators", desc: "Grow your DM funnel automatically" },
  { icon: TrendingUp, label: "Course Sellers", desc: "Convert comments into course enrollments" },
  { icon: Bell, label: "Food Bloggers", desc: "Share recipes instantly via DM" },
  { icon: Link2, label: "Affiliate Marketers", desc: "Send tracked links to every commenter" },
  { icon: MessageCircle, label: "Fitness Coaches", desc: "Deliver free guides and lead magnets" },
  { icon: Shield, label: "D2C Brands", desc: "Convert social engagement to sales" },
];

const FAQS = [
  {
    q: "Does this use the official Meta/Instagram API?",
    a: "Yes. CreatorLink AI uses only the official Meta Graph API. No bots, no scraping, no browser automation — just the legitimate, approved API.",
  },
  {
    q: "Will my account get banned?",
    a: "No. Because we use only Meta's official APIs and comply with their rate limits and policies, your account is completely safe.",
  },
  {
    q: "How fast does the DM get sent?",
    a: "Typically within seconds of someone commenting the keyword. Our webhook listener processes events in real-time.",
  },
  {
    q: "Do I need a business or creator account?",
    a: "Yes, you need an Instagram Professional account (Creator or Business) to access the Meta API for DM sending.",
  },
  {
    q: "Can I personalize the DM with the commenter's name?",
    a: "Absolutely. Use the {{first_name}} placeholder in your message template and CreatorLink AI automatically fills it in.",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="border-b border-border/50 sticky top-0 z-50 bg-background/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="Logo" className="w-7 h-7" />
            <span className="font-bold text-sm text-foreground">CreatorLink AI</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#how-it-works" className="hover:text-foreground transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <Button variant="ghost" size="sm" data-testid="btn-sign-in" className="text-muted-foreground hover:text-foreground">Sign in</Button>
            </Link>
            <Link href="/sign-up">
              <Button size="sm" data-testid="btn-sign-up" className="bg-primary hover:bg-primary/90 text-primary-foreground">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-20 pb-24 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center relative">
          <Badge className="mb-6 bg-primary/10 text-primary border-primary/20 px-3 py-1">
            <Zap className="w-3 h-3 mr-1.5 inline" />
            Now live — Instagram DM automation, officially
          </Badge>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-foreground mb-6 leading-[1.08]">
            Turn Instagram Comments Into{" "}
            <span className="text-primary">DMs, Leads & Sales</span>{" "}
            Automatically
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            CreatorLink AI detects keyword comments and instantly sends personalized DMs with your link.
            Set it up in 5 minutes. Scale to thousands of DMs without lifting a finger.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/sign-up">
              <Button size="lg" data-testid="btn-hero-signup" className="bg-primary hover:bg-primary/90 text-primary-foreground text-base px-8 h-12 w-full sm:w-auto">
                Start for Free
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="text-base px-8 h-12 border-border text-muted-foreground hover:text-foreground w-full sm:w-auto">
              <Play className="w-4 h-4 mr-2" />
              Watch Demo
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">No credit card required. Free plan includes 100 DMs/month.</p>

          {/* Stats */}
          <div className="mt-16 grid grid-cols-3 gap-6 max-w-lg mx-auto">
            {[
              { value: "50K+", label: "DMs sent" },
              { value: "2K+", label: "Creators" },
              { value: "98%", label: "Delivery rate" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <div className="text-2xl font-bold text-foreground">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problem section */}
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border/50">
        <div className="max-w-4xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <Badge className="mb-4 bg-destructive/10 text-destructive border-destructive/20">The Problem</Badge>
              <h2 className="text-3xl font-bold text-foreground mb-4">Manually sending DMs doesn't scale</h2>
              <p className="text-muted-foreground leading-relaxed">
                You post a reel, say "comment GUIDE and I'll DM you the link," and suddenly 500 people comment. You spend hours copy-pasting links.
                You miss comments. You lose leads. You burn out.
              </p>
              <ul className="mt-6 space-y-3">
                {["Missing comments = missed revenue", "Manual copy-paste takes hours", "No way to track who clicked", "Zero automation for growing accounts"].map(p => (
                  <li key={p} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <div className="w-1.5 h-1.5 rounded-full bg-destructive flex-shrink-0" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">The Solution</Badge>
              <h2 className="text-3xl font-bold text-foreground mb-4">Full automation. Zero manual work.</h2>
              <p className="text-muted-foreground leading-relaxed">
                CreatorLink AI watches your posts 24/7, detects keyword comments instantly, and sends personalized DMs with your tracked link automatically.
              </p>
              <ul className="mt-6 space-y-3">
                {["Every comment gets a DM in seconds", "Personalized with commenter's first name", "Tracked short links show you who clicked", "Works while you sleep"].map(p => (
                  <li key={p} className="flex items-center gap-3 text-sm text-foreground">
                    <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">How It Works</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Up and running in 5 minutes</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {HOW_IT_WORKS.map(({ step, title, desc, icon: Icon }) => (
              <div key={step} className="relative">
                <div className="bg-card border border-border rounded-xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <span className="text-xs font-mono text-muted-foreground font-bold tracking-widest">{step}</span>
                  </div>
                  <h3 className="text-base font-semibold text-foreground mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-3">Built for every type of creator</h2>
            <p className="text-muted-foreground">If you post on Instagram and have a link to share, CreatorLink AI is for you.</p>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {USE_CASES.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="bg-card border border-border rounded-lg p-5 flex items-start gap-4">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4.5 h-4.5 text-primary" style={{ width: "1.125rem", height: "1.125rem" }} />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground mb-0.5">{label}</div>
                  <div className="text-xs text-muted-foreground">{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">Pricing</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Simple, transparent pricing</h2>
            <p className="text-muted-foreground mt-3">Start free. Upgrade as you grow. Cancel anytime.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PRICING.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-xl border p-6 flex flex-col ${plan.highlighted ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card"}`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground border-0 text-xs px-3">Most Popular</Badge>
                  </div>
                )}
                <div className="mb-6">
                  <div className="text-sm font-semibold text-muted-foreground mb-2">{plan.name}</div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                    <span className="text-sm text-muted-foreground">{plan.period}</span>
                  </div>
                </div>
                <ul className="space-y-2.5 flex-1 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                      <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/sign-up">
                  <Button
                    className={`w-full ${plan.highlighted ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "bg-secondary hover:bg-secondary/80 text-secondary-foreground"}`}
                    data-testid={`btn-plan-${plan.name.toLowerCase()}`}
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border/50">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground">Frequently asked questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="border border-border rounded-lg overflow-hidden bg-card">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  data-testid={`faq-${i}`}
                  className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors"
                >
                  {faq.q}
                  <ChevronRight className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${openFaq === i ? "rotate-90" : ""}`} />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Waitlist CTA */}
      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Ready to automate your DM funnel?
          </h2>
          <p className="text-muted-foreground mb-8">Join 2,000+ creators already using CreatorLink AI.</p>
          {!submitted ? (
            <div className="flex gap-3 max-w-sm mx-auto">
              <input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="input-waitlist-email"
                className="flex-1 px-4 py-2.5 rounded-lg bg-input border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              <Button
                onClick={() => setSubmitted(true)}
                data-testid="btn-waitlist-submit"
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                Join
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 text-primary font-medium">
              <CheckCircle2 className="w-5 h-5" />
              You're on the list! We'll be in touch soon.
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Or <Link href="/sign-up" className="text-primary hover:underline">create your free account now</Link></p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="Logo" className="w-5 h-5" />
            <span className="text-sm font-medium text-muted-foreground">CreatorLink AI</span>
          </div>
          <div className="flex gap-6 text-xs text-muted-foreground">
            <a href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</a>
            <a href="/terms" className="hover:text-foreground transition-colors">Terms of Service</a>
            <a href="/data-deletion" className="hover:text-foreground transition-colors">Data Deletion</a>
          </div>
          <p className="text-xs text-muted-foreground">© 2024 CreatorLink AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
