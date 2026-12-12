"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Search, MessageSquare, Calendar, Phone } from "lucide-react";
import { FaqsConfig } from "@/lib/faqs-store";
import { FaqAccordionItem } from "@/components/public/faq-accordion-item";

interface FaqPageClientProps {
  initialConfig: FaqsConfig;
}

export function FaqPageClient({ initialConfig }: FaqPageClientProps) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isDark = initialConfig?.themeMode === "dark";

  const heading1 = initialConfig?.headingLine1 || "QUESTIONS,";
  const heading2 = initialConfig?.headingLine2 || "ANSWERED";
  const subtitle =
    initialConfig?.subtitle ||
    "Here are the most common questions before starting a project with us.";

  const allFaqs = useMemo(
    () => (initialConfig?.faqs || []).filter((f) => f.isActive !== false),
    [initialConfig]
  );

  // Extract unique categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    allFaqs.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return ["All", ...Array.from(set)];
  }, [allFaqs]);

  // Filtered FAQs based on query and category
  const filteredFaqs = useMemo(() => {
    return allFaqs.filter((item) => {
      const matchesCategory =
        selectedCategory === "All" ||
        item.category?.toLowerCase() === selectedCategory.toLowerCase();

      const matchesSearch =
        !searchQuery.trim() ||
        item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.answer.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [allFaqs, selectedCategory, searchQuery]);

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDark ? "bg-[#0c0c0e] text-white" : "bg-white text-zinc-950"
      }`}
    >
      {/* MAIN FAQ VIEWPORT - BOXY ARCHITECTURAL UI */}
      <section aria-labelledby="faq-page-heading" className="relative w-full py-14 sm:py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-start">
            {/* LEFT COLUMN: ARCHITECTURAL HEADING, SEARCH & BOXY FILTERS */}
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-5">
              <div
                className={`border-b pb-5 space-y-3 ${
                  isDark ? "border-zinc-800" : "border-zinc-200"
                }`}
              >
                <h1
                  id="faq-page-heading"
                  className={`font-heading text-4xl sm:text-5xl lg:text-[62px] font-black tracking-[-0.03em] uppercase leading-[0.98] ${
                    isDark ? "text-white" : "text-zinc-950"
                  }`}
                >
                  <span className="block">{heading1}</span>
                  <span className="block">{heading2}</span>
                </h1>

                <p
                  className={`max-w-sm text-sm sm:text-base leading-relaxed ${
                    isDark ? "text-zinc-300" : "text-zinc-600"
                  }`}
                >
                  {subtitle}
                </p>
              </div>

              {/* Boxy Interactive Search Bar */}
              <div className="max-w-sm">
                <div className="relative flex items-center">
                  <Search
                    className={`absolute left-3.5 h-4 w-4 ${
                      isDark ? "text-zinc-400" : "text-zinc-500"
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any question..."
                    aria-label="Search frequently asked questions"
                    className={`w-full rounded-[4px] py-2.5 pl-10 pr-14 text-sm focus:outline-none focus:ring-2 border transition-colors ${
                      isDark
                        ? "bg-[#141418] text-white placeholder:text-zinc-400 border-zinc-800 focus:border-zinc-500 focus:ring-zinc-600"
                        : "bg-zinc-50 text-zinc-950 placeholder:text-zinc-500 border-zinc-200 focus:border-zinc-950 focus:ring-zinc-950/15 focus:bg-white"
                    }`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className={`absolute right-3 text-xs font-semibold cursor-pointer ${
                        isDark ? "text-zinc-300 hover:text-white" : "text-zinc-600 hover:text-zinc-950"
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Boxy Category Filter Grid */}
              {categories.length > 2 && (
                <div className="flex flex-wrap gap-1.5 max-w-sm">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-[3px] border text-xs font-bold transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? isDark
                            ? "bg-white text-zinc-950 border-white"
                            : "bg-zinc-950 text-white border-zinc-950"
                          : isDark
                          ? "bg-[#141418] text-zinc-300 border-zinc-800 hover:border-zinc-500 hover:text-white"
                          : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-950 hover:text-zinc-950"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {/* Direct Help Boxy Wireframe Card */}
              <div className="hidden sm:block pt-2">
                <div
                  className={`rounded-[6px] border overflow-hidden ${
                    isDark
                      ? "border-zinc-800 bg-[#141418]"
                      : "border-zinc-200 bg-zinc-50/70"
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 border-b px-4 py-2.5 text-xs font-bold uppercase tracking-[0.1em] ${
                      isDark
                        ? "border-zinc-800 text-zinc-200 bg-[#18181d]"
                        : "border-zinc-200 text-zinc-800 bg-zinc-100/70"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
                    <span>Still have questions?</span>
                  </div>
                  <div className="p-4 space-y-3">
                    <p
                      className={`text-xs leading-relaxed ${
                        isDark ? "text-zinc-300" : "text-zinc-600"
                      }`}
                    >
                      Our team is here to assist. Connect via WhatsApp or schedule an initial consultation directly.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href="/book"
                        className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-bold transition-colors ${
                          isDark
                            ? "border-white bg-white text-zinc-950 hover:bg-zinc-200"
                            : "border-zinc-950 bg-zinc-950 text-white hover:bg-zinc-800"
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Book Consultation</span>
                      </Link>
                      <a
                        href="https://wa.me/917226098074"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-bold transition-colors ${
                          isDark
                            ? "border-zinc-700 bg-[#18181d] text-zinc-200 hover:border-emerald-500"
                            : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950"
                        }`}
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <span>WhatsApp: +91 72260 98074</span>
                      </a>
                      <a
                        href="tel:+917226098074"
                        className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-bold transition-colors ${
                          isDark
                            ? "border-zinc-700 bg-[#18181d] text-zinc-200 hover:border-white"
                            : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950"
                        }`}
                      >
                        <Phone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                        <span>Call: +91 72260 98074</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: BOXY ARCHITECTURAL ACCORDION (<details> keeps answers searchable) */}
            <div className="lg:col-span-7 flex flex-col space-y-2.5">
              {filteredFaqs.length === 0 ? (
                <div
                  className={`rounded-[6px] border border-dashed p-8 text-center ${
                    isDark
                      ? "border-zinc-700 bg-[#141418] text-zinc-300"
                      : "border-zinc-300 bg-zinc-50 text-zinc-600"
                  }`}
                >
                  <p className="text-sm font-medium">
                    No questions found matching &ldquo;{searchQuery}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("All");
                    }}
                    className={`mt-3 rounded-[4px] border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      isDark
                        ? "border-zinc-700 text-white hover:border-white"
                        : "border-zinc-300 text-zinc-950 hover:border-zinc-950"
                    }`}
                  >
                    View all questions
                  </button>
                </div>
              ) : (
                filteredFaqs.map((faq) => (
                  <FaqAccordionItem
                    key={faq.id}
                    faq={faq}
                    isOpen={openIds.includes(faq.id)}
                    isDark={isDark}
                    onToggle={toggleItem}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
