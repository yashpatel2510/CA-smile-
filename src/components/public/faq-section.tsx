"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { FaqItem, FaqsConfig } from "@/lib/faqs-store";
import { ArrowUpRight, MessageSquare, Phone } from "lucide-react";
import { FaqAccordionItem } from "@/components/public/faq-accordion-item";

interface FaqSectionProps {
  initialConfig?: FaqsConfig;
  className?: string;
  hideOnFaqPage?: boolean;
  filterCategory?: string;
  showAll?: boolean;
  overrideThemeMode?: "light" | "dark";
}

const DEFAULT_FAQS: FaqItem[] = [
  {
    id: "faq-1",
    question: "How long does a full project take?",
    answer:
      "A standard project or comprehensive clinical transformation typically takes between 1 to 4 weeks depending on the treatment scope. Minor aesthetic touch-ups or single-visit restorations can often be completed in a single afternoon session, while custom aligners or multi-stage implant procedures are scheduled across comfortable milestones.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "faq-2",
    question: "Do you offer ongoing support after launch?",
    answer:
      "Yes, absolutely. We provide post-treatment follow-up consultations, preventative maintenance schedules, and ongoing direct communication with our clinical coordinators to ensure lasting results, comfort, and peace of mind.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "faq-3",
    question: "Can we start with only branding or only website?",
    answer:
      "Yes, you can begin with a focused phase such as a comprehensive diagnostic consultation or initial aesthetic smile assessment. Once you're fully satisfied with the blueprint and visualization, you have complete freedom to proceed with subsequent treatments at your own pace.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "faq-4",
    question: "What do we need to provide before starting?",
    answer:
      "For clinical consultations, you simply need your identification and any prior medical or dental records if available. Everything else—including high-resolution 3D digital oral scans, computerized imaging, and diagnostic profiling—is handled on-site during your initial visit.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "faq-5",
    question: "Do you work with startups or only large companies?",
    answer:
      "We work with patients and clients of all backgrounds—from individual pediatric children and working professionals to entire corporate wellness programs. Our care plans and service packages are customized to fit your specific needs and timeline.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "faq-6",
    question: "How is pricing calculated?",
    answer:
      "Pricing is 100% transparent with zero hidden fees. After an initial clinical evaluation and 3D digital diagnosis, we provide a detailed itemized estimate outlining every phase, material option, and available flexible installment or insurance coverage plan before any work begins.",
    category: "General",
    isActive: true,
    isFeatured: true,
  },
];

export function FaqSection({
  initialConfig,
  className = "",
  hideOnFaqPage = true,
  filterCategory,
  showAll = false,
  overrideThemeMode,
}: FaqSectionProps) {
  const pathname = usePathname();
  const [openIds, setOpenIds] = useState<string[]>([]);

  // If on /contact, /book, /about, or /faq, hide this section
  if (
    pathname === "/contact" ||
    pathname === "/book" ||
    pathname === "/about" ||
    (hideOnFaqPage && pathname === "/faq")
  ) {
    return null;
  }

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const heading1 = initialConfig?.headingLine1 || "QUESTIONS,";
  const heading2 = initialConfig?.headingLine2 || "ANSWERED";
  const subtitle =
    initialConfig?.subtitle ||
    "Here are the most common questions before starting a project with us.";

  // Theme Mode: "light" (default) or "dark" as set in Admin Panel
  const isDark = (overrideThemeMode || initialConfig?.themeMode) === "dark";

  const rawList = initialConfig?.faqs?.length ? initialConfig.faqs : DEFAULT_FAQS;

  const displayList = rawList.filter((item) => {
    if (item.isActive === false) return false;
    if (filterCategory && filterCategory !== "All") {
      return item.category?.toLowerCase() === filterCategory.toLowerCase();
    }
    if (!showAll && item.isFeatured === false) {
      return false;
    }
    return true;
  });

  return (
    <section
      id="faq-section"
      aria-labelledby="home-faq-heading"
      className={`relative w-full py-16 sm:py-24 lg:py-28 transition-colors duration-300 border-t ${
        isDark
          ? "bg-[#0c0c0e] text-white border-zinc-800"
          : "bg-white text-zinc-950 border-zinc-200"
      } ${className}`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-start">
          {/* LEFT COLUMN: ARCHITECTURAL HEADER & BOXY CONTACT ACTIONS */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-5">
            <div
              className={`border-b pb-5 space-y-3 ${
                isDark ? "border-zinc-800" : "border-zinc-200"
              }`}
            >
              <h2
                id="home-faq-heading"
                className={`font-heading text-4xl sm:text-5xl lg:text-[62px] font-black tracking-[-0.03em] uppercase leading-[0.98] ${
                  isDark ? "text-white" : "text-zinc-950"
                }`}
              >
                <span className="block">{heading1}</span>
                <span className="block">{heading2}</span>
              </h2>

              <p
                className={`max-w-sm text-sm sm:text-base leading-relaxed ${
                  isDark ? "text-zinc-300" : "text-zinc-600"
                }`}
              >
                {subtitle}
              </p>
            </div>

            {/* Direct Contact Rectangular Box Buttons */}
            <div className="flex flex-wrap gap-2.5 max-w-sm">
              <a
                href="https://wa.me/917226098074"
                target="_blank"
                rel="noopener noreferrer"
                className={`group inline-flex items-center gap-2.5 rounded-[4px] border h-10 pl-3 pr-2.5 text-xs font-bold transition-colors ${
                  isDark
                    ? "bg-[#141418] border-zinc-700 text-emerald-400 hover:border-emerald-500 hover:bg-[#191a1f]"
                    : "bg-zinc-50 border-zinc-300 text-emerald-800 hover:border-zinc-950 hover:bg-white"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>WhatsApp: +91 72260 98074</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
              </a>

              <a
                href="tel:+917226098074"
                className={`group inline-flex items-center gap-2.5 rounded-[4px] border h-10 pl-3 pr-2.5 text-xs font-bold transition-colors ${
                  isDark
                    ? "bg-[#141418] border-zinc-700 text-zinc-100 hover:border-white hover:bg-[#191a1f]"
                    : "bg-zinc-50 border-zinc-300 text-zinc-900 hover:border-zinc-950 hover:bg-white"
                }`}
              >
                <Phone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Call: +91 72260 98074</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* RIGHT COLUMN: BOXY ARCHITECTURAL ACCORDION WITH SLOW SMOOTH OPEN/CLOSE */}
          <div className="lg:col-span-7 flex flex-col space-y-2.5">
            {displayList.map((faq) => (
              <FaqAccordionItem
                key={faq.id}
                faq={faq}
                isOpen={openIds.includes(faq.id)}
                isDark={isDark}
                onToggle={toggleItem}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
