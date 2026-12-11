import React from "react";
import dynamic from "next/dynamic";
import {
  getPublicApprovedReviews,
  getReviewsStoreData,
} from "@/lib/reviews-store";
import type { Testimonial } from "@/components/ui/testimonial-v2";

const Testimonials = dynamic(
  () => import("@/components/ui/testimonial-v2").then((m) => m.TestimonialsSection)
);

interface TreatmentReviewsShowcaseProps {
  title?: string;
  defaultDark?: boolean;
}

export function TreatmentReviewsShowcase({
  title = "What Our Patients Say",
  defaultDark,
}: TreatmentReviewsShowcaseProps) {
  const storeData = getReviewsStoreData();
  const approvedReviews = getPublicApprovedReviews();
  const googleConfig = storeData.googleConfig;
  const showEmptyCard =
    googleConfig?.showEmptyReviewCard ?? storeData.showEmptyReviewCard ?? true;

  // If there are 0 reviews and admin turned off the empty state card, hide the section
  if (approvedReviews.length === 0 && !showEmptyCard) {
    return null;
  }

  // Read dark mode preference from admin review settings
  const isDarkMode =
    defaultDark !== undefined
      ? defaultDark
      : Boolean(storeData.darkMode ?? storeData.googleConfig?.darkMode ?? false);

  // Map admin-managed reviews to the animated 3-column testimonials style
  const testimonialsList: Testimonial[] = approvedReviews.map((rev) => ({
    text: rev.comment,
    name: rev.authorName,
    role: rev.treatment || "Verified Patient",
    image: rev.authorPhotoUrl || undefined,
    rating: rev.rating || 5,
    source: rev.source,
  }));

  return (
    <div id="patient-reviews" className="w-full scroll-mt-28">
      <Testimonials
        testimonialsList={testimonialsList}
        title={title}
        googleMapsUrl={googleConfig?.googleMapsUrl}
        defaultDark={isDarkMode}
        showToggle={false}
        showEmptyCard={showEmptyCard}
      />
    </div>
  );
}
