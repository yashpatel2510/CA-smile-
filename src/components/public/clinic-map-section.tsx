"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  MapPin,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useClinicTheme } from "@/components/theme/clinic-theme-provider";

interface ClinicMapSectionProps {
  className?: string;
}

const CLINIC_MAP_URL =
  "https://www.google.com/maps/place/CA+Smile+Multispeciality+Dental+Clinic/data=!4m2!3m1!1s0x0:0x3a288255f324c8de?sa=X&ved=1t:2428&ictx=111";

// Exact full clinic address to stick the map to
const STUCK_LOCATION_ADDRESS =
  "1st Floor, Labdhi Arcade, Convent Rd, above HDFC Bank/ Krishna Dairy, Kutchhi Friends Society, Bilimora, Gujarat 396321";

function TeardropPin({
  className = "w-8 h-10",
  color = "#E53935",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 32"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 0C5.37258 0 0 5.37258 0 12C0 21 12 32 12 32C12 32 24 21 24 12C24 5.37258 18.6274 0 12 0Z"
        fill={color}
      />
      <circle cx="12" cy="11" r="4.5" fill="#FFFFFF" />
    </svg>
  );
}

function InstagramIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" strokeWidth="2.5" />
    </svg>
  );
}

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.885 9.885m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function ClinicMapSection({ className = "" }: ClinicMapSectionProps) {
  const pathname = usePathname();
  const { brandConfig } = useClinicTheme();
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoadMap, setShouldLoadMap] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || shouldLoadMap) return;
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoadMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: "350px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoadMap]);

  // Hide on contact and dedicated booking pages per user request
  if (pathname === "/contact" || pathname === "/book") {
    return null;
  }

  // Dynamic Clinic Details from Admin Panel Config
  const sectionBgColor = brandConfig.mapSectionBgColor || "#ffffff";
  const mapStyle = brandConfig.mapStyle || "dark";
  const clinicName = brandConfig.mapCardTitle || brandConfig.clinicName || "CA Smile Dental Clinic";
  const displayAddress =
    brandConfig.address ||
    "1st Floor, Labdhi Arcade, Convent Rd, above HDFC Bank/ Krishna Dairy, Kutchhi Friends Society, Bilimora, Gujarat 396321";
  const exactAddress = brandConfig.mapExactAddress || STUCK_LOCATION_ADDRESS;
  const email = brandConfig.email || "casmileatbilimora@gmail.com";
  const phone = brandConfig.phone || "+91 72260 98074";
  const sectionTitle = brandConfig.mapSectionTitle || "ADDRESS";
  const cardImage = brandConfig.mapCardImage || "/images/ca-smile-clinic-building.webp";
  const pinPulse = brandConfig.mapPinPulse !== false;
  const pinColor = brandConfig.mapPinColor || "#b91c1c";
  const accessibleAccent = pinColor.toUpperCase() === "#E53935" ? "#b91c1c" : pinColor;

  // Social Links
  const instagramUrl =
    brandConfig.instagramUrl ||
    "https://www.instagram.com/ca_smile_bilimora?psln=c3Rhcmk3aHE4bjBw";
  const rawWhatsapp = brandConfig.whatsappPhone || phone;
  const whatsappHref = rawWhatsapp.startsWith("http")
    ? rawWhatsapp
    : `https://wa.me/${rawWhatsapp.replace(/\D/g, "")}`;
  const clinicMapUrl = brandConfig.googleMapsUrl || CLINIC_MAP_URL;

  // Google Maps embed URL stuck to the exact user location address without extra overlays
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    exactAddress
  )}&t=&z=17&ie=UTF8&iwloc=&output=embed`;

  // Styling based on mapStyle & section bg mode
  const isSectionDark = ["#18181b", "#000000", "#0c0c0e", "#09090b"].includes(
    sectionBgColor.toLowerCase().trim()
  );
  const mapFilter =
    mapStyle === "dark"
      ? "invert(90%) hue-rotate(180deg) contrast(115%) saturate(15%) brightness(88%)"
      : "contrast(102%) saturate(100%) brightness(100%)";
  const mapContainerBg = mapStyle === "dark" ? "#2b2d30" : "#e2e8f0";

  return (
    <section
      ref={sectionRef}
      aria-label="Clinic Address & Location Map"
      className={`relative w-full py-12 sm:py-16 transition-colors border-t ${
        isSectionDark ? "border-zinc-800 text-white" : "border-zinc-200 text-zinc-950"
      } ${className}`}
      style={{ backgroundColor: sectionBgColor }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Outer Boxy Architectural Wireframe Frame */}
        <div
          className={`overflow-hidden rounded-[6px] border ${
            isSectionDark
              ? "border-zinc-800 bg-[#121215]"
              : "border-zinc-200 bg-white"
          }`}
        >
          <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
            {/* ============================================================= */}
            {/* LEFT COLUMN: STRUCTURED WIREFRAME ADDRESS & CONTACT CELLS     */}
            {/* ============================================================= */}
            <div
              className={`flex flex-col justify-between lg:col-span-5 border-b lg:border-b-0 lg:border-r ${
                isSectionDark ? "border-zinc-800" : "border-zinc-200"
              }`}
            >
              {/* Top Title Cell */}
              <div
                className={`p-5 sm:p-6 border-b flex items-center justify-between gap-3 ${
                  isSectionDark
                    ? "border-zinc-800 bg-[#16171c]"
                    : "border-zinc-200 bg-zinc-50/80"
                }`}
              >
                <div>
                  <h2
                    className={`font-heading text-xl sm:text-2xl font-black tracking-[-0.02em] uppercase ${
                      isSectionDark ? "text-white" : "text-zinc-950"
                    }`}
                  >
                    {sectionTitle}
                  </h2>
                  <p
                    className={`mt-1 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] ${
                      isSectionDark ? "text-zinc-300" : "text-zinc-600"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
                    <span>{clinicName}</span>
                  </p>
                </div>

                {/* Clinic Logo Stamp */}
                <img
                  src={
                    isSectionDark
                      ? "/images/ca-smile-logo-dark.webp"
                      : (brandConfig.logo?.imageUrl || "/images/ca-smile-logo-light.webp")
                  }
                  alt={clinicName}
                  width={54}
                  height={36}
                  loading="lazy"
                  decoding="async"
                  className="h-8 sm:h-9 w-auto max-w-[120px] object-contain shrink-0"
                />
              </div>

              {/* Structured Contact Cells (1px Wireframe Dividers) */}
              <div
                className={`divide-y ${
                  isSectionDark ? "divide-zinc-800" : "divide-zinc-200"
                }`}
              >
                <div className="p-5 sm:px-6 space-y-1">
                  <div
                    className={`text-xs font-bold uppercase tracking-[0.12em] ${
                      isSectionDark ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    Clinic Location
                  </div>
                  <p
                    className={`text-sm font-bold uppercase tracking-wide leading-relaxed ${
                      isSectionDark ? "text-zinc-100" : "text-zinc-900"
                    }`}
                  >
                    {displayAddress}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-inherit">
                  <div className="p-5 sm:px-6 space-y-1">
                    <div
                      className={`text-xs font-bold uppercase tracking-[0.12em] ${
                        isSectionDark ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      Phone
                    </div>
                    <a
                      href={`tel:${phone.replace(/\D/g, "")}`}
                      className={`block text-sm font-bold font-mono hover:underline ${
                        isSectionDark ? "text-white" : "text-zinc-950"
                      }`}
                    >
                      {phone}
                    </a>
                  </div>

                  <div className="p-5 sm:px-6 space-y-1 min-w-0">
                    <div
                      className={`text-xs font-bold uppercase tracking-[0.12em] ${
                        isSectionDark ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      Email
                    </div>
                    <a
                      href={`mailto:${email}`}
                      className={`block truncate text-xs sm:text-sm font-semibold hover:underline ${
                        isSectionDark ? "text-zinc-200" : "text-zinc-800"
                      }`}
                    >
                      {email}
                    </a>
                  </div>
                </div>
              </div>

              {/* Bottom Action Bar: Square Socials + Boxy Directions CTA */}
              <div
                className={`p-5 sm:p-6 border-t flex flex-wrap items-center justify-between gap-3 ${
                  isSectionDark
                    ? "border-zinc-800 bg-[#16171c]"
                    : "border-zinc-200 bg-zinc-50/60"
                }`}
              >
                <div className="flex items-center gap-2">
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Visit Instagram"
                    className={`flex h-10 w-10 items-center justify-center rounded-[4px] border transition-colors ${
                      isSectionDark
                        ? "border-zinc-700 bg-[#1c1d23] text-white hover:border-white hover:bg-white hover:text-zinc-950"
                        : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-950 hover:border-zinc-950 hover:text-white"
                    }`}
                  >
                    <InstagramIcon className="h-4 w-4" />
                  </a>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat on WhatsApp"
                    className={`flex h-10 w-10 items-center justify-center rounded-[4px] border transition-colors ${
                      isSectionDark
                        ? "border-zinc-700 bg-[#1c1d23] text-emerald-400 hover:border-emerald-500 hover:bg-emerald-500 hover:text-zinc-950"
                        : "border-zinc-300 bg-white text-emerald-700 hover:bg-[#128C7E] hover:border-[#128C7E] hover:text-white"
                    }`}
                  >
                    <WhatsAppIcon className="h-4 w-4" />
                  </a>
                </div>

                <a
                  href={clinicMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group/btn inline-flex items-center justify-between gap-3 h-10 pl-4 pr-1.5 rounded-[4px] text-xs font-bold uppercase tracking-wider transition-colors ${
                    isSectionDark
                      ? "bg-white text-zinc-950 hover:bg-zinc-200"
                      : "bg-zinc-950 text-white hover:bg-zinc-800"
                  }`}
                >
                  <span>Get Directions</span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] transition-transform duration-200 group-hover/btn:translate-x-0.5 ${
                      isSectionDark ? "bg-zinc-950 text-white" : "bg-white text-zinc-950"
                    }`}
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </a>
              </div>
            </div>

            {/* ============================================================= */}
            {/* RIGHT COLUMN: FLAT-DOCKED ARCHITECTURAL MAP CANVAS            */}
            {/* ============================================================= */}
            <div className="flex items-stretch lg:col-span-7">
              <div
                className="relative w-full h-full min-h-[340px] sm:min-h-[380px] flex flex-col overflow-hidden"
                style={{ backgroundColor: mapContainerBg }}
              >
                {/* Top Full-Bleed Architectural Header Bar */}
                <div
                  className={`relative z-20 flex items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-5 ${
                    isSectionDark
                      ? "border-zinc-800 bg-[#16171c] text-zinc-100"
                      : "border-zinc-200 bg-white text-zinc-900"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <span
                      className="h-2 w-2 shrink-0"
                      style={{ backgroundColor: accessibleAccent }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-bold uppercase tracking-wider">
                      {displayAddress}
                    </span>
                  </div>

                  <a
                    href={clinicMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2.5 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                      isSectionDark
                        ? "border-zinc-700 bg-[#1e2028] text-cyan-300 hover:border-cyan-400"
                        : "border-zinc-300 bg-zinc-50 text-[#0e7490] hover:border-zinc-950 hover:text-zinc-950"
                    }`}
                  >
                    <span>OPEN MAP</span>
                    <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  </a>
                </div>

                {/* Road Map Canvas stuck to the location */}
                <div
                  className="relative flex-1 min-h-[290px] w-full"
                  style={{ backgroundColor: mapContainerBg }}
                >
                  {shouldLoadMap ? (
                    <iframe
                      title={`${clinicName} Map`}
                      src={embedUrl}
                      className="h-full min-h-[290px] w-full border-0"
                      style={{ filter: mapFilter }}
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  ) : (
                    <div
                      className="flex h-full min-h-[290px] w-full items-end justify-end p-4"
                      style={{ backgroundColor: mapContainerBg }}
                    >
                      <button
                        type="button"
                        onClick={() => setShouldLoadMap(true)}
                        className="rounded-[4px] border border-zinc-300 bg-white/95 px-3.5 py-2 text-xs font-bold text-zinc-900 shadow-sm hover:border-zinc-950 hover:bg-white transition-colors"
                      >
                        Load Interactive Map
                      </button>
                    </div>
                  )}

                  {/* ======================================================= */}
                  {/* BOXY FLOATING CLINIC ADDRESS CARD + TEARDROP PIN        */}
                  {/* ======================================================= */}
                  <div className="absolute left-1/2 top-[68%] -translate-x-1/2 -translate-y-full z-20 flex flex-col items-center w-[calc(100%-24px)] max-w-[350px]">
                    <a
                      href={clinicMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative block w-full max-w-[310px] sm:max-w-[350px] rounded-[4px] bg-white p-2.5 sm:p-3 shadow-lg border-t-2 border-zinc-950 transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div className="flex items-start gap-2.5">
                        {/* Sharp Thumbnail */}
                        <div className="relative h-14 w-16 sm:h-16 sm:w-20 shrink-0 overflow-hidden rounded-[2px] bg-zinc-100">
                          <Image
                            src={cardImage}
                            alt={`${clinicName} Entrance`}
                            fill
                            sizes="(max-width: 640px) 64px, 80px"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>

                        {/* Clinic Name & Full Address Details */}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-start justify-between gap-1">
                            <h3
                              className="font-heading text-xs sm:text-sm font-bold leading-snug group-hover:underline"
                              style={{ color: accessibleAccent }}
                            >
                              {clinicName}
                            </h3>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0 mt-0.5"
                              style={{ color: accessibleAccent }}
                              aria-hidden="true"
                            />
                          </div>

                          <div className="flex items-start gap-1 text-xs leading-relaxed text-zinc-700 pt-0.5">
                            <MapPin
                              className="h-3 w-3 shrink-0 mt-0.5"
                              style={{ color: accessibleAccent, fill: accessibleAccent }}
                              aria-hidden="true"
                            />
                            <span className="line-clamp-2">
                              {exactAddress}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Downward pointer triangle */}
                      <div
                        className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-0 w-0 border-x-[7px] border-x-transparent border-t-[7px] border-t-white drop-shadow-2xs"
                        aria-hidden="true"
                      />
                    </a>

                    {/* Teardrop Pin */}
                    <div className="relative mt-4 sm:mt-5 flex flex-col items-center">
                      {pinPulse && (
                        <div className="pointer-events-none absolute left-1/2 top-2.5 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                          <span
                            className="h-12 w-12 sm:h-14 sm:w-14 rounded-full opacity-20"
                            style={{ backgroundColor: accessibleAccent }}
                          />
                        </div>
                      )}

                      <div className="relative drop-shadow-lg transition-transform duration-300 hover:scale-110">
                        <TeardropPin className="w-7 h-9" color={accessibleAccent} />
                      </div>

                      <div className="mt-0.5 h-1 w-4 rounded-full bg-black/40 blur-[1px]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
