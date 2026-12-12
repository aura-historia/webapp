import type { ComponentPropsWithoutRef, JSX, ReactNode } from "react";
import type { Components } from "react-markdown";

import { getHeadingAnchor } from "@/lib/markdown/headingAnchor.ts";
import { cn } from "@/lib/utils.ts";

type MarkdownProps<T extends keyof JSX.IntrinsicElements> = ComponentPropsWithoutRef<T> & {
    readonly node?: unknown;
};

function HeadingNumber({ children }: { readonly children: ReactNode }) {
    return (
        <span className="flex-none font-mono text-label text-brass-ink sm:text-eyebrow">
            {children}
        </span>
    );
}

function textOf(children: ReactNode): string {
    if (typeof children === "string" || typeof children === "number") return String(children);
    if (Array.isArray(children)) return children.map(textOf).join("");
    return "";
}

/**
 * `react-markdown` components for long-form documents in a 720px measure: the legal pages and the
 * careers roles. A numbered `##` heading ("1. Controller") sets its number apart in brass mono and
 * is anchored `section-1`; an unnumbered one is anchored by its slug.
 */
export const PROSE_MARKDOWN_COMPONENTS: Components = {
    h1: ({ node, ...props }: MarkdownProps<"h2">) => <h2 {...props} />,
    h2: ({ node, children, className, ...props }: MarkdownProps<"h2">) => {
        const anchor = getHeadingAnchor(textOf(children));
        return (
            <h2
                {...props}
                id={anchor.id}
                className={cn(
                    "mb-1 flex items-baseline gap-3 font-serif text-title-lg text-ink sm:mb-2",
                    className,
                )}
            >
                {anchor.number && <HeadingNumber>{anchor.number}</HeadingNumber>}
                <span>{anchor.number ? anchor.title : children}</span>
            </h2>
        );
    },
    h3: ({ node, children, className, ...props }: MarkdownProps<"h3">) => {
        const anchor = getHeadingAnchor(textOf(children), false);
        return (
            <h3
                {...props}
                className={cn(
                    "mt-2 flex items-baseline gap-3 font-serif text-question font-normal text-ink",
                    className,
                )}
            >
                {anchor.number && <HeadingNumber>{anchor.number}</HeadingNumber>}
                <span>{anchor.number ? anchor.title : children}</span>
            </h3>
        );
    },
    h4: ({ node, className, ...props }: MarkdownProps<"h4">) => (
        <h4 {...props} className={cn("mt-1 font-sans text-body font-medium text-ink", className)} />
    ),
    p: ({ node, className, ...props }: MarkdownProps<"p">) => (
        <p {...props} className={cn("wrap-break-word", className)} />
    ),
    a: ({ node, className, ...props }: MarkdownProps<"a">) => (
        <a
            {...props}
            className={cn(
                "underline decoration-line-strong underline-offset-3 transition-colors wrap-anywhere hover:text-brass-ink hover:decoration-current focus-visible:rounded-xs focus-ring",
                className,
            )}
        />
    ),
    strong: ({ node, className, ...props }: MarkdownProps<"strong">) => (
        <strong {...props} className={cn("font-medium text-ink", className)} />
    ),
    ul: ({ node, className, ...props }: MarkdownProps<"ul">) => (
        <ul {...props} className={cn("flex flex-col gap-1.5", className)} />
    ),
    li: ({ node, className, ...props }: MarkdownProps<"li">) => (
        <li
            {...props}
            className={cn(
                "relative pl-[22px] before:absolute before:top-[0.8em] before:left-1 before:h-px before:w-2 before:bg-ink-muted",
                className,
            )}
        />
    ),
    blockquote: ({ node, className, ...props }: MarkdownProps<"blockquote">) => (
        <blockquote
            {...props}
            className={cn(
                "rounded-panel bg-surface-raised p-5 text-body-sm text-ink shadow-ring sm:p-6",
                className,
            )}
        />
    ),
    hr: ({ node, className, ...props }: MarkdownProps<"hr">) => (
        <hr {...props} className={cn("my-6 border-line-subtle sm:my-9", className)} />
    ),
};
