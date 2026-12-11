"use client";

import React from "react";
import { ArrowRight, Phone } from "lucide-react";
import { useContactModal } from "@/components/public/contact-modal";
import { useClinicTheme } from "@/components/theme/clinic-theme-provider";

interface SpecialityDetail {
  id?: string;
  title: string;
  subtitle: string;
  tag: string;
}

const SPECIALITY_DATA: SpecialityDetail[] = [
  {
    title: "Root Canal Treatment",
    subtitle: "Painless single-visit endodontics & tooth saving",
    tag: "Endodontics",
  },
  {
    title: "Digital Smile Designing",
    subtitle: "3D facial harmony & computer smile planning",
    tag: "Aesthetics",
  },
  {
    title: "Dental Implant",
    subtitle: "Permanent titanium implants & bone restoration",
    tag: "Implantology",
  },
  {
    title: "Dental Prosthesis (Crown, Bridge Etc.)",
    subtitle: "Zirconia crowns, durable bridges & aesthetic caps",
    tag: "Prosthodontics",
  },
  {
    title: "Orthodontics / Aligners",
    subtitle: "Invisible clear aligners & gentle tooth straightening",
    tag: "Orthodontics",
  },
];

interface DoctorIntroSectionProps {
  doctorName?: string;
  degree?: string;
  photoUrl?: string;
  className?: string;
}

