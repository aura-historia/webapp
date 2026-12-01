import type { AuctionReportedStatusData } from "@/client";
import type { StatusTone } from "@/components/ui/status-mark.tsx";

/** Reported status marks: scheduled hollow, in progress ink, ended muted, postponed brass, cancelled dashed. */
export const AUCTION_STATUS_TONES = {
    SCHEDULED: "hollow",
    IN_PROGRESS: "ink",
    ENDED: "muted",
    POSTPONED: "brass",
    CANCELLED: "dashed",
} as const satisfies Record<AuctionReportedStatusData, StatusTone>;
