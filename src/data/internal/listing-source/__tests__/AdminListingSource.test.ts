import { describe, expect, it } from "vitest";
import type { ListingSourceData, ListingSourceSearchSummaryData } from "@/client";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { mapPublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import {
    buildCreateAdminListingSourceData,
    buildUpdateAdminListingSourceData,
    createDefaultConfiguration,
    defaultUpdateConfigurations,
    isOptionalPlatformTechnology,
    mapToAdminListingSourceDetail,
    mapToAdminListingSourcePage,
    mapToAdminListingSourceSearchQuery,
    mapToListingSourceReference,
    type AdminListingSourceDetail,
    type AdminListingSourceSummary,
} from "../AdminListingSource.ts";

const summaryDto: ListingSourceSearchSummaryData = {
    listingSourceId: "ls_01SOURCE",
    listingSourceSlugId: "antique-house",
    name: "Antique House",
    listingSourceType: "DEALER",
    operator: {
        partyId: "party_01",
        partySlugId: "antique-house",
        name: "Antique House Ltd",
        partner: false,
    },
    ingestionMethods: ["WEB_CRAWL", "SHOPIFY", "WOOCOMMERCE", "PARTNER_API"],
    presentation: { url: "https://antique.example", image: "https://antique.example/image.jpg" },
    referralConfiguration: { type: "PARTNERIZE", camref: "ref-01" } as const,
    lifecycle: "ACTIVE",
    created: "2026-09-01T10:00:00.000Z",
    updated: "2026-09-02T11:00:00.000Z",
};

const detailDto: ListingSourceData = {
    listingSourceId: "ls_01SOURCE",
    listingSourceSlugId: "antique-house",
    name: "Antique House",
    listingSourceType: "DEALER",
    operator: {
        partyId: "party_01",
        partySlugId: "antique-house",
        name: "Antique House Ltd",
        partner: false,
    },
    ingestionMethods: ["WEB_CRAWL", "SHOPIFY", "WOOCOMMERCE", "PARTNER_API"],
    url: "https://antique.example",
    image: "https://antique.example/image.jpg",
    lifecycle: "ACTIVE",
    version: 3,
    created: "2026-09-01T10:00:00.000Z",
    updated: "2026-09-02T11:00:00.000Z",
};

const detail: AdminListingSourceDetail = mapToAdminListingSourceDetail(detailDto);

describe("admin ListingSource mapping and request builders", () => {
    it("maps supported admin filters and returns the opaque cursor unchanged", () => {
        expect(
            mapToAdminListingSourceSearchQuery(
                {
                    query: " Antique ",
                    name: " House ",
                    listingSourceId: " ls_01SOURCE ",
                    listingSourceSlugId: " antique-house ",
                    operatorPartyId: " party_01 ",
                    listingSourceType: "AUCTION_HOUSE",
                    ingestionMethod: "SHOPIFY",
                    platformTechnology: " bigcommerce ",
                    country: "DE" as CountryCode,
                    sort: "updated",
                    order: "desc",
                },
                "opaque/cursor+1",
            ),
        ).toEqual({
            size: 25,
            query: "Antique",
            name: "House",
            listingSourceId: "ls_01SOURCE",
            listingSourceSlugId: "antique-house",
            operatorPartyId: "party_01",
            listingSourceType: "AUCTION_HOUSE",
            ingestionMethod: "SHOPIFY",
            platformTechnology: "BIGCOMMERCE",
            country: "DE",
            sort: "updated",
            order: "desc",
            searchAfter: "opaque/cursor+1",
        });
        expect(mapToAdminListingSourceSearchQuery({ platformTechnology: " " })).toEqual({
            size: 25,
        });
    });

    it("maps a recorded platform technology and leaves an absent one absent", () => {
        expect(
            mapToAdminListingSourcePage({
                items: [{ ...summaryDto, platformTechnology: "SHOPWARE" }],
                size: 1,
            }).items[0]?.platformTechnology,
        ).toBe("SHOPWARE");
        expect(
            mapToAdminListingSourceDetail({ ...detailDto, platformTechnology: "SHOPIFY" })
                .platformTechnology,
        ).toBe("SHOPIFY");
        expect(Object.hasOwn(detail, "platformTechnology")).toBe(false);
    });

    it("accepts empty or well-formed platform codes in any ASCII case", () => {
        for (const value of ["", " ", "SHOPIFY", " shopware ", "MY_SHOP_2", "X".repeat(64)]) {
            expect(isOptionalPlatformTechnology(value)).toBe(true);
        }
        for (const value of [
            "2SHOP",
            "SHOP-WARE",
            "SHOP__WARE",
            "_SHOP",
            "SHOP_",
            "X".repeat(65),
        ]) {
            expect(isOptionalPlatformTechnology(value)).toBe(false);
        }
    });

    it("maps distinct search and detail DTOs without manufacturing private configuration", () => {
        const page = mapToAdminListingSourcePage({ items: [summaryDto], size: 1, total: 8 });
        expect(page.items[0]).toMatchObject({
            listingSourceId: "ls_01SOURCE",
            presentation: {
                url: "https://antique.example",
                image: "https://antique.example/image.jpg",
            },
            referralConfiguration: { type: "PARTNERIZE", camref: "ref-01" },
        } satisfies Partial<AdminListingSourceSummary>);
        expect(page.items[0]?.created).toBeInstanceOf(Date);
        expect(detail).toMatchObject({
            listingSourceId: "ls_01SOURCE",
            operator: { partyId: "party_01" },
            presentation: { url: "https://antique.example" },
        });
        expect(Object.hasOwn(detail, "referralConfiguration")).toBe(false);
        expect(Object.hasOwn(detail, "ingestionConfiguration")).toBe(false);
    });

    it("keeps ingestion details and write-only secrets out of public source models", () => {
        const publicDtoWithUnexpectedPrivateFields = {
            listingSourceId: "ls_public",
            listingSourceSlugId: "public-source",
            name: "Public Source",
            type: "DEALER" as const,
            operator: { name: "Public Operator", partner: false },
            url: "https://public.example",
            image: "https://public.example/image.jpg",
            ingestionConfiguration: [{ type: "WOOCOMMERCE", webhookSecret: "never-render" }],
            referralConfiguration: { type: "PARTNERIZE", camref: "public-campaign" },
        };
        const mapped = mapPublicListingSource(publicDtoWithUnexpectedPrivateFields);
        expect(mapped).toEqual({
            listingSourceId: "ls_public",
            slugId: "public-source",
            name: "Public Source",
            type: "DEALER",
            operatorName: "Public Operator",
            partner: false,
            image: "https://public.example/image.jpg",
            url: "https://public.example",
        });
        expect(JSON.stringify(mapped)).not.toContain("never-render");
        expect(mapped).not.toHaveProperty("ingestionConfiguration");
        expect(mapped).not.toHaveProperty("referralConfiguration");
    });

    it("builds create configuration variants and both operator choices", () => {
        const base = {
            name: " Source ",
            operatorType: "NEW" as const,
            operatorPartyId: "",
            operatorName: " New Operator ",
            operatorPhone: " ",
            operatorEmail: " contact@example.test ",
            configurations: [
                { ...createDefaultConfiguration("WEB_CRAWL"), fallbackCurrency: " EUR " },
                {
                    ...createDefaultConfiguration("SHOPIFY"),
                    domain: " store.example ",
                    currency: "USD",
                    language: "en",
                },
                {
                    ...createDefaultConfiguration("WOOCOMMERCE"),
                    webhookSecret: " write-only-value ",
                },
                { ...createDefaultConfiguration("PARTNER_API") },
            ],
            url: " https://source.example ",
            image: " ",
            platformTechnology: " bigcommerce ",
            listingSourceType: "DEALER" as const,
            partnerizeCamref: " ref-01 ",
        };
        expect(buildCreateAdminListingSourceData(base)).toEqual({
            name: "Source",
            listingSourceType: "DEALER",
            operator: {
                type: "NEW",
                name: "New Operator",
                email: "contact@example.test",
            },
            platformTechnology: "BIGCOMMERCE",
            ingestionConfiguration: [
                { type: "WEB_CRAWL", fallbackCurrency: "EUR" },
                { type: "SHOPIFY", domain: "store.example", currency: "USD", language: "en" },
                { type: "WOOCOMMERCE", webhookSecret: "write-only-value" },
                { type: "PARTNER_API" },
            ],
            url: "https://source.example",
            referralConfiguration: { type: "PARTNERIZE", camref: "ref-01" },
        });
        expect(
            buildCreateAdminListingSourceData({
                ...base,
                operatorType: "EXISTING",
                operatorPartyId: " party_02 ",
                configurations: [createDefaultConfiguration("PARTNER_API")],
            }).operator,
        ).toEqual({ type: "EXISTING", partyId: "party_02" });
    });

    it("creates a source with no ingestion methods when no configuration is selected", () => {
        expect(
            buildCreateAdminListingSourceData({
                name: " Empty Source ",
                operatorType: "EXISTING",
                operatorPartyId: " party_02 ",
                operatorName: "",
                operatorPhone: "",
                operatorEmail: "",
                configurations: [],
                url: "",
                image: "",
                platformTechnology: "",
                listingSourceType: "DEALER" as const,
                partnerizeCamref: "",
            }),
        ).toEqual({
            name: "Empty Source",
            listingSourceType: "DEALER",
            operator: { type: "EXISTING", partyId: "party_02" },
            ingestionConfiguration: [],
        });
    });

    it("omits unseen configuration by default and preserves a blank WooCommerce secret", () => {
        const values = {
            name: "Renamed Source",
            url: detail.presentation.url ?? "",
            image: "",
            referralAction: "KEEP" as const,
            platformTechnology: "",
            listingSourceType: "DEALER" as const,
            partnerizeCamref: "",
            replaceIngestionConfiguration: false,
            configurations: defaultUpdateConfigurations(detail.ingestionMethods),
        };
        expect(buildUpdateAdminListingSourceData(detail, values)).toEqual({
            name: "Renamed Source",
            image: null,
        });
        const replacement = {
            ...values,
            replaceIngestionConfiguration: true,
            configurations: defaultUpdateConfigurations(detail.ingestionMethods).map(
                (configuration) =>
                    configuration.ingestionMethod === "SHOPIFY"
                        ? { ...configuration, domain: "store.example" }
                        : configuration,
            ),
        };
        expect(
            buildUpdateAdminListingSourceData(detail, replacement).ingestionConfiguration,
        ).toEqual([
            { type: "WEB_CRAWL" },
            { type: "SHOPIFY", domain: "store.example" },
            { type: "WOOCOMMERCE" },
            { type: "PARTNER_API" },
        ]);
        expect(
            JSON.stringify(buildUpdateAdminListingSourceData(detail, replacement)),
        ).not.toContain("webhookSecret");
    });

    it("maps the source type and sends it on update only when reclassified", () => {
        expect(detail.listingSourceType).toBe("DEALER");
        expect(
            mapToAdminListingSourcePage({ items: [summaryDto], size: 1 }).items[0],
        ).toHaveProperty("listingSourceType", "DEALER");
        const values = {
            name: detail.name,
            listingSourceType: "DEALER" as const,
            platformTechnology: "",
            url: detail.presentation.url ?? "",
            image: detail.presentation.image ?? "",
            referralAction: "KEEP" as const,
            partnerizeCamref: "",
            replaceIngestionConfiguration: false,
            configurations: defaultUpdateConfigurations(detail.ingestionMethods),
        };

        expect(buildUpdateAdminListingSourceData(detail, values)).toEqual({});
        expect(
            buildUpdateAdminListingSourceData(detail, {
                ...values,
                listingSourceType: "AUCTION_PLATFORM",
            }),
        ).toEqual({ listingSourceType: "AUCTION_PLATFORM" });
    });

    it("preserves, replaces or clears the platform technology on update", () => {
        const recorded = { ...detail, platformTechnology: "SHOPIFY" };
        const values = {
            name: recorded.name,
            platformTechnology: "SHOPIFY",
            url: recorded.presentation.url ?? "",
            image: recorded.presentation.image ?? "",
            referralAction: "KEEP" as const,
            listingSourceType: "DEALER" as const,
            partnerizeCamref: "",
            replaceIngestionConfiguration: false,
            configurations: defaultUpdateConfigurations(recorded.ingestionMethods),
        };

        expect(buildUpdateAdminListingSourceData(recorded, values)).toEqual({});
        expect(
            buildUpdateAdminListingSourceData(recorded, {
                ...values,
                platformTechnology: " woocommerce ",
            }),
        ).toEqual({ platformTechnology: "WOOCOMMERCE" });
        expect(
            buildUpdateAdminListingSourceData(recorded, { ...values, platformTechnology: "" }),
        ).toEqual({ platformTechnology: null });
        expect(
            buildUpdateAdminListingSourceData(detail, { ...values, platformTechnology: "" }),
        ).not.toHaveProperty("platformTechnology");
    });

    it("only clears nullable values on explicit request and never includes a slug or operator in update", () => {
        const updateValues = {
            name: "Renamed Source",
            url: "",
            image: "",
            referralAction: "CLEAR" as const,
            platformTechnology: "",
            listingSourceType: "DEALER" as const,
            partnerizeCamref: "",
            replaceIngestionConfiguration: false,
            configurations: defaultUpdateConfigurations(detail.ingestionMethods),
        };
        expect(buildUpdateAdminListingSourceData(detail, updateValues)).toEqual({
            name: "Renamed Source",
            url: null,
            image: null,
            referralConfiguration: null,
        });
        expect(buildUpdateAdminListingSourceData(detail, updateValues)).not.toHaveProperty(
            "listingSourceSlugId",
        );
        expect(buildUpdateAdminListingSourceData(detail, updateValues)).not.toHaveProperty(
            "operator",
        );
    });

    describe("replacing the ingestion configuration", () => {
        const replacement = (
            source: AdminListingSourceDetail,
            configurations: ReturnType<typeof defaultUpdateConfigurations>,
        ) =>
            buildUpdateAdminListingSourceData(source, {
                name: source.name,
                url: source.presentation.url ?? "",
                image: source.presentation.image ?? "",
                referralAction: "KEEP",
                platformTechnology: "",
                listingSourceType: "DEALER" as const,
                partnerizeCamref: "",
                replaceIngestionConfiguration: true,
                configurations,
            });
        const withMethods = (
            ingestionMethods: AdminListingSourceDetail["ingestionMethods"],
        ): AdminListingSourceDetail => ({ ...detail, ingestionMethods });

        it("lets a replacement swap, add or drop methods, so a source can gain WEB_CRAWL", () => {
            expect(
                replacement(withMethods(["SHOPIFY"]), defaultUpdateConfigurations(["WEB_CRAWL"]))
                    .ingestionConfiguration,
            ).toEqual([{ type: "WEB_CRAWL" }]);
            expect(
                replacement(withMethods([]), [
                    { ...defaultUpdateConfigurations(["WEB_CRAWL"])[0], fallbackCurrency: "eur" },
                ]).ingestionConfiguration,
            ).toEqual([{ type: "WEB_CRAWL", fallbackCurrency: "EUR" }]);
            expect(
                replacement(
                    withMethods(["WEB_CRAWL"]),
                    defaultUpdateConfigurations(["WEB_CRAWL", "PARTNER_API"]),
                ).ingestionConfiguration,
            ).toEqual([{ type: "WEB_CRAWL" }, { type: "PARTNER_API" }]);
        });

        it("sends an empty list to remove every ingestion method", () => {
            expect(replacement(withMethods(["WEB_CRAWL"]), []).ingestionConfiguration).toEqual([]);
        });

        it("requires a secret only for a WooCommerce method the source does not have yet", () => {
            const [woo] = defaultUpdateConfigurations(["WOOCOMMERCE"]);
            expect(() => replacement(withMethods(["WEB_CRAWL"]), [woo])).toThrow(
                "A WooCommerce webhook secret is required when adding the method",
            );
            expect(
                replacement(withMethods(["WEB_CRAWL"]), [{ ...woo, webhookSecret: " s3cret " }])
                    .ingestionConfiguration,
            ).toEqual([{ type: "WOOCOMMERCE", webhookSecret: "s3cret" }]);
            // A stored secret is kept by omission.
            expect(replacement(withMethods(["WOOCOMMERCE"]), [woo]).ingestionConfiguration).toEqual(
                [{ type: "WOOCOMMERCE" }],
            );
        });

        it("rejects a repeated method", () => {
            expect(() =>
                replacement(
                    withMethods(["WEB_CRAWL"]),
                    defaultUpdateConfigurations(["WEB_CRAWL", "WEB_CRAWL"]),
                ),
            ).toThrow("Replacement configurations must not repeat an ingestion method");
        });

        it("leaves the configuration untouched unless replacement is requested", () => {
            expect(
                buildUpdateAdminListingSourceData(withMethods(["WEB_CRAWL"]), {
                    name: detail.name,
                    url: detail.presentation.url ?? "",
                    image: detail.presentation.image ?? "",
                    referralAction: "KEEP",
                    platformTechnology: "",
                    listingSourceType: "DEALER" as const,
                    partnerizeCamref: "",
                    replaceIngestionConfiguration: false,
                    configurations: defaultUpdateConfigurations(["SHOPIFY"]),
                }),
            ).toEqual({});
        });
    });

    it("maps mutation references without pretending they are full source details", () => {
        const reference = mapToListingSourceReference({
            listingSourceId: "ls_02SOURCE",
            listingSourceSlugId: "immutable-name",
        });
        expect(reference).toEqual({
            listingSourceId: "ls_02SOURCE",
            listingSourceSlugId: "immutable-name",
        });
        expect(Object.hasOwn(reference, "operator")).toBe(false);
    });

    describe("currency configuration", () => {
        const createBase = {
            name: "Source",
            operatorType: "EXISTING" as const,
            operatorPartyId: "party_01",
            operatorName: "",
            operatorPhone: "",
            operatorEmail: "",
            url: "",
            image: "",
            platformTechnology: "",
            listingSourceType: "DEALER" as const,
            partnerizeCamref: "",
        };
        const allMethods = ["WEB_CRAWL", "SHOPIFY", "WOOCOMMERCE"] as const;
        const multiMethodDetail: AdminListingSourceDetail = {
            ...detail,
            ingestionMethods: [...allMethods],
        };

        function createConfigurations(currencies: readonly [string, string, string]) {
            return [
                {
                    ...createDefaultConfiguration("WEB_CRAWL"),
                    fallbackCurrency: currencies[0],
                },
                {
                    ...createDefaultConfiguration("SHOPIFY"),
                    domain: "store.example",
                    currency: currencies[1],
                },
                {
                    ...createDefaultConfiguration("WOOCOMMERCE"),
                    webhookSecret: "secret",
                    currency: currencies[2],
                },
            ];
        }

        const emptyUpdateFields = {
            fallbackCurrency: "",
            domain: "",
            currency: "",
            language: "",
            webhookSecret: "",
        };

        function updateValues(currencies: readonly [string, string, string]) {
            return {
                name: detail.name,
                url: detail.presentation.url ?? "",
                image: "",
                referralAction: "KEEP" as const,
                platformTechnology: "",
                listingSourceType: "DEALER" as const,
                partnerizeCamref: "",
                replaceIngestionConfiguration: true,
                configurations: [
                    {
                        ...emptyUpdateFields,
                        ingestionMethod: "WEB_CRAWL" as const,
                        fallbackCurrency: currencies[0],
                    },
                    {
                        ...emptyUpdateFields,
                        ingestionMethod: "SHOPIFY" as const,
                        domain: "store.example",
                        currency: currencies[1],
                    },
                    {
                        ...emptyUpdateFields,
                        ingestionMethod: "WOOCOMMERCE" as const,
                        currency: currencies[2],
                    },
                ],
            };
        }

        it("preserves newly supported codes in create configurations", () => {
            expect(
                buildCreateAdminListingSourceData({
                    ...createBase,
                    configurations: createConfigurations(["SEK", "KRW", "ZAR"]),
                }).ingestionConfiguration,
            ).toEqual([
                { type: "WEB_CRAWL", fallbackCurrency: "SEK" },
                { type: "SHOPIFY", domain: "store.example", currency: "KRW" },
                { type: "WOOCOMMERCE", webhookSecret: "secret", currency: "ZAR" },
            ]);
        });

        it("preserves newly supported codes in update configurations", () => {
            expect(
                buildUpdateAdminListingSourceData(
                    multiMethodDetail,
                    updateValues(["SEK", "KRW", "ZAR"]),
                ).ingestionConfiguration,
            ).toEqual([
                { type: "WEB_CRAWL", fallbackCurrency: "SEK" },
                { type: "SHOPIFY", domain: "store.example", currency: "KRW" },
                { type: "WOOCOMMERCE", currency: "ZAR" },
            ]);
        });

        it("canonicalises lowercase padded codes on create and update", () => {
            expect(
                buildCreateAdminListingSourceData({
                    ...createBase,
                    configurations: createConfigurations([" sek ", " krw", "zar "]),
                }).ingestionConfiguration,
            ).toEqual([
                { type: "WEB_CRAWL", fallbackCurrency: "SEK" },
                { type: "SHOPIFY", domain: "store.example", currency: "KRW" },
                { type: "WOOCOMMERCE", webhookSecret: "secret", currency: "ZAR" },
            ]);
            expect(
                buildUpdateAdminListingSourceData(
                    multiMethodDetail,
                    updateValues([" sek ", " krw", "zar "]),
                ).ingestionConfiguration,
            ).toEqual([
                { type: "WEB_CRAWL", fallbackCurrency: "SEK" },
                { type: "SHOPIFY", domain: "store.example", currency: "KRW" },
                { type: "WOOCOMMERCE", currency: "ZAR" },
            ]);
        });

        it("omits empty or blank currencies on create and update", () => {
            const created = buildCreateAdminListingSourceData({
                ...createBase,
                configurations: createConfigurations(["", " ", ""]),
            }).ingestionConfiguration;
            const updated = buildUpdateAdminListingSourceData(
                multiMethodDetail,
                updateValues([" ", "", " "]),
            ).ingestionConfiguration;
            for (const configuration of [...created, ...(updated ?? [])]) {
                expect(configuration).not.toHaveProperty("currency");
                expect(configuration).not.toHaveProperty("fallbackCurrency");
            }
        });

        it.each([0, 1, 2])(
            "rejects an unsupported code in configuration %i instead of coercing it to EUR",
            (index) => {
                const currencies: [string, string, string] = ["SEK", "KRW", "ZAR"];
                currencies[index] = "XYZ";
                expect(() =>
                    buildCreateAdminListingSourceData({
                        ...createBase,
                        configurations: createConfigurations(currencies),
                    }),
                ).toThrow("Unsupported listing source currency: XYZ");
                expect(() =>
                    buildUpdateAdminListingSourceData(multiMethodDetail, updateValues(currencies)),
                ).toThrow("Unsupported listing source currency: XYZ");
            },
        );
    });
});
