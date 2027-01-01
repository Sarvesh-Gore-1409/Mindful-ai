package com.mindfulstep.backend.ai;

import static com.mindfulstep.backend.ai.AiServiceException.Failure.*;

import com.mindfulstep.backend.common.filter.RequestCorrelationFilter;
import java.io.IOException;
import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.ResourceAccessException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

public class AiServiceClient {
    private static final Logger log = LoggerFactory.getLogger(AiServiceClient.class);
    private static final int MAX_BODY_SIZE = 16 * 1024;
    private static final Set<String> ENVIRONMENTS = Set.of("development", "test", "staging", "production");

    private final RestClient rest;
    private final ObjectMapper json;
    private final AiServiceException.Failure configurationFailure;
    private final MochiChatRateLimit careerLimit = new MochiChatRateLimit();
    private final MochiChatRateLimit detoxLimit = new MochiChatRateLimit();

    AiServiceClient(RestClient rest, ObjectMapper json, AiServiceException.Failure configurationFailure) {
        this.rest = rest;
        this.json = json;
        this.configurationFailure = configurationFailure;
    }

    public AiServiceResponse.Status status() {
        return request(AiServiceRequest.HEALTH, null, data -> new AiServiceResponse.Status(
            requiredText(data, "application", 100),
            expectedText(data, "service", "ai-service"),
            expectedText(data, "status", "UP"),
            requiredText(data, "version", 32)));
    }

    public AiServiceResponse.Info info() {
        return request(AiServiceRequest.INFO, null, data -> {
            String environment = requiredText(data, "environment", 16);
            if (!ENVIRONMENTS.contains(environment)) throw new AiServiceException(INVALID_RESPONSE);
            return new AiServiceResponse.Info(requiredText(data, "serviceName", 100),
                requiredText(data, "version", 32), environment,
                expectedText(data, "apiVersion", "v1"), expectedText(data, "status", "AVAILABLE"));
        });
    }

    public AiServiceResponse.Chat chat(MochiChatRequest payload) {
        return request(AiServiceRequest.CHAT, payload, data -> {
            var actions = data.path("actions");
            if (!actions.isArray() || actions.size() > 4) throw new AiServiceException(INVALID_RESPONSE);
            List<String> validated = new ArrayList<>();
            for (JsonNode action : actions) {
                String value = action.asString("");
                if (!action.isString() || !MochiChatRequest.ACTIONS.contains(value)) {
                    throw new AiServiceException(INVALID_RESPONSE);
                }
                if (!validated.contains(value)) validated.add(value);
            }
            String intent = requiredText(data, "intent", 20);
            String pose = requiredText(data, "pose", 20);
            if (!MochiChatRequest.INTENTS.contains(intent) || !MochiChatRequest.POSES.contains(pose)) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
            try {
                JsonNode usage = data.path("usage");
                var tokens = usage.isMissingNode() || usage.isNull() ? null : new AiServiceResponse.Usage(
                    requiredCount(usage, "inputTokens"), requiredCount(usage, "outputTokens"), requiredCount(usage, "totalTokens"));
                return new AiServiceResponse.Chat(UUID.fromString(requiredText(data, "id", 36)),
                    requiredText(data, "text", 400), intent, List.copyOf(validated), pose,
                    OffsetDateTime.parse(requiredText(data, "at", 64)).toInstant(), tokens);
            } catch (DateTimeParseException | IllegalArgumentException ex) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
        });
    }

    public Optional<CareerAiRequest.Result> career(String owner, CareerAiRequest payload) {
        if (configurationFailure != null || !careerLimit.allow(owner)) return Optional.empty();
        try {
            return Optional.of(request(AiServiceRequest.CAREER, payload, data -> {
                String emphasis = requiredText(data, "emphasis", 20);
                if (!Set.of("balanced", "short-sessions", "project-sessions").contains(emphasis)) {
                    throw new AiServiceException(INVALID_RESPONSE);
                }
                var ids = data.path("careerIds");
                int expected = "recommend".equals(payload.task()) ? 2 : 0;
                if (!ids.isArray() || ids.size() != expected) throw new AiServiceException(INVALID_RESPONSE);
                var allowed = payload.choices().stream().map(CareerAiRequest.Choice::id).toList();
                var selected = new ArrayList<String>();
                for (JsonNode id : ids) {
                    String value = id.asString("");
                    if (!id.isString() || !allowed.contains(value) || selected.contains(value)) {
                        throw new AiServiceException(INVALID_RESPONSE);
                    }
                    selected.add(value);
                }
                return new CareerAiRequest.Result(List.copyOf(selected), emphasis);
            }));
        } catch (AiServiceException unavailable) {
            return Optional.empty();
        }
    }

    public Optional<TimetableAiRequest.Result> timetableSuggestion(String owner, TimetableAiRequest payload) {
        if (configurationFailure != null || !careerLimit.allow(owner)) return Optional.empty();
        try {
            return Optional.of(request(AiServiceRequest.TIMETABLE, payload, data -> {
                String preferred = requiredText(data, "preferred", 20);
                if (!payload.candidatePeriods().contains(preferred)) {
                    throw new AiServiceException(INVALID_RESPONSE);
                }
                String explanation = requiredText(data, "explanation", 240);
                String focusNote = requiredText(data, "focusNote", 160);
                return new TimetableAiRequest.Result(preferred, explanation, focusNote);
            }));
        } catch (AiServiceException unavailable) {
            return Optional.empty();
        }
    }

