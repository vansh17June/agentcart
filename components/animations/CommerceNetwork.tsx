"use client";

import { motion } from "framer-motion";

const NODES = [
  { label: "AI Buyer", x: 60, y: 40 },
  { label: "Merchant Agent", x: 220, y: 110 },
  { label: "Catalog", x: 60, y: 180 },
  { label: "Recommendation", x: 220, y: 250 },
  { label: "Payment Guard", x: 60, y: 320 },
  { label: "Order", x: 220, y: 390 },
];

// Sequential path connecting each node to the next, alternating left/right.
const PATH = NODES.map((n) => `${n.x},${n.y}`).join(" L ");

export function CommerceNetwork() {
  return (
    <svg
      viewBox="0 0 280 430"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--accent-violet)" stopOpacity="0.5" />
        </linearGradient>
      </defs>

      {/* Static connecting path */}
      <path
        d={`M ${PATH}`}
        fill="none"
        stroke="url(#lineGrad)"
        strokeWidth={1.5}
        strokeDasharray="4 5"
      />

      {/* Traveling pulse — animates through each node's coordinates in turn
          rather than relying on CSS motion-path (inconsistent browser
          support for animating offset-distance via Framer Motion). */}
      <motion.circle
        r={3.5}
        fill="var(--accent-primary)"
        animate={{
          cx: NODES.map((n) => n.x),
          cy: NODES.map((n) => n.y),
        }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "linear", times: NODES.map((_, i) => i / (NODES.length - 1)) }}
      />

      {NODES.map((node, i) => (
        <g key={node.label}>
          <motion.circle
            cx={node.x}
            cy={node.y}
            r={5}
            fill="var(--bg-elevated)"
            stroke="var(--accent-primary)"
            strokeWidth={1.5}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.12, duration: 0.4 }}
          />
          <motion.circle
            cx={node.x}
            cy={node.y}
            r={5}
            fill="var(--accent-primary)"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.35, 0] }}
            transition={{ delay: i * 0.5, duration: 2.4, repeat: Infinity }}
          />
          <motion.text
            x={node.x + (node.x < 140 ? -12 : 12)}
            y={node.y + 4}
            textAnchor={node.x < 140 ? "end" : "start"}
            fontSize={11}
            fontFamily="var(--font-mono)"
            fill="var(--text-muted)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.12 + 0.15, duration: 0.4 }}
          >
            {node.label}
          </motion.text>
        </g>
      ))}
    </svg>
  );
}
