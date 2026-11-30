package com.lostquest.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lostquest.exception.AuthenticationFailedException;
import com.lostquest.exception.SocialLoginUnavailableException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Exchanges a Kakao OAuth authorization code (from {@code Kakao.Auth.authorize}) for a user access token.
 * Uses the REST API key as {@code client_id}; the JavaScript key is only for the browser SDK.
 */
@Component
public class KakaoAuthCodeExchanger {

    static final String TOKEN_URI = "https://kauth.kakao.com/oauth/token";

    private final SocialLoginProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final URI tokenUri;

    @Autowired
    public KakaoAuthCodeExchanger(SocialLoginProperties properties, ObjectMapper objectMapper) {
        this(properties, objectMapper, HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build(), URI.create(TOKEN_URI));
    }

    KakaoAuthCodeExchanger(SocialLoginProperties properties, ObjectMapper objectMapper, HttpClient httpClient, URI tokenUri) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = httpClient;
        this.tokenUri = tokenUri;
    }

    public String exchange(String authorizationCode, String redirectUri) {
        if (!properties.kakao().configured()) {
            throw new SocialLoginUnavailableException("이 서버에는 카카오 로그인이 설정되어 있지 않아요.");
        }
        if (authorizationCode == null || authorizationCode.isBlank() || redirectUri == null || redirectUri.isBlank()) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 없어요. 다시 시도해 주세요.");
        }
        String body = Stream.of(
                        entry("grant_type", "authorization_code"),
                        entry("client_id", properties.kakao().restApiKey().trim()),
                        entry("redirect_uri", redirectUri.trim()),
                        entry("code", authorizationCode.trim()))
                .collect(Collectors.joining("&"));
        HttpRequest request = HttpRequest.newBuilder(tokenUri)
                .timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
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
        if (response.statusCode() == 400 || response.statusCode() == 401) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않거나 만료됐어요. 다시 시도해 주세요.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new SocialLoginUnavailableException("카카오 로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
        try {
            JsonNode root = objectMapper.readTree(response.body());
            String token = root.path("access_token").asText(null);
            if (token == null || token.isBlank()) {
                throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않아요. 다시 시도해 주세요.");
            }
            return token.trim();
        } catch (AuthenticationFailedException error) {
            throw error;
        } catch (Exception error) {
            throw new AuthenticationFailedException("INVALID_SOCIAL_TOKEN", "카카오 로그인 정보가 올바르지 않아요. 다시 시도해 주세요.");
        }
    }

    private static String entry(String key, String value) {
        return URLEncoder.encode(key, StandardCharsets.UTF_8) + "=" + URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
