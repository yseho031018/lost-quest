package com.lostquest.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/**
 * Either a Kakao user access token, or an authorization code + redirect URI from {@code Kakao.Auth.authorize}.
 * {@code email} is sent only after EMAIL_REQUIRED.
 */
public record KakaoLoginRequest(
        @Size(max = 4096) String accessToken,
        @Size(max = 512) String authorizationCode,
        @Size(max = 512) String redirectUri,
        @Email(regexp = EmailRules.PATTERN, message = EmailRules.MESSAGE) @Size(max = 254) String email
) {
    public KakaoLoginRequest {
        accessToken = blankToNull(accessToken);
        authorizationCode = blankToNull(authorizationCode);
        redirectUri = blankToNull(redirectUri);
        email = blankToNull(email);
    }

    @AssertTrue(message = "카카오 로그인 정보가 없어요.")
    public boolean isCredentialPresent() {
        if (accessToken != null) {
            return true;
        }
        return authorizationCode != null && redirectUri != null;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
