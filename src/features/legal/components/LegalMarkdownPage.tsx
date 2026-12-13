import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import Markdown from "react-markdown";
import { cn } from "@/lib/utils.ts";
import { PROSE_MARKDOWN_COMPONENTS } from "@/components/common/ProseMarkdown.tsx";
import { splitLegalDocument } from "@/features/legal/lib/legalDocument.ts";

interface MarkdownPageProps {
    readonly titleKey: string;
    readonly localeMap: Record<string, string>;
}

const TOC_LINK_CLASS =
    "flex items-baseline gap-3 py-2 text-ink-secondary transition-colors hover:text-ink focus-visible:rounded-xs focus-ring";

export function LegalMarkdownPage({ titleKey, localeMap }: MarkdownPageProps) {
    const { t, i18n } = useTranslation();
    const { intro, body, sections } = splitLegalDocument(localeMap[i18n.language] || localeMap.en);

    const tocItems = sections.map((section) => (
        <li key={section.id} className="border-b border-line-subtle">
            <a href={`#${section.id}`} className={TOC_LINK_CLASS}>
                {section.number && (
                    <span className="w-[18px] flex-none font-mono text-tag text-ink-muted">
                        {section.number}
                    </span>
                )}
                <span>{section.title}</span>
            </a>
        </li>
    ));

    return (
        <div className="mx-auto w-full max-w-[calc(1280px+2*var(--page-gutter))] px-(--page-gutter) pt-8 pb-24 sm:pt-14 sm:pb-36">
            <header className="mb-6 flex flex-col gap-3 border-b border-line-subtle pb-6 sm:gap-4 sm:pb-9 lg:mb-14">
                <p className="font-mono text-kicker text-brass-ink uppercase sm:text-eyebrow">
                    {t("legal.eyebrow")}
                </p>
                <h1 className="font-serif text-display-section font-normal text-ink">
                    {t(titleKey)}
                </h1>
                {intro && (
                    <div className="max-w-[760px] font-sans text-lead text-ink-secondary [&_a]:underline [&_a]:decoration-line-strong [&_a]:underline-offset-3">
                        <Markdown>{intro}</Markdown>
                    </div>
                )}
            </header>

            <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
                {sections.length > 0 && (
                    <>
                        <details className="group mb-9 rounded-panel bg-surface-raised shadow-ring lg:hidden">
                            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-panel px-4 focus-ring [&::-webkit-details-marker]:hidden">
                                <span className="font-mono text-kicker text-ink uppercase">
                                    {t("legal.contents")}{" "}
                                    <span className="text-ink-muted">· {sections.length}</span>
                                </span>
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-4 text-ink-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                                    strokeWidth={1.8}
                                />
                            </summary>
                            <nav aria-label={t("legal.contents")}>
                                <ol className="mx-4 mb-2 border-t border-line-subtle text-body-sm [&_a]:min-h-11 [&_a]:py-2.5">
                                    {tocItems}
                                </ol>
                            </nav>
                        </details>

                        <nav
                            aria-label={t("legal.contents")}
                            className="sticky top-[88px] hidden flex-col gap-3 self-start lg:flex"
                        >
                            <p className="font-mono text-kicker text-ink-muted uppercase">
                                {t("legal.contents")}
                            </p>
                            <ol className="border-t border-line-subtle text-meta">{tocItems}</ol>
                        </nav>
                    </>
                )}

                <article
                    className={cn(
                        "flex max-w-[720px] min-w-0 flex-col gap-4 font-sans text-body text-ink-secondary lg:col-start-2",
                        // The closing italic paragraph of every document is its status date.
                        "[&>p:last-child]:border-t [&>p:last-child]:border-line-subtle [&>p:last-child]:pt-4 [&>p:last-child]:font-mono [&>p:last-child]:text-kicker [&>p:last-child]:text-ink-muted [&>p:last-child]:uppercase [&>p:last-child_em]:not-italic",
                        "[&>hr+p:last-child]:border-t-0 [&>hr+p:last-child]:pt-0",
                    )}
                >
                    <Markdown components={PROSE_MARKDOWN_COMPONENTS}>{body}</Markdown>
                </article>
            </div>
        </div>
    );
}
