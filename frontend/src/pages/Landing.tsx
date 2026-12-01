import { ArrowRight, BarChart3, CloudUpload, FileText, Leaf, LogIn, Menu, ScanLine, ShieldCheck, Sparkles, X } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import aboutPhoto from "../assets/landing/about-calamansi-tree.webp";
import credits from "../assets/landing/credits.json";
import ctaPhoto from "../assets/landing/cta-calamansi-leaf.webp";
import heroPhoto from "../assets/landing/hero-calamansi-leaves.webp";
import howPhoto from "../assets/landing/how-calamansi-field.webp";
import { FULL_TITLE } from "../components/Layout";
import { LeafLogo } from "../components/ui";
import { api } from "../lib/api";
import { homeFor, useAuth } from "../lib/auth";
import { pct } from "../lib/format";
import { useAsync } from "../lib/useAsync";
import ThemeToggle from "../components/ThemeToggle";

const NAV = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#features", label: "Features" },
];

function AuthButtons({ compact = false }: { compact?: boolean }) {
  const { status, user } = useAuth();
  if (status === "signed_in")
    return (
      <Link to={homeFor(user)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-leaf-600 px-4 py-2.5 text-sm font-semibold text-white transition duration-200 ease-smooth hover:bg-leaf-500 active:scale-[0.98]">
        {user?.role === "admin" ? "Admin dashboard" : "Open dashboard"} <ArrowRight size={16} />
      </Link>
    );
  return (
    <div className={`flex gap-2 ${compact ? "flex-col" : "items-center"}`}>
      <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-xl border border-leaf-200 px-4 py-2 text-sm font-semibold text-ink-3 transition duration-200 ease-smooth hover:border-leaf-500/50 hover:bg-mint-50 active:scale-[0.98]">
        <LogIn size={16} /> Login
      </Link>
      <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition duration-200 ease-smooth hover:bg-forest-700 hover:shadow-md active:scale-[0.98]">
        Register
      </Link>
    </div>
  );
}

/** Which page section is on screen, for the navigation's active state. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const seen = new Map<string, number>();
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
        const best = [...seen.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] > 0) setActive(best[0]);
      },
      { rootMargin: "-64px 0px -40% 0px", threshold: [0, 0.15, 0.4, 0.7] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [ids]);
  return active;
}

const SECTION_IDS = ["home", "about", "how-it-works", "features"];

/** Decorative scan over a homepage photo. CSS-only; it does not intercept clicks. */
function ScanHud({ banner = false, duration = "3.6s", delay = "0s" }: { banner?: boolean; duration?: string; delay?: string }) {
  return (
    <div
      className={`scan-hud pointer-events-none absolute inset-0 ${banner ? "scan-hud--banner" : ""}`}
      style={{ "--scan-dur": duration, "--scan-delay": delay } as CSSProperties}
      aria-hidden="true"
    >
      <span className="scan-corners" />
      {!banner && <span className="scan-ring" />}
      <span className="scan-beam" />
      <span className="scan-status">
        <span><span className="scan-dot" /> AI Scanning...</span>
        <span><span className="scan-dot" /> Analyzing Leaf...</span>
        <span><span className="scan-dot" /> Detection Ready</span>
      </span>
    </div>
  );
}

function ScannedPhoto({ src, alt, className, duration, delay }: { src: string; alt: string; className?: string; duration: string; delay: string }) {
  return (
    <div className={`relative overflow-hidden ${className ?? ""}`}>
      <img src={src} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <ScanHud duration={duration} delay={delay} />
    </div>
  );
}

function NavBar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = useActiveSection(SECTION_IDS);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const linkCls = (href: string) =>
    `relative rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 ease-smooth ${
      active === href.slice(1) ? "text-ink-2" : "text-slate-600 hover:bg-mint-100 hover:text-ink-2"
    }`;
  return (
    <header className={`sticky top-0 z-30 border-b bg-mint-50/80 backdrop-blur-md transition-shadow duration-250 ease-smooth ${scrolled ? "border-leaf-100 shadow-card" : "border-transparent"}`}>
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6" aria-label="Main">
        <a href="#home" className="flex items-center gap-2.5">
          <LeafLogo size={36} />
          <span className="text-[15px] font-bold leading-tight text-ink">Calamansi Leaf Detection</span>
        </a>
        <div className="ml-auto hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={linkCls(n.href)} aria-current={active === n.href.slice(1) ? "true" : undefined}>
              {n.label}
              <span className={`absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-leaf-600 transition-all duration-250 ease-smooth ${active === n.href.slice(1) ? "opacity-100" : "scale-x-0 opacity-0"}`} />
            </a>
          ))}
          <span className="mx-2 h-6 w-px bg-leaf-100" />
          <ThemeToggle className="mr-1" />
          <AuthButtons />
        </div>
        <ThemeToggle className="ml-auto md:hidden" />
        <button className="rounded-lg p-2 text-ink-3 hover:bg-mint-100 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>
      {/* Mobile menu: height/opacity transition (no layout jump, no horizontal overflow) */}
      <div className={`grid overflow-hidden transition-all duration-250 ease-smooth md:hidden ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!open}>
        <div className="min-h-0">
          <div className="border-t border-leaf-100 px-4 pb-4 pt-2">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active === n.href.slice(1) ? "bg-mint-100 text-ink-2" : "text-slate-700 hover:bg-mint-100"}`}>
                {n.label}
              </a>
            ))}
            <div className="mt-2">
              <AuthButtons compact />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section id="home" className="bg-mint-50">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:py-16">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full bg-leaf-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-leaf-700 ring-1 ring-leaf-100">
            <Leaf size={14} /> Plant-health image classification
          </p>
          <h1 className="mt-5 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">{FULL_TITLE}</h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600">
            Take or upload a photo of a calamansi leaf. A trained machine-learning model checks that it is a calamansi leaf and classifies it as{" "}
            <strong className="font-semibold text-ink">Healthy</strong> or <strong className="font-semibold text-ink">Damaged</strong>.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:bg-forest-700">
              Start Detection <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-leaf-100 bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-leaf-50">
              <LogIn size={16} /> Login
            </Link>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] border border-leaf-100 bg-surface shadow-card">
            <img
              src={heroPhoto}
              alt="Calamansi (Citrus × microcarpa) leaves and a young green fruit on a tree in Nueva Ecija, Philippines"
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
            <ScanHud duration="4.6s" delay="0s" />
          </div>
        </div>
      </div>
    </section>
  );
}

