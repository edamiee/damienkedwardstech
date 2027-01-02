import { getSiteName } from "@/lib/site-content";
import { socialCard } from "@/components/brand-images";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return socialCard("AI & Data Engineering", await getSiteName(), {
    titleSize: 84,
    lineHeight: 1.05,
    domainSize: 32,
  });
}
