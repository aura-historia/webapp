import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useId, useState } from "react";
import { useHiddenUntilFound } from "@/hooks/common/useHiddenUntilFound.ts";
import { Trans, useTranslation } from "react-i18next";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { HEADLINE_COMPONENTS, SectionHeading } from "@/components/common/SectionHeading.tsx";
import { PARTNER_PROGRAM_FRAGMENTS } from "@/features/partner/partner-program/config/partnerProgramFragments.ts";
import { cn } from "@/lib/utils.ts";
import { StatusDot } from "@/components/ui/status-mark.tsx";

/**
 * The shift from search to agents, in five sourced figures. Each figure, claim and source label is
 * localised; the link always goes to the primary source. Re-check the figures before changing copy.
 */
const SHIFT_FIGURES = [
    {
        key: "search",
        href: "https://www.pewresearch.org/short-reads/2025/07/22/google-users-are-less-likely-to-click-on-links-when-an-ai-summary-appears-in-the-results/",
    },
    {
        key: "answers",
        href: "https://www.pewresearch.org/chart/a-majority-of-americans-say-they-read-ai-summaries-at-the-top-of-search-results/",
    },
    {
        key: "assistants",
        href: "https://www.pewresearch.org/internet/2026/06/17/americans-and-ai-2026-chatbots-smart-devices-and-views-on-impact/",
    },
    {
        key: "buying",
        href: "https://www.bain.com/insights/winning-over-the-customer-in-the-age-of-ai-a-new-horizon-for-luxury/",
        lead: true,
    },
    {
        key: "collecting",
        href: "https://www.ubs.com/global/en/media/display-page-ndp/en-20261008-art-basel-ubs-survey.html",
    },
] as const;

/** How each figure was measured, keyed to the figures it describes. */
const SHIFT_NOTES = [
    { key: "search", figures: "01" },
    { key: "survey2026", figures: "02–03" },
    { key: "buying", figures: "04" },
    { key: "collecting", figures: "05" },
] as const;

/** Ways a listing can be found today. */
const ROUTES = ["aura", "engines", "assistants"] as const;

interface AssistantApp {
    readonly id: string;
    /** The product name, shown untranslated; `null` for Google, whose product name is localised. */
    readonly name: string | null;
    /** The assistant's owner and the directory our app is listed in, shown untranslated. */
    readonly maker: string;
    /** Published in the assistant's own directory, rather than still in development. */
    readonly available: boolean;
    /** The app's public directory listing; Muse lists connectors only inside its own app. */
    readonly href?: string;
}

/**
 * Our own apps for named assistants: those published in the assistant's directory first, then those
 * still in development, each group in alphabetical order. Names only: none of these owners allows its
 * logo without prior approval.
 */
const ASSISTANT_APPS: readonly AssistantApp[] = [
    {
        id: "chatgpt",
        name: "ChatGPT",
        maker: "OpenAI · Plugins",
        available: true,
        href: "https://chatgpt.com/plugins/plugin_asdk_app_6af43ac294708191b7a6d11b087f823b",
    },
    {
        id: "claude",
        name: "Claude",
        maker: "Anthropic · Connectors",
        available: true,
        href: "https://claude.ai/directory/aura-historia",
    },
    { id: "muse", name: "Muse", maker: "Meta · Connectors", available: true },
    { id: "google", name: null, maker: "Google · Connected Apps", available: false },
    { id: "grok", name: "Grok", maker: "xAI", available: false },
];

const SOURCE_LINK_CLASS = cn(
    "inline-flex min-h-11 items-center gap-2 self-start font-mono text-label text-ink uppercase transition-colors hover:text-brass",
    "focus-ring",
);

function AvailableTag({ className }: { readonly className?: string }) {
    const { t } = useTranslation();

    return (
        <span
            className={cn(
                "inline-flex items-center gap-2 self-start justify-self-start rounded-sm px-[9px] py-[5px] font-mono text-legend whitespace-nowrap text-ink uppercase shadow-[inset_0_0_0_1px_var(--line-strong)]",
                className,
            )}
        >
            <StatusDot tone="live" size="sm" />
            {t("partnerProgram.discovery.routes.status")}
        </span>
    );
}

