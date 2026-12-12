/**
 * A Markdown file with a frontmatter block: the fields between the opening and closing `---`
 * lines, and the Markdown after them.
 *
 * The frontmatter is a small YAML subset, enough for a role description and nothing more:
 *
 * - `key: value`: a string; surrounding single or double quotes are removed
 * - `key: [one, two]`: a list of strings
 * - `key:` followed by `  - name: value` items, each continued by `    name: value` lines: a list
 *   of string records
 * - `#` at the start of a line, or after a space, starts a comment
 *
 * Anything else throws, so a typo in a content file fails the build and its tests instead of
 * reaching the page.
 */

export type FrontmatterValue = string | readonly string[] | readonly Record<string, string>[];

export interface MarkdownWithFrontmatter {
    readonly data: Readonly<Record<string, FrontmatterValue>>;
    readonly body: string;
}

const FENCE = /^---\s*$/;
const KEY_VALUE = /^([A-Za-z][\w-]*):(?:\s+(.*))?$/;
const LIST_ITEM = /^ {2}- ([A-Za-z][\w-]*):\s+(.*)$/;
const ITEM_FIELD = /^ {4}([A-Za-z][\w-]*):\s+(.*)$/;

function stripComment(line: string): string {
    const match = /(^|\s)#/.exec(line);
    return (match ? line.slice(0, match.index) : line).trimEnd();
}

function unquote(value: string): string {
    const trimmed = value.trim();
    const quote = trimmed[0];
    if ((quote === '"' || quote === "'") && trimmed.endsWith(quote) && trimmed.length > 1) {
        return trimmed.slice(1, -1);
    }
    return trimmed;
}

function parseScalarOrList(value: string): string | string[] {
    const trimmed = value.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        const inner = trimmed.slice(1, -1).trim();
        return inner === "" ? [] : inner.split(",").map(unquote);
    }
    return unquote(trimmed);
}

export function parseFrontmatter(source: string, fileName = "file"): MarkdownWithFrontmatter {
    const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
    if (!FENCE.test(lines[0] ?? "")) {
        throw new Error(`${fileName}: missing the opening --- of its frontmatter`);
    }
    const close = lines.findIndex((line, index) => index > 0 && FENCE.test(line));
    if (close === -1) {
        throw new Error(`${fileName}: missing the closing --- of its frontmatter`);
    }

    const data: Record<string, FrontmatterValue> = {};
    let records: Record<string, string>[] | undefined;

    for (const [offset, rawLine] of lines.slice(1, close).entries()) {
        const line = stripComment(rawLine);
        if (line.trim() === "") continue;
        const where = `${fileName}:${offset + 2}`;

        const item = LIST_ITEM.exec(line);
        if (item) {
            if (!records) throw new Error(`${where}: a list item without a key above it`);
            records.push({ [item[1]]: unquote(item[2]) });
            continue;
        }

        const field = ITEM_FIELD.exec(line);
        if (field) {
            const current = records?.at(-1);
            if (!current) throw new Error(`${where}: an indented field outside a list item`);
            current[field[1]] = unquote(field[2]);
            continue;
        }

        const pair = KEY_VALUE.exec(line);
        if (!pair) throw new Error(`${where}: cannot read "${rawLine.trim()}"`);
        const [, key, value] = pair;
        if (key in data) throw new Error(`${where}: "${key}" is set twice`);
        if (value === undefined || value.trim() === "") {
            records = [];
            data[key] = records;
        } else {
            records = undefined;
            data[key] = parseScalarOrList(value);
        }
    }

    return {
        data,
        body: lines
            .slice(close + 1)
            .join("\n")
            .trim(),
    };
}