export function DoctorIntroSection({
  doctorName: initialDoctorName,
  degree: initialDegree,
  photoUrl: initialPhotoUrl,
  className = "",
}: DoctorIntroSectionProps) {
  const { openContactModal } = useContactModal();
  const { brandConfig } = useClinicTheme();

  const introConfig = brandConfig?.doctorIntroSection;

  if (introConfig?.enabled === false) {
    return null;
  }

  const doctorName = introConfig?.doctorName || initialDoctorName || "Dr. DEEP A PATEL";
  const degree = introConfig?.degree || initialDegree || "BDS (DENTAL SURGEON)";
  const clinicTagline = introConfig?.clinicTagline ?? "CA Smile Bilimora";
  const photoUrl = introConfig?.photoUrl || initialPhotoUrl || "/images/dr-deep-patel-portrait.webp";
  const specialityHeading = introConfig?.specialityHeading || "Speciality :";
  const specialities =
    Array.isArray(introConfig?.specialities) && introConfig.specialities.length > 0
      ? introConfig.specialities
      : SPECIALITY_DATA;

  // Adopt hero CTA button design & theme palette for visual unity
  const heroConfig = brandConfig?.hero;
  const btnBg = introConfig?.ctaButtonBgColor || heroConfig?.ctaButtonBgColor || "#9e0000";
  const btnTextColor = introConfig?.ctaButtonTextColor || heroConfig?.ctaButtonTextColor || "#ffffff";
  const btnBadgeBg = heroConfig?.ctaButtonBadgeBgColor || "#ffffff";
  const btnBadgeIconColor = heroConfig?.ctaButtonBadgeIconColor || btnBg;
  const btnRadius = heroConfig?.ctaButtonBorderRadius || "14px";
  const btnText = introConfig?.ctaButtonText || heroConfig?.ctaButtonText || "Book Your Appointment";
  
  const showPhone = introConfig?.showPhone !== false;
  const phone = introConfig?.phoneText || brandConfig?.phone || "+91 72260 98074";

  const handleBookAppointment = () => {
    if (typeof openContactModal === "function") {
      openContactModal({ doctor: doctorName });
    }
  };

  return (
    <section
      id="doctor-intro"
      className={`relative w-full pt-4 sm:pt-6 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#09090b] text-zinc-950 dark:text-zinc-50 transition-colors ${className}`}
      aria-label="Doctor Profile"
    >
      <div className="mx-auto max-w-6xl">
        {/* Sharp Architectural Split Box */}
        <div className="overflow-hidden rounded-[6px] bg-white dark:bg-[#111216] border border-zinc-200 dark:border-zinc-800">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Column: Square-Cut Portrait Studio Plinth */}
            <div className="lg:col-span-5 p-5 sm:p-7 lg:p-8 bg-zinc-50/70 dark:bg-zinc-950/60 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
              <div className="relative w-full max-w-[360px] sm:max-w-[400px] lg:max-w-none">
                <div className="relative aspect-[4/5] rounded-[4px] overflow-hidden bg-zinc-950 border border-zinc-900/15 dark:border-white/15 group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl}
                    alt={`${doctorName} - ${degree}`}
                    width={480}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Structured Clinical Profile */}
            <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              {/* Header Identity Block with Heavy Architectural Rule */}
              <div className="border-b border-zinc-200 dark:border-zinc-800 pb-5">
                <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-[-0.03em] text-zinc-950 dark:text-white font-sans leading-[1.04]">
                  {doctorName}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-2.5 gap-y-1 pt-2.5 text-[10px] sm:text-xs font-bold tracking-[0.07em] sm:tracking-[0.14em] uppercase text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-2 text-zinc-950 dark:text-zinc-100 font-extrabold">
                    <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
                    <span>{degree}</span>
                  </span>
                  {clinicTagline && (
                    <span className="inline-flex items-center gap-2 sm:gap-2.5">
                      <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700" aria-hidden="true">/</span>
                      <span>{clinicTagline}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Specialities: Hairline 1px Wireframe Architectural Grid (Zero Orphan Slots) */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400 mb-3">
                  {specialityHeading.replace(/\s*:\s*$/, "")}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  {specialities.map((item, index) => {
                    const isLastOddItem =
                      specialities.length % 2 === 1 && index === specialities.length - 1;
                    return (
                      <div
                        key={item.id || index}
                        className={`group/card bg-white dark:bg-[#111216] p-3.5 sm:p-4 hover:bg-zinc-50 dark:hover:bg-zinc-900/90 transition-colors ${
                          isLastOddItem ? "sm:col-span-2" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 mb-1.5">
                          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9e0000] dark:text-red-400 shrink-0">
                            {item.tag || "Clinical Care"}
                          </span>
                          <span className="h-px flex-1 bg-zinc-100 dark:bg-zinc-800/80" aria-hidden="true" />
                        </div>
                        <p className="text-sm sm:text-[15px] font-bold text-zinc-950 dark:text-zinc-100 leading-snug tracking-[-0.01em]">
                          {item.title}
                        </p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1">
                          {item.subtitle}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Area: Height-Matched Boxy CTA + Direct Desk Number */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleBookAppointment}
                  className="group relative inline-flex items-center font-semibold transition-all duration-200 select-none hover:opacity-95 active:scale-[0.99] cursor-pointer h-12 pl-5 pr-2 gap-4 text-sm sm:text-[15px] justify-between rounded-[4px]"
                  style={{
                    backgroundColor: btnBg,
                    color: btnTextColor,
                  }}
                  aria-label={btnText}
                >
                  <span className="font-heading font-semibold tracking-wide">
                    {btnText}
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] transition-transform duration-200 group-hover:translate-x-0.5"
                    style={{
                      backgroundColor: btnBadgeBg,
                    }}
                    aria-hidden="true"
                  >
                    <ArrowRight
                      className="h-4 w-4 stroke-[2.4]"
                      style={{
                        color: btnBadgeIconColor,
                      }}
                    />
                  </span>
                </button>

                {showPhone && phone && (
                  <a
                    href={`tel:${phone.replace(/\s+/g, "")}`}
                    className="inline-flex h-12 items-center justify-center sm:justify-start gap-2.5 px-4 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-900/60 text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 hover:border-zinc-950 dark:hover:border-white transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 stroke-[2.2] text-[#9e0000] dark:text-red-400 shrink-0" />
                    <span>Call: {phone}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
