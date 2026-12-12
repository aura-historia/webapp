import { z } from "zod";

import { parseFrontmatter } from "@/features/careers/lib/frontmatter.ts";

/** The schema.org `employmentType` values Google Jobs reads. */
export const EMPLOYMENT_TYPES = [
    "FULL_TIME",
    "PART_TIME",
    "CONTRACTOR",
    "TEMPORARY",
    "INTERN",
    "VOLUNTEER",
    "PER_DIEM",
    "OTHER",
] as const;

/**
 * The frontmatter of a role file. Fields the reader sees are written in the file's language; `slug`,
 * `status`, the dates, `employmentType`, `workplace`, `applicantCountries`, `applyEmail` and the job
 * board URLs are the same
 * in every language (a test checks it).
 */
const careerRoleSchema = z
    .object({
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        /** `closed` takes the role off the index and out of search; its page stays. */
        status: z.enum(["open", "closed"]),
        /** The page heading; `*…*` marks the italic close. */
        title: z.string().min(1),
        kicker: z.string().min(1),
        summary: z.string().min(1),
        tags: z.array(z.string().min(1)).max(3).default([]),
        datePosted: z.iso.date(),
        validThrough: z.iso.date(),
        employmentType: z.enum(EMPLOYMENT_TYPES),
        /** Only `remote` roles are offered as telecommuting (fully remote) in the structured data. */
        workplace: z.enum(["remote", "hybrid", "onsite"]),
        /**
         * ISO 3166-1 alpha-2 codes of the countries applicants may work from; at least one for a
         * `remote` role, as Google Jobs requires for telecommuting.
         */
        applicantCountries: z.array(z.string().regex(/^[A-Z]{2}$/)).default([]),
        location: z.string().min(1).optional(),
        hours: z.string().min(1).optional(),
        start: z.string().min(1).optional(),
        compensation: z.string().min(1).optional(),
        languages: z.string().min(1).optional(),
        contact: z.string().min(1).optional(),
        applyEmail: z.email(),
        postedOn: z
            .array(z.object({ label: z.string().min(1), url: z.url({ protocol: /^https$/ }) }))
            .default([]),
    })
    .strict()
    .refine((role) => role.workplace !== "remote" || role.applicantCountries.length > 0, {
        message: "a remote role names at least one applicant country",
        path: ["applicantCountries"],
    });

export type CareerRoleFields = z.infer<typeof careerRoleSchema>;

export interface CareerRole extends CareerRoleFields {
    /** The role description in Markdown, after the frontmatter. */
    readonly body: string;
}

/** The fields of the facts card, in the order it shows them. */
export const CAREER_ROLE_FACTS = [
    "location",
    "hours",
    "start",
    "compensation",
    "languages",
] as const satisfies readonly (keyof CareerRoleFields)[];

/** Reads and validates one role file; throws with the file name on any mistake. */
export function parseCareerRole(source: string, fileName: string): CareerRole {
    const { data, body } = parseFrontmatter(source, fileName);
    const result = careerRoleSchema.safeParse(data);
    if (!result.success) {
        const problems = result.error.issues
            .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
            .join("; ");
        throw new Error(`${fileName}: ${problems}`);
    }
    if (result.data.validThrough < result.data.datePosted) {
        throw new Error(`${fileName}: validThrough is before datePosted`);
    }
    return { ...result.data, body };
}

/** The title without its Markdown emphasis, for the tab title, the mail subject and JSON-LD. */
export function plainRoleTitle(title: string): string {
    return title.replace(/[*_]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * A `yyyy-MM-dd` day as a date in `language`, in UTC so server and browser print the same day.
 * `style` "medium" for the mono date lines ("31 Mar 2027"), "long" for the card ("31 March 2027").
 * English is written the British way, like the rest of the site's English copy.
 */
export function formatRoleDay(day: string, language: string, style: "medium" | "long"): string {
    const [year, month, date] = day.split("-").map(Number);
    return new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
        dateStyle: style,
        timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, date)));
}

/** A role with its dates written out in the page language. */
export interface DatedCareerRole extends CareerRole {
    readonly dates: {
        /** "12 Dec 2026", for the mono date line. */
        readonly posted: string;
        /** "31 Mar 2027", for the mono date lines and the index row. */
        readonly deadline: string;
        /** "31 March 2027", for the facts card and running text. */
        readonly deadlineLong: string;
    };
}

/**
 * The role with its dates formatted, for a route loader. The loader's result is serialized into
 * the page, so the browser shows the server's strings and never formats a date itself: two ICU
 * versions can spell a month differently ("Sep", "Sept").
 */
export function withRoleDates(role: CareerRole, language: string): DatedCareerRole {
    return {
        ...role,
        dates: {
            posted: formatRoleDay(role.datePosted, language, "medium"),
            deadline: formatRoleDay(role.validThrough, language, "medium"),
            deadlineLong: formatRoleDay(role.validThrough, language, "long"),
        },
    };
}
