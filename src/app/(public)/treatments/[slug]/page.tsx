import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Phone,
  ShieldCheck,
  AlertTriangle,
  Stethoscope,
  MessageCircle,
  HelpCircle,
  Activity,
  Layers,
  Award,
  MapPin,
} from "lucide-react";
import { getTreatmentsStoreData, getTreatmentById } from "@/lib/treatments-store";

interface TreatmentPageProps {
  params: {
    slug: string;
  };
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: TreatmentPageProps): Promise<Metadata> {
  const treatment = getTreatmentById(params.slug);
  if (!treatment) {
    return {
      title: "Treatment Not Found | CA Smile Dental Clinic",
    };
  }

  const geoTitle = treatment.title.toLowerCase().includes("bilimora")
    ? treatment.title
    : `${treatment.title} in Bilimora`;

  const metaTitle = treatment.subtitle
    ? `${geoTitle} (${treatment.subtitle}) | CA Smile Dental Clinic`
    : `${geoTitle} | Best Dentist in Bilimora | CA Smile Dental Clinic`;

  const metaDescription =
    treatment.whatItIs ||
    treatment.paragraphs[0] ||
    `Expert ${treatment.title.toLowerCase()} in Bilimora by Dr. Deep Patel at CA Smile Dental Clinic. Painless clinical procedure, state-of-the-art equipment, and transparent pricing. Book your visit today.`;

  return {
    title: metaTitle,
    description: metaDescription,
    alternates: {
      canonical: `/treatments/${treatment.id}`,
    },
    openGraph: {
      title: `${geoTitle} | CA Smile Dental Clinic Bilimora`,
      description: metaDescription,
      images: treatment.image ? [{ url: treatment.image }] : undefined,
    },
  };
}

