// Hand-curated, not generated: Spanish locatives ("en los Países Bajos"). See `PlaceLocative.ts`.

/**
 * "en {name}" (`en Alemania`, `en Baviera`), with the article before names that take one
 * (`en las Islas Cook`, `en la Comunidad de Madrid`, `en el cantón de Ginebra`).
 */
export function locativeRule(name: string): string {
    if (/^Islas /u.test(name)) return `en las |${name}`;
    if (/^Isla /u.test(name)) return `en la |${name}`;
    if (/^(República|Región|Comunidad|Ciudad|Colectividad) /u.test(name)) return `en la |${name}`;
    if (/^Provincia /u.test(name)) return `en la |p${name.slice(1)}`;
    if (/^Cantón /u.test(name)) return `en el |c${name.slice(1)}`;
    if (/^(Principado|Territorio|Departamento) /u.test(name)) return `en el |${name}`;
    if (/^Territorios /u.test(name)) return `en los |${name}`;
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
