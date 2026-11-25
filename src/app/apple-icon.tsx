import { brandIcon } from "@/lib/brand-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS memotong sudut sendiri, jadi ikon dibuat kotak penuh.
export default function AppleIcon() {
  return brandIcon(180, { rounded: false });
}
