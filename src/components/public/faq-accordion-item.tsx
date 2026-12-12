"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { FaqItem } from "@/lib/faqs-store";

interface FaqAccordionItemProps {
  faq: FaqItem;
  isOpen: boolean;
  isDark: boolean;
  onToggle: (id: string) => void;
}

/**
 * Architectural boxy FAQ accordion item with slow smooth open and smooth close animation.
 */
export function FaqAccordionItem({
  faq,
  isOpen,
  isDark,
  onToggle,
}: FaqAccordionItemProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      className={`group rounded-[4px] border transition-colors duration-200 overflow-hidden ${
        isDark
          ? isOpen
            ? "border-zinc-500 bg-[#141418]"
            : "border-zinc-800 bg-[#141418] hover:border-zinc-600"
          : isOpen
          ? "border-zinc-950 bg-white"
          : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-950"
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(faq.id)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-4 text-left px-4 py-3.5 sm:px-5 sm:py-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-500 select-none cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-1.5 w-1.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
          <span
            className={`font-sans text-sm sm:text-base font-bold leading-relaxed ${
              isDark ? "text-white" : "text-zinc-950"
            }`}
          >
            {faq.question}
          </span>
        </div>

        {/* Boxy Square Toggle Indicator */}
        <span
          aria-hidden="true"
          className={`h-8 w-8 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors duration-300 ${
            isDark
              ? isOpen
                ? "border-white bg-white text-black"
                : "border-zinc-700 bg-[#1b1c22] text-zinc-200 group-hover:border-white"
              : isOpen
              ? "border-zinc-950 bg-zinc-950 text-white"
              : "border-zinc-200 bg-white text-zinc-900 group-hover:bg-zinc-950 group-hover:border-zinc-950 group-hover:text-white"
          }`}
        >
          <Plus
            className={`h-4 w-4 transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isOpen ? "rotate-45" : "rotate-0"
            }`}
          />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="answer"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: "auto",
              opacity: 1,
              transition: shouldReduceMotion
                ? { duration: 0 }
                : {
                    height: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.36, delay: 0.06, ease: "easeOut" },
                  },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: shouldReduceMotion
                ? { duration: 0 }
                : {
                    height: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
                    opacity: { duration: 0.24, ease: "easeIn" },
                  },
            }}
            className="overflow-hidden"
          >
            <div
              className={`border-t px-4 py-4 sm:px-5 sm:py-5 text-sm leading-relaxed ${
                isDark
                  ? "border-zinc-800 bg-[#0e0f13] text-zinc-300"
                  : "border-zinc-200 bg-white text-zinc-700"
              }`}
            >
              <p>{faq.answer}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
