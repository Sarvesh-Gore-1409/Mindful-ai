package com.mindfulstep.backend.ai;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

@Configuration(proxyBeanMethods = false)
@Profile("dev & !prod")
public class AiServiceConfig {
    @Bean
    AiServiceClient aiServiceClient(
            @Value("${app.ai-service.enabled}") boolean enabled,
            @Value("${app.ai-service.base-url}") String baseUrl,
            @Value("${app.ai-service.connect-timeout-ms}") int connectTimeoutMs,
            @Value("${app.ai-service.read-timeout-ms}") int readTimeoutMs,
            @Value("${app.ai-service.api-key}") String apiKey,
            ObjectMapper json) {
        if (!enabled) return new AiServiceClient(null, json, AiServiceException.Failure.DISABLED);
        URI origin = origin(baseUrl);
        if (origin == null || apiKey.isBlank() || !apiKey.chars().allMatch(c -> c >= 33 && c <= 126)
                || connectTimeoutMs <= 0 || readTimeoutMs <= 0) {
            return new AiServiceClient(null, json, AiServiceException.Failure.NOT_CONFIGURED);
        }
        var factory = new SimpleClientHttpRequestFactory() {
            @Override
            protected void prepareConnection(HttpURLConnection connection, String method) throws IOException {
                super.prepareConnection(connection, method);
                connection.setInstanceFollowRedirects(false);
            }
        };
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        var rest = RestClient.builder()
            .baseUrl(origin.toASCIIString())
            .requestFactory(factory)
            .defaultHeader("X-AI-Service-Key", apiKey)
            .defaultHeaders(headers -> headers.setAccept(java.util.List.of(MediaType.APPLICATION_JSON)))
            .build();
        return new AiServiceClient(rest, json, null);
    }

    private static URI origin(String value) {
        try {
            URI uri = URI.create(value.strip());
            String path = uri.getRawPath();
            if (("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                    && uri.getHost() != null && uri.getUserInfo() == null
                    && uri.getRawQuery() == null && uri.getRawFragment() == null
                    && (path.isEmpty() || "/".equals(path))) {
                return uri.resolve("/");
            }
        } catch (IllegalArgumentException ex) {
            // Invalid environment configuration is reported without including its contents.
        }
        return null;
    }
}
