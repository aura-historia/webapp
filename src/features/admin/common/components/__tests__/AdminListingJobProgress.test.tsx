import { describe, expect, it } from "vitest";
import type { AdminListingSourceListingJob } from "@/data/internal/listing-source/AdminListingSource.ts";
import { listingJobPercent } from "../AdminListingJobProgress.tsx";

const job = (patch: Partial<AdminListingSourceListingJob>): AdminListingSourceListingJob => ({
    action: "WITHDRAW_LISTINGS",
    state: "RUNNING",
    processed: 0,
    changed: 0,
    failedAttempts: 0,
    scheduledAt: new Date("2026-12-16T09:15:30Z"),
    ...patch,
});

describe("listingJobPercent", () => {
    it("has no share while the total is not counted yet", () => {
        expect(listingJobPercent(job({ state: "PENDING" }))).toBeUndefined();
    });

    it("rounds the share visited and never passes 100", () => {
        expect(listingJobPercent(job({ processed: 1240, total: 3400 }))).toBe(36);
        expect(listingJobPercent(job({ processed: 12, total: 10 }))).toBe(100);
    });

    it("is full for an empty source and a completed job", () => {
        expect(listingJobPercent(job({ total: 0 }))).toBe(100);
        expect(listingJobPercent(job({ state: "COMPLETED" }))).toBe(100);
    });
});