/** An app's status: a solid frame with a live dot once published, a dashed frame with a hollow one before. */
function AppStatusTag({ available }: { readonly available: boolean }) {
    const { t } = useTranslation();

    return (
        <span
            className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-[7px] py-1 font-mono text-legend whitespace-nowrap uppercase sm:gap-2 sm:px-2",
                available
                    ? "border-line-strong text-ink"
                    : "border-dashed border-line-strong text-ink-secondary",
            )}
        >
            <StatusDot tone={available ? "live" : "hollow"} size="sm" />
            {t(
                available
                    ? "partnerProgram.discovery.apps.available"
                    : "partnerProgram.discovery.apps.status",
            )}
        </span>
    );
}

/** The five figures under a ruled top line, then how each was measured. */
function ShiftFigures() {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-4 sm:gap-6">
            <div className="flex max-w-[860px] flex-col gap-3">
                <p className="font-mono text-kicker text-ink-muted uppercase">
                    {t("partnerProgram.discovery.shift.label")}
                </p>
                <p className="font-serif text-title-lg text-balance [&_em]:text-brass-light [&_em]:italic">
                    <Trans
                        i18nKey="partnerProgram.discovery.shift.title"
                        components={HEADLINE_COMPONENTS}
                    />
                </p>
            </div>
            <ol className="grid grid-cols-1 border-t border-ink sm:grid-cols-2 lg:grid-cols-5">
                {SHIFT_FIGURES.map((figure, index) => (
                    <li
                        key={figure.key}
                        className={cn(
                            "grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 border-b border-line pt-[18px] pb-1.5 sm:flex sm:flex-col sm:gap-2.5 sm:pt-6 sm:pr-5 sm:pb-4 lg:border-b-0 lg:pb-2",
                            index > 0 && "lg:border-l lg:pl-5",
                        )}
                    >
                        <span
                            className={cn(
                                "font-serif text-display-section sm:order-2",
                                "lead" in figure && "text-brass-light",
                            )}
                        >
                            {t(`partnerProgram.discovery.shift.items.${figure.key}.value`)}
                        </span>
                        <div className="flex min-w-0 flex-col gap-1.5 sm:contents">
                            <span className="font-mono text-label text-brass-ink uppercase sm:order-1">
                                {String(index + 1).padStart(2, "0")} ·{" "}
                                {t(`partnerProgram.discovery.shift.items.${figure.key}.stage`)}
                            </span>
                            <p className="text-body-sm text-ink-secondary sm:order-3">
                                {t(`partnerProgram.discovery.shift.items.${figure.key}.claim`)}
                            </p>
                            <a
                                href={figure.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cn(SOURCE_LINK_CLASS, "sm:order-4 sm:mt-auto")}
                            >
                                {t(`partnerProgram.discovery.shift.items.${figure.key}.source`)}
                                <ArrowUpRight
                                    aria-hidden="true"
                                    className="size-[13px] shrink-0"
                                    strokeWidth={1.8}
                                />
                                <span className="sr-only">
                                    {t("partnerProgram.integrations.newTab")}
                                </span>
                            </a>
                        </div>
                    </li>
                ))}
            </ol>
            <ol
                aria-label={t("partnerProgram.discovery.shift.notesLabel")}
                className="grid grid-cols-1 gap-x-7 gap-y-1.5 text-meta text-ink-muted md:grid-cols-2"
            >
                {SHIFT_NOTES.map((note) => (
                    <li
                        key={note.key}
                        className="grid grid-cols-[48px_minmax(0,1fr)] sm:grid-cols-[52px_minmax(0,1fr)]"
                    >
                        <span className="font-mono tracking-[0.08em]">{note.figures}</span>
                        <span>{t(`partnerProgram.discovery.shift.notes.${note.key}`)}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

/** What works today: three ruled routes, each marked available; the AI route explains its plumbing on request. */
function DiscoveryRoutes() {
    const { t } = useTranslation();
    const detailId = useId();
    const [detailOpen, setDetailOpen] = useState(false);
    const detailRef = useHiddenUntilFound<HTMLDivElement>({
        collapsed: !detailOpen,
        onFound: () => setDetailOpen(true),
    });

    return (
        <div className="flex flex-col gap-4 sm:gap-5">
            <p className="font-mono text-kicker text-ink-muted uppercase">
                {t("partnerProgram.discovery.routes.label")}
            </p>
            <ol className="border-t border-ink">
                {ROUTES.map((route, index) => (
                    <li
                        key={route}
                        className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3 gap-y-2.5 border-b border-line pt-5 pb-6 sm:grid-cols-[48px_minmax(0,1fr)_auto] sm:gap-x-5 sm:gap-y-3 sm:py-7"
                    >
                        <span
                            aria-hidden="true"
                            className="col-start-1 row-start-1 pt-1.5 font-mono text-eyebrow text-brass-ink sm:pt-2"
                        >
                            {String(index + 1).padStart(2, "0")}
                        </span>
                        <h3 className="col-start-2 font-serif text-question font-normal sm:text-title-md">
                            {t(`partnerProgram.discovery.routes.items.${route}.title`)}
                        </h3>
                        <AvailableTag className="col-start-2 sm:col-start-3 sm:row-start-1 sm:mt-1" />
                        <p className="col-start-2 max-w-[520px] text-body text-ink-secondary">
                            {t(`partnerProgram.discovery.routes.items.${route}.description`)}
                        </p>
                        {route === "assistants" && (
                            <div className="col-start-2 flex flex-col">
                                <button
                                    type="button"
                                    aria-expanded={detailOpen}
                                    aria-controls={detailId}
                                    onClick={() => setDetailOpen((open) => !open)}
                                    className={cn(
                                        "inline-flex min-h-11 items-center gap-2 self-start text-body-sm font-medium text-ink transition-colors hover:text-brass",
                                        "focus-ring",
                                    )}
                                >
                                    {t("partnerProgram.discovery.routes.detailToggle")}
                                    <span aria-hidden="true" className="text-body-lg font-light">
                                        {detailOpen ? "−" : "+"}
                                    </span>
                                </button>
                                {/* The unstyled wrapper hides, so a collapsed panel draws no gap, padding or ring. */}
                                <div
                                    ref={detailRef}
                                    id={detailId}
                                    role="region"
                                    aria-label={t("partnerProgram.discovery.routes.detailLabel")}
                                    hidden={!detailOpen}
                                >
                                    <div className="mt-2.5 flex max-w-[560px] flex-col gap-1.5 rounded-lg px-4 py-3.5 shadow-field">
                                        <p className="font-mono text-label text-ink-muted uppercase">
                                            {t("partnerProgram.discovery.routes.detailLabel")}
                                        </p>
                                        <p className="text-body-sm text-ink-secondary">
                                            {t("partnerProgram.discovery.routes.detail")}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
}

/** Our own apps inside named assistants, each marked available or in development, names only. */
function AssistantApps() {
    const { t } = useTranslation();
    const labelId = useId();

    return (
        <div className="flex flex-col gap-4 sm:gap-5">
            <p id={labelId} className="font-mono text-kicker text-ink-muted uppercase">
                {t("partnerProgram.discovery.apps.label")}
            </p>
            <p className="text-body text-ink-secondary">
                {t("partnerProgram.discovery.apps.intro")}
            </p>
            <ul aria-labelledby={labelId} className="border-t border-ink">
                {ASSISTANT_APPS.map((app) => {
                    const name = app.name ?? t("partnerProgram.discovery.apps.google");

                    return (
                        <li
                            key={app.id}
                            className="flex items-center justify-between gap-3 border-b border-line py-4 sm:gap-4 sm:py-[18px]"
                        >
                            <span className="flex min-w-0 flex-col gap-1">
                                {app.href ? (
                                    <a
                                        href={app.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={cn(
                                            "inline-flex items-center gap-2 self-start font-serif text-question text-ink transition-colors hover:text-brass sm:text-title-sm",
                                            "focus-ring",
                                        )}
                                    >
                                        {name}
                                        <ArrowUpRight
                                            aria-hidden="true"
                                            className="size-[13px] shrink-0"
                                            strokeWidth={1.8}
                                        />
                                        <span className="sr-only">
                                            {t("partnerProgram.integrations.newTab")}
                                        </span>
                                    </a>
                                ) : (
                                    <span className="font-serif text-question sm:text-title-sm">
                                        {name}
                                    </span>
                                )}
                                <span className="font-mono text-label text-ink-muted uppercase">
                                    {app.maker}
                                </span>
                            </span>
                            <AppStatusTag available={app.available} />
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/**
 * II — Search is changing: why being listed matters as discovery moves from result lists to AI answers
 * and assistants. Sourced figures, what works today, our apps in assistants (published or in
 * development), and the plain caveat that third parties decide what they show. Buyers still buy in
 * the partner's own shop.
 */
export default function PartnerDiscoverySection() {
    const { t } = useTranslation();

    return (
        <LandingSection
            ground="ink"
            id={PARTNER_PROGRAM_FRAGMENTS.discovery}
            labelledBy="partner-discovery-heading"
            containerClassName="flex flex-col gap-9 sm:gap-14"
        >
            <div className="grid items-end gap-4 sm:gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[clamp(40px,6vw,96px)]">
                <SectionHeading
                    id="partner-discovery-heading"
                    onInk
                    eyebrow={`II — ${t("partnerProgram.discovery.eyebrow")}`}
                    title={
                        <Trans
                            i18nKey="partnerProgram.discovery.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                />
                <p className="max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                    {t("partnerProgram.discovery.subtitle")}
                </p>
            </div>

            <ShiftFigures />

            <div className="grid grid-cols-1 items-start gap-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-[clamp(40px,5vw,80px)]">
                <DiscoveryRoutes />
                <AssistantApps />
            </div>

            <p className="max-w-[880px] text-meta text-ink-muted">
                {t("partnerProgram.discovery.disclaimer")}
            </p>

            <div className="flex flex-col gap-3.5 border-t border-line pt-7 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-7 sm:pt-9">
                <div className="flex max-w-[640px] flex-col gap-2.5">
                    <h3 className="font-serif text-title-lg font-normal [&_em]:text-brass-light [&_em]:italic">
                        <Trans
                            i18nKey="partnerProgram.discovery.closing.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    </h3>
                    <p className="text-body text-ink-secondary">
                        {t("partnerProgram.discovery.closing.body")}
                    </p>
                </div>
                <div className="mt-1.5 flex flex-col gap-2.5 sm:mt-0 sm:flex-row sm:flex-wrap sm:gap-3">
                    <a
                        href={`#${PARTNER_PROGRAM_FRAGMENTS.apply}`}
                        data-theme="light"
                        className={cn(
                            "inline-flex h-[50px] items-center justify-center gap-2.5 rounded-pill bg-surface px-6 text-body font-medium text-ink transition-opacity hover:opacity-90",
                            "focus-ring",
                        )}
                    >
                        {t("partnerProgram.discovery.closing.apply")}
                        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                    </a>
                    <a
                        href={`#${PARTNER_PROGRAM_FRAGMENTS.integrations}`}
                        className={cn(
                            "inline-flex h-[50px] items-center justify-center rounded-pill px-6 text-body text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] transition-shadow hover:shadow-[inset_0_0_0_1px_var(--ink)]",
                            "focus-ring",
                        )}
                    >
                        {t("partnerProgram.discovery.closing.connect")}
                    </a>
                </div>
            </div>
        </LandingSection>
    );
}
