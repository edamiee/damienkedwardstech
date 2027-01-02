import { monogram } from "@/components/brand-images";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return monogram(size, 18);
}
