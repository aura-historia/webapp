// Hand-curated, not generated: French locatives ("aux Pays-Bas"). See `PlaceLocative.ts`.

/** A name's gender and number show in its head word, the first word of a compound. */
function headWord(name: string): string {
    return name.split(/[\s-]/u)[0] ?? name;
}

/**
 * French chooses the preposition by gender, number and kind of place: "en" before a feminine name
 * or any name starting with a vowel (`en Allemagne`, `en Iran`), "au" before a masculine one
 * (`au Portugal`), "aux" before a plural (`aux Îles Caïmans`), "à" before a city or a saint's name
 * (`à Saint-Martin`), and "dans le"/"dans la" before an administrative noun (`dans le canton de
 * Vaud`). Names ending in "e" are taken as feminine; the masculine exceptions are curated.
 */
export function locativeRule(name: string): string {
    if (name.startsWith("Îles ")) return `aux |î${name.slice(1)}`;
    if (name.startsWith("Île ")) return `à l’|î${name.slice(1)}`;
    if (/^Saint(e)?-/u.test(name)) return `à |${name}`;
    if (name.startsWith("Canton ")) return `dans le |c${name.slice(1)}`;
    // Proper names keep their capital (`dans la Communauté de Madrid`), common nouns do not.
    if (/^(Région|Communauté|Collectivité) /u.test(name)) return `dans la |${name}`;
    if (/^(Province|Préfecture) /u.test(name)) return `dans la |p${name.slice(1)}`;
    if (/^(Département|Territoire|District) /u.test(name)) {
        return `dans le |${name.charAt(0).toLowerCase()}${name.slice(1)}`;
    }
    if (/^[AEIOUÂÉÈÊÎÏÔŒÅ]/u.test(name)) return `en |${name}`;
    return headWord(name).endsWith("e") ? `en |${name}` : `au |${name}`;
}

/** Places the rule gets wrong; `prefix|name`. */
export const LOCATIVES: Readonly<Record<string, string>> = {
    AE: "aux |Émirats arabes unis",
    AG: "à |Antigua-et-Barbuda",
    AI: "à |Anguilla",
    AS: "aux |Samoa américaines",
    AW: "à |Aruba",
    BB: "à la |Barbade",
    BH: "à |Bahreïn",
    BM: "aux |Bermudes",
    BQ: "aux |Pays-Bas caribéens",
    BS: "aux |Bahamas",
    BZ: "au |Belize",
    CF: "en |République centrafricaine",
    CU: "à |Cuba",
    CV: "au |Cap-Vert",
    CW: "à |Curaçao",
    CY: "à |Chypre",
    DJ: "à |Djibouti",
    DM: "à la |Dominique",
    DO: "en |République dominicaine",
    FJ: "aux |Fidji",
    GB: "au |Royaume-Uni",
    GD: "à la |Grenade",
    GG: "à |Guernesey",
    GI: "à |Gibraltar",
    GU: "à |Guam",
    HK: "à |Hong Kong",
    HT: "en |Haïti",
    IO: "dans le |Territoire britannique de l’océan Indien",
    JE: "à |Jersey",
    KH: "au |Cambodge",
    KI: "aux |Kiribati",
    KM: "aux |Comores",
    MC: "à |Monaco",
    MG: "à |Madagascar",
    MO: "à |Macao",
    MS: "à |Montserrat",
    MT: "à |Malte",
    MU: "à |Maurice",
    MV: "aux |Maldives",
    MX: "au |Mexique",
    MZ: "au |Mozambique",
    NL: "aux |Pays-Bas",
    NR: "à |Nauru",
    NU: "à |Niue",
    PH: "aux |Philippines",
    PR: "à |Porto Rico",
    PS: "dans les |Territoires palestiniens",
    PW: "aux |Palaos",
    RE: "à |La Réunion",
    SC: "aux |Seychelles",
    SG: "à |Singapour",
    SL: "en |Sierra Leone",
    SM: "à |Saint-Marin",
    SR: "au |Suriname",
    ST: "à |Sao Tomé-et-Principe",
    TF: "dans les |Terres australes françaises",
    TK: "aux |Tokelau",
    TO: "aux |Tonga",
    TT: "à |Trinité-et-Tobago",
    TV: "aux |Tuvalu",
    TW: "à |Taïwan",
    US: "aux |États-Unis",
    VA: "au |Vatican",
    WF: "à |Wallis-et-Futuna",
    WS: "aux |Samoa",
    YT: "à |Mayotte",
    ZW: "au |Zimbabwe",
    "AT-5": "dans le |Land de Salzbourg",
    "AT-9": "à |Vienne",
    "DE-BE": "à |Berlin",
    "DE-BW": "au |Bade-Wurtemberg",
    "DE-HB": "à |Brême",
    "DE-HH": "à |Hambourg",
    "ES-AS": "dans les |Asturies",
    "ES-CE": "à |Ceuta",
    "ES-ML": "à |Melilla",
    "ES-PV": "au |Pays basque",
    "ES-RI": "dans la |Rioja",
    "FR-6AE": "en |Alsace",
    "FR-75C": "à |Paris",
    "FR-974": "à |La Réunion",
    "FR-976": "à |Mayotte",
    "FR-CP": "à |Clipperton",
    "FR-CVL": "dans le |Centre-Val de Loire",
    "FR-GES": "dans le |Grand Est",
    "FR-HDF": "dans les |Hauts-de-France",
    "FR-PDL": "dans les |Pays de la Loire",
    "FR-TF": "dans les |Terres australes françaises",
    "FR-WF": "à |Wallis-et-Futuna",
    "GB-WLS": "au |pays de Galles",
    "IT-57": "dans les |Marches",
    "IT-65": "dans les |Abruzzes",
    "IT-67": "au |Molise",
    "IT-75": "dans les |Pouilles",
    "NL-AW": "à |Aruba",
    "NL-BQ1": "à |Bonaire",
    "NL-BQ2": "à |Saba",
    "NL-CW": "à |Curaçao",
    "NL-SX": "à |Sint Maarten",
    "NL-UT": "dans la |province d’Utrecht",
};
