package com.mindfulstep.backend.ai;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

final class MochiChatRateLimit {
    private static final int MAX_ACCOUNTS = 10_000;
    private static final int REQUESTS_PER_MINUTE = 12;
    private static final long MINUTE = TimeUnit.MINUTES.toNanos(1);
    private final Map<String, Integer> counts = new HashMap<>();
    private long windowStart = System.nanoTime();

    synchronized boolean allow(String account) {
        long now = System.nanoTime();
        if (now - windowStart >= MINUTE) {
            counts.clear();
            windowStart = now;
        }
        int count = counts.getOrDefault(account, 0);
        if (count >= REQUESTS_PER_MINUTE || (count == 0 && counts.size() >= MAX_ACCOUNTS)) return false;
        counts.put(account, count + 1);
        return true;
    }
}
