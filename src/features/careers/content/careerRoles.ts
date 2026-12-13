import { type CareerRole, parseCareerRole } from "@/features/careers/lib/careerRole.ts";

/**
 * Every role file: `./<slug>/<slug>-<language>.md`, one folder per role and one file per language.
 * Adding a role is adding a folder (and its page to `STATIC_PAGES`); see "Careers" in
 * `docs/design-guidelines.md`.
 */
const modules = import.meta.glob("./*/*.md", {
    eager: true,
    query: "?raw",
    import: "default",
});

const FILE_PATH = /^\.\/([^/]+)\/([^/]+)-([a-z]{2})\.md$/;

function readRoles(): ReadonlyMap<string, Readonly<Record<string, CareerRole>>> {
    const roles = new Map<string, Record<string, CareerRole>>();
    for (const [path, source] of Object.entries(modules)) {
        const match = FILE_PATH.exec(path);
        if (!match || match[1] !== match[2]) {
            throw new Error(`${path}: role files are named <slug>/<slug>-<language>.md`);
        }
        const [, folder, , language] = match;
        const role = parseCareerRole(source as string, path);
        if (role.slug !== folder) {
            throw new Error(`${path}: slug "${role.slug}" does not match its folder "${folder}"`);
        }
        const byLanguage = roles.get(folder) ?? {};
        byLanguage[language] = role;
        roles.set(folder, byLanguage);
    }
    return roles;
}

/** Each role by slug, then by language. */
export const CAREER_ROLES = readRoles();

/** The role in `language`, or in English when that language is missing; `undefined` if unknown. */
export function getCareerRole(slug: string, language: string): CareerRole | undefined {
    const byLanguage = CAREER_ROLES.get(slug);
    return byLanguage?.[language] ?? byLanguage?.en;
}

/** The open roles among `roles`, newest first; slug order breaks a tie. */
export function openRolesNewestFirst(roles: readonly (CareerRole | undefined)[]): CareerRole[] {
    return roles
        .filter((role): role is CareerRole => role?.status === "open")
        .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.slug.localeCompare(b.slug));
}

/** The open roles in `language`, newest first. */
export function listOpenCareerRoles(language: string): CareerRole[] {
    return openRolesNewestFirst(
        [...CAREER_ROLES.keys()].map((slug) => getCareerRole(slug, language)),
    );
}
