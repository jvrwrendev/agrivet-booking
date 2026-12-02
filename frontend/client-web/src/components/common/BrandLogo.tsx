import defaultLogoUrl from "@/assets/logo/main-logo.webp";
import { cn } from "@/lib/utils";
import { useBranding } from "@/features/settings/hooks/useBranding";

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

/**
 * Brand mark. Uses the configured business logo when available, otherwise the
 * default Agrivet logo. `object-contain` keeps the full logo visible.
 */
export function BrandLogo({
  className,
  alt,
}: BrandLogoProps) {
  const { branding } = useBranding();
  const logoSrc = branding.logo || defaultLogoUrl;
  const logoAlt = alt ?? branding.businessName ?? "Agrivet Supply Co.";

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        className
      )}
    >
      <img src={logoSrc} alt={logoAlt} className="h-full w-full object-contain" />
    </span>
  );
}
