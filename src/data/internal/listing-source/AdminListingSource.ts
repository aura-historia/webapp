import type {
    AdminSearchListingSourcesData,
    CreateListingIngestionConfigurationDataWritable,
    CreateListingSourceDataWritable,
    ListingIngestionMethodData,
    ListingSourceData,
    ListingSourceLifecycleChangeData,
    ListingSourceLifecycleData,
    ListingSourceListingJobData,
    ListingSourceOperatorInputData,
    ListingSourceWithdrawalData,
    ListingSourceReferenceData,
    ListingSourceSearchCollectionData,
    ListingSourceSearchSummaryData,
    ReferralConfigurationData,
    SortListingSourceFieldData,
    UpdateListingIngestionConfigurationDataWritable,
    UpdateListingSourceDataWritable,
} from "@/client";
import { type Currency, toSupportedCurrency } from "@/data/internal/common/Currency.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceType } from "@/data/internal/listing-source/ListingSourceType.ts";

export const ADMIN_LISTING_SOURCE_INGESTION_METHODS = [
    "WEB_CRAWL",
    "SHOPIFY",
    "WOOCOMMERCE",
    "PARTNER_API",
] as const satisfies readonly ListingIngestionMethodData[];

export const ADMIN_LISTING_SOURCE_SORT_FIELDS = [
    "name",
    "slug",
    "created",
    "updated",
] as const satisfies readonly SortListingSourceFieldData[];

/** Established platform codes offered as suggestions; any well-formed code is accepted. */
export const ADMIN_LISTING_SOURCE_PLATFORM_SUGGESTIONS = [
    "SHOPIFY",
    "WOOCOMMERCE",
    "BIGCOMMERCE",
    "SHOPWARE",
] as const;

const PLATFORM_TECHNOLOGY_PATTERN = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const PLATFORM_TECHNOLOGY_MAX_LENGTH = 64;

