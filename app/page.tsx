"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { TopNav } from "@/components/layout/TopNav";
import { CommerceNetwork } from "@/components/animations/CommerceNetwork";
import { Button, Card, Badge } from "@/components/ui/primitives";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

export default function LandingPage() {
  return (
    <div className="ambient-glow flex-1">
      <TopNav />

      {/* HERO */}
      <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-28">
        <motion.div initial="hidden" animate="show" variants={fadeUp} transition={{ duration: 0.5 }}>
          <Badge tone="violet" className="mb-6">
            Razorpay AI Buildathon · Agentic Commerce
          </Badge>
          <h1 className="text-[2.75rem] font-semibold leading-[1.05] tracking-tight text-text-primary sm:text-6xl">
            AgentCart
          </h1>
          <p className="mt-4 max-w-lg text-xl font-medium text-text-primary/90">
            The merchant your AI can shop from.
          </p>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-text-muted">
            A machine-readable, revenue-aware commerce agent with safe,
            user-gated payments. Watch an AI buyer negotiate a real Razorpay
            test-mode checkout with NovaStore — end to end, every step
            audited.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/buyer">
              <Button variant="primary" size="lg">
                Try AI Buyer →
              </Button>
            </Link>
            <Link href="/merchant">
              <Button variant="secondary" size="lg">
                View Merchant Dashboard
              </Button>
            </Link>
          </div>

          <div className="mt-10 flex items-center gap-6 text-xs text-text-faint">
            <span className="data-figure">TEST MODE ONLY</span>
            <span className="h-1 w-1 rounded-full bg-text-faint" />
            <span>No real money ever moves</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="relative mx-auto aspect-[280/430] w-full max-w-xs"
        >
          <div className="absolute inset-0 rounded-3xl border border-border-subtle bg-surface/60 p-6">
            <CommerceNetwork />
          </div>
        </motion.div>
      </section>

      {/* PRINCIPLE STRIP */}
      <section className="border-y border-border-subtle bg-surface/40">
        <div className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-none sm:grid-cols-3">
          {[
            {
              title: "AI proposes",
              body: "Gemini understands intent, ranks products, and explains recommendations — using real structured catalog data.",
            },
            {
              title: "Backend decides",
              body: "Prices, stock, discounts, and the final charge are always computed server-side. The AI never sets a number.",
            },
            {
              title: "Guard authorizes",
              body: "Every payment passes through a dedicated Payment Guard — product, price, stock, limit, and user confirmation, in that order.",
            },
          ].map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="border-b border-border-subtle p-8 sm:border-b-0 sm:border-r sm:last:border-r-0"
            >
              <h3 className="text-sm font-semibold text-accent-primary">{item.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-text-muted">{item.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-2xl font-semibold tracking-tight text-text-primary"
        >
          Agent-to-agent commerce, made safe
        </motion.h2>
        <p className="mt-2 max-w-2xl text-[15px] text-text-muted">
          NovaStore exposes a fully AI-readable catalog. An external buyer
          agent — or a human chatting with the AI Buyer — searches, compares,
          and builds a cart through the same allowlisted tools. Nothing
          touches money until a human explicitly confirms.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { step: "Discover", detail: "search_catalog, get_product, check_inventory" },
            { step: "Recommend", detail: "Deterministic match score + evidence-based reasons" },
            { step: "Optimize", detail: "Bundle detection — never a forced upsell" },
            { step: "Transact", detail: "Payment Guard → user confirms → Razorpay TEST order" },
          ].map((s, i) => (
            <motion.div
              key={s.step}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
            >
              <Card className="h-full p-5">
                <span className="data-figure text-xs text-accent-violet">0{i + 1}</span>
                <h4 className="mt-2 text-[15px] font-semibold text-text-primary">{s.step}</h4>
                <p className="mt-1.5 text-[13px] leading-relaxed text-text-muted">{s.detail}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-28">
        <Card className="flex flex-col items-center gap-5 px-8 py-16 text-center">
          <h3 className="text-2xl font-semibold tracking-tight text-text-primary">
            See it shop for itself
          </h3>
          <p className="max-w-md text-[15px] text-text-muted">
            Ask for headphones under a budget, watch the reasoning happen
            live, and walk through a real (test-mode) checkout.
          </p>
          <Link href="/buyer">
            <Button variant="primary" size="lg">
              Try AI Buyer →
            </Button>
          </Link>
        </Card>
      </section>

      <footer className="border-t border-border-subtle px-6 py-8 text-center text-xs text-text-faint">
        AgentCart — built for the Razorpay AI Buildathon, Track 01. Test-mode payments only.
      </footer>
    </div>
  );
}
