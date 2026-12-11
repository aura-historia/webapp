// Hand-curated, not generated: Spanish locatives ("en los Países Bajos"). See `PlaceLocative.ts`.

/**
 * "en {name}" (`en Alemania`, `en Baviera`), with the article before names that take one
 * (`en las Islas Cook`, `en la Comunidad de Madrid`, `en el cantón de Ginebra`).
 */
export function locativeRule(name: string): string {
    const head = name.split(" ")[0] ?? "";
    const named = head !== name;
    if (named && head === "Islas") return `en las |${name}`;
    if (
        named &&
        ["Isla", "República", "Región", "Comunidad", "Ciudad", "Colectividad"].includes(head)
    ) {
        return `en la |${name}`;
    }
    if (named && head === "Provincia") return `en la |p${name.slice(1)}`;
    if (named && head === "Cantón") return `en el |c${name.slice(1)}`;
    if (named && ["Principado", "Territorio", "Departamento"].includes(head))
        return `en el |${name}`;
    if (named && head === "Territorios") return `en los |${name}`;
    return `en |${name}`;
}

/** Places the rule gets wrong; `prefix|name`. */
export const LOCATIVES: Readonly<Record<string, string>> = {
    AE: "en los |Emiratos Árabes Unidos",
    BQ: "en el |Caribe neerlandés",
    EH: "en el |Sáhara Occidental",
    GB: "en el |Reino Unido",
    NL: "en los |Países Bajos",
    "ES-PV": "en el |País Vasco",
    "FR-6AE": "en |Alsacia",
    "FR-PDL": "en los |Países del Loira",
};