/** Trims and upper-cases ASCII letters; codes are SCREAMING_SNAKE_CASE, so case carries no meaning. */
export function normalizePlatformTechnology(value: string): string {
    return value.trim().replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

/** Whether `value`, once normalized, is empty or a well-formed platform code. */
export function isOptionalPlatformTechnology(value: string): boolean {
    const code = normalizePlatformTechnology(value);
    return (
        code === "" ||
        (code.length <= PLATFORM_TECHNOLOGY_MAX_LENGTH && PLATFORM_TECHNOLOGY_PATTERN.test(code))
    );
}

export const ADMIN_LISTING_SOURCE_LIFECYCLES = [
    "ACTIVE",
    "WITHDRAWN",
] as const satisfies readonly ListingSourceLifecycleData[];

export type AdminListingSourceSortField = (typeof ADMIN_LISTING_SOURCE_SORT_FIELDS)[number];
/** Whether the source is listed; a withdrawn source is hidden publicly and refused by ingestion. */
export type AdminListingSourceLifecycle = ListingSourceLifecycleData;

/** The decision that withdrew a source. IDs are plain identifiers that may name deleted records. */
export type AdminListingSourceWithdrawal = {
    readonly reason: ListingSourceWithdrawalData["reason"];
    /** Present exactly for `CONTENT_NOTICE`. */
    readonly contentNoticeId?: string;
    readonly withdrawnAt: Date;
    /** The deciding administrator's user ID. */
    readonly withdrawnBy: string;
};

/** Progress of the background job that withdraws or restores a source's listings. */
export type AdminListingSourceListingJob = {
    readonly action: ListingSourceListingJobData["action"];
    readonly state: ListingSourceListingJobData["state"];
    readonly processed: number;
    readonly changed: number;
    /** Omitted while `PENDING`. */
    readonly total?: number;
    readonly failedAttempts: number;
    readonly scheduledAt: Date;
    readonly completedAt?: Date;
};

export type AdminListingSourceLifecycleChange = {
    readonly listingSourceId: string;
    readonly lifecycle: AdminListingSourceLifecycle;
    /** The version the next lifecycle command expects. */
    readonly expectedVersion: number;
    readonly outcome: ListingSourceLifecycleChangeData["outcome"];
};
export type AdminListingSourceSortOrder = "asc" | "desc";

export type AdminListingSourceSummary = {
    readonly listingSourceId: string;
    readonly listingSourceSlugId: string;
    readonly name: string;
    /** Primary sales model; descriptive only, independent of ingestion. */
    readonly listingSourceType: ListingSourceType;
    readonly operator: {
        readonly partyId: string;
        readonly partySlugId: string;
        readonly name: string;
    };
    readonly ingestionMethods: readonly ListingIngestionMethodData[];
    /** Descriptive admin metadata, independent of ingestion; absent when none is recorded. */
    readonly platformTechnology?: string;
    readonly presentation: {
        readonly url?: string;
        readonly image?: string;
    };
    readonly referralConfiguration?: ReferralConfigurationData | null;
    readonly lifecycle: AdminListingSourceLifecycle;
    readonly created: Date;
    readonly updated: Date;
};

/** Detail deliberately contains only fields returned by the admin detail endpoint. */
export type AdminListingSourceDetail = Omit<AdminListingSourceSummary, "referralConfiguration"> & {
    /** Present exactly while the source is withdrawn. */
    readonly withdrawal?: AdminListingSourceWithdrawal;
    /** The job of the latest withdrawal or reinstatement; omitted before the first withdrawal. */
    readonly listingJob?: AdminListingSourceListingJob;
    /** The `expectedVersion` of the withdraw and reinstate commands. */
    readonly version: number;
};

export type AdminListingSourcePage = {
    readonly items: readonly AdminListingSourceSummary[];
    /** Opaque cursor; pass it back unchanged with the same filters and sort. */
    readonly searchAfter?: string;
    readonly total?: number;
};

export type AdminListingSourceFilters = {
    readonly query?: string;
    readonly name?: string;
    readonly listingSourceId?: string;
    readonly listingSourceSlugId?: string;
    readonly operatorPartyId?: string;
    readonly listingSourceType?: ListingSourceType;
    readonly ingestionMethod?: ListingIngestionMethodData;
    readonly platformTechnology?: string;
    /** Where the source is located: its default location's country (backend decides). */
    readonly country?: CountryCode;
    readonly lifecycle?: AdminListingSourceLifecycle;
    readonly sort?: AdminListingSourceSortField;
    readonly order?: AdminListingSourceSortOrder;
};

export type AdminListingSourceSearchQuery = NonNullable<AdminSearchListingSourcesData["query"]>;
export const ADMIN_LISTING_SOURCE_PAGE_SIZE = 25;

function optionalTrimmed(value: string | undefined): string | undefined {
    const trimmed = value?.trim();
    return trimmed || undefined;
}

export function mapToAdminListingSourceSearchQuery(
    filters: AdminListingSourceFilters,
    searchAfter?: string,
    size = ADMIN_LISTING_SOURCE_PAGE_SIZE,
): AdminListingSourceSearchQuery {
    const query: AdminListingSourceSearchQuery = { size };
    const textQuery = optionalTrimmed(filters.query);
    const name = optionalTrimmed(filters.name);
    const listingSourceId = optionalTrimmed(filters.listingSourceId);
    const listingSourceSlugId = optionalTrimmed(filters.listingSourceSlugId);
    const operatorPartyId = optionalTrimmed(filters.operatorPartyId);
    if (textQuery) query.query = textQuery;
    if (name) query.name = name;
    if (listingSourceId) query.listingSourceId = listingSourceId;
    if (listingSourceSlugId) query.listingSourceSlugId = listingSourceSlugId;
    if (operatorPartyId) query.operatorPartyId = operatorPartyId;
    if (filters.listingSourceType) query.listingSourceType = filters.listingSourceType;
    if (filters.ingestionMethod) query.ingestionMethod = filters.ingestionMethod;
    const platformTechnology = normalizePlatformTechnology(filters.platformTechnology ?? "");
    if (platformTechnology) query.platformTechnology = platformTechnology;
    if (filters.country) query.country = filters.country;
    if (filters.lifecycle) query.lifecycle = filters.lifecycle;
    if (filters.sort && filters.order) {
        query.sort = filters.sort;
        query.order = filters.order;
    }
    if (searchAfter) query.searchAfter = searchAfter;
    return query;
}

function mapOperator(
    operator: ListingSourceSearchSummaryData["operator"] | ListingSourceData["operator"],
) {
    return {
        partyId: operator.partyId,
        partySlugId: operator.partySlugId,
        name: operator.name,
    };
}

function mapPresentation(presentation: ListingSourceSearchSummaryData["presentation"]) {
    return {
        ...(presentation.url ? { url: presentation.url } : {}),
        ...(presentation.image ? { image: presentation.image } : {}),
    };
}

export function mapToAdminListingSourceSummary(
    data: ListingSourceSearchSummaryData,
): AdminListingSourceSummary {
    return {
        listingSourceId: data.listingSourceId,
        listingSourceSlugId: data.listingSourceSlugId,
        name: data.name,
        listingSourceType: data.listingSourceType,
        operator: mapOperator(data.operator),
        ingestionMethods: data.ingestionMethods,
        ...(data.platformTechnology ? { platformTechnology: data.platformTechnology } : {}),
        presentation: mapPresentation(data.presentation),
        ...(Object.hasOwn(data, "referralConfiguration")
            ? { referralConfiguration: data.referralConfiguration }
            : {}),
        lifecycle: data.lifecycle,
        created: new Date(data.created),
        updated: new Date(data.updated),
    };
}

export function mapToAdminListingSourceListingJob(
    data: ListingSourceListingJobData,
): AdminListingSourceListingJob {
    return {
        action: data.action,
        state: data.state,
        processed: data.processed,
        changed: data.changed,
        ...(typeof data.total === "number" ? { total: data.total } : {}),
        failedAttempts: data.failedAttempts,
        scheduledAt: new Date(data.scheduledAt),
        ...(data.completedAt ? { completedAt: new Date(data.completedAt) } : {}),
    };
}

function mapWithdrawal(data: ListingSourceWithdrawalData): AdminListingSourceWithdrawal {
    return {
        reason: data.reason,
        ...(data.reason === "CONTENT_NOTICE" && data.contentNoticeId
            ? { contentNoticeId: data.contentNoticeId }
            : {}),
        withdrawnAt: new Date(data.withdrawnAt),
        withdrawnBy: data.withdrawnBy,
    };
}

export function mapToAdminListingSourceLifecycleChange(
    data: ListingSourceLifecycleChangeData,
): AdminListingSourceLifecycleChange {
    return {
        listingSourceId: data.listingSourceId,
        lifecycle: data.lifecycle,
        expectedVersion: data.expectedVersion,
        outcome: data.outcome,
    };
}

export function mapToAdminListingSourcePage(
    data: ListingSourceSearchCollectionData,
): AdminListingSourcePage {
    return {
        items: data.items.map(mapToAdminListingSourceSummary),
        ...(data.searchAfter ? { searchAfter: data.searchAfter } : {}),
        ...(typeof data.total === "number" ? { total: data.total } : {}),
    };
}

export function mapToAdminListingSourceDetail(data: ListingSourceData): AdminListingSourceDetail {
    return {
        listingSourceId: data.listingSourceId,
        listingSourceSlugId: data.listingSourceSlugId,
        name: data.name,
        listingSourceType: data.listingSourceType,
        operator: mapOperator(data.operator),
        ingestionMethods: data.ingestionMethods,
        ...(data.platformTechnology ? { platformTechnology: data.platformTechnology } : {}),
        presentation: {
            ...(data.url ? { url: data.url } : {}),
            ...(data.image ? { image: data.image } : {}),
        },
        lifecycle: data.lifecycle,
        ...(data.withdrawal ? { withdrawal: mapWithdrawal(data.withdrawal) } : {}),
        ...(data.listingJob
            ? { listingJob: mapToAdminListingSourceListingJob(data.listingJob) }
            : {}),
        version: data.version,
        created: new Date(data.created),
        updated: new Date(data.updated),
    };
}

export function mapToListingSourceReference(data: ListingSourceReferenceData) {
    return {
        listingSourceId: data.listingSourceId,
        listingSourceSlugId: data.listingSourceSlugId,
    };
}

export type AdminListingSourceConfigurationFields = {
    readonly type: "WEB_CRAWL" | "SHOPIFY" | "WOOCOMMERCE" | "PARTNER_API";
    readonly fallbackCurrency: string;
    readonly domain: string;
    readonly currency: string;
    readonly language: string;
    readonly webhookSecret: string;
};

export type AdminListingSourceCreateValues = {
    readonly name: string;
    readonly listingSourceType: ListingSourceType;
    readonly operatorType: "EXISTING" | "NEW";
    readonly operatorPartyId: string;
    readonly operatorName: string;
    readonly operatorPhone: string;
    readonly operatorEmail: string;
    readonly platformTechnology: string;
    readonly configurations: readonly AdminListingSourceConfigurationFields[];
    readonly url: string;
    readonly image: string;
    readonly partnerizeCamref: string;
};

export type AdminListingSourceUpdateConfigurationFields = {
    readonly ingestionMethod: ListingIngestionMethodData;
    readonly fallbackCurrency: string;
    readonly domain: string;
    readonly currency: string;
    readonly language: string;
    /** Always write-only; empty input means preserve an existing WooCommerce secret. */
    readonly webhookSecret: string;
};

export type AdminListingSourceUpdateValues = {
    readonly name: string;
    readonly listingSourceType: ListingSourceType;
    readonly platformTechnology: string;
    readonly url: string;
    readonly image: string;
    readonly referralAction: "KEEP" | "SET" | "CLEAR";
    readonly partnerizeCamref: string;
    readonly replaceIngestionConfiguration: boolean;
    readonly configurations: readonly AdminListingSourceUpdateConfigurationFields[];
};

export function createDefaultConfiguration(
    type: AdminListingSourceConfigurationFields["type"] = "WEB_CRAWL",
): AdminListingSourceConfigurationFields {
    return {
        type,
        fallbackCurrency: "",
        domain: "",
        currency: "",
        language: "",
        webhookSecret: "",
    };
}

function optionalValue(value: string): string | undefined {
    return value.trim() || undefined;
}

/** Empty input stays omitted; supported codes are canonicalised; anything else is rejected. */
function optionalCurrencyValue(value: string): Currency | undefined {
    const trimmed = optionalValue(value);
    if (trimmed === undefined) return undefined;
    const currency = toSupportedCurrency(trimmed);
    if (!currency) throw new Error(`Unsupported listing source currency: ${trimmed}`);
    return currency;
}

function mapCreateConfiguration(
    configuration: AdminListingSourceConfigurationFields,
): CreateListingIngestionConfigurationDataWritable {
    if (configuration.type === "WEB_CRAWL") {
        const fallbackCurrency = optionalCurrencyValue(configuration.fallbackCurrency);
        return { type: "WEB_CRAWL", ...(fallbackCurrency ? { fallbackCurrency } : {}) };
    }
    if (configuration.type === "SHOPIFY") {
        const currency = optionalCurrencyValue(configuration.currency);
        return {
            type: "SHOPIFY",
            domain: configuration.domain.trim(),
            ...(currency ? { currency } : {}),
            ...(optionalValue(configuration.language)
                ? { language: optionalValue(configuration.language) }
                : {}),
        };
    }
    if (configuration.type === "WOOCOMMERCE") {
        const currency = optionalCurrencyValue(configuration.currency);
        return {
            type: "WOOCOMMERCE",
            webhookSecret: configuration.webhookSecret.trim(),
            ...(currency ? { currency } : {}),
            ...(optionalValue(configuration.language)
                ? { language: optionalValue(configuration.language) }
                : {}),
        };
    }
    return { type: "PARTNER_API" };
}

export function buildCreateAdminListingSourceData(
    values: AdminListingSourceCreateValues,
): CreateListingSourceDataWritable {
    const operator: ListingSourceOperatorInputData =
        values.operatorType === "EXISTING"
            ? { type: "EXISTING", partyId: values.operatorPartyId.trim() }
            : {
                  type: "NEW",
                  name: values.operatorName.trim(),
                  ...(optionalValue(values.operatorPhone)
                      ? { phone: optionalValue(values.operatorPhone) }
                      : {}),
                  ...(optionalValue(values.operatorEmail)
                      ? { email: optionalValue(values.operatorEmail) }
                      : {}),
              };
    const camref = optionalValue(values.partnerizeCamref);
    const platformTechnology = normalizePlatformTechnology(values.platformTechnology);
    return {
        name: values.name.trim(),
        listingSourceType: values.listingSourceType,
        operator,
        ...(platformTechnology ? { platformTechnology } : {}),
        ingestionConfiguration: values.configurations.map(mapCreateConfiguration),
        ...(optionalValue(values.url) ? { url: optionalValue(values.url) } : {}),
        ...(optionalValue(values.image) ? { image: optionalValue(values.image) } : {}),
        ...(camref ? { referralConfiguration: { type: "PARTNERIZE", camref } } : {}),
    };
}

function mapUpdateConfiguration(
    configuration: AdminListingSourceUpdateConfigurationFields,
): UpdateListingIngestionConfigurationDataWritable {
    if (configuration.ingestionMethod === "WEB_CRAWL") {
        const fallbackCurrency = optionalCurrencyValue(configuration.fallbackCurrency);
        return { type: "WEB_CRAWL", ...(fallbackCurrency ? { fallbackCurrency } : {}) };
    }
    if (configuration.ingestionMethod === "SHOPIFY") {
        const domain = configuration.domain.trim();
        const currency = optionalCurrencyValue(configuration.currency);
        const language = optionalValue(configuration.language);
        return {
            type: "SHOPIFY",
            domain,
            ...(currency ? { currency } : {}),
            ...(language ? { language } : {}),
        };
    }
    if (configuration.ingestionMethod === "WOOCOMMERCE") {
        const webhookSecret = optionalValue(configuration.webhookSecret);
        const currency = optionalCurrencyValue(configuration.currency);
        const language = optionalValue(configuration.language);
        return {
            type: "WOOCOMMERCE",
            ...(webhookSecret ? { webhookSecret } : {}),
            ...(currency ? { currency } : {}),
            ...(language ? { language } : {}),
        };
    }
    return { type: "PARTNER_API" };
}

/** Builds a patch from the writable surface; immutable slug/operator and unseen config are never sent. */
export function buildUpdateAdminListingSourceData(
    source: AdminListingSourceDetail,
    values: AdminListingSourceUpdateValues,
): UpdateListingSourceDataWritable {
    const patch: UpdateListingSourceDataWritable = {};
    const name = values.name.trim();
    const url = values.url.trim();
    const image = values.image.trim();
    const platformTechnology = normalizePlatformTechnology(values.platformTechnology);
    if (name !== source.name) patch.name = name;
    if (values.listingSourceType !== source.listingSourceType) {
        patch.listingSourceType = values.listingSourceType;
    }
    if (platformTechnology !== (source.platformTechnology ?? "")) {
        patch.platformTechnology = platformTechnology || null;
    }
    if (url !== (source.presentation.url ?? "")) patch.url = url || null;
    if (image !== (source.presentation.image ?? "")) patch.image = image || null;
    if (values.referralAction === "SET") {
        patch.referralConfiguration = {
            type: "PARTNERIZE",
            camref: values.partnerizeCamref.trim(),
        };
    } else if (values.referralAction === "CLEAR") {
        patch.referralConfiguration = null;
    }
    if (values.replaceIngestionConfiguration) {
        assertReplaceableConfiguration(source, values.configurations);
        patch.ingestionConfiguration = values.configurations.map(mapUpdateConfiguration);
    }
    return patch;
}

/**
 * The backend derives the source's ingestion methods from the replacement list, so a patch may add
 * or drop methods (an empty list removes them all). It rejects a repeated method, and a WooCommerce
 * entry without a secret unless WooCommerce is already configured, so fail here rather than with
 * an opaque 400.
 */
function assertReplaceableConfiguration(
    source: AdminListingSourceDetail,
    configurations: readonly AdminListingSourceUpdateConfigurationFields[],
) {
    const methods = configurations.map((configuration) => configuration.ingestionMethod);
    if (new Set(methods).size !== methods.length) {
        throw new Error("Replacement configurations must not repeat an ingestion method");
    }
    const needsSecret = !source.ingestionMethods.includes("WOOCOMMERCE");
    const withoutSecret = configurations.some(
        (configuration) =>
            configuration.ingestionMethod === "WOOCOMMERCE" &&
            !optionalValue(configuration.webhookSecret),
    );
    if (needsSecret && withoutSecret) {
        throw new Error("A WooCommerce webhook secret is required when adding the method");
    }
}

export function createDefaultUpdateConfiguration(
    ingestionMethod: ListingIngestionMethodData,
): AdminListingSourceUpdateConfigurationFields {
    return {
        ingestionMethod,
        fallbackCurrency: "",
        domain: "",
        currency: "",
        language: "",
        webhookSecret: "",
    };
}

export function defaultUpdateConfigurations(
    methods: readonly ListingIngestionMethodData[],
): AdminListingSourceUpdateConfigurationFields[] {
    return methods.map(createDefaultUpdateConfiguration);
}
