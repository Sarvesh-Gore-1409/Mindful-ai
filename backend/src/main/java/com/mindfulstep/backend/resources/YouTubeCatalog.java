package com.mindfulstep.backend.resources;

import static com.mindfulstep.backend.resources.ResourceModels.Video;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

class YouTubeCatalog {
    private static final Logger log = LoggerFactory.getLogger(YouTubeCatalog.class);
    private static final ZoneId QUOTA_ZONE = ZoneId.of("America/Los_Angeles");
    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final String VIDEO_FIELDS =
        "items(id,snippet(title,channelTitle,liveBroadcastContent,defaultAudioLanguage,defaultLanguage,thumbnails/medium/url),contentDetails(duration,contentRating/ytRating),status/privacyStatus)";
    private final RestClient rest;
    private final ReentrantLock upstream = new ReentrantLock();
    private final Cache<SearchKey, List<Video>> searchCache = new Cache<>(350);
    private final Cache<String, Video> videoCache = new Cache<>(1500);
    private Instant pausedUntil = Instant.EPOCH;
    private LocalDate quotaDay;
    private int searches;
    private int lookups;

    YouTubeCatalog(RestClient rest) {
        this.rest = rest;
    }

    record SearchKey(String phrase, String language) {}
    record Result(String source, List<Video> videos) {}

    Result search(SearchKey key) {
        if (rest == null) return new Result("disabled", List.of());
        var cached = searchCache.get(key);
        if (cached != null) return new Result("youtube", cached);
        if (!upstream.tryLock()) return new Result("unavailable", List.of());
        try {
            cached = searchCache.get(key);
            if (cached != null) return new Result("youtube", cached);
            if (!available(true)) return new Result("unavailable", List.of());
            ++searches;
            JsonNode result = rest.get().uri(uri -> uri.path("/search")
                .queryParam("part", "snippet").queryParam("q", "{query}").queryParam("type", "video")
                .queryParam("safeSearch", "strict").queryParam("relevanceLanguage", key.language())
                .queryParam("maxResults", 20).queryParam("fields", "items(id/videoId)")
                .build(key.phrase())).retrieve().body(JsonNode.class);
            var ids = new ArrayList<String>();
            for (JsonNode item : items(result)) {
                String id = item.path("id").path("videoId").asString("");
                if (validId(id) && !ids.contains(id) && ids.size() < 20) ids.add(id);
            }
            var found = load(ids);
            searchCache.put(key, found, Duration.ofHours(found.isEmpty() ? 1 : 12));
            return new Result("youtube", found);
        } catch (RestClientException | IllegalArgumentException e) {
            pause(e);
            return new Result("unavailable", List.of());
        } finally {
            upstream.unlock();
        }
    }

    Map<String, Video> lookup(List<String> ids) {
        var found = new LinkedHashMap<String, Video>();
        var missing = new ArrayList<String>();
        for (String id : ids.stream().distinct().limit(100).toList()) {
            if (!validId(id)) continue;
            var video = videoCache.get(id);
            if (video == null) missing.add(id);
            else found.put(id, video);
        }
        if (rest == null || missing.isEmpty() || !upstream.tryLock()) return found;
        try {
            for (int start = 0; start < missing.size() && available(false); start += 50) {
                load(missing.subList(start, Math.min(start + 50, missing.size())))
                    .forEach(video -> found.put(video.id(), video));
            }
        } catch (RestClientException | IllegalArgumentException e) {
            pause(e);
        } finally {
            upstream.unlock();
        }
        return found;
    }

    private List<Video> load(List<String> ids) {
        if (ids.isEmpty()) return List.of();
        ++lookups;
        JsonNode response = rest.get().uri(uri -> uri.path("/videos")
            .queryParam("part", "snippet,contentDetails,status").queryParam("id", String.join(",", ids))
            .queryParam("fields", VIDEO_FIELDS).build()).retrieve().body(JsonNode.class);
        var validated = new LinkedHashMap<String, Video>();
        for (JsonNode node : items(response)) {
            String id = node.path("id").asString("");
            if (!ids.contains(id)) continue;
            var video = parse(node, id);
            if (video != null) {
                validated.put(id, video);
                videoCache.put(id, video, Duration.ofHours(12));
            }
        }
        return ids.stream().filter(validated::containsKey).map(validated::get).toList();
    }

