package com.mindfulstep.backend.resources;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import java.net.SocketTimeoutException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class YouTubeCatalogTest {
    private static final String FIRST = "realVideo01";
    private static final String SECOND = "realVideo02";
    private static final String API = "https://youtube.googleapis.com/youtube/v3";
    private static final YouTubeCatalog.SearchKey KEY = new YouTubeCatalog.SearchKey("Software programming beginner tutorial", "en");

    @Test
    void callsSearchAndMetadataWithHeaderAndReusesTheCaches() {
        var builder = RestClient.builder().baseUrl(API).defaultHeader("X-Goog-Api-Key", "fixture-only");
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new YouTubeCatalog(builder.build());
        server.expect(requestTo(org.hamcrest.Matchers.startsWith(API + "/search?")))
            .andExpect(header("X-Goog-Api-Key", "fixture-only"))
            .andExpect(queryParam("q", KEY.phrase().replace(" ", "%20")))
            .andExpect(queryParam("safeSearch", "strict"))
            .andExpect(queryParam("relevanceLanguage", "en"))
            .andRespond(withSuccess("""
                {"items":[{"id":{"videoId":"realVideo01"}},{"id":{"videoId":"realVideo02"}}]}
                """, MediaType.APPLICATION_JSON));
        server.expect(requestTo(org.hamcrest.Matchers.startsWith(API + "/videos?")))
            .andExpect(header("X-Goog-Api-Key", "fixture-only"))
            .andExpect(queryParam("id", FIRST + "," + SECOND))
            .andRespond(withSuccess("{\"items\":[" + video(FIRST, "PT3M17S", "none", "en")
                + "," + video(SECOND, "PT0S", "live", "en") + "]}", MediaType.APPLICATION_JSON));

        var result = client.search(KEY);
        assertThat(result.source()).isEqualTo("youtube");
        assertThat(result.videos()).singleElement().satisfies(item -> {
            assertThat(item.durationSeconds()).isEqualTo(197);
            assertThat(item.channel()).isEqualTo("Fixture Learning");
            assertThat(item.thumbnail()).endsWith("/realVideo01/mqdefault.jpg");
            assertThat(item.url()).isEqualTo("https://www.youtube.com/watch?v=realVideo01");
        });
        assertThat(client.search(KEY)).isEqualTo(result);
        assertThat(client.lookup(List.of(FIRST))).containsKey(FIRST);
        server.verify();
    }

    @Test
    void quotaErrorSkipsFurtherCallsUntilReset() {
        var builder = RestClient.builder().baseUrl(API);
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new YouTubeCatalog(builder.build());
        server.expect(requestTo(org.hamcrest.Matchers.startsWith(API + "/search?")))
            .andRespond(withStatus(HttpStatus.FORBIDDEN).body("{\"error\":{\"errors\":[{\"reason\":\"quotaExceeded\"}]}}"));
        assertThat(client.search(KEY).source()).isEqualTo("unavailable");
        assertThat(client.search(new YouTubeCatalog.SearchKey("Data practice", "en")).videos()).isEmpty();
        assertThat(client.lookup(List.of(FIRST))).isEmpty();
        server.verify();
    }

    @Test
    void timeoutsReturnGracefulFallback() {
        var builder = RestClient.builder().baseUrl(API);
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new YouTubeCatalog(builder.build());
        server.expect(requestTo(org.hamcrest.Matchers.startsWith(API + "/search?")))
            .andRespond(withException(new SocketTimeoutException("fixture timeout")));
        assertThat(client.search(KEY).source()).isEqualTo("unavailable");
        server.verify();
        assertThat(new YouTubeCatalog(null).search(KEY).source()).isEqualTo("disabled");
    }

    private static String video(String id, String duration, String state, String language) {
        return """
            {"id":"%s","snippet":{"title":"Practice","channelTitle":"Fixture Learning","liveBroadcastContent":"%s",
             "defaultAudioLanguage":"%s","thumbnails":{"medium":{"url":"https://i.ytimg.com/vi/%s/mqdefault.jpg"}}},
             "contentDetails":{"duration":"%s"},"status":{"privacyStatus":"public"}}
            """.formatted(id, state, language, id, duration);
    }
}
