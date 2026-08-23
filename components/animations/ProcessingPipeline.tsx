"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

const STAGES = ["Understanding intent", "Searching catalog", "Checking inventory", "Ranking products", "Optimizing offer"];

/**
 * Section 7/25: a short, honest processing animation — NOT an artificial
 * delay. `active` should be true only while the real API call is in
 * flight; this component just visualizes elapsed stages during that time,
 * cycling faster than any real network round-trip so it never outlives the
 * actual work.
 */
export function ProcessingPipeline({ active }: { active: boolean }) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (!active) {
      // Reset when the request finishes — a deliberate response to the
      // `active` prop, not derived render state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStageIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setStageIndex((i) => Math.min(STAGES.length - 1, i + 1));
    }, 380);
    return () => clearInterval(interval);
  }, [active]);

  if (!active) return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-elevated/60 p-4">
      {STAGES.map((stage, i) => {
        const done = i < stageIndex;
        const current = i === stageIndex;
        return (
          <div key={stage} className="flex items-center gap-3">
            <motion.span
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
              animate={{
                backgroundColor: done || current ? "var(--accent-violet)" : "rgba(255,255,255,0.08)",
              }}
            >
              {current && (
                <motion.span
                  className="h-1.5 w-1.5 rounded-full bg-white"
                  animate={{ scale: [1, 1.4, 1] }}
                  transition={{ duration: 0.6, repeat: Infinity }}
                />
              )}
            </motion.span>
            <span
              className={`text-sm transition-colors ${
                done || current ? "text-text-primary" : "text-text-faint"
              }`}
            >
              {stage}
            </span>
          </div>
        );
      })}
    </div>
  );
}