    private boolean available(boolean search) {
        LocalDate day = LocalDate.now(QUOTA_ZONE);
        if (!day.equals(quotaDay)) {
            quotaDay = day;
            searches = 0;
            lookups = 0;
        }
        return Instant.now().isAfter(pausedUntil) && lookups < 500 && (!search || searches < 80);
    }

    private void pause(Exception failure) {
        int delay = 60;
        String outcome = "provider unavailable";
        if (failure instanceof RestClientResponseException http) {
            int status = http.getStatusCode().value();
            String body = status == 403 ? http.getResponseBodyAsString() : "";
            if (body.contains("quotaExceeded") || body.contains("dailyLimitExceeded")) {
                pausedUntil = LocalDate.now(QUOTA_ZONE).plusDays(1).atStartOfDay(QUOTA_ZONE).toInstant();
                log.warn("YouTube quota exhausted; using curated resources");
                return;
            }
            if (status == 403 || status == 429) delay = 300;
            outcome = "HTTP " + status;
        }
        pausedUntil = Instant.now().plusSeconds(delay);
        log.warn("YouTube lookup returned {}; using curated resources", outcome);
    }

    private static Video parse(JsonNode node, String id) {
        JsonNode snippet = node.path("snippet");
        String title = snippet.path("title").asString("").strip();
        String channel = snippet.path("channelTitle").asString("").strip();
        String thumbnail = snippet.path("thumbnails").path("medium").path("url").asString("");
        String language = snippet.path("defaultAudioLanguage").asString(snippet.path("defaultLanguage").asString(""));
        if (!"public".equals(node.path("status").path("privacyStatus").asString(""))
                || !"none".equals(snippet.path("liveBroadcastContent").asString(""))
                || "ytAgeRestricted".equals(node.path("contentDetails").path("contentRating").path("ytRating").asString(""))
                || title.isBlank() || title.length() > 160 || channel.isBlank() || channel.length() > 100
                || !validThumbnail(thumbnail, id)) return null;
        long seconds;
        try {
            seconds = Duration.parse(node.path("contentDetails").path("duration").asString("")).getSeconds();
        } catch (java.time.format.DateTimeParseException | ArithmeticException malformed) {
            return null;
        }
        if (seconds <= 0 || seconds > 43200) return null;
        String languageTag = language.matches("[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}")
            ? language.toLowerCase(Locale.ROOT) : null;
        return new Video(id, title, channel, (int) seconds, thumbnail, url(id), languageTag, null);
    }

    static boolean validId(String value) {
        return value != null && VIDEO_ID.matcher(value).matches();
    }

    static String url(String id) {
        return "https://www.youtube.com/watch?v=" + id;
    }

    private static boolean validThumbnail(String value, String id) {
        try {
            URI uri = URI.create(value);
            return "https".equals(uri.getScheme()) && "i.ytimg.com".equals(uri.getHost())
                && uri.getUserInfo() == null && uri.getPort() == -1
                && (uri.getPath().startsWith("/vi/" + id + "/") || uri.getPath().startsWith("/vi_webp/" + id + "/"));
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    private static JsonNode items(JsonNode body) {
        if (body == null || !body.path("items").isArray()) throw new IllegalArgumentException("Invalid provider response");
        return body.path("items");
    }

    private static final class Cache<K, V> {
        private record Entry<V>(V value, Instant expiresAt) {}
        private final Map<K, Entry<V>> entries = new LinkedHashMap<>(16, 0.75f, true);
        private final int maximum;

        Cache(int maximum) {
            this.maximum = maximum;
        }

        synchronized V get(K key) {
            var item = entries.get(key);
            if (item == null) return null;
            if (!item.expiresAt().isAfter(Instant.now())) {
                entries.remove(key);
                return null;
            }
            return item.value();
        }

        synchronized void put(K key, V value, Duration ttl) {
            entries.put(key, new Entry<>(value, Instant.now().plus(ttl)));
            if (entries.size() > maximum) entries.remove(entries.keySet().iterator().next());
        }
    }
}
