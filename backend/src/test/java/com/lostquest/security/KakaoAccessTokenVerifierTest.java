package com.lostquest.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lostquest.entity.SocialProvider;
import com.lostquest.exception.AuthenticationFailedException;
import com.lostquest.exception.SocialLoginUnavailableException;
import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class KakaoAccessTokenVerifierTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void readsVerifiedEmailAndNickname() throws Exception {
        HttpClient client = mock(HttpClient.class);
        @SuppressWarnings("unchecked")
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(200);
        when(response.body()).thenReturn("""
                {"id":42,"kakao_account":{"email":"Hunter@Kakao.com","is_email_valid":true,"is_email_verified":true,
                "profile":{"nickname":"헌터"}}}
                """);
        when(client.send(any(HttpRequest.class), eq(HttpResponse.BodyHandlers.ofString()))).thenReturn(response);

        SocialIdentity identity = new KakaoAccessTokenVerifier(mapper, client, URI.create("https://example.test/me"))
                .verify("kakao-token");

        assertThat(identity.provider()).isEqualTo(SocialProvider.KAKAO);
        assertThat(identity.providerUserId()).isEqualTo("42");
        assertThat(identity.email()).isEqualTo("Hunter@Kakao.com");
        assertThat(identity.name()).isEqualTo("헌터");
    }

    @Test
    void ignoresUnverifiedEmail() throws Exception {
        HttpClient client = mock(HttpClient.class);
        @SuppressWarnings("unchecked")
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(200);
        when(response.body()).thenReturn("""
                {"id":7,"kakao_account":{"email":"x@y.com","is_email_valid":true,"is_email_verified":false,
                "profile":{"nickname":"닉"}}}
                """);
        when(client.send(any(HttpRequest.class), eq(HttpResponse.BodyHandlers.ofString()))).thenReturn(response);

        SocialIdentity identity = new KakaoAccessTokenVerifier(mapper, client, URI.create("https://example.test/me"))
                .verify("kakao-token");

        assertThat(identity.email()).isNull();
        assertThat(identity.name()).isEqualTo("닉");
    }

    @Test
    void unauthorizedFromKakaoIs401StyleAuthFailure() throws Exception {
        HttpClient client = mock(HttpClient.class);
        @SuppressWarnings("unchecked")
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(401);
        when(response.body()).thenReturn("{\"msg\":\"no\"}");
        when(client.send(any(HttpRequest.class), eq(HttpResponse.BodyHandlers.ofString()))).thenReturn(response);

        assertThatThrownBy(() -> new KakaoAccessTokenVerifier(mapper, client, URI.create("https://example.test/me"))
                .verify("bad"))
                .isInstanceOf(AuthenticationFailedException.class);
    }

    @Test
    void transportFailureIsUnavailable() throws Exception {
        HttpClient client = mock(HttpClient.class);
        when(client.send(any(HttpRequest.class), eq(HttpResponse.BodyHandlers.ofString())))
                .thenThrow(new java.io.IOException("down"));

        assertThatThrownBy(() -> new KakaoAccessTokenVerifier(mapper, client, URI.create("https://example.test/me"))
                .verify("tok"))
                .isInstanceOf(SocialLoginUnavailableException.class);
    }

    @Test
    void blankTokenFailsFast() {
        assertThatThrownBy(() -> new KakaoAccessTokenVerifier(mapper).verify("  "))
                .isInstanceOf(AuthenticationFailedException.class);
    }
}
