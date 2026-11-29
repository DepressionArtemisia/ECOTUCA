"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { canonicalOrigin } from "@/lib/seo";

const containerId = "GTM-MHMWKVTK";
const preferenceKey = "ecotuca:analytics";
const measuredPages = new Set(["/", "/sobre", "/como-funciona", "/roteiros", "/faq", "/contato", "/privacidade", "/termos", "/creditos-imagens", "/sitemap"]);
const advertisingDisabled = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } as const;

type Preference = "allow" | "decline";
type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

function tagContext() {
  const tagWindow = window as TagWindow;
  const dataLayer = tagWindow.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- Google Tag uses the arguments object as its command entry.
  tagWindow.gtag ??= function () { dataLayer.push(arguments); };
  return { dataLayer, gtag: tagWindow.gtag };
}

function updateConsent(allow: boolean) {
  const { gtag } = tagContext();
  gtag("consent", "update", { ...advertisingDisabled, analytics_storage: allow ? "granted" : "denied" });
}

function startTagManager() {
  if (document.getElementById(containerId)) {
    updateConsent(true);
    return;
  }

  const { dataLayer, gtag } = tagContext();
  gtag("consent", "default", { ...advertisingDisabled, analytics_storage: "granted" });
  dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

  const script = document.createElement("script");
  script.id = containerId;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${containerId}`;
  document.head.append(script);
}

export function AnalyticsPreferences() {
  const pathname = usePathname();
  const [officialSite, setOfficialSite] = useState(false);
  const [preference, setPreference] = useState<Preference | null>(null);
  const [editing, setEditing] = useState(false);
  const eligible = officialSite && measuredPages.has(pathname);

  useEffect(() => {
    if (window.location.origin !== canonicalOrigin) return;
    const loadPreference = () => {
      try {
        const saved = localStorage.getItem(preferenceKey);
        setPreference(saved === "allow" || saved === "decline" ? saved : null);
      } catch {
        setPreference(null);
      }
    };
    setOfficialSite(true);
    loadPreference();
    window.addEventListener("storage", loadPreference);
    return () => window.removeEventListener("storage", loadPreference);
  }, []);

  useEffect(() => {
    if (eligible && preference === "allow") startTagManager();
    return () => {
      if (document.getElementById(containerId)) updateConsent(false);
    };
  }, [eligible, preference]);

  function choose(value: Preference) {
    try { localStorage.setItem(preferenceKey, value); } catch {}
    setPreference(value);
    setEditing(false);
  }

  if (!eligible) return null;

  return (
    <div id="preferencias-analytics" className="site-container mt-6 text-sm">
      {preference !== null && !editing ? (
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setEditing(true)}>Preferências de privacidade</button>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/20 p-4">
          <p className="max-w-xl text-[#e8d9d4]">Com sua permissão, usamos o Google Analytics para entender como as páginas públicas são acessadas.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonVariants({ variant: "outline", className: "border-white/50 text-white hover:text-brand-brown" })} onClick={() => choose("decline")}>Recusar</button>
            <button type="button" className={buttonVariants({ variant: "primary" })} onClick={() => choose("allow")}>Permitir analytics</button>
          </div>
        </div>
      )}
    </div>
  );
}
