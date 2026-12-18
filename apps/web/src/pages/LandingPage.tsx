import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import LandingAudiences from "@/components/landing/LandingAudiences";
import LandingCapabilities from "@/components/landing/LandingCapabilities";
import LandingCta from "@/components/landing/LandingCta";
import LandingDataLimits from "@/components/landing/LandingDataLimits";
import LandingHero from "@/components/landing/LandingHero";
import LandingProof from "@/components/landing/LandingProof";
import LandingWorkflow from "@/components/landing/LandingWorkflow";

export default function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace("#", "");
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  return (
    <main className="landing-page">
      <LandingHero />
      <LandingCapabilities />
      <LandingProof />
      <LandingWorkflow />
      <LandingAudiences />
      <LandingDataLimits />
      <LandingCta />
    </main>
  );
}
