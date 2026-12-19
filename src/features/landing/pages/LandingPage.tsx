import { CoverageSection } from "@/features/landing/components/coverage-section/CoverageSection.tsx";
import FAQSection from "@/features/landing/components/faq-section/FAQSection.tsx";
import HeroSection from "@/features/landing/components/hero-section/HeroSection.tsx";
import HowItWorksSection from "@/features/landing/components/how-it-works-section/HowItWorksSection.tsx";
import { useMovedFragmentRedirect } from "@/features/landing/hooks/useMovedFragmentRedirect.ts";
import NewsletterSection from "@/features/newsletter/components/NewsletterSection.tsx";

/**
 * The landing page, as in the design ("Landing · Slimmed"): the hero with its catalogue wall,
 * where Aura Historia searches, how it works, the questions and the closing newsletter band.
 * Pricing has its own page (`/pricing`), dealers and auction houses the partner program.
 */
export default function LandingPage() {
    useMovedFragmentRedirect();

    return (
        <div className="flex flex-col">
            <HeroSection />
            <CoverageSection />
            <HowItWorksSection />
            <FAQSection />
            <NewsletterSection />
        </div>
    );
}