function About() {
  const model = useAsync(() => api.model(), []);
  const acc = model.data?.evaluation?.test.accuracy;
  const n = model.data?.evaluation?.test.n;
  return (
    <section id="about" className="scroll-mt-16 bg-surface">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-leaf-700">About the project</p>
          <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Early warning for calamansi leaf damage</h2>
          <p className="mt-4 text-slate-600">
            Calamansi (<em>Citrus × microcarpa</em>) is one of the most widely grown citrus crops in the Philippines. Spots, yellowing and other
            leaf damage are often the first visible sign that a tree needs attention.
          </p>
          <p className="mt-3 text-slate-600">
            This system uses an image-classification model (MobileNetV2, trained with transfer learning on a dataset of real calamansi leaf
            photos) to sort leaves into two classes: <strong>Healthy</strong> and <strong>Damaged</strong>. It does not diagnose specific
            diseases; it is an aid for spotting leaves that need a closer look.
          </p>
          {acc !== undefined && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-leaf-50 px-4 py-3 text-sm text-ink-2 ring-1 ring-leaf-100">
              <ShieldCheck size={18} className="text-leaf-600" />
              {pct(acc)} accuracy on {n} held-out test photos of calamansi leaves
            </p>
          )}
        </div>
        <ScannedPhoto src={aboutPhoto} alt="A calamansi tree in the Philippines" duration="3.4s" delay="0.8s" className="aspect-[4/3] w-full rounded-2xl shadow-card" />
      </div>
    </section>
  );
}