    public record DetoxContext(int baselineMinutes, int observedDays, int week, int targetMinutes,
                               int learningCompletions, List<String> distractionHours) {}

    public Optional<String> detoxSuggestion(long owner, DetoxContext context) {
        if (configurationFailure != null || !detoxLimit.allow(Long.toString(owner))) return Optional.empty();
        try {
            return Optional.of(request(AiServiceRequest.DETOX, context, data -> requiredText(data, "suggestion", 240)));
        } catch (AiServiceException unavailable) {
            return Optional.empty();
        }
    }

    private <T> T request(AiServiceRequest operation, Object payload, Function<JsonNode, T> decode) {
        if (configurationFailure != null) throw new AiServiceException(configurationFailure);
        String currentId = MDC.get(RequestCorrelationFilter.MDC_KEY);
        String requestId = currentId == null ? UUID.randomUUID().toString() : currentId;
        long started = System.nanoTime();
        String outcome = "OK";
        try {
            RestClient.RequestHeadersSpec<?> call = payload == null ? rest.get().uri(operation.path)
                : rest.post().uri(operation.path).contentType(MediaType.APPLICATION_JSON).body(payload);
            return call.header(RequestCorrelationFilter.HEADER, requestId)
                .exchange((request, response) -> decode.apply(readData(response, requestId, operation)));
        } catch (AiServiceException ex) {
            outcome = ex.failure.code;
            throw ex;
        } catch (ResourceAccessException ex) {
            var failure = transportFailure(ex);
            outcome = failure.code;
            throw new AiServiceException(failure);
        } catch (RestClientException ex) {
            outcome = INVALID_RESPONSE.code;
            throw new AiServiceException(INVALID_RESPONSE);
        } finally {
            boolean success = "OK".equals(outcome);
            (success ? log.atDebug() : log.atWarn())
                .addKeyValue("requestId", requestId)
                .addKeyValue("operation", operation.name())
                .addKeyValue("outcome", outcome)
                .addKeyValue("durationMs", TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started))
                .log("AI service request completed");
        }
    }

    private JsonNode readData(ClientHttpResponse response, String requestId, AiServiceRequest operation) {
        byte[] body;
        try {
            int statusCode = response.getStatusCode().value();
            if (statusCode == 401 || statusCode == 403) throw new AiServiceException(AUTH_REJECTED);
            if (operation == AiServiceRequest.CHAT || operation == AiServiceRequest.CAREER) {
                if (statusCode == 429) throw new AiServiceException(QUOTA);
                if (statusCode == 504) throw new AiServiceException(TIMEOUT);
                if (statusCode == 502) throw new AiServiceException(INVALID_RESPONSE);
            }
            if (statusCode >= 500) throw new AiServiceException(UNAVAILABLE);
            if (statusCode != 200) throw new AiServiceException(INVALID_RESPONSE);
            MediaType contentType = response.getHeaders().getContentType();
            if (contentType == null || !MediaType.APPLICATION_JSON.isCompatibleWith(contentType)
                    || !requestId.equals(response.getHeaders().getFirst(RequestCorrelationFilter.HEADER))) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
            body = response.getBody().readNBytes(MAX_BODY_SIZE + 1);
        } catch (IOException ex) {
            throw new AiServiceException(transportFailure(ex));
        } catch (InvalidMediaTypeException ex) {
            throw new AiServiceException(INVALID_RESPONSE);
        }
        if (body.length == 0 || body.length > MAX_BODY_SIZE) throw new AiServiceException(INVALID_RESPONSE);

        try {
            JsonNode envelope = json.reader()
                .with(tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .readTree(body);
            if (envelope == null || !envelope.path("success").isBoolean()
                    || !envelope.path("success").asBoolean() || envelope.hasNonNull("errorCode")
                    || !envelope.path("data").isObject()) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
            expectedText(envelope, "requestId", requestId);
            requiredText(envelope, "message", 256);
            OffsetDateTime.parse(requiredText(envelope, "timestamp", 64));
            return envelope.path("data");
        } catch (JacksonException | DateTimeParseException ex) {
            throw new AiServiceException(INVALID_RESPONSE);
        }
    }

    private static AiServiceException.Failure transportFailure(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SocketTimeoutException || cause instanceof HttpTimeoutException) return TIMEOUT;
        }
        return UNAVAILABLE;
    }

    private static int requiredCount(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isIntegralNumber() || !value.canConvertToInt() || value.asInt() < 0) {
            throw new AiServiceException(INVALID_RESPONSE);
        }
        return value.asInt();
    }

    private static String requiredText(JsonNode node, String field, int maxLength) {
        JsonNode value = node.path(field);
        if (!value.isString()) throw new AiServiceException(INVALID_RESPONSE);
        String text = value.asString();
        if (text.isBlank() || text.length() > maxLength) throw new AiServiceException(INVALID_RESPONSE);
        return text;
    }

    private static String expectedText(JsonNode node, String field, String expected) {
        String value = requiredText(node, field, expected.length());
        if (!expected.equals(value)) throw new AiServiceException(INVALID_RESPONSE);
        return value;
    }
}
