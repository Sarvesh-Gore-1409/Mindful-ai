package com.mindfulstep.backend.resources;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
class YouTubeConfig {
    @Bean
    YouTubeCatalog youTubeCatalog(@Value("${app.youtube.enabled}") boolean enabled,
                                 @Value("${app.youtube.api-key}") String apiKey,
                                 @Value("${app.youtube.timeout-ms}") int timeoutMs) {
        if (!enabled || apiKey.isBlank()) return new YouTubeCatalog(null);
        Duration timeout = Duration.ofMillis(Math.max(100, Math.min(10000, timeoutMs)));
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(timeout)
            .followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(timeout);
        return new YouTubeCatalog(RestClient.builder()
            .baseUrl("https://youtube.googleapis.com/youtube/v3")
            .defaultHeader("X-Goog-Api-Key", apiKey.strip())
            .requestFactory(factory)
            .build());
    }
}
