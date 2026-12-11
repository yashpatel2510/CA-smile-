import React from "react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/design-system/navbar";
import { ContactModalProvider } from "@/components/public/contact-modal";
import { getFaqsConfig } from "@/lib/faqs-store";
import { getBookingFormConfigAsync, getBookingFormConfig } from "@/lib/booking-form-store";
import { getBlogSectionConfig } from "@/lib/blog";

const ClinicMapSection = dynamic(
  () => import("@/components/public/clinic-map-section").then((m) => m.ClinicMapSection)
);
const FaqSection = dynamic(
  () => import("@/components/public/faq-section").then((m) => m.FaqSection)
);
const ContactSection = dynamic(
  () => import("@/components/public/contact-section").then((m) => m.ContactSection)
);
const Footer = dynamic(
  () => import("@/components/design-system/footer").then((m) => m.Footer)
);

export default async function PublicSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let faqsConfig: import("@/lib/faqs-store").FaqsConfig | undefined;
  try {
    faqsConfig = getFaqsConfig();
  } catch {
    faqsConfig = undefined;
  }

  let bookingConfig;
  try {
    bookingConfig = await getBookingFormConfigAsync();
  } catch {
    bookingConfig = getBookingFormConfig();
  }

  let blogConfig;
  try {
    blogConfig = getBlogSectionConfig();
  } catch {
    blogConfig = { enabled: false, hideFromNavigation: true };
  }

  const isBlogHidden = blogConfig?.enabled === false;
  const hideNav = isBlogHidden || blogConfig?.hideFromNavigation === true;

  return (
    <ContactModalProvider initialConfig={bookingConfig}>
      <div className="flex min-h-screen flex-col bg-brand-background text-brand-text">
        <Navbar hideBlogNav={hideNav} initialThemeMode={bookingConfig?.themeMode || "light"} />
        <main className="flex-1">{children}</main>
        <ClinicMapSection />
        <FaqSection initialConfig={faqsConfig} hideOnFaqPage={true} />
        <ContactSection initialConfig={bookingConfig} />
        <Footer />
      </div>
    </ContactModalProvider>
  );
}
