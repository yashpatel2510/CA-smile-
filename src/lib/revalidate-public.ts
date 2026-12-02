import { revalidatePath } from "next/cache";

/**
 * Revalidates the public website layout and pages after an admin panel mutation.
 * Safe to call in any server-side route handler; ignores errors in non-Next contexts.
 */
export function revalidatePublicSite() {
  try {
    revalidatePath("/", "layout");
  } catch (err) {
    console.warn("revalidatePublicSite warning:", err);
  }
}
