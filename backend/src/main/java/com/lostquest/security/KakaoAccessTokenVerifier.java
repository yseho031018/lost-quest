package com.lostquest.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lostquest.entity.SocialProvider;
import com.lostquest.exception.AuthenticationFailedException;
import com.lostquest.exception.SocialLoginUnavailableException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Confirms a Kakao JS SDK access token by calling Kakao's user/me API. No app key is required: Kakao
 * authenticates the call with the bearer token itself. Verified email is taken only when Kakao marks it valid
 * and verified; otherwise the identity has no email and signup may ask the visitor for one.
 */
@Component
public class KakaoAccessTokenVerifier {

    static final String USER_ME_URI = "https://kapi.kakao.com/v2/user/me";

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final URI userMeUri;

    @Autowired
    public KakaoAccessTokenVerifier(ObjectMapper objectMapper) {
        this(objectMapper, HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build(), URI.create(USER_ME_URI));
    }

    /** Package-visible for tests. */
    KakaoAccessTokenVerifier(ObjectMapper objectMapper, HttpClient httpClient, URI userMeUri) {
        this.objectMapper = objectMapper;
        this.httpClient = httpClient;
        this.userMeUri = userMeUri;
    }

    public SocialIdentity verify(String accessToken) {
        if (accessToken == null || accessToken.isBlank()) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 없어요. 다시 시도해 주세요.");
        }
        HttpRequest request = HttpRequest.newBuilder(userMeUri)
                .timeout(Duration.ofSeconds(8))
                .header("Authorization", "Bearer " + accessToken.trim())
                .header("Accept", "application/json")
                .GET()
                .build();
        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException | InterruptedException error) {
            if (error instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            throw new SocialLoginUnavailableException("카카오 로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않거나 만료됐어요. 다시 시도해 주세요.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new SocialLoginUnavailableException("카카오 로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
        try {
            JsonNode root = objectMapper.readTree(response.body());
            long id = root.path("id").asLong(0L);
            if (id <= 0L) {
                throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않아요. 다시 시도해 주세요.");
            }
            JsonNode account = root.path("kakao_account");
            String email = null;
            if (account.path("is_email_valid").asBoolean(false) && account.path("is_email_verified").asBoolean(false)) {
                String value = account.path("email").asText(null);
                if (value != null && !value.isBlank()) {
                    email = value.trim();
                }
            }
            String name = account.path("profile").path("nickname").asText(null);
            if (name != null && name.isBlank()) {
                name = null;
            }
            return new SocialIdentity(SocialProvider.KAKAO, Long.toString(id), email, name);
        } catch (AuthenticationFailedException error) {
            throw error;
        } catch (Exception error) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않아요. 다시 시도해 주세요.");
        }
    }
}
