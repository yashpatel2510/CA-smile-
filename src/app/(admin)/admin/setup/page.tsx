import { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Setup | Admin Panel",
  description: "Everything that configures the clinic, in one place.",
};

interface SetupItem {
  title: string;
  href: string;
  badge?: string;
}

interface SetupSection {
  category: string;
  items: SetupItem[];
}

const setupSections: SetupSection[] = [
  {
    category: "CLINIC",
    items: [
      {
        title: "Customizer (Admin Panel Design & Colors)",
        href: "/admin/setup/appearance",
        badge: "Dark / Light",
      },
      {
        title: "Clinic Setup",
        href: "/admin/setup/clinic-setup",
      },
      {
        title: "Document Branding & Letterhead Calibration",
        href: "/admin/setup/branding",
        badge: "Dual-Paper",
      },
      {
        title: "Patient Numbering",
        href: "/admin/setup/patient-numbering",
      },
      {
        title: "Branches",
        href: "/admin/setup/branches",
      },
      {
        title: "Services & Pricing",
        href: "/admin/setup/services",
      },
      {
        title: "Fee Schedule",
        href: "/admin/setup/fee-schedule",
      },
    ],
  },
  {
    category: "TEAM & ACCESS",
    items: [
      {
        title: "Roles & Permissions",
        href: "/admin/setup/roles-permissions",
      },
      {
        title: "Doctors",
        href: "/admin/setup/doctors",
      },
    ],
  },
];

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Architectural Header */}
      <div className="mb-8 border-b border-brand-border pb-5">
        <div className="inline-flex items-center gap-2 text-[10px] font-mono font-extrabold uppercase tracking-[0.16em] text-brand-muted mb-2">
          <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
          <span>System Configuration</span>
        </div>
        <h1 className="font-heading text-2xl font-black tracking-tight text-brand-text sm:text-3xl">
          Setup
        </h1>
        <p className="mt-1 text-sm text-brand-muted">
          Everything that configures the clinic, in one structured workspace.
        </p>
      </div>

      {/* Sections List: 1px Wireframe Directory */}
      <div className="space-y-8">
        {setupSections.map((section) => (
          <div key={section.category}>
            {/* Category Header with hairline rule */}
            <div className="mb-3 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-muted shrink-0">
                {section.category}
              </h2>
              <span className="h-px flex-1 bg-brand-border" aria-hidden="true" />
            </div>

            {/* Boxy Grouped Options Wireframe Box */}
            <div className="overflow-hidden rounded-[6px] border border-brand-border bg-brand-surface transition-colors">
              <div className="divide-y divide-brand-border/80">
                {section.items.map((item, idx) => (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group flex items-center justify-between px-4 sm:px-5 py-3.5 text-sm font-medium text-brand-text transition-colors hover:bg-brand-background/70"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-brand-muted bg-brand-background border border-brand-border rounded-[3px] px-2 py-0.5 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="font-bold truncate">{item.title}</span>
                      {item.badge && (
                        <span className="rounded-[3px] border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:bg-teal-950/60 dark:text-teal-400 shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-brand-border bg-brand-background text-brand-muted transition-colors group-hover:border-brand-text group-hover:text-brand-text">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