const STEPS = [
  { icon: CloudUpload, title: "Upload a leaf photo", text: "Choose a photo or take one with your camera. A single leaf, flat and in good light, gives the best result." },
  { icon: ScanLine, title: "The model analyses it", text: "The system first checks that the photo shows calamansi leaves, then the trained classifier examines the leaf." },
  { icon: FileText, title: "See the result", text: "You get Healthy or Damaged with a confidence score. Every result is saved to your private history." },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-mint-50">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
        <ScannedPhoto src={howPhoto} alt="Calamansi fruit and leaves in a calamansi field in Nueva Ecija, Philippines" duration="3.9s" delay="1.5s" className="order-2 aspect-[4/3] w-full rounded-2xl shadow-card lg:order-1" />
        <div className="order-1 lg:order-2">
          <p className="text-sm font-semibold uppercase tracking-wider text-leaf-700">How it works</p>
          <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">Three steps from photo to result</h2>
          <ol className="mt-6 space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-2xl border border-leaf-100 bg-surface p-4 shadow-card">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-white">
                  <s.icon size={20} />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    {i + 1}. {s.title}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: Sparkles, title: "Healthy / Damaged classification", text: "A MobileNetV2 model trained on real calamansi leaf photos, with the confidence of every prediction." },
  { icon: ShieldCheck, title: "Calamansi-leaf check", text: "Photos of other plants, fruit, people or objects are rejected instead of being given a wrong label." },
  { icon: FileText, title: "Detection history", text: "Every classification is saved with its photo, date and confidence. Search, filter and open any record." },
  { icon: BarChart3, title: "Dashboard & reports", text: "Totals, daily trends and CSV export for the period you choose." },
  { icon: LogIn, title: "Private, secure accounts", text: "Email verification with a one-time code, password reset, and each user sees only their own records." },
  { icon: CloudUpload, title: "Upload or camera", text: "Drag and drop a photo or capture one directly with your device camera." },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-16 bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <p className="text-sm font-semibold uppercase tracking-wider text-leaf-700">Features</p>
        <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">What the system offers</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-leaf-100 bg-mint-50/60 p-5 transition duration-250 ease-smooth hover:-translate-y-0.5 hover:border-leaf-200 hover:bg-surface hover:shadow-lift">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-leaf-600 text-white">
                <f.icon size={19} />
              </span>
              <p className="mt-3 font-semibold text-ink">{f.title}</p>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CallToAction() {
  return (
    <section className="bg-mint-50">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[28px] border border-leaf-100 bg-surface p-6 shadow-card sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Ready to check your calamansi leaves?</h2>
          <p className="mt-2 text-sm text-slate-600">Create a free account, verify your email, and classify your first leaf in a minute.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-700">
              Start Detection <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-leaf-100 bg-mint-50 px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-leaf-50">
              Login
            </Link>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] border border-leaf-100 shadow-card">
          <img src={ctaPhoto} alt="Close-up of calamansi leaves on a tree in Nueva Ecija, Philippines" loading="lazy" className="h-full w-full object-cover" />
          <ScanHud duration="5.1s" delay="0.4s" />
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-leaf-100 bg-mint-100 text-slate-600">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LeafLogo size={34} />
            <p className="font-semibold text-ink">{FULL_TITLE}</p>
          </div>
          <p className="mt-3 max-w-md text-sm">
            An academic machine-learning project. Results are limited to the model's Healthy and Damaged classes and are not a professional
            plant-health diagnosis.
          </p>
          <p className="mt-3 text-xs text-slate-500">Built with React, FastAPI, TensorFlow and Supabase.</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">Photo credits</p>
          <ul className="mt-2 space-y-1.5 text-xs">
            {credits.map((c) => (
              <li key={c.key}>
                <a href={c.source} target="_blank" rel="noreferrer" className="underline hover:text-ink">{c.title}</a> by {c.author},{" "}
                {c.licenseUrl ? (
                  <a href={c.licenseUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink">{c.license}</a>
                ) : (
                  c.license
                )}
                , via Wikimedia Commons (resized and cropped).
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen scroll-smooth font-sans text-ink">
      <NavBar />
      <main>
        <Hero />
        <About />
        <HowItWorks />
        <Features />
        <CallToAction />
      </main>
      <Footer />
    </div>
  );
}