export default function TreatmentDetailPage({ params }: TreatmentPageProps) {
  const treatment = getTreatmentById(params.slug);
  const store = getTreatmentsStoreData();
  const allTreatments = store.treatments.filter((t) => t.isActive !== false);

  if (!treatment) {
    notFound();
  }

  // Filter other treatments for recommendation
  const otherTreatments = allTreatments
    .filter((t) => t.id !== treatment.id)
    .slice(0, 4);

  const treatmentIndex = allTreatments.findIndex((t) => t.id === treatment.id);
  const treatmentNum = treatmentIndex >= 0 ? String(treatmentIndex + 1).padStart(2, "0") : null;

  // Procedure steps array
  const steps = Array.isArray(treatment.procedure) && treatment.procedure.length > 0
    ? treatment.procedure
    : [
        "Diagnostic evaluation and digital 3D scans.",
        "Customized clinical treatment design.",
        "Minimally invasive clinical execution.",
        "Final polish, bite check, and longevity care guide.",
      ];

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL &&
    !process.env.NEXT_PUBLIC_APP_URL.includes("localhost") &&
    !process.env.NEXT_PUBLIC_APP_URL.includes("127.0.0.1") &&
    !process.env.NEXT_PUBLIC_APP_URL.includes("vercel.app")
      ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")
      : "https://www.casmiledentalclinic.com";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Service", "MedicalProcedure"],
        "@id": `${baseUrl}/treatments/${treatment.id}#service`,
        name: `${treatment.title} in Bilimora`,
        serviceType: treatment.title,
        category: "Dentistry",
        description: treatment.whatItIs || treatment.paragraphs[0],
        url: `${baseUrl}/treatments/${treatment.id}`,
        bodyLocation: "Mouth",
        medicalSpecialty: "https://schema.org/Dentistry",
        howPerformed: steps.join(". "),
        provider: {
          "@type": ["Dentist", "DentalClinic", "LocalBusiness"],
          "@id": `${baseUrl}/#clinic`,
          name: "CA Smile Dental Clinic",
          alternateName: "CA Smile Multispeciality Dental Clinic",
          telephone: "+91 72260 98074",
          url: baseUrl,
          priceRange: "₹₹",
          address: {
            "@type": "PostalAddress",
            streetAddress: "1st Floor, Labdhi Arcade, Convent Rd, above HDFC Bank/ Krishna Dairy, Kutchhi Friends Society",
            addressLocality: "Bilimora",
            addressRegion: "Gujarat",
            postalCode: "396321",
            addressCountry: "IN",
          },
        },
        performer: {
          "@type": ["Person", "Dentist"],
          "@id": `${baseUrl}/#dr-deep-patel`,
          name: "Dr. Deep Patel",
          jobTitle: "Chief Dental Surgeon & Founder",
          alumniOf: "BDS (Bachelor of Dental Surgery)",
        },
        areaServed: [
          { "@type": "City", name: "Bilimora" },
          { "@type": "City", name: "Navsari" },
          { "@type": "AdministrativeArea", name: "Gujarat" },
        ],
        offers: {
          "@type": "Offer",
          priceCurrency: "INR",
          price: treatment.price ? treatment.price.replace(/[^0-9]/g, "") || "500" : "500",
          availability: "https://schema.org/InStock",
          url: `${baseUrl}/book`,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${baseUrl}/treatments/${treatment.id}#breadcrumbs`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: baseUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Treatments",
            item: `${baseUrl}/services`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: treatment.title,
            item: `${baseUrl}/treatments/${treatment.id}`,
          },
        ],
      },
    ],
  };

  const whatsappInquiry = encodeURIComponent(
    `Hello Dr. Deep Patel, I would like to inquire about ${treatment.title} at CA Smile Dental Clinic, Bilimora.`
  );

  // Build clinical stage cards cleanly for the 1px wireframe architectural grid
  const overviewCards = [
    {
      key: "what-it-is",
      stage: "Stage 01 • Overview",
      tagColor: "text-teal-800",
      squareColor: "bg-teal-600",
      title: "What it is",
      body: treatment.whatItIs || treatment.paragraphs[0],
      icon: HelpCircle,
    },
    {
      key: "how-it-works",
      stage: "Stage 02 • Mechanism",
      tagColor: "text-indigo-800",
      squareColor: "bg-indigo-600",
      title: "How it works",
      body: treatment.howItWorks || treatment.paragraphs[1] || treatment.paragraphs[0],
      icon: Stethoscope,
    },
    ...(treatment.benefits
      ? [
          {
            key: "benefits",
            stage: "Stage 04 • Benefits",
            tagColor: "text-emerald-800",
            squareColor: "bg-emerald-600",
            title: "Patient Benefits",
            body: treatment.benefits,
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(treatment.result
      ? [
          {
            key: "result",
            stage: "Stage 05 • Outcome",
            tagColor: "text-amber-800",
            squareColor: "bg-amber-500",
            title: "Expected Result",
            body: treatment.result,
            icon: Award,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-50/70 pb-20 pt-8 sm:pt-10 font-sans selection:bg-zinc-950 selection:text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Top Boxy Breadcrumb Bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 mb-6 sm:mb-8">
        <nav
          aria-label="Breadcrumb"
          className="inline-flex items-center gap-2 rounded-[4px] border border-zinc-200 bg-white px-3.5 py-2 text-xs font-mono text-zinc-500 max-w-full"
        >
          <Link href="/" className="hover:text-zinc-950 transition-colors shrink-0">
            Home
          </Link>
          <span>/</span>
          <Link href="/services" className="hover:text-zinc-950 transition-colors shrink-0">
            Treatments
          </Link>
          <span>/</span>
          <span className="text-zinc-950 font-bold truncate">
            {treatment.title}
          </span>
        </nav>
      </div>

      {/* Hero Header Section: Architectural Split Box */}
      <section className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 mb-10 sm:mb-14">
        <div className="overflow-hidden rounded-[6px] border border-zinc-200 bg-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Column: Structured Clinical Title, Meta Strip & Boxy CTAs */}
            <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 min-w-0">
              <div className="space-y-5">
                {/* Crisp Square Badge Row */}
                <div className="flex flex-wrap items-center gap-2">
                  {treatmentNum && (
                    <span className="font-mono text-xs font-bold text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-[3px] px-2.5 py-1">
                      NO. {treatmentNum}
                    </span>
                  )}
                  <span className="rounded-[3px] bg-zinc-950 text-white text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.14em] px-2.5 py-1">
                    {treatment.category || "Clinical Treatment"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-800">
                    <span className="h-1.5 w-1.5 bg-emerald-600 shrink-0" aria-hidden="true" />
                    <span>Accepting Patients</span>
                  </span>
                </div>

                {/* Heavy Architectural Title Block */}
                <div className="border-b border-zinc-200 pb-5">
                  <h1 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-black tracking-[-0.03em] text-zinc-950 leading-[1.06]">
                    {treatment.title}
                  </h1>
                  {treatment.subtitle && (
                    <p className="mt-2.5 inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-zinc-500">
                      <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
                      <span>{treatment.subtitle}</span>
                    </p>
                  )}
                </div>

                <p className="text-sm sm:text-base text-zinc-700 font-normal leading-relaxed">
                  {treatment.whatItIs || treatment.paragraphs[0]}
                </p>

                {/* Boxy 2-Cell Clinic Specification Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px rounded-[4px] border border-zinc-200 bg-zinc-200 overflow-hidden">
                  <div className="bg-zinc-50/70 px-3.5 py-2.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-zinc-500">
                      Location
                    </span>
                    <span className="text-xs font-bold text-zinc-950">
                      Labdhi Arcade, Convent Rd, Bilimora
                    </span>
                  </div>
                  <div className="bg-zinc-50/70 px-3.5 py-2.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-zinc-500">
                      Clinical Standard
                    </span>
                    <span className="text-xs font-bold text-zinc-950">
                      Pain-Free &amp; Digital 3D Planning
                    </span>
                  </div>
                </div>
              </div>

              {/* Boxy Action Buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <Link
                  href={`/book?treatment=${encodeURIComponent(treatment.title)}`}
                  className="group inline-flex items-center justify-between gap-4 rounded-[4px] bg-[#9e0000] hover:bg-[#7f0000] text-white h-12 pl-5 pr-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950"
                >
                  <span className="inline-flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0" />
                    <span>Book Appointment Now</span>
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-white text-[#9e0000] transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                  </span>
                </Link>
                <a
                  href={`https://wa.me/917226098074?text=${whatsappInquiry}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-[4px] border border-zinc-300 bg-zinc-50/70 px-5 h-12 text-sm font-bold text-zinc-900 hover:border-zinc-950 hover:bg-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>WhatsApp Doctor</span>
                </a>
              </div>
            </div>

            {/* Right Column: Square-Cut Photo Plinth */}
            <div className="lg:col-span-5 p-5 sm:p-6 lg:p-8 bg-zinc-50/80 border-t lg:border-t-0 lg:border-l border-zinc-200 flex items-center justify-center">
              <div className="w-full overflow-hidden rounded-[4px] border border-zinc-200 bg-zinc-950">
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={treatment.image}
                    alt={`${treatment.title} at CA Smile Dental Clinic Bilimora`}
                    width={800}
                    height={600}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="border-t border-white/15 bg-zinc-950 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-teal-400">
                      Certified Clinical Procedure
                    </span>
                    <span className="text-xs font-semibold text-zinc-200">
                      CA Smile Dental Clinic • Bilimora
                    </span>
                  </div>
                  <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Boxy Wireframe Clinical Breakdown + Sticky Sidebar */}
      <section className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Main Clinical Breakdown Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section Header */}
            <div className="rounded-[6px] border border-zinc-200 bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2 text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.16em] text-zinc-500 mb-2">
                <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
                <Activity className="h-3.5 w-3.5 text-teal-700" />
                <span>Complete Clinical Breakdown</span>
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-black tracking-[-0.02em] text-zinc-950">
                Treatment Overview &amp; Clinical Stages
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5">
                Structured clinical details for patients and families visiting our Bilimora clinic.
              </p>
            </div>

            {/* Boxy 1px Hairline Wireframe Grid for Overview, Mechanism, Benefits & Results */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-px rounded-[6px] border border-zinc-200 bg-zinc-200 overflow-hidden">
              {overviewCards.map((card, index) => {
                const IconComponent = card.icon;
                const isLastOdd =
                  overviewCards.length % 2 === 1 && index === overviewCards.length - 1;
                return (
                  <article
                    key={card.key}
                    className={`bg-white p-5 sm:p-6 hover:bg-zinc-50/70 transition-colors ${
                      isLastOdd ? "md:col-span-2" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-3">
                      <span className={`h-2 w-2 ${card.squareColor} shrink-0`} aria-hidden="true" />
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-[0.14em] ${card.tagColor} shrink-0`}
                      >
                        {card.stage}
                      </span>
                      <span className="h-px flex-1 bg-zinc-200" aria-hidden="true" />
                      <IconComponent className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-lg sm:text-xl font-black tracking-tight text-zinc-950 mb-2">
                      {card.title}
                    </h3>
                    <p className="text-sm text-zinc-700 leading-relaxed font-normal">
                      {card.body}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Stage 03: Step-by-Step Clinical Procedure Boxy Grid */}
            <div className="rounded-[6px] border border-zinc-200 bg-white overflow-hidden">
              <div className="border-b border-zinc-200 bg-zinc-50/80 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-[3px] bg-zinc-950 text-white flex items-center justify-center shrink-0">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-zinc-500">
                      Stage 03 • Step-by-Step Procedure
                    </span>
                    <h3 className="font-heading text-lg sm:text-xl font-black text-zinc-950 leading-tight">
                      Clinical Treatment Process
                    </h3>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-zinc-800 bg-white border border-zinc-200 rounded-[3px] px-2.5 py-1">
                  {String(steps.length).padStart(2, "0")} KEY STEPS
                </span>
              </div>

              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-zinc-200 list-none m-0 p-0">
                {steps.map((stepText, idx) => {
                  const cleanText = stepText.replace(/^\d+\.\s*/, "");
                  const isLastOddStep = steps.length % 2 === 1 && idx === steps.length - 1;
                  return (
                    <li
                      key={idx}
                      className={`bg-white p-4 sm:p-5 flex items-start gap-3.5 hover:bg-zinc-50/70 transition-colors ${
                        isLastOddStep ? "sm:col-span-2" : ""
                      }`}
                    >
                      <span className="shrink-0 flex items-center justify-center h-7 w-7 rounded-[3px] bg-zinc-950 text-white font-mono text-xs font-bold">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <p className="text-zinc-800 text-sm leading-relaxed pt-0.5">
                        {cleanText}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Stage 06: Risk Advisory Box */}
            {treatment.whatIfNotDone && (
              <div className="rounded-[6px] border border-rose-300 bg-rose-50/40 overflow-hidden">
                <div className="border-b border-rose-200 bg-rose-100/70 px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="h-6 w-6 rounded-[3px] bg-rose-600 text-white flex items-center justify-center shrink-0">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-rose-800">
                      Stage 06 • Clinical Risk Advisory
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-700">
                    Early Care Recommended
                  </span>
                </div>
                <div className="p-5 sm:p-6">
                  <h3 className="font-heading text-lg sm:text-xl font-black text-rose-950 mb-2">
                    What if it is not done?
                  </h3>
                  <p className="text-rose-900/90 text-sm sm:text-base leading-relaxed font-normal">
                    {treatment.whatIfNotDone}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Boxy Consultation Card & Directory */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="sticky top-24 rounded-[6px] border border-zinc-200 bg-white overflow-hidden">
              {/* Architectural Dark Top Header Bar */}
              <div className="bg-zinc-950 text-white px-5 py-4 flex items-center justify-between border-b border-zinc-800">
                <div>
                  <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-zinc-400">
                    CA Smile • Bilimora
                  </span>
                  <h3 className="font-heading text-base sm:text-lg font-extrabold tracking-tight text-white">
                    Ready to schedule your visit?
                  </h3>
                </div>
                <span className="h-2.5 w-2.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
              </div>

              <div className="p-5 space-y-5">
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Consult with Dr. Deep Patel for personalized treatment planning and same-day digital scans.
                </p>

                <div className="space-y-2.5">
                  <Link
                    href={`/book?treatment=${encodeURIComponent(treatment.title)}`}
                    className="group w-full inline-flex items-center justify-between gap-3 rounded-[4px] bg-[#9e0000] hover:bg-[#7f0000] text-white h-12 pl-4 pr-2 text-sm font-semibold transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0" />
                      <span>Book Appointment</span>
                    </span>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-white text-[#9e0000] transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    >
                      <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                    </span>
                  </Link>

                  <a
                    href="tel:+917226098074"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-[4px] border border-zinc-300 bg-zinc-50/70 px-4 h-11 text-xs sm:text-sm font-bold text-zinc-900 hover:border-zinc-950 hover:bg-white transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#9e0000] shrink-0" />
                    <span>Call: +91 72260 98074</span>
                  </a>
                </div>

                {/* Hairline Boxy Guarantees List */}
                <div className="rounded-[4px] border border-zinc-200 divide-y divide-zinc-200 text-xs text-zinc-700 bg-zinc-50/50">
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Digital 3D Simulation &amp; Planning</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Gentle &amp; Pain-Free Clinical Protocols</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Hospital-Grade Sterilization Standards</span>
                  </div>
                </div>

                {/* Clinic Landmark Box */}
                <div className="rounded-[4px] border border-zinc-200 bg-zinc-50/80 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 text-[#9e0000] shrink-0" />
                    <span>Clinic Address</span>
                  </div>
                  <p className="text-xs font-semibold text-zinc-900 leading-snug">
                    1st Floor, Labdhi Arcade, Convent Rd, above HDFC Bank, Bilimora, Gujarat 396321
                  </p>
                </div>

                {/* Other Treatments Wireframe Directory */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-zinc-500">
                      Other Treatments
                    </h4>
                    <Link
                      href="/services"
                      className="text-xs font-bold text-zinc-950 hover:underline underline-offset-4"
                    >
                      View All
                    </Link>
                  </div>
                  <div className="rounded-[4px] border border-zinc-200 divide-y divide-zinc-200 overflow-hidden">
                    {otherTreatments.map((ot, idx) => (
                      <Link
                        key={ot.id}
                        href={`/treatments/${ot.id}`}
                        className="group flex items-center justify-between gap-2 px-3 py-2.5 bg-white hover:bg-zinc-50 transition-colors text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-[10px] font-bold text-zinc-400 group-hover:text-zinc-950 shrink-0">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="font-semibold text-zinc-800 group-hover:text-zinc-950 truncate">
                            {ot.title}
                          </span>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-zinc-950 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
