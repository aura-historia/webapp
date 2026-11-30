import { useEffect, useState } from "react";

/**
 * Reads the clock after mount and again whenever `refreshKey` changes (e.g. a refetch). It is
 * `null` during server render and the first client render, so the markup stays deterministic.
 * Pass `0` as the key to leave the clock unread.
 */
export function useClientNow(refreshKey: unknown): number | null {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        if (refreshKey !== 0) setNow(Date.now());
    }, [refreshKey]);
    return now;
}
