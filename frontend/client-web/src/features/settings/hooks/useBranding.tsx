import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { request } from "@/lib/api-client";

export interface Branding {
  logo: string | null;
  businessName: string;
}

interface BrandingContextValue {
  branding: Branding;
  refreshBranding: () => Promise<void>;
}

const DEFAULT_BRANDING: Branding = {
  logo: null,
  businessName: "Agrivet Supply Co.",
};

const BrandingContext = createContext<BrandingContextValue | null>(null);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<Branding>(DEFAULT_BRANDING);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await request<{ branding: Branding }>("/settings/branding");
      setBranding({
        logo: res.branding.logo ?? null,
        businessName: res.branding.businessName || DEFAULT_BRANDING.businessName,
      });
    } catch {
      // Keep default/fallback branding on failure.
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  const value = useMemo(() => ({ branding, refreshBranding }), [branding, refreshBranding]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error("useBranding must be used within BrandingProvider");
  return ctx;
}
